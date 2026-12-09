"""Service layer for PRADAN CLASS raster layers, legends, image artifacts, and pixel sampling."""

from __future__ import annotations

import json
import math
import re
from functools import lru_cache
from pathlib import Path
from typing import Any

import numpy as np
import rasterio
from app.core.config import get_settings
from app.core.constants import (
    AL_UPPER_CAP_WT_PCT,
    BOUNDARY_MATCH_EPSILON,
    FE_LOWER_FLOOR_WT_PCT,
    FE_UPPER_CAP_WT_PCT,
    PRADAN_ACKNOWLEDGEMENT,
    PRADAN_SOURCE_ARCHIVE,
    REPRESENTATION_NUMERIC_ABUNDANCE,
    REPRESENTATION_NUMERIC_RATIO,
    REPRESENTATION_RGBA_DISPLAY,
)
from app.db.models import AnalysisRunModel, RasterProductModel
from app.repositories.maps import MapRepository
from app.schemas.map import (
    MapBoundsOut,
    MapLegendOut,
    MapResolutionOut,
    MapsSummaryOut,
    MultiElementSampleOut,
    PixelCoordinateOut,
    PixelSampleOut,
    RasterArtifactOut,
    RasterLayerDetailOut,
    RasterLayersResponse,
    RasterLayerSummaryOut,
    RequestedCoordinateOut,
    SampleAllResponse,
    ValueRangeOut,
)
from rasterio.windows import Window
from sqlalchemy import select
from sqlalchemy.orm import Session

REPO_ROOT = Path(__file__).resolve().parents[3]
_VALID_MAP_ID_RE = re.compile(r"^[a-z0-9][a-z0-9_-]{1,80}$")


def validate_map_id_syntax(map_id: str) -> str:
    """Reject path traversal or malformed raster map identifiers before DB/filesystem access."""
    if (
        not map_id
        or "/" in map_id
        or "\\" in map_id
        or ".." in map_id
        or not _VALID_MAP_ID_RE.match(map_id)
    ):
        raise ValueError(f"Invalid map identifier '{map_id}'.")
    return map_id


def resolve_safe_under(base_dir: Path, relative_or_name: str) -> Path:
    """Resolve a path strictly inside base_dir, rejecting any traversal outside base_dir."""
    if not relative_or_name or ".." in Path(relative_or_name).parts:
        raise PermissionError("Path traversal segments are forbidden.")
    base_resolved = base_dir.resolve()
    candidate_repo = (REPO_ROOT / relative_or_name).resolve()
    if candidate_repo.is_relative_to(base_resolved):
        return candidate_repo
    candidate_local = (base_resolved / Path(relative_or_name).name).resolve()
    if candidate_local.is_relative_to(base_resolved):
        return candidate_local
    raise PermissionError("Resolved path escapes allowed raster directory.")


@lru_cache(maxsize=32)
def _cached_raster_header(path_str: str, mtime_ns: int) -> dict[str, Any]:
    """Cache lightweight GeoTIFF transform/shape/nodata metadata keyed by path and mtime."""
    del mtime_ns
    with rasterio.open(path_str) as src:
        return {
            "width": int(src.width),
            "height": int(src.height),
            "count": int(src.count),
            "transform": src.transform,
            "nodata": float(src.nodata) if src.nodata is not None else None,
            "scale": float(src.scales[0]) if src.scales else 1.0,
            "offset": float(src.offsets[0]) if src.offsets else 0.0,
        }


