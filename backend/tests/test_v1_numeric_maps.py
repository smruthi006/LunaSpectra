"""Phase 3D tests for PRADAN CLASS L2 V1 numeric abundance ingestion, APIs, and separation."""

from __future__ import annotations

import hashlib
from pathlib import Path

import numpy as np
import pytest
import rasterio
from app.adapters.pradan_maps import PradanMapAdapter
from app.core.config import Settings
from app.db.initialize import initialize_database
from app.db.models import RasterProductModel
from app.db.session import create_app_engine, create_session_factory, get_db
from app.main import create_app
from fastapi.testclient import TestClient
from rasterio.transform import from_bounds
from scripts.process_pradan_maps import process_pradan_maps
from scripts.seed_pradan_maps import seed_pradan_from_processed
from sqlalchemy import text, update
from tests.test_pradan_maps import (
    _write_pds4_xml,
    _write_ratio_fixture_tif,
    _write_rgba_fixture_tif,
)


def _write_v1_numeric_tif(
    path: Path,
    *,
    values: dict[tuple[int, int], float],
    width: int = 8,
    height: int = 4,
    nodata: float = 0.0,
    scale: float = 1.0,
    offset: float = 0.0,
    bounds: tuple[float, float, float, float] = (-180.0, -88.0, 180.0, 88.0),
) -> None:
    arr = np.full((height, width), nodata, dtype=np.float32)
    for (r, c), v in values.items():
        arr[r, c] = np.float32(v)
    transform = from_bounds(*bounds, width, height)
    with rasterio.open(
        path,
        "w",
        driver="GTiff",
        height=height,
        width=width,
        count=1,
        dtype="float32",
        crs="EPSG:4326",
        transform=transform,
        nodata=nodata,
    ) as dst:
        dst.write(arr, 1)
        dst.scales = (scale,)
        dst.offsets = (offset,)


