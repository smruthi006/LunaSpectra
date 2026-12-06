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
from app.core.constants import PRADAN_ACKNOWLEDGEMENT
from app.db.models import RasterProductModel
from app.repositories.maps import MapRepository
from app.schemas.map import (
    MapBoundsOut,
    MapLegendOut,
    MapResolutionOut,
    MapsSummaryOut,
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
        return MapLegendOut(
            product_id=row.product_id,
            display_name=row.display_name,
            map_kind=row.map_kind,
            is_ratio=is_ratio,
            unit=row.unit,
            numeric_values_available=row.numeric_values_available,
            colormap="plasma" if is_ratio else "source_rgba",
            normalization=(
                "2nd-98th percentile linear display stretch (visual only)"
                if is_ratio
                else "Source RGBA display palette"
            ),
            display_min=row.display_min,
            display_max=row.display_max,
            valid_min=row.valid_min,
            valid_max=row.valid_max,
            ticks=[],
            nodata_label=(
                f"Transparent (nodata = {row.nodata_value})"
                if row.nodata_value is not None
                else "Transparent (Alpha = 0)"
            ),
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
                    PixelSampleOut(
                        product_id=row.product_id,
                        display_name=row.display_name,
                        map_kind=row.map_kind,
                        element=row.element,
                        requested_coordinate=RequestedCoordinateOut(
                            latitude=latitude,
                            longitude=longitude,
                            latitude_convention=row.latitude_convention,
                            longitude_convention=row.longitude_convention,
                        ),
                        pixel=None,
                        in_coverage=False,
                        valid=False,
                        status="raster_file_unavailable",
                        value=None,
                        auxiliary_band_value=None,
                        auxiliary_band_note=None,
                        raw_rgba=None,
                        numeric_values_available=row.numeric_values_available,
                        unit=row.unit,
                        resolution=MapResolutionOut(
                            pixel_size_x=row.pixel_size_x,
                            pixel_size_y=row.pixel_size_y,
                        ),
                        alignment_group=row.alignment_group,
                        checksum_sha256=row.checksum_sha256,
                        source_filename=row.source_filename,
                        acknowledgement=ack,
                        warning="Source GeoTIFF file is absent from local data/raw directory.",
                    )
                )
                continue
            samples.append(self._sample_product_window(row, tif_path, latitude, longitude, ack))

        notes = [
            "Each layer is sampled on its own native affine transform and resolution without "
            "cross-grid interpolation.",
            "L2 v2 abundance GeoTIFFs (Al, Fe, Mg, Na, Si; 3000x3000) store pre-rendered RGBA "
            "colors without wt% LUT metadata, so valid coverage reports value=null.",
            "L1.5 combined ratio GeoTIFFs (Al/Si, Mg/Al; 1024x2048) return exact float32 Band-1 "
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

        elements = sorted(
            {r.element for r in active if r.map_kind == "elemental_abundance" and r.element}
        )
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

        ml_ready, ml_reasons = self._read_ml_readiness(active, alignment_groups)
        return MapsSummaryOut(
            active_layer_count=len(active),
            rejected_layer_count=rejected,
            elements_available=elements,
            ratios_available=ratios,
            total_valid_pixels=sum(r.valid_pixel_count for r in active),
            coverage_by_layer=coverage_by_layer,
            versions=versions,
            units=units,
            validation_warnings=warnings,
            alignment_groups=alignment_groups,
            ml_sample_ready=ml_ready,
            ml_sample_status="ready" if ml_ready else "withheld_scientific_guard",
            ml_readiness_reasons=ml_reasons,
            source_archive=ds.source_archive if ds else None,
            acknowledgement=self._acknowledgement(),
        )

    def _read_ml_readiness(
        self,
        active: list[RasterProductModel],
        alignment_groups: dict[str, list[str]],
    ) -> tuple[bool, list[str]]:
        report_path = self.settings.pradan_processed_maps_dir / "ml_readiness_report.json"
        if report_path.is_file():
            try:
                data = json.loads(report_path.read_text(encoding="utf-8"))
                return bool(data.get("ml_sample_ready", False)), list(data.get("reasons", []))
            except ValueError:
                pass
        reasons: list[str] = []
        if any(not r.numeric_values_available for r in active):
            reasons.append(
                "Active L2 elemental layers are RGBA display GeoTIFFs lacking scalar wt% values."
            )
        if len(alignment_groups) > 1:
            reasons.append(
                "Active products occupy multiple distinct raster grids/epochs and cannot be joined."
            )
        return len(reasons) == 0 and len(active) > 0, reasons

    def _source_tif_path(self, row: RasterProductModel) -> Path | None:
        try:
            candidate = resolve_safe_under(
                self.settings.pradan_raw_maps_dir, row.source_path_reference
            )
        except PermissionError:
            return None
        return candidate if candidate.is_file() else None

    def _sample_product_window(
        self,
        row: RasterProductModel,
        tif_path: Path,
        latitude: float,
        longitude: float,
        acknowledgement: str,
    ) -> PixelSampleOut:
        req = RequestedCoordinateOut(
            latitude=latitude,
            longitude=longitude,
            latitude_convention=row.latitude_convention,
            longitude_convention=row.longitude_convention,
        )
        res_out = MapResolutionOut(pixel_size_x=row.pixel_size_x, pixel_size_y=row.pixel_size_y)

        # Quick outer bounds rejection before affine inversion
        out_of_bounds = (
            longitude < row.bounds_west
            or longitude >= row.bounds_east
            or latitude <= row.bounds_south
            or latitude > row.bounds_north
        )
        if out_of_bounds and not (
            longitude == row.bounds_east or latitude == row.bounds_south
        ):
            return PixelSampleOut(
                product_id=row.product_id,
                display_name=row.display_name,
                map_kind=row.map_kind,
                element=row.element,
                requested_coordinate=req,
                pixel=None,
                in_coverage=False,
                valid=False,
                status="outside_coverage",
                value=None,
                auxiliary_band_value=None,
                auxiliary_band_note=None,
                raw_rgba=None,
                numeric_values_available=row.numeric_values_available,
                unit=row.unit,
                resolution=res_out,
                alignment_group=row.alignment_group,
                checksum_sha256=row.checksum_sha256,
                source_filename=row.source_filename,
                acknowledgement=acknowledgement,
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
            return PixelSampleOut(
                product_id=row.product_id,
                display_name=row.display_name,
                map_kind=row.map_kind,
                element=row.element,
                requested_coordinate=req,
                pixel=None,
                in_coverage=False,
                valid=False,
                status="outside_coverage",
                value=None,
                auxiliary_band_value=None,
                auxiliary_band_note=None,
                raw_rgba=None,
                numeric_values_available=row.numeric_values_available,
                unit=row.unit,
                resolution=res_out,
                alignment_group=row.alignment_group,
                checksum_sha256=row.checksum_sha256,
                source_filename=row.source_filename,
                acknowledgement=acknowledgement,
                warning="Requested coordinate maps outside raster dimensions.",
            )

        pixel_coord = PixelCoordinateOut(col=col, row=px_row)
        win = Window(col, px_row, 1, 1)

        with rasterio.open(tif_path) as src:
            if not row.numeric_values_available and src.count >= 4:
                rgba_vals = [int(src.read(b, window=win)[0, 0]) for b in range(1, 5)]
                alpha = rgba_vals[3]
                if alpha == 0:
                    return PixelSampleOut(
                        product_id=row.product_id,
                        display_name=row.display_name,
                        map_kind=row.map_kind,
                        element=row.element,
                        requested_coordinate=req,
                        pixel=pixel_coord,
                        in_coverage=True,
                        valid=False,
                        status="nodata",
                        value=None,
                        auxiliary_band_value=None,
                        auxiliary_band_note=None,
                        raw_rgba=rgba_vals,
                        numeric_values_available=False,
                        unit=row.unit,
                        resolution=res_out,
                        alignment_group=row.alignment_group,
                        checksum_sha256=row.checksum_sha256,
                        source_filename=row.source_filename,
                        acknowledgement=acknowledgement,
                        warning="No valid derived measurement at this pixel (Alpha = 0).",
                    )
                return PixelSampleOut(
                    product_id=row.product_id,
                    display_name=row.display_name,
                    map_kind=row.map_kind,
                    element=row.element,
                    requested_coordinate=req,
                    pixel=pixel_coord,
                    in_coverage=True,
                    valid=True,
                    status="display_only_rgba",
                    value=None,
                    auxiliary_band_value=None,
                    auxiliary_band_note=None,
                    raw_rgba=rgba_vals,
                    numeric_values_available=False,
                    unit=row.unit,
                    resolution=res_out,
                    alignment_group=row.alignment_group,
                    checksum_sha256=row.checksum_sha256,
                    source_filename=row.source_filename,
                    acknowledgement=acknowledgement,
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
                return PixelSampleOut(
                    product_id=row.product_id,
                    display_name=row.display_name,
                    map_kind=row.map_kind,
                    element=row.element,
                    requested_coordinate=req,
                    pixel=pixel_coord,
                    in_coverage=True,
                    valid=False,
                    status="nodata",
                    value=None,
                    auxiliary_band_value=None,
                    auxiliary_band_note=None,
                    raw_rgba=None,
                    numeric_values_available=True,
                    unit=row.unit,
                    resolution=res_out,
                    alignment_group=row.alignment_group,
                    checksum_sha256=row.checksum_sha256,
                    source_filename=row.source_filename,
                    acknowledgement=acknowledgement,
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

            return PixelSampleOut(
                product_id=row.product_id,
                display_name=row.display_name,
                map_kind=row.map_kind,
                element=row.element,
                requested_coordinate=req,
                pixel=pixel_coord,
                in_coverage=True,
                valid=True,
                status="valid",
                value=scaled_val,
                auxiliary_band_value=aux_val,
                auxiliary_band_note=aux_note,
                raw_rgba=None,
                numeric_values_available=True,
                unit=row.unit,
                resolution=res_out,
                alignment_group=row.alignment_group,
                checksum_sha256=row.checksum_sha256,
                source_filename=row.source_filename,
                acknowledgement=acknowledgement,
                warning=None,
            )

    @staticmethod
    def _to_summary(row: RasterProductModel, acknowledgement: str) -> RasterLayerSummaryOut:
        return RasterLayerSummaryOut(
            id=row.product_id,
            product_id=row.product_id,
            display_name=row.display_name,
            map_kind=row.map_kind,
            element=row.element,
            numerator_element=row.numerator_element,
            denominator_element=row.denominator_element,
            unit=row.unit,
            numeric_values_available=row.numeric_values_available,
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
            alignment_group=row.alignment_group,
            validation_status=row.validation_status,
            acknowledgement=acknowledgement,
        )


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
