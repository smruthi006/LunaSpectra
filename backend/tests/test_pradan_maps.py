"""Backend tests for PRADAN GeoTIFF/XML inspection, processing, DB seeding, and map APIs."""

from __future__ import annotations

import hashlib
from pathlib import Path

import numpy as np
import pytest
import rasterio
from app.adapters.pradan_maps import PradanMapAdapter, parse_pds4_label
from app.core.config import Settings
from app.db.initialize import initialize_database
from app.db.session import create_app_engine, create_session_factory, get_db
from app.main import create_app
from app.services.map_service import resolve_safe_under, validate_map_id_syntax
from fastapi.testclient import TestClient
from rasterio.enums import ColorInterp
from rasterio.transform import from_bounds
from scripts.inspect_pradan_maps import inspect_pradan_maps
from scripts.process_pradan_maps import process_pradan_maps
from scripts.seed_pradan_maps import seed_pradan_from_processed


def _write_pds4_xml(
    xml_path: Path,
    *,
    logical_id: str,
    tif_name: str,
    tif_size: int,
    tif_md5: str,
    comment: str,
    start_time: str = "2021-04-01T00:00:00.000Z",
    stop_time: str = "2023-05-31T23:59:59.999Z",
    lines: int = 1000,
    samples: int = 2000,
    data_type: str = "SignedLSB2",
    target: str = "Moon",
) -> None:
    xml_text = f"""<?xml version="1.0" encoding="UTF-8"?>
<Product_Observational xmlns="http://pds.nasa.gov/pds4/pds/v1" xmlns:isda="https://isda.issdc.gov.in/pds4/isda/v1">
  <Identification_Area>
    <logical_identifier>{logical_id}</logical_identifier>
    <version_id>1.0</version_id>
    <title>CHANDRAYAAN-2 Orbiter CLASS Experiment</title>
    <information_model_version>1.11.0.0</information_model_version>
    <product_class>Product_Observational</product_class>
  </Identification_Area>
  <Observation_Area>
    <Time_Coordinates>
      <start_date_time>{start_time}</start_date_time>
      <stop_date_time>{stop_time}</stop_date_time>
    </Time_Coordinates>
    <Primary_Result_Summary>
      <purpose>Science</purpose>
      <processing_level>Derived</processing_level>
    </Primary_Result_Summary>
    <Target_Identification>
      <name>{target}</name>
      <type>Satellite</type>
    </Target_Identification>
  </Observation_Area>
  <File_Area_Observational>
    <File>
      <file_name>{tif_name}</file_name>
      <creation_date_time>2024-07-25T17:21:00</creation_date_time>
      <file_size unit="byte">{tif_size}</file_size>
      <md5_checksum>{tif_md5}</md5_checksum>
      <comment>{comment}</comment>
    </File>
    <Array_2D_Image>
      <offset unit="byte">0</offset>
      <axes>2</axes>
      <axis_index_order>Last Index Fastest</axis_index_order>
      <Element_Array>
        <data_type>{data_type}</data_type>
      </Element_Array>
      <Axis_Array>
        <axis_name>Line</axis_name>
        <elements>{lines}</elements>
        <sequence_number>1</sequence_number>
      </Axis_Array>
      <Axis_Array>
        <axis_name>Sample</axis_name>
        <elements>{samples}</elements>
        <sequence_number>2</sequence_number>
      </Axis_Array>
    </Array_2D_Image>
  </File_Area_Observational>
</Product_Observational>
"""
    xml_path.write_text(xml_text, encoding="utf-8")