def _build_full_dual_fixture(raw_root: Path) -> tuple[Path, Path]:
    """Create deterministic fixture tree with all 12 products (5 V1, 5 V2, 2 L1.5)."""
    derived_dir = raw_root / "pradan_class" / "derived_maps"
    v1_dir = raw_root / "pradan_class" / "derived_maps_v1_numeric_candidate"
    derived_dir.mkdir(parents=True, exist_ok=True)
    v1_dir.mkdir(parents=True, exist_ok=True)

    # 2 L1.5 combined ratio maps
    for ratio_sym, stem in [
        ("Al/Si", "ch2_cla_l1-5_map_al-si_combined_v1"),
        ("Mg/Al", "ch2_cla_l1-5_map_mg-al_combined_v1"),
    ]:
        tif = derived_dir / f"{stem}.tif"
        _write_ratio_fixture_tif(tif)
        _write_pds4_xml(
            derived_dir / f"{stem}.xml",
            logical_id=f"urn:isro:test:{stem}",
            tif_name=tif.name,
            tif_size=tif.stat().st_size,
            tif_md5=hashlib.md5(tif.read_bytes()).hexdigest(),
            comment=f"{ratio_sym} line intensity ratio derived from CLASS",
            start_time="2019-11-20T00:00:00.000Z",
            stop_time="2024-07-07T23:59:59.999Z",
        )

    # 5 L2 V2 RGBA display overlays
    elem_names = {
        "al": "Aluminium",
        "fe": "Iron",
        "mg": "Magnesium",
        "na": "Sodium",
        "si": "Silicon",
    }
    for code, label in elem_names.items():
        stem = f"ch2_cla_l2_map_{code}_v2"
        tif = derived_dir / f"{stem}.tif"
        _write_rgba_fixture_tif(tif)
        _write_pds4_xml(
            derived_dir / f"{stem}.xml",
            logical_id=f"urn:isro:test:{stem}",
            tif_name=tif.name,
            tif_size=tif.stat().st_size,
            tif_md5=hashlib.md5(tif.read_bytes()).hexdigest(),
            comment=f"This file contains {label} wt% derived from CLASS X-ray spectra",
            start_time="2021-04-01T00:00:00.000Z",
            stop_time="2023-05-31T23:59:59.999Z",
        )

    # 4 aligned V1 numeric products (Al, Fe, Mg, Si) on [-180, -88, 180, 88]
    # Note: Al has boundary 20.0 at (0, 2); Fe has boundary 1.0 at (0, 2) and 20.0 at (1, 1)
    v1_specs = {
        "al": {(0, 1): 8.768, (0, 2): 20.0, (1, 1): 14.07, (2, 4): 6.5},
        "fe": {(0, 1): 19.9391, (0, 2): 1.0, (1, 1): 20.0, (2, 4): 7.6},
        "mg": {(0, 1): 6.5088, (0, 2): 4.5, (1, 1): 3.2, (2, 4): 5.1},
        "si": {(0, 1): 17.2876, (0, 2): 18.4, (1, 1): 16.9, (2, 4): 21.3},
    }
    for code, vals in v1_specs.items():
        stem = f"ch2_cla_l2_map_{code}_v1"
        tif = v1_dir / f"{stem}.tif"
        _write_v1_numeric_tif(tif, values=vals, bounds=(-180.0, -88.0, 180.0, 88.0))
        _write_pds4_xml(
            v1_dir / f"{stem}.xml",
            logical_id=f"urn:isro:test:{stem}",
            tif_name=tif.name,
            tif_size=tif.stat().st_size,
            tif_md5=hashlib.md5(tif.read_bytes()).hexdigest(),
            comment=f"This file contains {elem_names[code]} wt% derived from CLASS",
            start_time="2021-04-01T00:00:00.000Z",
            stop_time="2022-08-31T23:59:59.999Z",
        )

    # Na V1 on shifted affine grid & shorter observation window; absent at (2, 4) -> nodata 0.0
    na_stem = "ch2_cla_l2_map_na_v1"
    na_tif = v1_dir / f"{na_stem}.tif"
    _write_v1_numeric_tif(
        na_tif,
        values={(0, 0): 0.3455, (1, 1): 0.55},
        bounds=(-160.0, -80.0, 180.0, 88.0),
    )
    _write_pds4_xml(
        v1_dir / f"{na_stem}.xml",
        logical_id=f"urn:isro:test:{na_stem}",
        tif_name=na_tif.name,
        tif_size=na_tif.stat().st_size,
        tif_md5=hashlib.md5(na_tif.read_bytes()).hexdigest(),
        comment="This file contains Sodium wt% derived from CLASS",
        start_time="2021-04-01T00:00:00.000Z",
        stop_time="2022-05-31T23:59:59.999Z",
    )

    return derived_dir, v1_dir


def test_v1_discovery_classification_and_separation(tmp_path: Path) -> None:
    raw_root = tmp_path / "raw"
    derived_dir, v1_dir = _build_full_dual_fixture(raw_root)

    report = PradanMapAdapter([derived_dir, v1_dir]).inspect_all()
    assert report["tif_count"] == 12
    assert report["xml_count"] == 12
    assert len(report["products"]) == 12

    by_id = {p["product_id"]: p for p in report["products"]}

    # V1 numeric products remain active and numeric alongside V2 RGBA display overlays
    al_v1 = by_id["ch2_cla_l2_map_al_v1"]
    al_v2 = by_id["ch2_cla_l2_map_al_v2"]
    na_v1 = by_id["ch2_cla_l2_map_na_v1"]

    assert al_v1["validation_status"] == "valid_with_warnings"
    assert al_v1["numeric_values_available"] is True
    assert al_v1["representation_kind"] == "numeric_scalar_wt_pct"
    assert al_v1["scientific_role"] == "Numeric abundance — V1"
    assert al_v1["unit"] == "wt%"
    assert al_v1["requires_resampling_for_joint_analysis"] is False

    assert al_v2["validation_status"] == "valid_with_warnings"
    assert al_v2["numeric_values_available"] is False
    assert al_v2["representation_kind"] == "rgba_display_only"
    assert al_v2["scientific_role"] == "Latest visual map — V2"

    # Na V1 has distinct grid_id and requires resampling for 5-element ML
    assert na_v1["grid_id"] != al_v1["grid_id"]
    assert na_v1["requires_resampling_for_joint_analysis"] is True
    assert any("POSSIBLE_UPPER_SATURATION" in w for w in al_v1["validation_warnings"])
    assert any(
        "POSSIBLE_RANGE_CLAMPING" in w for w in by_id["ch2_cla_l2_map_fe_v1"]["validation_warnings"]
    )


