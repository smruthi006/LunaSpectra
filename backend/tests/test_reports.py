"""Phase 5 contracts against synthetic rasters and the unchanged Phase 4 pipeline."""

import hashlib
import json
from datetime import UTC, datetime, timedelta

import pandas as pd
import pytest
from app.core.config import Settings
from app.core.constants import PRADAN_ACKNOWLEDGEMENT
from app.db.initialize import initialize_database
from app.db.session import create_app_engine, create_session_factory, get_db
from app.main import create_app
from app.schemas.report import LocationReportRequest
from app.services.analysis_service import register_run
from app.services.report_service import LocationReportService, public_evidence
from fastapi.testclient import TestClient
from scripts.process_pradan_maps import process_pradan_maps
from scripts.seed_pradan_maps import seed_pradan_from_processed
from tests.test_elemental_analysis import completed  # noqa: F401
from tests.test_v1_numeric_maps import _build_full_dual_fixture

ENDPOINT = "/api/v1/reports/location-data"


@pytest.fixture()
def analysis_completed(request):
    return request.getfixturevalue("completed")


@pytest.fixture()
def report_context(tmp_path, monkeypatch):
    raw = tmp_path / "raw"
    processed = tmp_path / "processed"
    sources = _build_full_dual_fixture(raw)
    maps = processed / "pradan_class/maps"
    process_pradan_maps(list(sources), maps)
    engine = create_app_engine(f"sqlite:///{tmp_path / 'reports.db'}")
    initialize_database(engine)
    seed_pradan_from_processed(maps, engine=engine)
    settings = Settings(data_raw_dir=raw, data_processed_dir=processed)
    monkeypatch.setattr("app.services.map_service.get_settings", lambda: settings)
    with create_session_factory(engine)() as db:
        app = create_app()
        app.dependency_overrides[get_db] = lambda: db
        with TestClient(app) as client:
            yield client, LocationReportService(db), raw
    engine.dispose()


@pytest.mark.parametrize(
    "change",
    [
        {"latitude": 91},
        {"latitude": -91},
        {"longitude": 361},
        {"longitude": -361},
        {"latitude": "NaN"},
        {"longitude": "Infinity"},
        {"report_type": "html"},
        {"title": "<script>alert(1)</script>"},
        {"title": "javascript:alert(1)"},
        {"title": "Moon \U0001f319"},
        {"title": "/home/person/private"},
        {"title": "C:\\Users\\person\\file"},
        {"title": " "},
        {"title": "x" * 101},
        {"include_analysis": "true"},
        {"analysis_run_id": "../../secret"},
        {"path": "/tmp/private"},
        {"explorer_state": {"layer": "../../file"}},
    ],
)
def test_invalid_requests(empty_client, change):
    response = empty_client.post(ENDPOINT, json={"latitude": 66, "longitude": -120, **change})
    assert response.status_code == 422
    assert "Traceback" not in response.text


def test_empty_no_analysis_normalization_and_missing_run(empty_client):
    data = empty_client.post(ENDPOINT, json={"latitude": 10, "longitude": 300}).json()
    assert data["schema_version"] == "1.0.0"
    assert data["report_data_version"] == "5.0.0"
    assert data["coordinate"]["longitude"] == -60
    assert data["missing_elements"] == ["Al", "Fe", "Mg", "Na", "Si"]
    assert all(s["value"] is None for s in data["abundance_profile"])
    assert data["analysis_result"] is None
    assert data["ratio_profile"] == []
    assert "no numeric abundance values" in data["executive_summary"]
    response = empty_client.post(
        ENDPOINT,
        json={
            "latitude": 10,
            "longitude": 0,
            "analysis_run_id": "tier-a-00000000000000000000",
        },
    )
    assert response.status_code == 404


def test_full_native_precision_provenance_and_visual_separation(report_context):
    client, _, _ = report_context
    response = client.post(ENDPOINT, json={"latitude": 66, "longitude": -120})
    assert response.status_code == 200
    data = response.json()
    samples = {s["label"]: s for s in data["abundance_profile"]}
    assert data["data_availability"]["abundances"] == 5
    assert samples["Al"]["value"] == pytest.approx(8.768)
    assert samples["Na"]["value"] == pytest.approx(0.3455)
    assert samples["Na"]["grid_id"] != samples["Al"]["grid_id"]
    assert samples["Na"]["pixel"] != samples["Al"]["pixel"]
    assert samples["Na"]["observation_end"] != samples["Al"]["observation_end"]
    assert all(s["unit"] == "wt%" and s["version"] == "v1" for s in samples.values())
    assert all(s["value"] is None and not s["valid"] for s in data["visual_product_coverage"])
    assert len(data["product_provenance"]) == 12
    assert all(p["checksum_sha256"] for p in data["product_provenance"])
    assert PRADAN_ACKNOWLEDGEMENT in data["acknowledgements"]
    assert "not expected to sum to 100%" in " ".join(data["limitations"])
    assert "C:\\" not in response.text and "source_path" not in response.text
    assert not any(
        word in data["executive_summary"]
        for word in (
            "mineral found",
            "resource discovered",
            "classification accuracy",
            "valuable deposit",
        )
    )