class MapService:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.repo = MapRepository(db)
        self.settings = get_settings()

    def _acknowledgement(self) -> str:
        ds = self.repo.get_primary_raster_dataset()
        return str(ds.acknowledgement) if ds else PRADAN_ACKNOWLEDGEMENT

    def list_maps(self) -> RasterLayersResponse:
        ds = self.repo.get_primary_raster_dataset()
        rows = self.repo.list_raster_products(active_only=True)
        ack = self._acknowledgement()
        items = [self._to_summary(r, ack) for r in rows]
        return RasterLayersResponse(
            items=items,
            total_items=len(items),
            dataset_name=ds.name if ds else None,
            source_archive=ds.source_archive if ds else None,
            acknowledgement=ack,
        )

    def get_map_detail(self, map_id: str) -> RasterLayerDetailOut | None:
        validate_map_id_syntax(map_id)
        row = self.repo.get_product_by_id(map_id, include_inactive=False)
        if row is None:
            return None
        ack = self._acknowledgement()
        warnings = _parse_json_list(row.validation_warnings_json)
        raw_exists = self._source_tif_path(row) is not None
        artifacts = [
            RasterArtifactOut(
                id=a.id,
                artifact_type=a.artifact_type,
                relative_path=a.relative_path,
                checksum_sha256=a.checksum_sha256,
                width=a.width,
                height=a.height,
                generated_at=a.generated_at,
                processing_parameters=_parse_json_dict(a.processing_parameters_json),
            )
            for a in sorted(row.artifacts, key=lambda x: x.artifact_type)
        ]
        summary = self._to_summary(row, ack)
        return RasterLayerDetailOut(
            **summary.model_dump(),
            source_filename=row.source_filename,
            xml_filename=row.xml_filename,
            checksum_sha256=row.checksum_sha256,
            xml_checksum_sha256=row.xml_checksum_sha256,
            md5_checksum=row.md5_checksum,
            description=row.description,
            width=row.width,
            height=row.height,
            band_count=row.band_count,
            data_type=row.data_type,
            nodata_value=row.nodata_value,
            scale=row.scale,
            offset=row.offset,
            longitude_convention=row.longitude_convention,
            latitude_convention=row.latitude_convention,
            projection_name=row.projection_name,
            valid_pixel_count=row.valid_pixel_count,
            nodata_pixel_count=row.nodata_pixel_count,
            valid_mean=row.valid_mean,
            valid_median=row.valid_median,
            valid_stddev=row.valid_stddev,
            validation_warnings=warnings,
            source_path_reference=row.source_path_reference,
            processed_path_reference=row.processed_path_reference,
            raster_available=raw_exists,
            artifacts=artifacts,
        )

    def get_map_image_artifact(
        self, map_id: str, variant: str = "overlay"
    ) -> tuple[Path, str] | None:
        validate_map_id_syntax(map_id)
        row = self.repo.get_product_by_id(map_id, include_inactive=False)
        if row is None:
            return None
        artifact_type = "png_preview" if variant == "preview" else "png_overlay"
        artifact = self.repo.get_artifact(map_id, artifact_type)
        if artifact is None:
            return None
        try:
            safe_path = resolve_safe_under(
                self.settings.pradan_processed_maps_dir, artifact.relative_path
            )
        except PermissionError:
            return None
        if not safe_path.is_file():
            return None
        return safe_path, artifact.checksum_sha256

    def get_map_legend(self, map_id: str) -> MapLegendOut | None:
        validate_map_id_syntax(map_id)
        row = self.repo.get_product_by_id(map_id, include_inactive=False)
        if row is None:
            return None
        artifact = self.repo.get_artifact(map_id, "legend_json")
        if artifact is not None:
            try:
                safe_path = resolve_safe_under(
                    self.settings.pradan_processed_maps_dir, artifact.relative_path
                )
                if safe_path.is_file():
                    payload = json.loads(safe_path.read_text(encoding="utf-8"))
                    return MapLegendOut(**payload)
            except (PermissionError, ValueError):
                pass
        # Fallback cleanly constructed from persisted DB metadata (still zero fake ticks)
        is_ratio = row.map_kind == "elemental_ratio"
        obs_period = (
            f"{row.start_time[:10]} to {row.end_time[:10]}"
            if row.start_time and row.end_time
            else None
        )
        stretch_label = (
            "2nd-98th percentile linear display stretch (visual only)"
            if row.numeric_values_available
            else "Source RGBA display palette"
        )
        return MapLegendOut(
            product_id=row.product_id,
            element=row.element,
            display_name=row.display_name,
            map_kind=row.map_kind,
            is_ratio=is_ratio,
            unit=row.unit,
            numeric_values_available=row.numeric_values_available,
            version=row.product_version,
            observation_period=obs_period,
            colormap=(
                "plasma"
                if is_ratio
                else ("viridis" if row.numeric_values_available else "source_rgba")
            ),
            normalization=stretch_label,
            display_stretch_method=stretch_label,
            display_min=row.display_min,
            display_max=row.display_max,
            valid_min=row.valid_min,
            valid_max=row.valid_max,
            ticks=[],
            tick_labels=[],
            nodata_label=(
                f"Transparent (nodata = {row.nodata_value})"
                if row.nodata_value is not None
                else "Transparent (Alpha = 0)"
            ),
            nodata_explanation=(
                f"Transparent pixels mark nodata ({row.nodata_value}), never 0.0 abundance."
                if row.nodata_value is not None
                else "Transparent pixels (Alpha = 0) mark missing coverage, never 0.0 abundance."
            ),
            saturation_warning=row.range_warning,
            disclaimer="Visual normalization is for display only; values reflect source pixels.",
        )

    def sample_coordinate(
        self, map_id: str, latitude: float, longitude: float
    ) -> PixelSampleOut | None:
        validate_map_id_syntax(map_id)
        row = self.repo.get_product_by_id(map_id, include_inactive=False)
        if row is None:
            return None
        tif_path = self._source_tif_path(row)
        if tif_path is None:
            raise FileNotFoundError(f"Source GeoTIFF unavailable locally for '{map_id}'.")
        return self._sample_product_window(
            row, tif_path, latitude, longitude, self._acknowledgement()
        )

    def sample_elements(
        self, latitude: float, longitude: float, version: str = "v1"
    ) -> MultiElementSampleOut:
        rows = self.repo.list_raster_products(active_only=True)
        ack = self._acknowledgement()
        canonical_order = ["Al", "Fe", "Mg", "Na", "Si"]
        rank = {el: idx for idx, el in enumerate(canonical_order)}
        matching = [
            r
            for r in rows
            if r.representation_kind == REPRESENTATION_NUMERIC_ABUNDANCE
            and r.product_version == version
        ]
        matching.sort(key=lambda r: rank.get(r.element or "", 99))

        samples: list[PixelSampleOut] = []
        available_elements: list[str] = []
        present_elements = {r.element for r in matching}
        missing_elements = [el for el in canonical_order if el not in present_elements]
        collected_warnings: list[str] = []

        for row in matching:
            elem_label = row.element or row.product_id
            tif_path = self._source_tif_path(row)
            if tif_path is None:
                sample = self._build_sample_out(
                    row=row,
                    latitude=latitude,
                    longitude=longitude,
                    acknowledgement=ack,
                    pixel=None,
                    in_coverage=False,
                    valid=False,
                    status="raster_file_unavailable",
                    warning="Source GeoTIFF file is absent from local data/raw directory.",
                )
            else:
                sample = self._sample_product_window(row, tif_path, latitude, longitude, ack)
            samples.append(sample)
            if sample.valid and sample.value is not None:
                available_elements.append(elem_label)
            else:
                missing_elements.append(elem_label)
            for w in sample.warnings:
                if w not in collected_warnings:
                    collected_warnings.append(w)

        comparability_warning = (
            "Independent native-grid sampling: Al, Fe, Mg, Na and Si V1 products represent "
            "derived orbital abundance estimates over overlapping but non-identical observation "
            "periods (they were not acquired simultaneously), omit O, Ca, Ti and minor elements "
            "(never normalized to 100 wt%), and supply no per-pixel uncertainty or quality flags."
        )
        na_warning = (
            "Na V1 spatial & epoch difference: ch2_cla_l2_map_na_v1 occupies a shifted 1000x2000 "
            "affine grid and shorter window (2021-04-01 to 2022-05-31) than Al/Fe/Mg/Si "
            "(2021-04-01 to 2022-08-31); Na is sampled strictly via its own affine transform "
            "without resampling or index reuse."
        )
        if not matching:
            collected_warnings.append(
                f"No active numeric elemental abundance products found for version '{version}'."
            )

        return MultiElementSampleOut(
            requested_coordinate=RequestedCoordinateOut(
                latitude=latitude,
                longitude=longitude,
                latitude_convention="planetocentric_-90_to_90_deg",
                longitude_convention="planetocentric_east_positive_-180_to_180_deg",
            ),
            version=version,
            elements=samples,
            available_elements=available_elements,
            missing_elements=sorted(missing_elements, key=lambda el: rank.get(el, 99)),
            all_elements_available=set(available_elements) == set(canonical_order),
            uncertainty_available=False,
            quality_flags_available=False,
            cross_product_comparability_warning=comparability_warning,
            na_grid_epoch_warning=na_warning,
            warnings=collected_warnings,
            acknowledgement=ack,
        )

    def sample_all_layers(self, latitude: float, longitude: float) -> SampleAllResponse:
        rows = self.repo.list_raster_products(active_only=True)
        ack = self._acknowledgement()
        samples: list[PixelSampleOut] = []
        missing_rasters = 0
        for row in rows:
            tif_path = self._source_tif_path(row)
            if tif_path is None:
                missing_rasters += 1
                samples.append(
                    self._build_sample_out(
                        row=row,
                        latitude=latitude,
                        longitude=longitude,
                        acknowledgement=ack,
                        pixel=None,
                        in_coverage=False,
                        valid=False,
                        status="raster_file_unavailable",
                        warning="Source GeoTIFF file is absent from local data/raw directory.",
                    )
                )
                continue
            samples.append(self._sample_product_window(row, tif_path, latitude, longitude, ack))

        notes = [
            "Each layer is sampled on its own native affine transform and resolution without "
            "cross-grid interpolation.",
            "L2 V1 abundance GeoTIFFs (Al, Fe, Mg, Na, Si; 1000x2000 Float32) return exact Band-1 "
            "wt% values; Na uses its own shifted affine transform.",
            "L2 V2 abundance GeoTIFFs (Al, Fe, Mg, Na, Si; 3000x3000) store pre-rendered RGBA "
            "colors without wt% LUT metadata, so valid coverage reports value=null.",
            "L1.5 combined ratio GeoTIFFs (Al/Si, Mg/Al; 1024x2048) return exact Float32 Band-1 "
            "line intensity ratios.",
        ]
        if missing_rasters > 0:
            notes.append(
                f"{missing_rasters} layer(s) could not be sampled because source GeoTIFFs are "
                "absent locally."
            )

        return SampleAllResponse(
            requested_coordinate=RequestedCoordinateOut(
                latitude=latitude,
                longitude=longitude,
                latitude_convention="planetocentric_-90_to_90_deg",
                longitude_convention="planetocentric_east_positive_-180_to_180_deg",
            ),
            active_layer_count=len(rows),
            samples=samples,
            notes=notes,
        )

    def get_summary(self) -> MapsSummaryOut:
        ds = self.repo.get_primary_raster_dataset()
        all_rows = self.repo.list_raster_products(active_only=False)
        active = [r for r in all_rows if r.validation_status in ("valid", "valid_with_warnings")]
        rejected = len(all_rows) - len(active)

        numeric_v1 = [
            r for r in active if r.representation_kind == REPRESENTATION_NUMERIC_ABUNDANCE
        ]
        visual_v2 = [r for r in active if r.representation_kind == REPRESENTATION_RGBA_DISPLAY]
        ratio_prods = [r for r in active if r.representation_kind == REPRESENTATION_NUMERIC_RATIO]

        elements = sorted(
            {r.element for r in active if r.map_kind == "elemental_abundance" and r.element}
        )
        numeric_elements = sorted({r.element for r in numeric_v1 if r.element})
        ratios = sorted(
            {r.element for r in active if r.map_kind == "elemental_ratio" and r.element}
        )
        coverage_by_layer = {r.product_id: r.coverage_percentage for r in active}
        versions = sorted({r.product_version for r in active})
        units = sorted({r.unit for r in active})
        warnings: list[str] = []
        seen_warn: set[str] = set()
        for r in active:
            for w in _parse_json_list(r.validation_warnings_json):
                if w not in seen_warn:
                    seen_warn.add(w)
                    warnings.append(w)

        alignment_groups: dict[str, list[str]] = {}
        for r in active:
            alignment_groups.setdefault(r.alignment_group, []).append(r.product_id)

        version_roles = {
            "v1_abundance": "Numeric abundance — V1",
            "v2_abundance": "Latest visual map — V2",
            "v1_ratio_l1_5": "Numeric line-intensity ratio — V1.5",
        }
        period_groups = {
            "v1_numeric_al_fe_mg_si": [r for r in numeric_v1 if r.element != "Na"],
            "v1_numeric_na": [r for r in numeric_v1 if r.element == "Na"],
            "v2_visual_rgba": visual_v2,
            "v1_5_numeric_ratios": ratio_prods,
        }
        date_ranges_by_group = {
            key: "; ".join(
                sorted(
                    {
                        f"{r.start_time[:10]} to {r.end_time[:10]}"
                        for r in group
                        if r.start_time and r.end_time
                    }
                )
            )
            for key, group in period_groups.items()
        }

        ml_ready, ml_executed, ml_reasons, ml_tiers = self._read_ml_readiness(
            active, alignment_groups
        )
        registered_analysis = self.db.scalar(
            select(AnalysisRunModel.id).where(AnalysisRunModel.status == "complete").limit(1)
        )
        if registered_analysis:
            ml_executed = True
            ml_reasons = [reason for reason in ml_reasons if "executed" not in reason]
            ml_reasons.append("Phase 4 exploratory Tier A run registered; see /analysis/summary.")
        return MapsSummaryOut(
            active_layer_count=len(active),
            rejected_layer_count=rejected,
            numeric_abundance_layers_available=len(numeric_v1) > 0,
            numeric_elements_available=numeric_elements,
            numeric_v1_layer_count=len(numeric_v1),
            visual_v2_layer_count=len(visual_v2),
            numeric_ratio_layer_count=len(ratio_prods),
            elements_available=elements,
            ratios_available=ratios,
            total_valid_pixels=sum(r.valid_pixel_count for r in active),
            coverage_by_layer=coverage_by_layer,
            versions=versions,
            version_roles=version_roles,
            date_ranges_by_group=date_ranges_by_group,
            units=units,
            validation_warnings=warnings,
            alignment_groups=alignment_groups,
            ml_sample_ready=ml_ready,
            ml_executed=ml_executed,
            ml_sample_status=(
                "tier_a_analysis_registered"
                if ml_executed
                else "feasible_tiered_not_executed"
                if ml_ready
                else "withheld_scientific_guard"
            ),
            ml_readiness_reasons=ml_reasons,
            ml_readiness_tiers=ml_tiers,
            source_archive=ds.source_archive if ds else PRADAN_SOURCE_ARCHIVE,
            acknowledgement=self._acknowledgement(),
        )

    def _read_ml_readiness(
        self,
        active: list[RasterProductModel],
        alignment_groups: dict[str, list[str]],
    ) -> tuple[bool, bool, list[str], dict[str, Any]]:
        report_path = self.settings.pradan_processed_maps_dir / "ml_readiness_report.json"
        if report_path.is_file():
            try:
                data = json.loads(report_path.read_text(encoding="utf-8"))
                return (
                    bool(data.get("ml_sample_ready", False)),
                    bool(data.get("ml_executed", False)),
                    list(data.get("reasons", [])),
                    dict(data.get("tiers", {})),
                )
            except ValueError:
                pass
        numeric_v1 = [
            r for r in active if r.representation_kind == REPRESENTATION_NUMERIC_ABUNDANCE
        ]
        reasons: list[str] = []
        if not numeric_v1:
            reasons.append(
                "Active L2 elemental layers are RGBA display GeoTIFFs lacking scalar wt% values."
            )
        if len(alignment_groups) > 1:
            reasons.append(
                "Active products occupy multiple distinct raster grids and cannot be raw-joined."
            )
        return len(numeric_v1) >= 2, False, reasons, {}

    def _source_tif_path(self, row: RasterProductModel) -> Path | None:
        search_roots = [*self.settings.pradan_raw_map_dirs, self.settings.pradan_raw_root_dir]
        for root in search_roots:
            try:
                candidate = resolve_safe_under(root, row.source_path_reference)
            except PermissionError:
                continue
            if candidate.is_file():
                return candidate
        return None

    def _sample_product_window(
        self,
        row: RasterProductModel,
        tif_path: Path,
        latitude: float,
        longitude: float,
        acknowledgement: str,
    ) -> PixelSampleOut:
        # Quick outer bounds rejection before affine inversion
        out_of_bounds = (
            longitude < row.bounds_west
            or longitude >= row.bounds_east
            or latitude <= row.bounds_south
            or latitude > row.bounds_north
        )
        if out_of_bounds and not (longitude == row.bounds_east or latitude == row.bounds_south):
            return self._build_sample_out(
                row=row,
                latitude=latitude,
                longitude=longitude,
                acknowledgement=acknowledgement,
                pixel=None,
                in_coverage=False,
                valid=False,
                status="outside_coverage",
                warning=(
                    f"Requested coordinate ({latitude:.4f} deg, {longitude:.4f} deg) lies "
                    f"outside layer bounds [{row.bounds_west:.4f}, {row.bounds_east:.4f}] x "
                    f"[{row.bounds_south:.4f}, {row.bounds_north:.4f}]."
                ),
            )

        stat = tif_path.stat()
        hdr = _cached_raster_header(str(tif_path), stat.st_mtime_ns)
        transform = hdr["transform"]
        col_f, row_f = ~transform @ (longitude, latitude)
        col = int(math.floor(col_f))
        px_row = int(math.floor(row_f))

        # Clamp exact right/bottom boundary pixel when lon == east or lat == south
        if col == hdr["width"] and abs(longitude - row.bounds_east) <= 1e-9:
            col = hdr["width"] - 1
        if px_row == hdr["height"] and abs(latitude - row.bounds_south) <= 1e-9:
            px_row = hdr["height"] - 1

        if col < 0 or col >= hdr["width"] or px_row < 0 or px_row >= hdr["height"]:
            return self._build_sample_out(
                row=row,
                latitude=latitude,
                longitude=longitude,
                acknowledgement=acknowledgement,
                pixel=None,
                in_coverage=False,
                valid=False,
                status="outside_coverage",
                warning="Requested coordinate maps outside raster dimensions.",
            )

        pixel_coord = PixelCoordinateOut(col=col, row=px_row)
        win = Window(col, px_row, 1, 1)

        with rasterio.open(tif_path) as src:
            if not row.numeric_values_available and src.count >= 4:
                rgba_vals = [int(src.read(b, window=win)[0, 0]) for b in range(1, 5)]
                alpha = rgba_vals[3]
                if alpha == 0:
                    return self._build_sample_out(
                        row=row,
                        latitude=latitude,
                        longitude=longitude,
                        acknowledgement=acknowledgement,
                        pixel=pixel_coord,
                        in_coverage=True,
                        valid=False,
                        status="nodata",
                        raw_rgba=rgba_vals,
                        warning="No valid derived measurement at this pixel (Alpha = 0).",
                    )
                return self._build_sample_out(
                    row=row,
                    latitude=latitude,
                    longitude=longitude,
                    acknowledgement=acknowledgement,
                    pixel=pixel_coord,
                    in_coverage=True,
                    valid=True,
                    status="display_only_rgba",
                    raw_rgba=rgba_vals,
                    warning=(
                        "Valid pixel coverage confirmed, but PRADAN v2 GeoTIFF encodes "
                        "pre-rendered RGBA colors without scalar wt% calibration metadata; "
                        "numeric value is withheld."
                    ),
                )

            arr1 = src.read(1, window=win, masked=True)
            is_masked = bool(np.ma.getmaskarray(arr1)[0, 0])
            raw_val = float(arr1.data[0, 0])
            scaled_val = raw_val * hdr["scale"] + hdr["offset"]
            if is_masked or not math.isfinite(scaled_val):
                return self._build_sample_out(
                    row=row,
                    latitude=latitude,
                    longitude=longitude,
                    acknowledgement=acknowledgement,
                    pixel=pixel_coord,
                    in_coverage=True,
                    valid=False,
                    status="nodata",
                    warning=f"No valid derived measurement at pixel (nodata = {row.nodata_value}).",
                )

            aux_val: float | None = None
            aux_note: str | None = None
            if src.count >= 2:
                arr2 = src.read(2, window=win, masked=True)
                if not bool(np.ma.getmaskarray(arr2)[0, 0]):
                    v2 = float(arr2.data[0, 0])
                    if math.isfinite(v2):
                        aux_val = v2
                        aux_note = (
                            "Unlabelled Band 2 float32 value preserved from source GeoTIFF "
                            "(not confirmed as uncertainty in XML)."
                        )

            boundary_warning = _detect_boundary_warning(row, scaled_val)
            warnings: list[str] = [boundary_warning] if boundary_warning else []
            if row.representation_kind == REPRESENTATION_NUMERIC_ABUNDANCE:
                warnings.append(
                    "No per-pixel uncertainty or verified quality-flag band supplied in V1 file."
                )

            return self._build_sample_out(
                row=row,
                latitude=latitude,
                longitude=longitude,
                acknowledgement=acknowledgement,
                pixel=pixel_coord,
                in_coverage=True,
                valid=True,
                status="valid",
                value=scaled_val,
                auxiliary_band_value=aux_val,
                auxiliary_band_note=aux_note,
                warning=boundary_warning,
                warnings=warnings,
                boundary_warning=boundary_warning,
            )

    @staticmethod
    def _build_sample_out(
        *,
        row: RasterProductModel,
        latitude: float,
        longitude: float,
        acknowledgement: str,
        pixel: PixelCoordinateOut | None,
        in_coverage: bool,
        valid: bool,
        status: str,
        value: float | None = None,
        auxiliary_band_value: float | None = None,
        auxiliary_band_note: str | None = None,
        raw_rgba: list[int] | None = None,
        warning: str | None = None,
        warnings: list[str] | None = None,
        boundary_warning: str | None = None,
    ) -> PixelSampleOut:
        combined_warnings = list(warnings or [])
        if warning and warning not in combined_warnings:
            combined_warnings.insert(0, warning)
        return PixelSampleOut(
            product_id=row.product_id,
            display_name=row.display_name,
            map_kind=row.map_kind,
            representation_kind=row.representation_kind,
            element=row.element,
            processing_level=row.processing_level,
            version=row.product_version,
            observation_start=row.start_time,
            observation_end=row.end_time,
            requested_coordinate=RequestedCoordinateOut(
                latitude=latitude,
                longitude=longitude,
                latitude_convention=row.latitude_convention,
                longitude_convention=row.longitude_convention,
            ),
            pixel=pixel,
            in_coverage=in_coverage,
            valid=valid,
            status=status,
            value=value,
            auxiliary_band_value=auxiliary_band_value,
            auxiliary_band_note=auxiliary_band_note,
            raw_rgba=raw_rgba,
            numeric_values_available=row.numeric_values_available,
            uncertainty_available=bool(row.uncertainty_available),
            quality_flags_available=bool(row.quality_flags_available),
            unit=row.unit,
            resolution=MapResolutionOut(
                pixel_size_x=row.pixel_size_x,
                pixel_size_y=row.pixel_size_y,
            ),
            grid_id=row.grid_id,
            alignment_group=row.alignment_group,
            checksum_sha256=row.checksum_sha256,
            source_filename=row.source_filename,
            acknowledgement=acknowledgement,
            warning=warning,
            warnings=combined_warnings,
            boundary_warning=boundary_warning,
            provenance={
                "source_archive": PRADAN_SOURCE_ARCHIVE,
                "source_path_reference": row.source_path_reference,
                "source_filename": row.source_filename,
                "xml_filename": row.xml_filename,
                "checksum_sha256": row.checksum_sha256,
                "grid_id": row.grid_id,
                "scientific_role": row.scientific_role,
            },
        )

    @staticmethod
    def _to_summary(row: RasterProductModel, acknowledgement: str) -> RasterLayerSummaryOut:
        return RasterLayerSummaryOut(
            id=row.product_id,
            product_id=row.product_id,
            display_name=row.display_name,
            map_kind=row.map_kind,
            representation_kind=row.representation_kind,
            scientific_role=row.scientific_role,
            element=row.element,
            numerator_element=row.numerator_element,
            denominator_element=row.denominator_element,
            unit=row.unit,
            numeric_values_available=row.numeric_values_available,
            uncertainty_available=bool(row.uncertainty_available),
            quality_flags_available=bool(row.quality_flags_available),
            range_warning=row.range_warning,
            source_directory_kind=row.source_directory_kind,
            version=row.product_version,
            processing_level=row.processing_level,
            start_time=row.start_time,
            end_time=row.end_time,
            bounds=MapBoundsOut(
                west=row.bounds_west,
                south=row.bounds_south,
                east=row.bounds_east,
                north=row.bounds_north,
            ),
            resolution=MapResolutionOut(
                pixel_size_x=row.pixel_size_x,
                pixel_size_y=row.pixel_size_y,
            ),
            valid_range=ValueRangeOut(min=row.valid_min, max=row.valid_max),
            display_range=ValueRangeOut(min=row.display_min, max=row.display_max),
            coverage_percentage=row.coverage_percentage,
            grid_id=row.grid_id,
            alignment_group=row.alignment_group,
            requires_resampling_for_joint_analysis=bool(row.requires_resampling_for_joint_analysis),
            validation_status=row.validation_status,
            acknowledgement=acknowledgement,
        )