def _write_ratio_fixture_tif(
    path: Path,
    *,
    width: int = 8,
    height: int = 4,
    nodata: float = 9999.0,
    scale: float = 1.0,
    offset: float = 0.0,
    crs: str = "EPSG:4326",
    bounds: tuple[float, float, float, float] = (-180.0, -90.0, 180.0, 90.0),
) -> None:
    b1 = np.full((height, width), nodata, dtype=np.float32)
    b2 = np.full((height, width), nodata, dtype=np.float32)
    b1[0, 0] = 1.25
    b1[1, 3] = 2.50
    b1[2, 5] = 0.75
    b2[0, 0] = 0.04
    b2[1, 3] = 0.08
    b2[2, 5] = 0.03
    transform = from_bounds(*bounds, width, height)
    with rasterio.open(
        path,
        "w",
        driver="GTiff",
        height=height,
        width=width,
        count=2,
        dtype="float32",
        crs=crs,
        transform=transform,
        nodata=nodata,
    ) as dst:
        dst.write(b1, 1)
        dst.write(b2, 2)
        dst.scales = (scale, 1.0)
        dst.offsets = (offset, 0.0)


def _write_rgba_fixture_tif(
    path: Path,
    *,
    width: int = 8,
    height: int = 4,
    bounds: tuple[float, float, float, float] = (-180.0, -88.0, 180.0, 88.0),
) -> None:
    rgba = np.zeros((4, height, width), dtype=np.uint8)
    # Two valid pixels with distinct RGB and alpha=255; remaining alpha=0
    rgba[:, 0, 1] = [68, 1, 84, 255]
    rgba[:, 2, 4] = [246, 229, 32, 255]
    transform = from_bounds(*bounds, width, height)
    with rasterio.open(
        path,
        "w",
        driver="GTiff",
        height=height,
        width=width,
        count=4,
        dtype="uint8",
        crs="EPSG:4326",
        transform=transform,
    ) as dst:
        dst.colorinterp = [
            ColorInterp.red,
            ColorInterp.green,
            ColorInterp.blue,
            ColorInterp.alpha,
        ]
        dst.write(rgba)


def _build_pradan_fixture_dir(raw_dir: Path) -> None:
    raw_dir.mkdir(parents=True, exist_ok=True)

    ratio_tif = raw_dir / "ch2_cla_l1-5_map_al-si_combined_v1.tif"
    _write_ratio_fixture_tif(ratio_tif)
    _write_pds4_xml(
        raw_dir / "ch2_cla_l1-5_map_al-si_combined_v1.xml",
        logical_id="urn:isro:isda:ch2_cho:cla_derived:ch2_cla_l1-5_map_al-si_combined_v1",
        tif_name=ratio_tif.name,
        tif_size=ratio_tif.stat().st_size,
        tif_md5=hashlib.md5(ratio_tif.read_bytes()).hexdigest(),
        comment="Al/Si line intensity ratio derived from CLASS lunar X-ray spectra",
    )

    al_tif = raw_dir / "ch2_cla_l2_map_al_v2.tif"
    _write_rgba_fixture_tif(al_tif)
    _write_pds4_xml(
        raw_dir / "ch2_cla_l2_map_al_v2.xml",
        logical_id="urn:isro:isda:ch2_cho:cla_derived:ch2_cla_l2_map_al_v2",
        tif_name=al_tif.name,
        tif_size=al_tif.stat().st_size,
        tif_md5=hashlib.md5(al_tif.read_bytes()).hexdigest(),
        comment="Aluminium wt% derived from CLASS X-ray spectra (150 km x 12.5 km)",
    )


