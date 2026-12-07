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
from collections.abc import Sequence
from pathlib import Path
from typing import Any

import matplotlib as mpl
import numpy as np
import pandas as pd
import rasterio
from PIL import Image
from rasterio.enums import Resampling
from rasterio.warp import reproject

REPO_ROOT = Path(__file__).resolve().parents[2]
BACKEND_DIR = REPO_ROOT / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.adapters.pradan_maps import PradanMapAdapter, sha256_file  # noqa: E402
from app.core.config import get_settings  # noqa: E402
from app.core.constants import (  # noqa: E402
    NUMERIC_ABUNDANCE_COLORMAP_NAME,
    PRADAN_PROCESSING_VERSION,
    PRADAN_VALID_STATUSES,
    RATIO_COLORMAP_NAME,
    REPRESENTATION_NUMERIC_ABUNDANCE,
    REPRESENTATION_NUMERIC_RATIO,
    REPRESENTATION_RGBA_DISPLAY,
)
from app.core.logging import configure_logging  # noqa: E402

ABUNDANCE_SOURCE_PALETTE_NOTE = "Pre-rendered RGBA (Viridis-style palette in source L2 GeoTIFF)"


def _observation_period_label(product: dict[str, Any]) -> str | None:
    start = (product.get("start_time") or "")[:10]
    end = (product.get("end_time") or "")[:10]
    if start and end:
        return f"{start} to {end}"
    return None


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

    obs_period = _observation_period_label(product)
    legend_payload = {
        "product_id": pid,
        "element": product.get("element"),
        "display_name": product["display_name"],
        "map_kind": product["map_kind"],
        "is_ratio": False,
        "unit": product["unit"],
        "numeric_values_available": False,
        "version": product["product_version"],
        "observation_period": obs_period,
        "colormap": ABUNDANCE_SOURCE_PALETTE_NOTE,
        "normalization": "Source RGBA (no quantitative colorbar scale metadata in PRADAN file)",
        "display_stretch_method": "Pre-rendered RGBA display pixels (no numeric stretch)",
        "display_min": None,
        "display_max": None,
        "valid_min": None,
        "valid_max": None,
        "ticks": [],
        "tick_labels": [],
        "nodata_label": "Transparent (Alpha = 0 / unavailable coverage)",
        "nodata_explanation": (
            "Transparent pixels (Alpha = 0) mark missing or unmeasured regions, never 0.0 wt%."
        ),
        "saturation_warning": None,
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


def _render_numeric_scalar_artifacts(
    tif_path: Path,
    product: dict[str, Any],
    out_dir: Path,
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    """Render deterministic transparent PNG using p2-p98 bounds while keeping raw source values."""
    pid = product["product_id"]
    geo = product["geotiff_metadata"]
    height, width = int(geo["height"]), int(geo["width"])
    scale = float(geo["scale"])
    offset = float(geo["offset"])
    is_ratio = product["map_kind"] == "elemental_ratio"
    cmap_name = RATIO_COLORMAP_NAME if is_ratio else NUMERIC_ABUNDANCE_COLORMAP_NAME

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

    cmap = mpl.colormaps[cmap_name]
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
    tick_labels = [
        f"{t:.4f}" if is_ratio else f"{t:.2f} {product['unit']}" for t in ticks
    ]
    obs_period = _observation_period_label(product)
    stretch_label = "2nd-98th percentile linear display stretch (visual only)"
    legend_payload = {
        "product_id": pid,
        "element": product.get("element"),
        "display_name": product["display_name"],
        "map_kind": product["map_kind"],
        "is_ratio": is_ratio,
        "unit": product["unit"],
        "numeric_values_available": True,
        "version": product["product_version"],
        "observation_period": obs_period,
        "colormap": cmap_name,
        "normalization": stretch_label,
        "display_stretch_method": stretch_label,
        "display_min": round(p02, 6),
        "display_max": round(p98, 6),
        "valid_min": round(float(geo["valid_min"]), 6),
        "valid_max": round(float(geo["valid_max"]), 6),
        "ticks": ticks,
        "tick_labels": tick_labels,
        "nodata_label": f"Transparent (nodata = {geo['nodata_value']})",
        "nodata_explanation": (
            f"Transparent pixels (nodata = {geo['nodata_value']}) represent missing or "
            f"unmeasured areas and never indicate 0.0 {product['unit']}."
        ),
        "saturation_warning": product.get("range_warning"),
        "disclaimer": (
            "Color stretch uses 2nd-98th percentiles for visual contrast only (never normalized to "
            "0-100); coordinate sampling returns exact unstretched float32 Band-1 source values, "
            "and values clipped in the color stretch remain valid scientific pixels."
        ),
    }
    legend_path = out_dir / f"{pid}_legend.json"
    legend_sha = _write_deterministic_json(legend_path, legend_payload)

    meta_payload = {
        "product_id": pid,
        "product_version": product["product_version"],
        "representation_kind": product["representation_kind"],
        "scientific_role": product["scientific_role"],
        "processing_version": PRADAN_PROCESSING_VERSION,
        "source_tif_sha256": product["checksum_sha256"],
        "source_xml_sha256": product["xml_checksum_sha256"],
        "validation_status": product["validation_status"],
        "validation_warnings": product["validation_warnings"],
        "grid_id": product["grid_id"],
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
            "colormap": cmap_name,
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


def _compute_tier_joint_counts(
    numeric_v1_products: list[dict[str, Any]],
) -> tuple[int, int | None]:
    """Compute exact native Tier A joint count (Al,Fe,Mg,Si) & aligned Tier B count (+Na)."""
    tier_a = [
        p
        for p in numeric_v1_products
        if not p.get("requires_resampling_for_joint_analysis", True) and p.get("resolved_tif_path")
    ]
    if not tier_a:
        return 0, None

    joint_mask: np.ndarray | None = None
    ref_transform = None
    ref_crs = None
    for prod in tier_a:
        with rasterio.open(prod["resolved_tif_path"]) as src:
            values = src.read(1, masked=True)
            mask = ~np.ma.getmaskarray(values) & np.isfinite(values.data)
            if joint_mask is None:
                joint_mask = mask.copy()
                ref_transform = src.transform
                ref_crs = src.crs
            elif (mask.shape == joint_mask.shape and src.transform == ref_transform
                  and src.crs == ref_crs):
                joint_mask &= mask
            else:
                raise ValueError("Tier A products must share an identical native grid.")

    if joint_mask is None:
        return 0, None
    tier_a_count = int(joint_mask.sum())

    na_prods = [
        p
        for p in numeric_v1_products
        if p.get("element") == "Na" and p.get("resolved_tif_path")
    ]
    tier_b_count: int | None = None
    if na_prods and ref_transform is not None:
        with rasterio.open(na_prods[0]["resolved_tif_path"]) as na_src:
            na_values = na_src.read(1, masked=True)
            na_valid_u8 = (
                ~np.ma.getmaskarray(na_values) & np.isfinite(na_values.data)
            ).astype(np.uint8)
            na_aligned = np.zeros(joint_mask.shape, dtype=np.uint8)
            reproject(
                source=na_valid_u8,
                destination=na_aligned,
                src_transform=na_src.transform,
                src_crs=na_src.crs or ref_crs,
                dst_transform=ref_transform,
                dst_crs=ref_crs,
                resampling=Resampling.nearest,
            )
            tier_b_count = int(np.sum(joint_mask & (na_aligned > 0)))

    return tier_a_count, tier_b_count


def _evaluate_ml_readiness(
    products: list[dict[str, Any]], alignment: dict[str, Any]
) -> dict[str, Any]:
    active = [p for p in products if p["validation_status"] in PRADAN_VALID_STATUSES]
    numeric_v1 = [
        p for p in active if p.get("representation_kind") == REPRESENTATION_NUMERIC_ABUNDANCE
    ]
    visual_v2 = [p for p in active if p.get("representation_kind") == REPRESENTATION_RGBA_DISPLAY]
    l15_ratios = [p for p in active if p.get("representation_kind") == REPRESENTATION_NUMERIC_RATIO]

    tier_a_prods = [
        p for p in numeric_v1 if not p.get("requires_resampling_for_joint_analysis", True)
    ]
    tier_b_na = [p for p in numeric_v1 if p.get("element") == "Na"]
    tier_a_joint_count, tier_b_aligned_count = _compute_tier_joint_counts(numeric_v1)

    reasons: list[str] = []
    if numeric_v1:
        reasons.append(
            f"Tier A native quantitative grid ({', '.join(p['element'] for p in tier_a_prods)}): "
            f"{tier_a_joint_count:,} co-located float32 wt% pixels on an identical "
            "1000x2000 grid (2021-04-01 to 2022-08-31) with zero resampling required — feasible."
        )
        if tier_b_na:
            aligned_desc = (
                f"{tier_b_aligned_count:,} coordinate-aligned valid pixels"
                if tier_b_aligned_count is not None
                else "requires explicit spatial alignment"
            )
            reasons.append(
                "Tier B five-element dataset (+Na): feasible ONLY after explicit spatial "
                f"alignment of Na ({aligned_desc}; Na occupies a shifted 1000x2000 affine grid "
                "and shorter 2021-04-01 to 2022-05-31 window — never stack by raw row/col index)."
            )
    else:
        reasons.append(
            "No active numeric V1 wt% abundance layers are available; only display RGBA / ratio "
            "rasters are present."
        )

    if visual_v2:
        reasons.append(
            f"{len(visual_v2)} L2 V2 RGBA display overlays remain display-only "
            "(2021-04 to 2023-05); RGB values are withheld from quantitative ML vectors."
        )
    reasons.append("No clustering or anomaly-detection ML models have been executed yet (Phase 4).")

    tier_a_feasible = len(tier_a_prods) >= 2 and tier_a_joint_count > 0
    return {
        "ml_sample_ready": tier_a_feasible,
        "ml_executed": False,
        "ml_sample_generated": False,
        "ml_sample_path": None,
        "sample_row_count": 0,
        "data_origin": "mission_derived",
        "reasons": reasons,
        "tiers": {
            "tier_a_native_4_element": {
                "feasible": tier_a_feasible,
                "elements": [p["element"] for p in tier_a_prods],
                "resampling_required": False,
                "joint_valid_pixels": tier_a_joint_count,
                "observation_period": (
                    f"{(tier_a_prods[0].get('start_time') or '')[:10]} to "
                    f"{(tier_a_prods[0].get('end_time') or '')[:10]}"
                    if tier_a_prods
                    else None
                ),
            },
            "tier_b_aligned_5_element": {
                "feasible_after_explicit_alignment": bool(tier_a_feasible and tier_b_na),
                "elements": [p["element"] for p in numeric_v1],
                "resampling_required": True,
                "resampling_target_element": "Na",
                "verified_coordinate_aligned_pixels": tier_b_aligned_count,
                "na_observation_period": (
                    f"{(tier_b_na[0].get('start_time') or '')[:10]} to "
                    f"{(tier_b_na[0].get('end_time') or '')[:10]}"
                    if tier_b_na
                    else None
                ),
                "notes": (
                    "Explicit spatial alignment method must be recorded in Phase 4; never stack Na "
                    "by raw row/column index."
                ),
            },
        },
        "grid_alignment_summary": alignment,
        "l15_ratio_pair_aligned": len(l15_ratios) == 2
        and len({p["alignment_group"] for p in l15_ratios}) == 1,
        "recommended_phase4_action": (
            "Train exploratory clustering/anomaly models first on Tier A exact native 4-element "
            "vectors (Al, Fe, Mg, Si), and separately evaluate Tier B 5-element (+Na) with "
            "explicit coordinate alignment and documented resampling method."
        ),
    }


def process_pradan_maps(
    raw_dir: Path | Sequence[Path], processed_dir: Path
) -> dict[str, Any]:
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
        "created_at": "2026-12-07T00:00:00Z",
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
            resolved_str = prod.get("resolved_tif_path")
            tif_path = (
                Path(resolved_str)
                if resolved_str
                else (adapter.raw_dir / prod["source_filename"])
            )
            if geo.get("is_rgba_display"):
                arts, legend = _render_rgba_artifacts(tif_path, prod, processed_dir)
            else:
                arts, legend = _render_numeric_scalar_artifacts(tif_path, prod, processed_dir)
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
            "representation_kind": prod["representation_kind"],
            "scientific_role": prod["scientific_role"],
            "element": prod["element"],
            "numerator_element": prod["numerator_element"],
            "denominator_element": prod["denominator_element"],
            "display_name": prod["display_name"],
            "unit": prod["unit"],
            "numeric_values_available": bool(prod["numeric_values_available"]),
            "uncertainty_available": bool(prod.get("uncertainty_available", False)),
            "quality_flags_available": bool(prod.get("quality_flags_available", False)),
            "range_warning": prod.get("range_warning"),
            "source_directory_kind": prod.get("source_directory_kind") or "derived_maps",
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
            "grid_id": prod["grid_id"],
            "alignment_group": prod["alignment_group"],
            "requires_resampling_for_joint_analysis": bool(
                prod.get("requires_resampling_for_joint_analysis", True)
            ),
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
                    "representation_kind": row["representation_kind"],
                    "product_version": row["product_version"],
                    "processing_level": row["processing_level"],
                    "scientific_role": row["scientific_role"],
                    "element": row["element"],
                    "unit": row["unit"],
                    "numeric_values_available": row["numeric_values_available"],
                    "grid_id": row["grid_id"],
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

    manifest_payload = {
        "processing_version": PRADAN_PROCESSING_VERSION,
        "dataset_id": dataset_row["id"],
        "scanned_directories": inspection.get("scanned_directories", []),
        "active_layer_count": len(catalog_layers),
        "total_product_count": len(product_rows),
        "artifacts_generated": len(artifact_rows),
        "ml_readiness_report_sha256": ml_report_sha,
        "layers": catalog_layers,
    }
    manifest_sha = _write_deterministic_json(
        processed_dir / "processing_manifest.json", manifest_payload
    )

    catalog = {
        "processing_version": PRADAN_PROCESSING_VERSION,
        "dataset": dataset_row,
        "active_layer_count": len(catalog_layers),
        "total_product_count": len(product_rows),
        "layers": catalog_layers,
        "ml_readiness": ml_report,
        "ml_readiness_report_sha256": ml_report_sha,
        "processing_manifest_sha256": manifest_sha,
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
    raw_dirs: Path | Sequence[Path] = args.raw_dir if args.raw_dir else settings.pradan_raw_map_dirs
    processed_dir = args.processed_dir or settings.pradan_processed_maps_dir

    catalog = process_pradan_maps(raw_dir=raw_dirs, processed_dir=processed_dir)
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