def _detect_boundary_warning(row: RasterProductModel, value: float) -> str | None:
    if row.representation_kind != REPRESENTATION_NUMERIC_ABUNDANCE:
        return None
    elem = (row.element or "").strip()
    if elem == "Al" and abs(value - AL_UPPER_CAP_WT_PCT) <= BOUNDARY_MATCH_EPSILON:
        return (
            "Al upper boundary notice: value reaches 20.0 wt%, the observed upper ceiling of "
            "the CLASS V1 Al map (possible saturation capping; pixel remains valid)."
        )
    if elem == "Fe":
        if abs(value - FE_LOWER_FLOOR_WT_PCT) <= BOUNDARY_MATCH_EPSILON:
            return (
                "Fe lower boundary notice: value reaches 1.0 wt%, the observed lower floor of "
                "the CLASS V1 Fe map (possible floor clamping; pixel remains valid)."
            )
        if abs(value - FE_UPPER_CAP_WT_PCT) <= BOUNDARY_MATCH_EPSILON:
            return (
                "Fe upper boundary notice: value reaches 20.0 wt%, the observed upper ceiling of "
                "the CLASS V1 Fe map (possible saturation capping; pixel remains valid)."
            )
    return None


def _parse_json_list(raw: str) -> list[str]:
    try:
        parsed = json.loads(raw)
        if isinstance(parsed, list):
            return [str(item) for item in parsed]
    except ValueError:
        pass
    return []


def _parse_json_dict(raw: str) -> dict[str, Any]:
    try:
        parsed = json.loads(raw)
        if isinstance(parsed, dict):
            return parsed
    except ValueError:
        pass
    return {}
