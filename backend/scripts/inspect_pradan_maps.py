"""Inspect genuine PRADAN Chandrayaan-2 CLASS GeoTIFF and PDS4 XML derived maps.

Generates git-ignored manifest and inspection artifacts under:
    data/interim/pradan_class/maps/

Usage (from repository root):
    python backend/scripts/inspect_pradan_maps.py
"""

from __future__ import annotations

import argparse
import csv
import json
import sys
from collections.abc import Sequence
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parents[2]
BACKEND_DIR = REPO_ROOT / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.adapters.pradan_maps import PradanMapAdapter  # noqa: E402
from app.core.config import get_settings  # noqa: E402
from app.core.logging import configure_logging  # noqa: E402


def _build_manifest_entries(inspection: dict[str, Any]) -> list[dict[str, Any]]:
    entries: list[dict[str, Any]] = []
    for prod in inspection["products"]:
        xml_meta = prod.get("xml_metadata") or {}
        geo = prod.get("geotiff_metadata") or {}
        bounds = geo.get("bounds") or {}
        rgba_b1 = geo.get("rgba_band1_diagnostics") or {}

        # Record GeoTIFF entry
        entries.append(
            {
                "file_role": "geotiff",
                "original_filename": prod["source_filename"],
                "relative_source_path": prod["source_path_reference"],
                "source_directory_kind": prod.get("source_directory_kind"),
                "file_size": prod["file_size"],
                "sha256_checksum": prod["checksum_sha256"],
                "md5_checksum": prod["md5_checksum"],
                "product_identifier": prod["product_id"],
                "logical_identifier": prod["logical_identifier"],
                "product_version": prod["product_version"],
                "processing_level": prod["processing_level"],
                "representation_kind": prod.get("representation_kind"),
                "scientific_role": prod.get("scientific_role"),
                "observation_start": prod["start_time"],
                "observation_end": prod["end_time"],
                "element_or_ratio": prod["element"],
                "map_kind": prod["map_kind"],
                "xml_label_filename": prod["xml_filename"],
                "xml_namespace": xml_meta.get("xml_namespace"),
                "xml_information_model_version": xml_meta.get("information_model_version"),
                "geotiff_width": geo.get("width"),
                "geotiff_height": geo.get("height"),
                "band_count": geo.get("band_count"),
                "data_type": geo.get("primary_dtype"),
                "crs_text": geo.get("crs_wkt"),
                "affine_transform": json.dumps(geo.get("affine_transform")),
                "bounds_west": bounds.get("west"),
                "bounds_south": bounds.get("south"),
                "bounds_east": bounds.get("east"),
                "bounds_north": bounds.get("north"),
                "pixel_resolution_x": geo.get("pixel_size_x"),
                "pixel_resolution_y": geo.get("pixel_size_y"),
                "nodata_value": geo.get("nodata_value"),
                "mask_availability": bool(geo.get("mask_flags")),
                "compression": geo.get("compression") or "uncompressed",
                "is_tiled": geo.get("is_tiled"),
                "block_shape": json.dumps(geo.get("block_shapes")),
                "overviews": json.dumps(geo.get("overviews")),
                "scale": geo.get("scale"),
                "offset": geo.get("offset"),
                "numeric_values_available": prod["numeric_values_available"],
                "valid_min": geo.get("valid_min"),
                "valid_max": geo.get("valid_max"),
                "valid_mean": geo.get("valid_mean"),
                "valid_median": geo.get("valid_median"),
                "valid_stddev": geo.get("valid_stddev"),
                "rgba_display_band1_min": rgba_b1.get("min"),
                "rgba_display_band1_max": rgba_b1.get("max"),
                "valid_pixel_count": geo.get("valid_pixel_count"),
                "nodata_pixel_count": geo.get("nodata_pixel_count"),
                "coverage_percentage": geo.get("coverage_percentage"),
                "grid_id": prod.get("grid_id"),
                "unit": prod["unit"],
                "longitude_convention": prod["longitude_convention"],
                "latitude_convention": prod["latitude_convention"],
                "projection_description": prod["projection_name"],
                "validation_status": prod["validation_status"],
                "warnings": json.dumps(prod["validation_warnings"]),
            }
        )

        # Record matching XML entry
        entries.append(
            {
                "file_role": "pds4_xml_label",
                "original_filename": prod["xml_filename"],
                "relative_source_path": prod["xml_path_reference"],
                "source_directory_kind": prod.get("source_directory_kind"),
                "file_size": prod["xml_file_size"],
                "sha256_checksum": prod["xml_checksum_sha256"],
                "md5_checksum": xml_meta.get("xml_md5_checksum"),
                "product_identifier": prod["product_id"],
                "logical_identifier": prod["logical_identifier"],
                "product_version": prod["product_version"],
                "processing_level": prod["processing_level"],
                "representation_kind": prod.get("representation_kind"),
                "scientific_role": prod.get("scientific_role"),
                "observation_start": prod["start_time"],
                "observation_end": prod["end_time"],
                "element_or_ratio": prod["element"],
                "map_kind": prod["map_kind"],
                "xml_label_filename": prod["xml_filename"],
                "xml_namespace": xml_meta.get("xml_namespace"),
                "xml_information_model_version": xml_meta.get("information_model_version"),
                "geotiff_width": None,
                "geotiff_height": None,
                "band_count": None,
                "data_type": xml_meta.get("xml_array_data_type"),
                "crs_text": None,
                "affine_transform": None,
                "bounds_west": None,
                "bounds_south": None,
                "bounds_east": None,
                "bounds_north": None,
                "pixel_resolution_x": None,
                "pixel_resolution_y": None,
                "nodata_value": None,
                "mask_availability": None,
                "compression": None,
                "is_tiled": None,
                "block_shape": None,
                "overviews": None,
                "scale": None,
                "offset": None,
                "numeric_values_available": prod["numeric_values_available"],
                "valid_min": None,
                "valid_max": None,
                "valid_mean": None,
                "valid_median": None,
                "valid_stddev": None,
                "rgba_display_band1_min": None,
                "rgba_display_band1_max": None,
                "valid_pixel_count": None,
                "nodata_pixel_count": None,
                "coverage_percentage": None,
                "grid_id": prod.get("grid_id"),
                "unit": prod["unit"],
                "longitude_convention": prod["longitude_convention"],
                "latitude_convention": prod["latitude_convention"],
                "projection_description": prod["projection_name"],
                "validation_status": prod["validation_status"],
                "warnings": json.dumps(prod["validation_warnings"]),
            }
        )
    return entries