def test_pradan_validation_rejects_corrupt_and_missing_pairs(tmp_path: Path) -> None:
    raw_dir = tmp_path / "raw_bad"
    raw_dir.mkdir(parents=True)

    # 1. Missing XML
    orphan_tif = raw_dir / "ch2_cla_l2_map_fe_v2.tif"
    _write_rgba_fixture_tif(orphan_tif)

    # 2. Out-of-bounds latitude (> 90)
    bad_lat_tif = raw_dir / "ch2_cla_l2_map_mg_v2.tif"
    _write_rgba_fixture_tif(bad_lat_tif, bounds=(-180.0, -95.0, 180.0, 95.0))
    _write_pds4_xml(
        raw_dir / "ch2_cla_l2_map_mg_v2.xml",
        logical_id="urn:test:mg",
        tif_name=bad_lat_tif.name,
        tif_size=bad_lat_tif.stat().st_size,
        tif_md5=hashlib.md5(bad_lat_tif.read_bytes()).hexdigest(),
        comment="Magnesium wt%",
    )

    # 3. Earth projected CRS (EPSG:3857)
    proj_tif = raw_dir / "ch2_cla_l1-5_map_mg-al_combined_v1.tif"
    _write_ratio_fixture_tif(
        proj_tif,
        crs="EPSG:3857",
        bounds=(-1000.0, -50.0, 1000.0, 50.0),
    )
    _write_pds4_xml(
        raw_dir / "ch2_cla_l1-5_map_mg-al_combined_v1.xml",
        logical_id="urn:test:proj",
        tif_name=proj_tif.name,
        tif_size=proj_tif.stat().st_size,
        tif_md5=hashlib.md5(proj_tif.read_bytes()).hexdigest(),
        comment="Mg/Al line intensity ratio",
    )

    # 4. Bad MD5 mismatch
    bad_md5_tif = raw_dir / "ch2_cla_l2_map_si_v2.tif"
    _write_rgba_fixture_tif(bad_md5_tif)
    _write_pds4_xml(
        raw_dir / "ch2_cla_l2_map_si_v2.xml",
        logical_id="urn:test:si",
        tif_name=bad_md5_tif.name,
        tif_size=bad_md5_tif.stat().st_size,
        tif_md5="00000000000000000000000000000000",
        comment="Silicon wt%",
    )

    # 5. Missing TIFF
    _write_pds4_xml(
        raw_dir / "ch2_cla_l2_map_na_v2.xml",
        logical_id="urn:test:na",
        tif_name="ch2_cla_l2_map_na_v2.tif",
        tif_size=1234,
        tif_md5="abcd",
        comment="Sodium wt%",
    )

    report = PradanMapAdapter(raw_dir).inspect_all()
    by_id = {p["product_id"]: p for p in report["products"]}
    assert by_id["ch2_cla_l2_map_fe_v2"]["validation_status"] == "invalid"
    assert any("MISSING_XML" in e for e in by_id["ch2_cla_l2_map_fe_v2"]["validation_errors"])

    assert by_id["ch2_cla_l2_map_na_v2"]["validation_status"] == "invalid"
    assert any("MISSING_TIFF" in e for e in by_id["ch2_cla_l2_map_na_v2"]["validation_errors"])

    assert by_id["ch2_cla_l2_map_mg_v2"]["validation_status"] == "invalid"
    assert any(
        "INVALID_LUNAR_LATITUDE_BOUNDS" in e
        for e in by_id["ch2_cla_l2_map_mg_v2"]["validation_errors"]
    )

    assert by_id["ch2_cla_l1-5_map_mg-al_combined_v1"]["validation_status"] == "unsupported"
    assert any(
        "UNSUPPORTED_PROJECTED_CRS" in e
        for e in by_id["ch2_cla_l1-5_map_mg-al_combined_v1"]["validation_errors"]
    )

    assert by_id["ch2_cla_l2_map_si_v2"]["validation_status"] == "invalid"
    assert any("MD5_MISMATCH" in e for e in by_id["ch2_cla_l2_map_si_v2"]["validation_errors"])


