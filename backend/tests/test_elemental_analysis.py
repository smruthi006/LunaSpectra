"""Scientific and API regression checks using clearly synthetic, schema-faithful fixtures."""

from __future__ import annotations

import hashlib
import json
from pathlib import Path

import numpy as np
import pandas as pd
import pytest
import rasterio
from app.core.config import Settings
from app.db.initialize import initialize_database
from app.db.models import AnalysisRunModel
from app.db.session import create_app_engine, create_session_factory, get_db
from app.main import create_app
from app.services.analysis_service import (
    AnalysisService,
    load_and_validate_run_metadata,
    register_run,
)
from app.services.elemental_analysis import (
    FEATURES,
    AnalysisConfig,
    analyze,
    build_tier_a,
    robust_scores,
    run_analysis,
    select_candidate,
    spatial_sample,
)
from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import func, select
from tests.test_pradan_maps import _write_pds4_xml
from tests.test_v1_numeric_maps import _write_v1_numeric_tif


def fixture_sources(path: Path, shifted: bool = False) -> Path:
    path.mkdir()
    rng = np.random.default_rng(8)
    for i, (code, base) in enumerate(zip(("al", "fe", "mg", "si"), (8, 4, 3, 12), strict=True)):
        values = {
            (r, c): float(base + ((r + c) % 2) * 3 + rng.uniform(0, 0.5))
            for r in range(32)
            for c in range(16)
        }
        values[(0, 0)] = 0
        values[(0, 1)] = 0
        if code == "fe":
            values[(0, 2)] = 0
        if code == "al":
            values[(2, 2)] = 20
        stem = f"ch2_cla_l2_map_{code}_v1"
        tif = path / f"{stem}.tif"
        _write_v1_numeric_tif(
            tif,
            values=values,
            width=16,
            height=32,
            bounds=(-179 if shifted and i == 3 else -180, -88, 180, 88),
        )
        _write_pds4_xml(
            path / f"{stem}.xml",
            logical_id=f"urn:isro:test:{stem}",
            tif_name=tif.name,
            tif_size=tif.stat().st_size,
            tif_md5=hashlib.md5(tif.read_bytes()).hexdigest(),
            comment=f"{code} wt% derived from CLASS",
            start_time="2021-04-01T00:00:00.000Z",
            stop_time="2022-08-31T23:59:59.999Z",
        )
    return path


@pytest.fixture(scope="module")
def completed(tmp_path_factory):
    root = tmp_path_factory.mktemp("analysis")
    raw = fixture_sources(root / "raw")
    config = AnalysisConfig(
        seeds=(17, 29),
        candidates=(2, 3, 4),
        n_init=2,
        block_size=4,
        fit_max=200,
        metric_max=80,
        trees=12,
    )
    metadata = run_analysis(raw, root / "ml", config)
    return root, raw, config, metadata


def test_feature_table_is_exact_and_deterministic(completed):
    root, raw, _, meta = completed
    first = pd.read_parquet(root / "ml/tier_a_native_al_fe_mg_si.parquet")
    second, manifest, _ = build_tier_a(raw, root / "repeat")
    pd.testing.assert_frame_equal(first, second)
    assert len(first) == 509
    assert manifest == meta["feature_manifest"]
    assert first[FEATURES].notna().all().all() and (first[FEATURES] != 0).all().all()
    assert int(first.product_boundary.sum()) == 1
    with rasterio.open(raw / "ch2_cla_l2_map_al_v1.tif") as source:
        row = first.iloc[100]
        assert source.read(1)[int(row.row), int(row.column)] == row.al_wt_pct


def test_mismatched_grid_rejected(tmp_path):
    with pytest.raises(ValueError, match="identical native grid"):
        build_tier_a(fixture_sources(tmp_path / "raw", shifted=True), tmp_path / "ml")


def test_missing_source_rejected(tmp_path):
    raw = fixture_sources(tmp_path / "raw")
    (raw / "ch2_cla_l2_map_si_v1.tif").unlink()
    with pytest.raises(ValueError, match="Missing validated"):
        build_tier_a(raw, tmp_path / "ml")