def test_v1_processing_seeding_and_api_endpoints(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    raw_root = tmp_path / "raw"
    proc_root = tmp_path / "processed"
    maps_proc = proc_root / "pradan_class" / "maps"
    derived_dir, v1_dir = _build_full_dual_fixture(raw_root)

    cat1 = process_pradan_maps([derived_dir, v1_dir], maps_proc)
    cat2 = process_pradan_maps([derived_dir, v1_dir], maps_proc)
    assert cat1["active_layer_count"] == 12
    assert cat1["processing_manifest_sha256"] == cat2["processing_manifest_sha256"]
    assert (maps_proc / "processing_manifest.json").is_file()
    assert not (maps_proc / "ml_pixel_sample.parquet").exists()

    # Al V1 numeric PNG overlay SHA is deterministic
    al_cat1 = next(
        layer for layer in cat1["layers"] if layer["product_id"] == "ch2_cla_l2_map_al_v1"
    )
    al_cat2 = next(
        layer for layer in cat2["layers"] if layer["product_id"] == "ch2_cla_l2_map_al_v1"
    )
    assert al_cat1["overlay_checksum_sha256"] == al_cat2["overlay_checksum_sha256"]

    # Seed SQLite idempotently with 12 products & 60 artifacts
    db_path = tmp_path / "test_v1.db"
    engine = create_app_engine(f"sqlite:///{db_path.as_posix()}")
    initialize_database(engine)
    c1 = seed_pradan_from_processed(maps_proc, engine=engine)
    c2 = seed_pradan_from_processed(maps_proc, engine=engine)
    assert c1 == c2 == {"raster_datasets": 1, "raster_products": 12, "raster_artifacts": 60}
    with engine.connect() as conn:
        assert conn.scalar(text("SELECT count(*) FROM raster_products")) == 12
        assert conn.scalar(text("SELECT count(*) FROM raster_artifacts")) == 60

    test_settings = Settings(
        database_url=f"sqlite:///{db_path.as_posix()}",
        data_raw_dir=raw_root,
        data_processed_dir=proc_root,
    )
    monkeypatch.setattr("app.services.map_service.get_settings", lambda: test_settings)
    monkeypatch.setattr("app.services.dataset_service.get_settings", lambda: test_settings)
    monkeypatch.setattr("app.main.get_settings", lambda: test_settings)

    session_factory = create_session_factory(engine)
    app = create_app()

    def override_db():
        with session_factory() as db:
            yield db

    app.dependency_overrides[get_db] = override_db
    client = TestClient(app)

    # 1. Summary & availability expose 12 active layers & 5/5/2 breakdown
    summary = client.get("/api/v1/maps/summary").json()
    assert summary["active_layer_count"] == 12
    assert summary["numeric_v1_layer_count"] == 5
    assert summary["visual_v2_layer_count"] == 5
    assert summary["numeric_ratio_layer_count"] == 2
    assert summary["numeric_abundance_layers_available"] is True
    assert summary["numeric_elements_available"] == ["Al", "Fe", "Mg", "Na", "Si"]
    assert summary["ml_sample_ready"] is True
    assert summary["ml_executed"] is False
    assert summary["ml_readiness_tiers"]["tier_a_native_4_element"]["joint_valid_pixels"] == 4

    avail = client.get("/api/v1/map/availability").json()
    assert avail["active_raster_layer_count"] == 12
    assert avail["numeric_abundance_layers_available"] is True
    assert avail["numeric_v1_layer_count"] == 5

    # 2. Numeric V1 legend has numeric ticks & saturation metadata
    legend = client.get("/api/v1/maps/ch2_cla_l2_map_al_v1/legend").json()
    assert legend["numeric_values_available"] is True
    assert legend["unit"] == "wt%"
    assert legend["colormap"] == "viridis"
    assert len(legend["ticks"]) == 5
    assert len(legend["tick_labels"]) == 5
    assert "20.0" in (legend["saturation_warning"] or "")

    # 3. Sample V1 valid pixel & boundary warnings
    # cell (r=0, c=1) for [-180, -88, 180, 88], 8x4 -> lon=-112.5, lat=66.0
    s_al = client.get(
        "/api/v1/maps/ch2_cla_l2_map_al_v1/sample",
        params={"latitude": 66.0, "longitude": -112.5},
    ).json()
    assert s_al["status"] == "valid"
    assert s_al["unit"] == "wt%"
    assert pytest.approx(s_al["value"], rel=1e-4) == 8.768
    assert s_al["uncertainty_available"] is False
    assert s_al["quality_flags_available"] is False
    assert s_al["boundary_warning"] is None

    # Cell (r=0, c=2) -> lon=-67.5, lat=66.0 -> Al=20.0 cap warning & Fe=1.0 floor warning
    s_al_cap = client.get(
        "/api/v1/maps/ch2_cla_l2_map_al_v1/sample",
        params={"latitude": 66.0, "longitude": -67.5},
    ).json()
    assert pytest.approx(s_al_cap["value"], rel=1e-4) == 20.0
    assert "20.0 wt%" in (s_al_cap["boundary_warning"] or "")

    s_fe_floor = client.get(
        "/api/v1/maps/ch2_cla_l2_map_fe_v1/sample",
        params={"latitude": 66.0, "longitude": -67.5},
    ).json()
    assert pytest.approx(s_fe_floor["value"], rel=1e-4) == 1.0
    assert "1.0 wt%" in (s_fe_floor["boundary_warning"] or "")

    # Check Fe upper cap at (r=1, c=1) -> lon=-112.5, lat=22.0 -> Fe=20.0
    s_fe_cap = client.get(
        "/api/v1/maps/ch2_cla_l2_map_fe_v1/sample",
        params={"latitude": 22.0, "longitude": -112.5},
    ).json()
    assert pytest.approx(s_fe_cap["value"], rel=1e-4) == 20.0
    assert "20.0 wt%" in (s_fe_cap["boundary_warning"] or "")

    # Confirm V2 L2 remains display-only RGBA and withholds scalar values
    s_v2 = client.get(
        "/api/v1/maps/ch2_cla_l2_map_al_v2/sample",
        params={"latitude": 66.0, "longitude": -112.5},
    ).json()
    assert s_v2["status"] == "display_only_rgba"
    assert s_v2["value"] is None
    assert s_v2["numeric_values_available"] is False

    # Nodata cell returns null (never 0)
    s_nodata = client.get(
        "/api/v1/maps/ch2_cla_l2_map_al_v1/sample",
        params={"latitude": -66.0, "longitude": 157.5},
    ).json()
    assert s_nodata["status"] == "nodata"
    assert s_nodata["value"] is None

    # 4. Multi-element endpoint is registered BEFORE {map_id} and uses Na native grid
    # Na bounds=(-160,-80,180,88) -> dx=42.5, col 0 is [-160,-117.5], dy=42, row 0 is [46,88].
    # At (lat=66.0, lon=-120.0): Al/Fe/Mg/Si col=1 ([-135,-90]), while Na col=0 ([-160,-117.5]).
    me = client.get(
        "/api/v1/maps/sample-elements",
        params={"latitude": 66.0, "longitude": -120.0, "version": "v1"},
    )
    assert me.status_code == 200
    me_body = me.json()
    assert me_body["all_elements_available"] is True
    by_elem = {item["element"]: item for item in me_body["elements"]}
    assert by_elem["Al"]["pixel"] == {"col": 1, "row": 0}
    assert by_elem["Na"]["pixel"] == {"col": 0, "row": 0}
    assert pytest.approx(by_elem["Na"]["value"], rel=1e-4) == 0.3455
    assert pytest.approx(by_elem["Al"]["value"], rel=1e-4) == 8.768

    # Missing Na at (lat=-22.0, lon=22.0): Al/Fe/Mg/Si cell (r=2, c=4) is valid, Na is nodata
    me_no_na = client.get(
        "/api/v1/maps/sample-elements",
        params={"latitude": -22.0, "longitude": 22.0, "version": "v1"},
    ).json()
    assert me_no_na["all_elements_available"] is False
    assert me_no_na["missing_elements"] == ["Na"]
    assert set(me_no_na["available_elements"]) == {"Al", "Fe", "Mg", "Si"}

    # Path traversal remains blocked cleanly
    bad_id = client.get("/api/v1/maps/..%2Fsecret/sample", params={"latitude": 0, "longitude": 0})
    assert bad_id.status_code in (400, 404, 422)

    # Absent/inactive products must not make a partial profile look complete.
    with session_factory() as db:
        db.execute(
            update(RasterProductModel)
            .where(RasterProductModel.product_id == "ch2_cla_l2_map_na_v1")
            .values(validation_status="unsupported")
        )
        db.commit()
    partial = client.get(
        "/api/v1/maps/sample-elements", params={"latitude": 66.0, "longitude": -120.0}
    ).json()
    assert partial["all_elements_available"] is False
    assert partial["missing_elements"] == ["Na"]
    empty_version = client.get(
        "/api/v1/maps/sample-elements",
        params={"latitude": 66.0, "longitude": -120.0, "version": "v9"},
    ).json()
    assert empty_version["all_elements_available"] is False
    assert empty_version["missing_elements"] == ["Al", "Fe", "Mg", "Na", "Si"]


def test_grid_identity_preserves_sub_rounding_shifts(tmp_path: Path) -> None:
    raw_root = tmp_path / "raw"
    derived_dir, v1_dir = _build_full_dual_fixture(raw_root)
    # A tiny shift must not be declared identical just because the label rounds to 3 decimals.
    tif = v1_dir / "ch2_cla_l2_map_mg_v1.tif"
    old_md5 = hashlib.md5(tif.read_bytes()).hexdigest()
    old_size = tif.stat().st_size
    with rasterio.open(tif, "r+") as src:
        src.transform = src.transform @ rasterio.Affine.translation(0.000001, 0)
    xml = tif.with_suffix(".xml")
    xml.write_text(
        xml.read_text().replace(old_md5, hashlib.md5(tif.read_bytes()).hexdigest())
        .replace(f">{old_size}</file_size>", f">{tif.stat().st_size}</file_size>")
    )
    report = PradanMapAdapter([derived_dir, v1_dir]).inspect_all()
    by_id = {p["product_id"]: p for p in report["products"]}
    assert by_id["ch2_cla_l2_map_mg_v1"]["validation_status"] == "valid_with_warnings"
    assert by_id["ch2_cla_l2_map_mg_v1"]["grid_id"] != by_id["ch2_cla_l2_map_al_v1"]["grid_id"]
    assert by_id["ch2_cla_l2_map_mg_v1"]["requires_resampling_for_joint_analysis"] is True