def test_pradan_scale_offset_windowed_stats_and_idempotence(tmp_path: Path) -> None:
    raw_dir = tmp_path / "raw"
    interim_dir = tmp_path / "interim"
    processed_dir = tmp_path / "processed"
    raw_dir.mkdir(parents=True)

    ratio_tif = raw_dir / "ch2_cla_l1-5_map_al-si_combined_v1.tif"
    # scale=2.0, offset=0.5 -> valid values [1.25, 2.50, 0.75] become [3.0, 5.5, 2.0]
    _write_ratio_fixture_tif(ratio_tif, scale=2.0, offset=0.5)
    xml_path = raw_dir / "ch2_cla_l1-5_map_al-si_combined_v1.xml"
    _write_pds4_xml(
        xml_path,
        logical_id="urn:isro:test:al-si",
        tif_name=ratio_tif.name,
        tif_size=ratio_tif.stat().st_size,
        tif_md5=hashlib.md5(ratio_tif.read_bytes()).hexdigest(),
        comment="Al/Si line intensity ratio",
    )

    xml_meta = parse_pds4_label(xml_path)
    assert xml_meta["xml_namespace"] == "http://pds.nasa.gov/pds4/pds/v1"
    assert xml_meta["target_name"] == "Moon"

    insp = inspect_pradan_maps(raw_dir, interim_dir)
    prod = insp["products"][0]
    geo = prod["geotiff_metadata"]
    assert geo["valid_pixel_count"] == 3
    assert geo["nodata_pixel_count"] == 29
    assert pytest.approx(geo["valid_min"], rel=1e-5) == 2.0
    assert pytest.approx(geo["valid_max"], rel=1e-5) == 5.5
    assert pytest.approx(geo["valid_median"], rel=1e-5) == 3.0

    # Run processing twice and confirm deterministic artifact SHA-256 checksums
    cat1 = process_pradan_maps(raw_dir, processed_dir)
    cat2 = process_pradan_maps(raw_dir, processed_dir)
    assert (
        cat1["layers"][0]["overlay_checksum_sha256"] == cat2["layers"][0]["overlay_checksum_sha256"]
    )
    assert not (processed_dir / "ml_pixel_sample.parquet").exists()

    # Seed SQLite twice idempotently
    db_path = tmp_path / "test_pradan.db"
    engine = create_app_engine(f"sqlite:///{db_path.as_posix()}")
    c1 = seed_pradan_from_processed(processed_dir, engine=engine)
    c2 = seed_pradan_from_processed(processed_dir, engine=engine)
    assert c1 == c2 == {"raster_datasets": 1, "raster_products": 1, "raster_artifacts": 5}