def test_spatial_sampling_is_balanced_and_seeded():
    blocks = np.array([0] * 100 + [1] * 10 + [2] * 8)
    a = spatial_sample(blocks, 12, 17)
    assert np.array_equal(a, spatial_sample(blocks, 12, 17))
    assert not np.array_equal(a, spatial_sample(blocks, 12, 29))
    assert np.bincount(blocks[a]).tolist() == [4, 4, 4]


def test_preprocessing_pca_clustering_and_forest_repeat(completed):
    root, raw, config, meta = completed
    frame, _, _ = build_tier_a(raw, root / "repeat")
    first, a = analyze(frame, config)
    second, b = analyze(frame, config)
    pd.testing.assert_frame_equal(first, second)
    assert a == b
    assert a["preprocessing"]["clipping"] is False
    assert a["preprocessing"]["sum_normalization"] is False
    assert abs(sum(a["pca"]["explained_variance_ratio"]) - 1) < 1e-12
    assert len(a["pca"]["sample"]) <= config.metric_max
    assert not set(a["spatial"]["fit_blocks"]) & set(a["spatial"]["evaluation_blocks"])
    assert [c["k"] for c in a["candidates"]] == [2, 3, 4]
    assert all(len(c["pairwise_ari"]) == 1 for c in a["candidates"])
    assert a["selected_k"] == meta["selected_k"]
    assert not first.loc[first.product_boundary, "flagged"].any()
    assert np.isfinite(first.anomaly_score).all()


def test_selection_rule_excludes_tiny_unstable_clusters():
    common = {
        "silhouette": 0.6,
        "davies_bouldin": 0.4,
        "balance": 0.8,
        "min_fraction": 0.1,
        "stability_mean_ari": 0.95,
    }
    candidates = [
        {**common, "k": 2},
        {**common, "k": 3, "silhouette": 0.99, "min_fraction": 0.0001},
        {**common, "k": 4, "silhouette": 0.99, "stability_mean_ari": 0.1},
    ]
    assert select_candidate(candidates)["k"] == 2


def test_zero_mad_and_nonfinite_safeguards(completed):
    scores, meta = robust_scores(np.array([[1.0, 1.0], [1.0, 1.0], [1.0, 2.0]]))
    assert np.isfinite(scores).all() and scores[-1, 1] > 0
    assert meta["mad"] == [0, 0]
    root, _, config, _ = completed
    frame = pd.read_parquet(root / "ml/tier_a_native_al_fe_mg_si.parquet")
    frame.loc[0, FEATURES[0]] = np.nan
    with pytest.raises(ValueError, match="finite"):
        analyze(frame, config)


def test_assignment_rasters_and_transparency(completed):
    root, raw, _, meta = completed
    from PIL import Image

    with rasterio.open(raw / "ch2_cla_l2_map_al_v1.tif") as source:
        for filename in ("clusters.tif", "anomalies.tif"):
            with rasterio.open(root / "ml" / meta["run_id"] / filename) as artifact:
                assert artifact.transform == source.transform
                assert artifact.shape == source.shape
                assert artifact.read(1, masked=True).mask.sum() == 3
        overlay = np.array(Image.open(root / "ml" / meta["run_id"] / "clusters.png"))
        assert overlay[0, :3, 3].tolist() == [0, 0, 0]