def inspect_pradan_maps(raw_dir: Path | Sequence[Path], interim_dir: Path) -> dict[str, Any]:
    """Run inspection over raw PRADAN GeoTIFF/XML pairs and write manifest/report files."""
    interim_dir.mkdir(parents=True, exist_ok=True)
    adapter = PradanMapAdapter(raw_dir)
    inspection = adapter.inspect_all()

    manifest = _build_manifest_entries(inspection)

    (interim_dir / "source_manifest.json").write_text(
        json.dumps(manifest, indent=2), encoding="utf-8"
    )
    serializable = {
        **inspection,
        "products": [
            {k: v for k, v in prod.items() if k != "resolved_tif_path"}
            for prod in inspection["products"]
        ],
    }
    (interim_dir / "inspection_report.json").write_text(
        json.dumps(serializable, indent=2), encoding="utf-8"
    )

    if manifest:
        fieldnames = list(manifest[0].keys())
        with (interim_dir / "source_manifest.csv").open(
            "w", encoding="utf-8", newline=""
        ) as handle:
            writer = csv.DictWriter(handle, fieldnames=fieldnames)
            writer.writeheader()
            writer.writerows(manifest)
    else:
        (interim_dir / "source_manifest.csv").write_text("", encoding="utf-8")

    return inspection


def main() -> int:
    parser = argparse.ArgumentParser(description="Inspect PRADAN CLASS GeoTIFF/XML derived maps.")
    parser.add_argument("--raw-dir", type=Path, default=None)
    parser.add_argument("--interim-dir", type=Path, default=None)
    args = parser.parse_args()

    settings = get_settings()
    configure_logging(settings.log_level)
    raw_dirs: Path | Sequence[Path] = args.raw_dir if args.raw_dir else settings.pradan_raw_map_dirs
    interim_dir = args.interim_dir or settings.pradan_interim_maps_dir

    report = inspect_pradan_maps(raw_dir=raw_dirs, interim_dir=interim_dir)
    print(
        f"Inspected {report['file_count']} files "
        f"({report['tif_count']} GeoTIFFs, {report['xml_count']} XML labels). "
        f"Products: {len(report['products'])}"
    )
    for prod in report["products"]:
        geo = prod.get("geotiff_metadata") or {}
        print(
            f"  - {prod['product_id']} [{prod['validation_status']}]: "
            f"{geo.get('width')}x{geo.get('height')}x{geo.get('band_count')} "
            f"{geo.get('primary_dtype')}, coverage={geo.get('coverage_percentage')}%, "
            f"unit={prod['unit']}"
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