def test_pradan_map_apis_and_security(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    raw_dir = tmp_path / "raw_root"
    maps_raw = raw_dir / "pradan_class" / "derived_maps"
    proc_root = tmp_path / "proc_root"
    maps_proc = proc_root / "pradan_class" / "maps"
    _build_pradan_fixture_dir(maps_raw)

    process_pradan_maps(maps_raw, maps_proc)
    db_path = tmp_path / "api_test.db"
    engine = create_app_engine(f"sqlite:///{db_path.as_posix()}")
    initialize_database(engine)
    seed_pradan_from_processed(maps_proc, engine=engine)

    test_settings = Settings(
        database_url=f"sqlite:///{db_path.as_posix()}",
        data_raw_dir=raw_dir,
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

    # 1. /maps & /maps/summary & /map/availability
    maps_resp = client.get("/api/v1/maps")
    assert maps_resp.status_code == 200
    assert maps_resp.json()["total_items"] == 2

    summary_resp = client.get("/api/v1/maps/summary")
    assert summary_resp.status_code == 200
    s_body = summary_resp.json()
    assert s_body["active_layer_count"] == 2
    assert s_body["elements_available"] == ["Al"]
    assert s_body["ratios_available"] == ["Al/Si"]
    assert s_body["ml_sample_ready"] is False

    avail_resp = client.get("/api/v1/map/availability")
    assert avail_resp.status_code == 200
    av = avail_resp.json()
    assert av["available"] is True
    assert av["raster_maps_available"] is True
    assert av["observation_points_available"] is False
    assert av["active_raster_layer_count"] == 2

    # 2. Detail, legend, PNG overlay + ETag/304
    detail_resp = client.get("/api/v1/maps/ch2_cla_l1-5_map_al-si_combined_v1")
    assert detail_resp.status_code == 200
    assert detail_resp.json()["numeric_values_available"] is True

    legend_resp = client.get("/api/v1/maps/ch2_cla_l1-5_map_al-si_combined_v1/legend")
    assert legend_resp.status_code == 200
    assert legend_resp.json()["is_ratio"] is True

    img_resp = client.get("/api/v1/maps/ch2_cla_l1-5_map_al-si_combined_v1/image")
    assert img_resp.status_code == 200
    assert img_resp.headers["content-type"] == "image/png"
    etag = img_resp.headers["etag"]
    cached_resp = client.get(
        "/api/v1/maps/ch2_cla_l1-5_map_al-si_combined_v1/image",
        headers={"If-None-Match": etag},
    )
    assert cached_resp.status_code == 304

    # 3. Pixel sampling: valid float32 pixel (col=0, row=0 -> lon=-157.5, lat=67.5)
    sample_valid = client.get(
        "/api/v1/maps/ch2_cla_l1-5_map_al-si_combined_v1/sample",
        params={"latitude": 67.5, "longitude": -157.5},
    )
    assert sample_valid.status_code == 200
    sv = sample_valid.json()
    assert sv["valid"] is True
    assert sv["status"] == "valid"
    assert pytest.approx(sv["value"], rel=1e-5) == 1.25
    assert pytest.approx(sv["auxiliary_band_value"], rel=1e-5) == 0.04

    # 4. Nodata sampling (col=7, row=3 -> value must be None, NOT 0)
    sample_nodata = client.get(
        "/api/v1/maps/ch2_cla_l1-5_map_al-si_combined_v1/sample",
        params={"latitude": -67.5, "longitude": 157.5},
    )
    assert sample_nodata.status_code == 200
    assert sample_nodata.json()["status"] == "nodata"
    assert sample_nodata.json()["value"] is None

    # 5. Outside-bounds sampling on L2 map (bounds south=-88, lat=-89 -> outside_coverage)
    sample_outside = client.get(
        "/api/v1/maps/ch2_cla_l2_map_al_v2/sample",
        params={"latitude": -89.0, "longitude": 0.0},
    )
    assert sample_outside.status_code == 200
    assert sample_outside.json()["status"] == "outside_coverage"
    assert sample_outside.json()["in_coverage"] is False

    # 6. RGBA display-only pixel (col=1, row=0 -> lon=-112.5, lat=66.0; value=None)
    sample_rgba = client.get(
        "/api/v1/maps/ch2_cla_l2_map_al_v2/sample",
        params={"latitude": 66.0, "longitude": -112.5},
    )
    assert sample_rgba.status_code == 200
    assert sample_rgba.json()["status"] == "display_only_rgba"
    assert sample_rgba.json()["value"] is None
    assert sample_rgba.json()["raw_rgba"] == [68, 1, 84, 255]

    # 7. sample-all across non-identical grids
    all_resp = client.get("/api/v1/maps/sample-all", params={"latitude": 67.5, "longitude": -157.5})
    assert all_resp.status_code == 200
    assert all_resp.json()["active_layer_count"] == 2

    # 8. Path traversal security & missing map handling
    with pytest.raises(ValueError):
        validate_map_id_syntax("../secret")
    with pytest.raises(PermissionError):
        resolve_safe_under(maps_proc, "../secret.png")

    bad_id = client.get("/api/v1/maps/..%2Fsecret/sample", params={"latitude": 0, "longitude": 0})
    assert bad_id.status_code in (400, 404, 422)

    # 9. Missing local raw file degrades sample cleanly to 404 while /health remains 200 OK
    (maps_raw / "ch2_cla_l2_map_al_v2.tif").unlink()
    missing_raw = client.get(
        "/api/v1/maps/ch2_cla_l2_map_al_v2/sample", params={"latitude": 0, "longitude": 0}
    )
    assert missing_raw.status_code == 404
    assert missing_raw.json()["error"]["code"] == "SOURCE_RASTER_UNAVAILABLE"
    assert client.get("/api/v1/health").status_code == 200