def test_registry_api_sampling_and_artifact_guards(completed, monkeypatch):
    root, _, _, meta = completed
    monkeypatch.setenv("DATA_PROCESSED_DIR", str(root / "processed"))
    # Use the generated root without altering repository paths or source artifacts.
    monkeypatch.setattr(Settings, "analysis_dir", property(lambda _: root / "ml"))
    engine = create_app_engine(f"sqlite:///{root / 'registry.db'}")
    initialize_database(engine)
    with create_session_factory(engine)() as db:
        first = register_run(db, meta)
        created = first.created_at
        register_run(db, meta)
        assert db.scalar(select(func.count()).select_from(AnalysisRunModel)) == 1
        assert db.get(AnalysisRunModel, meta["run_id"]).created_at == created
        app = create_app()
        app.dependency_overrides[get_db] = lambda: db
        with TestClient(app) as client:
            base = f"/api/v1/analysis/runs/{meta['run_id']}"
            for path in (
                "/api/v1/analysis/summary",
                "/api/v1/analysis/runs",
                base,
                base + "/clusters",
                base + "/anomalies?limit=5",
                base + "/cluster-image",
                base + "/anomaly-image",
            ):
                assert client.get(path).status_code == 200, path
            frame = pd.read_parquet(root / "ml/tier_a_native_al_fe_mg_si.parquet")
            pixel = frame.iloc[100]
            sample = client.get(
                base + "/sample", params={"latitude": pixel.latitude, "longitude": pixel.longitude}
            ).json()
            assert sample["status"] == "valid"
            assert sample["values"] == {f: float(pixel[f]) for f in FEATURES}
            assert sample["cluster_id"] >= 1 and sample["run_id"] == meta["run_id"]
            assert client.get(base + "/sample?latitude=90&longitude=-180").json()["values"] is None
            assert client.get(base + "/sample?latitude=91&longitude=0").status_code == 422
            assert client.get(base + "/anomalies?limit=201").status_code == 422
            assert client.get("/api/v1/analysis/runs/invalid").status_code == 404
            service = AnalysisService(db, root / "ml")
            with pytest.raises(HTTPException):
                service.artifact(meta["run_id"], "../../.env")
            row = db.get(AnalysisRunModel, meta["run_id"])
            altered = json.loads(row.metadata_json)
            altered["artifacts"].append({"relative_path": "../../.env", "sha256": "x"})
            row.metadata_json = json.dumps(altered)
            db.commit()
            with pytest.raises(HTTPException) as unsafe:
                service.artifact(meta["run_id"], "../../.env")
            assert unsafe.value.status_code == 400
            row.metadata_json = json.dumps(meta)
            db.commit()
            artifact = root / "ml" / meta["run_id"] / "clusters.png"
            original = artifact.read_bytes()
            artifact.write_bytes(b"corrupt")
            assert client.get(base + "/cluster-image").status_code == 409
            artifact.unlink()
            assert client.get(base + "/cluster-image").status_code == 404
            artifact.write_bytes(original)
        engine.dispose()


def test_existing_run_registration_validation_is_idempotent(completed):
    root, _, _, metadata = completed
    loaded = load_and_validate_run_metadata(metadata["run_id"], root / "ml")
    assert loaded["run_id"] == metadata["run_id"]
    engine = create_app_engine(f"sqlite:///{root / 'registration.db'}")
    initialize_database(engine)
    with create_session_factory(engine)() as db:
        first = register_run(db, loaded)
        second = register_run(db, loaded)
        assert first.id == second.id == metadata["run_id"]
        assert db.scalar(select(func.count()).select_from(AnalysisRunModel)) == 1
        conflict = {**loaded, "selected_k": loaded["selected_k"] + 1}
        with pytest.raises(ValueError, match="cannot be replaced"):
            register_run(db, conflict)


def test_existing_run_registration_rejects_corrupt_artifact(completed):
    root, _, _, metadata = completed
    artifact = root / "ml" / metadata["run_id"] / "clusters.png"
    original = artifact.read_bytes()
    artifact.write_bytes(b"corrupt")
    try:
        with pytest.raises(ValueError, match="checksum mismatch"):
            load_and_validate_run_metadata(metadata["run_id"], root / "ml")
    finally:
        artifact.write_bytes(original)


@pytest.mark.parametrize(
    "change", [{"block_size": 0}, {"seeds": (1,)}, {"threshold_percentile": 100}, {"metric_max": 5}]
)
def test_invalid_config_rejected(change):
    with pytest.raises(ValueError):
        AnalysisConfig(**change).validate()
