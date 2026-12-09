"""Idempotently seed PRADAN CLASS raster metadata and artifact records into SQLite.

Usage (from repository root):
    python backend/scripts/seed_pradan_maps.py
"""

from __future__ import annotations

import argparse
import math
import sys
from pathlib import Path
from typing import Any

import pandas as pd
from sqlalchemy.engine import Engine

REPO_ROOT = Path(__file__).resolve().parents[2]
BACKEND_DIR = REPO_ROOT / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import get_settings  # noqa: E402
from app.core.logging import configure_logging  # noqa: E402
from app.db.initialize import initialize_database  # noqa: E402
from app.db.models import (  # noqa: E402
    RasterArtifactModel,
    RasterDatasetModel,
    RasterProductModel,
)
from app.db.session import create_app_engine, create_session_factory  # noqa: E402


def _clean(val: Any) -> Any:
    if val is None:
        return None
    if isinstance(val, float) and math.isnan(val):
        return None
    if pd.isna(val):
        return None
    return val


def seed_pradan_from_processed(processed_dir: Path, engine: Engine | None = None) -> dict[str, int]:
    """Load processed PRADAN raster Parquet tables idempotently via session.merge."""
    required = [
        "raster_datasets.parquet",
        "raster_products.parquet",
        "raster_artifacts.parquet",
    ]
    for name in required:
        if not (processed_dir / name).is_file():
            raise FileNotFoundError(
                f"Missing processed PRADAN Parquet table '{name}' in {processed_dir}. "
                "Run process_pradan_maps.py first."
            )

    target_engine = engine or create_app_engine()
    initialize_database(target_engine)
    session_factory = create_session_factory(target_engine)

    ds_df = pd.read_parquet(processed_dir / "raster_datasets.parquet")
    prod_df = pd.read_parquet(processed_dir / "raster_products.parquet")
    art_df = pd.read_parquet(processed_dir / "raster_artifacts.parquet")

    with session_factory() as db:
        for row in ds_df.to_dict(orient="records"):
            db.merge(
                RasterDatasetModel(
                    id=str(row["id"]),
                    name=str(row["name"]),
                    mission=str(row["mission"]),
                    instrument=str(row["instrument"]),
                    source_archive=str(row["source_archive"]),
                    acknowledgement=str(row["acknowledgement"]),
                    data_origin=str(row["data_origin"]),
                    created_at=str(row["created_at"]),
                )
            )

        for row in prod_df.to_dict(orient="records"):
            nodata_raw = _clean(row.get("nodata_value"))
            vmin = _clean(row.get("valid_min"))
            vmax = _clean(row.get("valid_max"))
            vmean = _clean(row.get("valid_mean"))
            vmed = _clean(row.get("valid_median"))
            vstd = _clean(row.get("valid_stddev"))
            dmin = _clean(row.get("display_min"))
            dmax = _clean(row.get("display_max"))
            db.merge(
                RasterProductModel(
                    id=str(row["id"]),
                    raster_dataset_id=str(row["raster_dataset_id"]),
                    product_id=str(row["product_id"]),
                    source_filename=str(row["source_filename"]),
                    xml_filename=str(row["xml_filename"]),
                    checksum_sha256=str(row["checksum_sha256"]),
                    xml_checksum_sha256=str(row["xml_checksum_sha256"]),
                    md5_checksum=_clean(row.get("md5_checksum")),
                    product_version=str(row["product_version"]),
                    processing_level=str(row["processing_level"]),
                    map_kind=str(row["map_kind"]),
                    representation_kind=str(
                        _clean(row.get("representation_kind")) or "unknown"
                    ),
                    scientific_role=str(
                        _clean(row.get("scientific_role")) or "Derived raster layer"
                    ),
                    element=_clean(row.get("element")),
                    numerator_element=_clean(row.get("numerator_element")),
                    denominator_element=_clean(row.get("denominator_element")),
                    display_name=str(row["display_name"]),
                    unit=str(row["unit"]),
                    numeric_values_available=bool(row["numeric_values_available"]),
                    uncertainty_available=bool(_clean(row.get("uncertainty_available")) or False),
                    quality_flags_available=bool(
                        _clean(row.get("quality_flags_available")) or False
                    ),
                    range_warning=_clean(row.get("range_warning")),
                    source_directory_kind=str(
                        _clean(row.get("source_directory_kind")) or "derived_maps"
                    ),
                    description=_clean(row.get("description")),
                    start_time=_clean(row.get("start_time")),
                    end_time=_clean(row.get("end_time")),
                    width=int(row["width"]),
                    height=int(row["height"]),
                    band_count=int(row["band_count"]),
                    data_type=str(row["data_type"]),
                    nodata_value=float(nodata_raw) if nodata_raw is not None else None,
                    scale=float(row["scale"]),
                    offset=float(row["offset"]),
                    longitude_convention=str(row["longitude_convention"]),
                    latitude_convention=str(row["latitude_convention"]),
                    projection_name=str(row["projection_name"]),
                    bounds_west=float(row["bounds_west"]),
                    bounds_south=float(row["bounds_south"]),
                    bounds_east=float(row["bounds_east"]),
                    bounds_north=float(row["bounds_north"]),
                    pixel_size_x=float(row["pixel_size_x"]),
                    pixel_size_y=float(row["pixel_size_y"]),
                    valid_pixel_count=int(row["valid_pixel_count"]),
                    nodata_pixel_count=int(row["nodata_pixel_count"]),
                    valid_min=float(vmin) if vmin is not None else None,
                    valid_max=float(vmax) if vmax is not None else None,
                    valid_mean=float(vmean) if vmean is not None else None,
                    valid_median=float(vmed) if vmed is not None else None,
                    valid_stddev=float(vstd) if vstd is not None else None,
                    display_min=float(dmin) if dmin is not None else None,
                    display_max=float(dmax) if dmax is not None else None,
                    coverage_percentage=float(row["coverage_percentage"]),
                    grid_id=str(_clean(row.get("grid_id")) or row["alignment_group"]),
                    alignment_group=str(row["alignment_group"]),
                    requires_resampling_for_joint_analysis=bool(
                        True
                        if _clean(row.get("requires_resampling_for_joint_analysis")) is None
                        else row["requires_resampling_for_joint_analysis"]
                    ),
                    validation_status=str(row["validation_status"]),
                    validation_warnings_json=str(row["validation_warnings_json"]),
                    source_path_reference=str(row["source_path_reference"]),
                    processed_path_reference=str(row["processed_path_reference"]),
                    created_at=str(row["created_at"]),
                )
            )

        for row in art_df.to_dict(orient="records"):
            w = _clean(row.get("width"))
            h = _clean(row.get("height"))
            db.merge(
                RasterArtifactModel(
                    id=str(row["id"]),
                    raster_product_id=str(row["raster_product_id"]),
                    artifact_type=str(row["artifact_type"]),
                    relative_path=str(row["relative_path"]),
                    checksum_sha256=str(row["checksum_sha256"]),
                    width=int(w) if w is not None else None,
                    height=int(h) if h is not None else None,
                    generated_at=str(row["generated_at"]),
                    processing_parameters_json=str(row["processing_parameters_json"]),
                )
            )
        db.commit()

    return {
        "raster_datasets": len(ds_df),
        "raster_products": len(prod_df),
        "raster_artifacts": len(art_df),
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Seed PRADAN CLASS raster tables into SQLite.")
    parser.add_argument("--processed-dir", type=Path, default=None)
    args = parser.parse_args()

    settings = get_settings()
    configure_logging(settings.log_level)
    processed_dir = args.processed_dir or settings.pradan_processed_maps_dir

    counts = seed_pradan_from_processed(processed_dir=processed_dir)
    print(f"Seeded PRADAN raster database tables cleanly: {counts}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