@pytest.mark.parametrize("latitude,longitude,expected", [(66, -67, 4), (-22, 22, 4), (90, 0, 0)])
def test_partial_boundary_and_outside(report_context, latitude, longitude, expected):
    client, _, _ = report_context
    data = client.post(ENDPOINT, json={"latitude": latitude, "longitude": longitude}).json()
    assert data["data_availability"]["abundances"] == expected
    assert all(s["value"] is None for s in data["abundance_profile"] if not s["valid"])
    if longitude == -67:
        assert any(s["boundary_warning"] for s in data["abundance_profile"])
        assert any("boundary" in s["interpretation"] for s in data["abundance_profile"])
    if latitude == 90:
        assert data["data_availability"]["ratios"] == 0


def test_ratios_have_separate_units_and_auxiliary_warning(report_context):
    client, _, _ = report_context
    data = client.post(ENDPOINT, json={"latitude": 44, "longitude": -90}).json()
    ratios = data["ratio_profile"]
    assert len(ratios) == 2
    assert all(s["unit"] == "dimensionless" for s in ratios)
    for sample in ratios:
        if sample["valid"]:
            assert sample["value"] is not None
            assert "not an elemental weight percentage" in sample["interpretation"]
            assert sample["auxiliary_band_warning"]


def test_deterministic_evidence_and_options(report_context):
    _, service, _ = report_context
    request = LocationReportRequest(latitude=66, longitude=-120)
    now = datetime(2026, 12, 7, tzinfo=UTC)
    first = service.build(request, now=now)
    assert first == service.build(request, now=now)
    later = service.build(request, now=now + timedelta(seconds=1))
    assert later.report_id != first.report_id
    assert later.evidence_manifest == first.evidence_manifest
    payload = first.model_dump(
        mode="json",
        exclude={
            "report_id",
            "generated_at_utc",
            "evidence_manifest",
        },
    )
    digest = hashlib.sha256(
        json.dumps(
            payload,
            sort_keys=True,
            separators=(",", ":"),
            ensure_ascii=False,
            allow_nan=False,
        ).encode()
    ).hexdigest()
    assert first.evidence_manifest["factual_payload_sha256"] == digest
    excluded = service.build(
        request.model_copy(
            update={
                "include_abundances": False,
                "include_ratios": False,
                "include_analysis": False,
            }
        )
    )
    assert excluded.abundance_profile == [] and excluded.ratio_profile == []
    assert excluded.analysis_result is None


def test_missing_raster_keeps_report_available(report_context):
    client, _, raw = report_context
    for source in raw.rglob("*na_v1.tif"):
        source.unlink()
    data = client.post(ENDPOINT, json={"latitude": 66, "longitude": -120}).json()
    assert data["data_availability"]["abundances"] == 4
    assert "Na" in data["missing_elements"]
    assert any("SOURCE_UNAVAILABLE" in w for w in data["warnings"])


def test_private_metadata_sanitizer():
    assert public_evidence(
        {
            "token": "secret",
            "environment": {},
            "nested": {
                "source_path": "C:\\Users\\person\\file",
                "note": "/home/person/file",
            },
        }
    ) == {"nested": {"note": "[local path withheld]"}}


def test_analysis_matches_existing_science_and_missing_artifact(
    analysis_completed, tmp_path, monkeypatch
):
    root, _, _, meta = analysis_completed
    monkeypatch.setattr(Settings, "analysis_dir", property(lambda _: root / "ml"))
    engine = create_app_engine(f"sqlite:///{tmp_path / 'analysis-reports.db'}")
    initialize_database(engine)
    with create_session_factory(engine)() as db:
        register_run(db, meta)
        app = create_app()
        app.dependency_overrides[get_db] = lambda: db
        frame = pd.read_parquet(root / "ml/tier_a_native_al_fe_mg_si.parquet")
        pixel = frame.iloc[100]
        request = {
            "latitude": pixel.latitude,
            "longitude": pixel.longitude,
            "analysis_run_id": meta["run_id"],
        }
        with TestClient(app) as client:
            report = client.post(ENDPOINT, json=request).json()
            original = client.get(
                f"/api/v1/analysis/runs/{meta['run_id']}/sample",
                params={k: request[k] for k in ("latitude", "longitude")},
            ).json()
            analysis = report["analysis_result"]
            for field in (
                "cluster_id",
                "anomaly_score",
                "anomaly_percentile",
                "anomaly_rank",
                "flagged",
                "product_boundary",
            ):
                assert analysis[field] == original[field]
            assert "not a verified geological" in analysis["cluster_summary"]
            assert (
                report["pca_summary"]["explained_variance_ratio"]
                == meta["pca"]["explained_variance_ratio"]
            )
            assert "relative_path" not in json.dumps(report)
            assignments = next((root / "ml" / meta["run_id"]).glob("*assignments.parquet"))
            saved = assignments.read_bytes()
            try:
                assignments.write_bytes(b"corrupt")
                unavailable = client.post(ENDPOINT, json=request)
                assert unavailable.status_code == 200
                assert unavailable.json()["analysis_result"] is None
                assert any(
                    "ANALYSIS_ARTIFACT_UNAVAILABLE" in w for w in unavailable.json()["warnings"]
                )
            finally:
                assignments.write_bytes(saved)
    engine.dispose()
