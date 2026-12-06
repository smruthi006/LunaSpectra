"""Process validated PRADAN Chandrayaan-2 CLASS derived GeoTIFF maps into web & Parquet artifacts.

Generates deterministic, git-ignored outputs under:
    data/processed/pradan_class/maps/

Usage (from repository root):
    python backend/scripts/process_pradan_maps.py
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any

import matplotlib as mpl
import numpy as np
import pandas as pd
import rasterio
from PIL import Image

REPO_ROOT = Path(__file__).resolve().parents[2]
BACKEND_DIR = REPO_ROOT / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.adapters.pradan_maps import PradanMapAdapter, sha256_file  # noqa: E402
from app.core.config import get_settings  # noqa: E402
from app.core.constants import (  # noqa: E402
    PRADAN_PROCESSING_VERSION,
    PRADAN_VALID_STATUSES,
)
from app.core.logging import configure_logging  # noqa: E402

RATIO_COLORMAP_NAME = "plasma"
ABUNDANCE_SOURCE_PALETTE_NOTE = "Pre-rendered RGBA (Viridis-style palette in source L2 GeoTIFF)"


def _relative_ref(path: Path) -> str:
    try:
        return path.resolve().relative_to(REPO_ROOT.resolve()).as_posix()
    except ValueError:
        return path.name


def _write_deterministic_json(path: Path, payload: Any) -> str:
    text = json.dumps(payload, indent=2, sort_keys=False)
    path.write_text(text, encoding="utf-8", newline="\n")
    return sha256_file(path)


def _save_deterministic_png(image: Image.Image, path: Path) -> str:
    image.save(path, format="PNG", optimize=False, compress_level=6, pnginfo=None)
    return sha256_file(path)


def _render_rgba_artifacts(
    tif_path: Path,
    product: dict[str, Any],
    out_dir: Path,
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    """Preserve exact RGBA channels for transparent overlay PNG, preview, and valid mask."""
    pid = product["product_id"]
    geo = product["geotiff_metadata"]
    height, width = int(geo["height"]), int(geo["width"])

    with rasterio.open(tif_path) as src:
        rgba = np.stack([src.read(i) for i in range(1, 5)], axis=-1)
    alpha = rgba[:, :, 3]
    valid_mask = (alpha > 0).astype(np.uint8) * 255

    # Enforce strict alpha=0 -> (0,0,0,0) transparency so nodata is never painted
    rgba_clean = rgba.copy()
    rgba_clean[alpha == 0] = 0

    overlay_img = Image.fromarray(rgba_clean)
    overlay_path = out_dir / f"{pid}_overlay.png"
    overlay_sha = _save_deterministic_png(overlay_img, overlay_path)

    preview_w = min(800, width)
    preview_h = max(1, round(height * (preview_w / width)))
    preview_img = overlay_img.resize((preview_w, preview_h), Image.Resampling.NEAREST)
    preview_path = out_dir / f"{pid}_preview.png"
    preview_sha = _save_deterministic_png(preview_img, preview_path)

    mask_img = Image.fromarray(valid_mask)
    mask_path = out_dir / f"{pid}_valid_mask.png"
    mask_sha = _save_deterministic_png(mask_img, mask_path)

    legend_payload = {
        "product_id": pid,
        "display_name": product["display_name"],
        "map_kind": product["map_kind"],
        "is_ratio": False,
        "unit": product["unit"],
        "numeric_values_available": False,
        "colormap": ABUNDANCE_SOURCE_PALETTE_NOTE,
        "normalization": "Source RGBA (no quantitative colorbar scale metadata in PRADAN file)",
        "display_min": None,
        "display_max": None,
        "valid_min": None,
        "valid_max": None,
        "ticks": [],
        "nodata_label": "Transparent (Alpha = 0 / unavailable coverage)",
        "disclaimer": (
            "Source GeoTIFF stores pre-rendered RGBA colors without embedded wt% colorbar limits; "
            "display colors show relative patterns only and are not converted into numeric wt%."
        ),
    }
    legend_path = out_dir / f"{pid}_legend.json"
    legend_sha = _write_deterministic_json(legend_path, legend_payload)

    meta_payload = {
        "product_id": pid,
        "processing_version": PRADAN_PROCESSING_VERSION,
        "source_tif_sha256": product["checksum_sha256"],
        "source_xml_sha256": product["xml_checksum_sha256"],
        "validation_status": product["validation_status"],
        "validation_warnings": product["validation_warnings"],
        "bounds": geo["bounds"],
        "pixel_size": [geo["pixel_size_x"], geo["pixel_size_y"]],
        "coverage_percentage": geo["coverage_percentage"],
        "valid_pixel_count": geo["valid_pixel_count"],
        "nodata_pixel_count": geo["nodata_pixel_count"],
        "legend": legend_payload,
    }
    meta_path = out_dir / f"{pid}_metadata.json"
    meta_sha = _write_deterministic_json(meta_path, meta_payload)

    ts_det = str(
        (product.get("xml_metadata") or {}).get("creation_date_time") or "2024-07-25T00:00:00Z"
    )
    params_json = json.dumps(
        {
            "processing_version": PRADAN_PROCESSING_VERSION,
            "mode": "source_rgba_passthrough",
            "source_sha256": product["checksum_sha256"],
        },
        sort_keys=True,
    )

    artifacts = [
        {
            "id": f"{pid}:png_overlay",
            "raster_product_id": pid,
            "artifact_type": "png_overlay",
            "relative_path": _relative_ref(overlay_path),
            "checksum_sha256": overlay_sha,
            "width": width,
            "height": height,
            "generated_at": ts_det,
            "processing_parameters_json": params_json,
        },
        {
            "id": f"{pid}:png_preview",
            "raster_product_id": pid,
            "artifact_type": "png_preview",
            "relative_path": _relative_ref(preview_path),
            "checksum_sha256": preview_sha,
            "width": preview_w,
            "height": preview_h,
            "generated_at": ts_det,
            "processing_parameters_json": params_json,
        },
        {
            "id": f"{pid}:valid_mask_png",
            "raster_product_id": pid,
            "artifact_type": "valid_mask_png",
            "relative_path": _relative_ref(mask_path),
            "checksum_sha256": mask_sha,
            "width": width,
            "height": height,
            "generated_at": ts_det,
            "processing_parameters_json": params_json,
        },
        {
            "id": f"{pid}:legend_json",
            "raster_product_id": pid,
            "artifact_type": "legend_json",
            "relative_path": _relative_ref(legend_path),
            "checksum_sha256": legend_sha,
            "width": None,
            "height": None,
            "generated_at": ts_det,
            "processing_parameters_json": params_json,
        },
        {
            "id": f"{pid}:metadata_json",
            "raster_product_id": pid,
            "artifact_type": "metadata_json",
            "relative_path": _relative_ref(meta_path),
            "checksum_sha256": meta_sha,
            "width": None,
            "height": None,
            "generated_at": ts_det,
            "processing_parameters_json": params_json,
        },
    ]
    return artifacts, legend_payload


def _render_numeric_ratio_artifacts(
    tif_path: Path,
    product: dict[str, Any],
    out_dir: Path,
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    """Render deterministic transparent PNG using p2-p98 bounds while keeping raw stats."""
    pid = product["product_id"]
    geo = product["geotiff_metadata"]
    height, width = int(geo["height"]), int(geo["width"])
    scale = float(geo["scale"])
    offset = float(geo["offset"])

    with rasterio.open(tif_path) as src:
        band1 = src.read(1, masked=True)

    unmasked = ~np.ma.getmaskarray(band1)
    raw = np.asarray(band1.data, dtype=np.float64)
    values = raw * scale + offset if (scale != 1.0 or offset != 0.0) else raw
    valid_mask = unmasked & np.isfinite(values)

    p02 = (
        float(geo["display_p02"]) if geo.get("display_p02") is not None else float(geo["valid_min"])
    )
    p98 = (
        float(geo["display_p98"]) if geo.get("display_p98") is not None else float(geo["valid_max"])
    )
    if p98 <= p02:
        p98 = p02 + 1e-6

    norm = np.zeros_like(values, dtype=np.float64)
    norm[valid_mask] = np.clip((values[valid_mask] - p02) / (p98 - p02), 0.0, 1.0)

    cmap = mpl.colormaps[RATIO_COLORMAP_NAME]
    rgba_float = cmap(norm)
    rgba_uint8 = np.zeros((height, width, 4), dtype=np.uint8)
    rgba_uint8[valid_mask, :3] = np.round(rgba_float[valid_mask, :3] * 255.0).astype(np.uint8)
    rgba_uint8[valid_mask, 3] = 255
    # Nodata stays (0, 0, 0, 0) — never painted zero or minimum color

    overlay_img = Image.fromarray(rgba_uint8)
    overlay_path = out_dir / f"{pid}_overlay.png"
    overlay_sha = _save_deterministic_png(overlay_img, overlay_path)

    preview_w = min(800, width)
    preview_h = max(1, round(height * (preview_w / width)))
    preview_img = overlay_img.resize((preview_w, preview_h), Image.Resampling.NEAREST)
    preview_path = out_dir / f"{pid}_preview.png"
    preview_sha = _save_deterministic_png(preview_img, preview_path)

    mask_uint8 = valid_mask.astype(np.uint8) * 255
    mask_img = Image.fromarray(mask_uint8)
    mask_path = out_dir / f"{pid}_valid_mask.png"
    mask_sha = _save_deterministic_png(mask_img, mask_path)

    ticks = [round(float(v), 4) for v in np.linspace(p02, p98, 5)]
    legend_payload = {
        "product_id": pid,
        "display_name": product["display_name"],
        "map_kind": product["map_kind"],
        "is_ratio": True,
        "unit": product["unit"],
        "numeric_values_available": True,
        "colormap": RATIO_COLORMAP_NAME,
        "normalization": "2nd-98th percentile linear display stretch (visual only)",
        "display_min": round(p02, 6),
        "display_max": round(p98, 6),
        "valid_min": round(float(geo["valid_min"]), 6),
        "valid_max": round(float(geo["valid_max"]), 6),
        "ticks": ticks,
        "nodata_label": f"Transparent (nodata = {geo['nodata_value']})",
        "disclaimer": (
            "Color stretch uses 2nd-98th percentiles for legibility only; coordinate sampling "
            "returns the exact unstretched float32 source ratio from Band 1."
        ),
    }
    legend_path = out_dir / f"{pid}_legend.json"
    legend_sha = _write_deterministic_json(legend_path, legend_payload)

    meta_payload = {
        "product_id": pid,
        "processing_version": PRADAN_PROCESSING_VERSION,
        "source_tif_sha256": product["checksum_sha256"],
        "source_xml_sha256": product["xml_checksum_sha256"],
        "validation_status": product["validation_status"],
        "validation_warnings": product["validation_warnings"],
        "bounds": geo["bounds"],
        "pixel_size": [geo["pixel_size_x"], geo["pixel_size_y"]],
        "coverage_percentage": geo["coverage_percentage"],
        "valid_pixel_count": geo["valid_pixel_count"],
        "nodata_pixel_count": geo["nodata_pixel_count"],
        "stats": {
            "min": geo["valid_min"],
            "max": geo["valid_max"],
            "mean": geo["valid_mean"],
            "median": geo["valid_median"],
            "stddev": geo["valid_stddev"],
        },
        "legend": legend_payload,
    }
    meta_path = out_dir / f"{pid}_metadata.json"
    meta_sha = _write_deterministic_json(meta_path, meta_payload)

    ts_det = str(
        (product.get("xml_metadata") or {}).get("creation_date_time") or "2025-04-22T00:00:00Z"
    )
    params_json = json.dumps(
        {
            "processing_version": PRADAN_PROCESSING_VERSION,
            "colormap": RATIO_COLORMAP_NAME,
            "display_p02": round(p02, 6),
            "display_p98": round(p98, 6),
            "nodata_value": geo["nodata_value"],
            "source_sha256": product["checksum_sha256"],
        },
        sort_keys=True,
    )

    artifacts = [
        {
            "id": f"{pid}:png_overlay",
            "raster_product_id": pid,
            "artifact_type": "png_overlay",
            "relative_path": _relative_ref(overlay_path),
            "checksum_sha256": overlay_sha,
            "width": width,
            "height": height,
            "generated_at": ts_det,
            "processing_parameters_json": params_json,
        },
        {
            "id": f"{pid}:png_preview",
            "raster_product_id": pid,
            "artifact_type": "png_preview",
            "relative_path": _relative_ref(preview_path),
            "checksum_sha256": preview_sha,
            "width": preview_w,
            "height": preview_h,
            "generated_at": ts_det,
            "processing_parameters_json": params_json,
        },
        {
            "id": f"{pid}:valid_mask_png",
            "raster_product_id": pid,
            "artifact_type": "valid_mask_png",
            "relative_path": _relative_ref(mask_path),
            "checksum_sha256": mask_sha,
            "width": width,
            "height": height,
            "generated_at": ts_det,
            "processing_parameters_json": params_json,
        },
        {
            "id": f"{pid}:legend_json",
            "raster_product_id": pid,
            "artifact_type": "legend_json",
            "relative_path": _relative_ref(legend_path),
            "checksum_sha256": legend_sha,
            "width": None,
            "height": None,
            "generated_at": ts_det,
            "processing_parameters_json": params_json,
        },
        {
            "id": f"{pid}:metadata_json",
            "raster_product_id": pid,
            "artifact_type": "metadata_json",
            "relative_path": _relative_ref(meta_path),
            "checksum_sha256": meta_sha,
            "width": None,
            "height": None,
            "generated_at": ts_det,
            "processing_parameters_json": params_json,
        },
    ]
    return artifacts, legend_payload


def _evaluate_ml_readiness(
    products: list[dict[str, Any]], alignment: dict[str, Any]
) -> dict[str, Any]:
    l2_prods = [p for p in products if p["map_kind"] == "elemental_abundance"]
    l15_prods = [p for p in products if p["map_kind"] == "elemental_ratio"]
    rgba_count = sum(1 for p in l2_prods if not p["numeric_values_available"])

    reasons: list[str] = []
    if rgba_count > 0:
        reasons.append(
            f"{rgba_count} of {len(l2_prods)} L2 elemental products (al, fe, mg, na, si) store "
            "4-band uint8 RGBA display GeoTIFFs without embedded numeric wt% values or colorbar "
            "lookup tables; RGB bytes cannot be treated as quantitative wt% abundances."
        )
    if not alignment.get("all_products_aligned"):
        reasons.append(
            f"Source products span {alignment.get('group_count', 0)} non-identical spatial grids: "
            "L2 v2 maps use 3000x3000 (~0.1198 x 0.0587 deg, 2021-04 to 2023-05), while L1.5 "
            "combined_v1 ratios use 1024x2048 (0.1758 x 0.1758 deg, 2019-11 to 2024-07). Mixing "
            "grids without verified quantitative scalars is scientifically invalid."
        )

    ml_ready = len(reasons) == 0 and len(l2_prods) > 0
    return {
        "ml_sample_ready": ml_ready,
        "ml_sample_generated": False,
        "ml_sample_path": None,
        "sample_row_count": 0,
        "data_origin": "mission_derived",
        "reasons": reasons,
        "grid_alignment_summary": alignment,
        "l15_ratio_pair_aligned": len(l15_prods) == 2
        and len({p["alignment_group"] for p in l15_prods}) == 1,
        "recommended_phase4_action": (
            "Obtain quantitative float32 L2 wt% GeoTIFF/table products or verified PRADAN LUTs "
            "before building joint 5-element + ratio ML clustering vectors; alternatively, "
            "explicitly scope standalone L1.5 ratio exploration strictly to float32 Al/Si + Mg/Al."
        ),
    }


def process_pradan_maps(raw_dir: Path, processed_dir: Path) -> dict[str, Any]:
    """Validate, render web artifacts, verify ML-sample eligibility, and write Parquet tables."""
    processed_dir.mkdir(parents=True, exist_ok=True)

    # Remove stale ml_pixel_sample.parquet if one existed from earlier runs
    stale_ml = processed_dir / "ml_pixel_sample.parquet"
    if stale_ml.exists():
        stale_ml.unlink()

    adapter = PradanMapAdapter(raw_dir)
    inspection = adapter.inspect_all()

    dataset_row = {
        **inspection["dataset"],
        "created_at": "2026-12-06T00:00:00Z",
    }

    product_rows: list[dict[str, Any]] = []
    artifact_rows: list[dict[str, Any]] = []
    catalog_layers: list[dict[str, Any]] = []

    for prod in inspection["products"]:
        geo = prod.get("geotiff_metadata") or {}
        bounds = geo.get("bounds") or {}
        is_active = prod["validation_status"] in PRADAN_VALID_STATUSES

        legend: dict[str, Any] = {}
        if is_active:
            tif_path = raw_dir / prod["source_filename"]
            if geo.get("is_rgba_display"):
                arts, legend = _render_rgba_artifacts(tif_path, prod, processed_dir)
            else:
                arts, legend = _render_numeric_ratio_artifacts(tif_path, prod, processed_dir)
            artifact_rows.extend(arts)
        else:
            arts = []

        overlay_rel = next(
            (a["relative_path"] for a in arts if a["artifact_type"] == "png_overlay"),
            f"{_relative_ref(processed_dir)}/{prod['product_id']}_overlay.png",
        )
        ts_det = str(
            (prod.get("xml_metadata") or {}).get("creation_date_time") or "2024-07-25T00:00:00Z"
        )

        row = {
            "id": prod["product_id"],
            "raster_dataset_id": dataset_row["id"],
            "product_id": prod["product_id"],
            "source_filename": prod["source_filename"],
            "xml_filename": prod["xml_filename"],
            "checksum_sha256": prod["checksum_sha256"] or "",
            "xml_checksum_sha256": prod["xml_checksum_sha256"] or "",
            "md5_checksum": prod["md5_checksum"],
            "product_version": prod["product_version"],
            "processing_level": prod["processing_level"],
            "map_kind": prod["map_kind"],
            "element": prod["element"],
            "numerator_element": prod["numerator_element"],
            "denominator_element": prod["denominator_element"],
            "display_name": prod["display_name"],
            "unit": prod["unit"],
            "numeric_values_available": bool(prod["numeric_values_available"]),
            "description": prod["description"],
            "start_time": prod["start_time"],
            "end_time": prod["end_time"],
            "width": int(geo.get("width") or 0),
            "height": int(geo.get("height") or 0),
            "band_count": int(geo.get("band_count") or 0),
            "data_type": str(geo.get("primary_dtype") or "unknown"),
            "nodata_value": geo.get("nodata_value"),
            "scale": float(geo.get("scale") or 1.0),
            "offset": float(geo.get("offset") or 0.0),
            "longitude_convention": prod["longitude_convention"],
            "latitude_convention": prod["latitude_convention"],
            "projection_name": prod["projection_name"],
            "bounds_west": float(bounds.get("west") or 0.0),
            "bounds_south": float(bounds.get("south") or 0.0),
            "bounds_east": float(bounds.get("east") or 0.0),
            "bounds_north": float(bounds.get("north") or 0.0),
            "pixel_size_x": float(geo.get("pixel_size_x") or 0.0),
            "pixel_size_y": float(geo.get("pixel_size_y") or 0.0),
            "valid_pixel_count": int(geo.get("valid_pixel_count") or 0),
            "nodata_pixel_count": int(geo.get("nodata_pixel_count") or 0),
            "valid_min": geo.get("valid_min"),
            "valid_max": geo.get("valid_max"),
            "valid_mean": geo.get("valid_mean"),
            "valid_median": geo.get("valid_median"),
            "valid_stddev": geo.get("valid_stddev"),
            "display_min": legend.get("display_min"),
            "display_max": legend.get("display_max"),
            "coverage_percentage": float(geo.get("coverage_percentage") or 0.0),
            "alignment_group": prod["alignment_group"],
            "validation_status": prod["validation_status"],
            "validation_warnings_json": json.dumps(
                prod["validation_warnings"] + prod["validation_errors"]
            ),
            "source_path_reference": prod["source_path_reference"],
            "processed_path_reference": overlay_rel,
            "created_at": ts_det,
        }
        product_rows.append(row)
        if is_active:
            catalog_layers.append(
                {
                    "product_id": row["product_id"],
                    "display_name": row["display_name"],
                    "map_kind": row["map_kind"],
                    "element": row["element"],
                    "unit": row["unit"],
                    "numeric_values_available": row["numeric_values_available"],
                    "validation_status": row["validation_status"],
                    "overlay_checksum_sha256": arts[0]["checksum_sha256"] if arts else None,
                }
            )

    ml_report = _evaluate_ml_readiness(inspection["products"], inspection["alignment"])
    ml_report_sha = _write_deterministic_json(processed_dir / "ml_readiness_report.json", ml_report)

    pd.DataFrame([dataset_row]).to_parquet(
        processed_dir / "raster_datasets.parquet", engine="pyarrow", index=False
    )
    pd.DataFrame(product_rows).to_parquet(
        processed_dir / "raster_products.parquet", engine="pyarrow", index=False
    )
    pd.DataFrame(artifact_rows).to_parquet(
        processed_dir / "raster_artifacts.parquet", engine="pyarrow", index=False
    )

    catalog = {
        "processing_version": PRADAN_PROCESSING_VERSION,
        "dataset": dataset_row,
        "active_layer_count": len(catalog_layers),
        "total_product_count": len(product_rows),
        "layers": catalog_layers,
        "ml_readiness": ml_report,
        "ml_readiness_report_sha256": ml_report_sha,
    }
    _write_deterministic_json(processed_dir / "layers_catalog.json", catalog)
    return catalog


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Process genuine PRADAN CLASS GeoTIFF maps into web artifacts."
    )
    parser.add_argument("--raw-dir", type=Path, default=None)
    parser.add_argument("--processed-dir", type=Path, default=None)
    args = parser.parse_args()

    settings = get_settings()
    configure_logging(settings.log_level)
    raw_dir = args.raw_dir or settings.pradan_raw_maps_dir
    processed_dir = args.processed_dir or settings.pradan_processed_maps_dir

    catalog = process_pradan_maps(raw_dir=raw_dir, processed_dir=processed_dir)
    print(
        f"Processed {catalog['active_layer_count']}/{catalog['total_product_count']} "
        f"active PRADAN layers into {processed_dir}."
    )
    print(f"ML sample ready: {catalog['ml_readiness']['ml_sample_ready']}")
    for reason in catalog["ml_readiness"]["reasons"]:
        print(f"  - {reason}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
