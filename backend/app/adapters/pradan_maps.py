"""PDS4 XML & GeoTIFF adapter for genuine PRADAN Chandrayaan-2 CLASS derived maps."""

from __future__ import annotations

import hashlib
import math
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import defusedxml.ElementTree as ET
import numpy as np
import rasterio
from app.core.constants import (
    ELEMENT_NAMES,
    PRADAN_ACKNOWLEDGEMENT,
    PRADAN_INSTRUMENT,
    PRADAN_MISSION,
    PRADAN_RASTER_DATASET_ID,
    PRADAN_RASTER_DATASET_NAME,
    PRADAN_SOURCE_ARCHIVE,
    PRADAN_SOURCE_URL,
)
from rasterio.enums import ColorInterp

REPO_ROOT = Path(__file__).resolve().parents[3]

_ELEMENT_PATTERN = re.compile(r"^ch2_cla_l2_map_([a-z]+)_v(\d+)$", re.IGNORECASE)
_RATIO_PATTERN = re.compile(r"^ch2_cla_l1-5_map_([a-z]+)-([a-z]+)_combined_v(\d+)$", re.IGNORECASE)


def _hash_file(path: Path, algorithm: str) -> str:
    h = hashlib.new(algorithm)
    with path.open("rb") as handle:
        while chunk := handle.read(65536):
            h.update(chunk)
    return h.hexdigest()


def sha256_file(path: Path) -> str:
    """Compute SHA-256 hex digest using bounded chunked streaming."""
    return _hash_file(path, "sha256")


def md5_file(path: Path) -> str:
    """Compute MD5 hex digest using bounded chunked streaming."""
    return _hash_file(path, "md5")


def _local_name(tag: str) -> str:
    if "}" in tag:
        return tag.split("}", 1)[1]
    return tag


def _find_child(elem: Any, *local_names: str) -> Any | None:
    current = elem
    for name in local_names:
        if current is None:
            return None
        match = None
        for child in current:
            if _local_name(child.tag) == name:
                match = child
                break
        current = match
    return current


def _find_text(elem: Any, *local_names: str) -> str | None:
    found = _find_child(elem, *local_names)
    if found is None or found.text is None:
        return None
    stripped = found.text.strip()
    return stripped or None


def _find_all_children(elem: Any, *local_names: str) -> list[Any]:
    if len(local_names) == 0:
        return []
    parent = _find_child(elem, *local_names[:-1]) if len(local_names) > 1 else elem
    if parent is None:
        return []
    target = local_names[-1]
    return [child for child in parent if _local_name(child.tag) == target]


def parse_pds4_label(xml_path: Path) -> dict[str, Any]:
    """Safely parse a PDS4 Product_Observational XML label with namespace awareness."""
    tree = ET.parse(xml_path)
    root = tree.getroot()
    if root is None:
        raise ValueError(f"Empty XML root in {xml_path.name}")

    root_tag = _local_name(root.tag)
    namespace = root.tag[1:].split("}", 1)[0] if root.tag.startswith("{") else ""

    ident = _find_child(root, "Identification_Area")
    obs_area = _find_child(root, "Observation_Area")
    file_area = _find_child(root, "File_Area_Observational")

    mod_details = []
    for detail in _find_all_children(ident, "Modification_History", "Modification_Detail"):
        mod_details.append(
            {
                "modification_date": _find_text(detail, "modification_date"),
                "version_id": _find_text(detail, "version_id"),
                "description": _find_text(detail, "description"),
            }
        )

    cit = _find_child(ident, "Citation_Information")
    citation = (
        {
            "author_list": _find_text(cit, "author_list"),
            "publication_year": _find_text(cit, "publication_year"),
            "description": _find_text(cit, "description"),
        }
        if cit is not None
        else None
    )

    observing_components = []
    for comp in _find_all_children(obs_area, "Observing_System", "Observing_System_Component"):
        observing_components.append(
            {
                "name": _find_text(comp, "name"),
                "type": _find_text(comp, "type"),
                "description": _find_text(comp, "description"),
            }
        )

    file_node = _find_child(file_area, "File")
    arr_node = _find_child(file_area, "Array_2D_Image")

    axes: dict[str, int] = {}
    for axis in _find_all_children(arr_node, "Axis_Array"):
        ax_name = _find_text(axis, "axis_name")
        ax_count = _find_text(axis, "elements")
        if ax_name and ax_count and ax_count.isdigit():
            axes[ax_name] = int(ax_count)

    # Check optional PDS4 spatial/display dictionaries explicitly rather than guessing
    discipline_area = _find_child(obs_area, "Discipline_Area")
    display_settings = _find_child(file_area, "Display_Settings")
    special_constants = _find_child(arr_node, "Special_Constants")

    raw_size = _find_text(file_node, "file_size")
    parsed_size = int(raw_size) if raw_size and raw_size.isdigit() else None

    return {
        "xml_filename": xml_path.name,
        "xml_namespace": namespace,
        "xml_root_tag": root_tag,
        "logical_identifier": _find_text(ident, "logical_identifier"),
        "xml_version_id": _find_text(ident, "version_id"),
        "title": _find_text(ident, "title"),
        "information_model_version": _find_text(ident, "information_model_version"),
        "product_class": _find_text(ident, "product_class"),
        "citation": citation,
        "modification_history": mod_details,
        "start_time": _find_text(obs_area, "Time_Coordinates", "start_date_time"),
        "stop_time": _find_text(obs_area, "Time_Coordinates", "stop_date_time"),
        "purpose": _find_text(obs_area, "Primary_Result_Summary", "purpose"),
        "processing_level": _find_text(obs_area, "Primary_Result_Summary", "processing_level"),
        "investigation_name": _find_text(obs_area, "Investigation_Area", "name"),
        "investigation_type": _find_text(obs_area, "Investigation_Area", "type"),
        "internal_reference_lidvid": _find_text(
            obs_area, "Investigation_Area", "Internal_Reference", "lidvid_reference"
        ),
        "observing_system_components": observing_components,
        "target_name": _find_text(obs_area, "Target_Identification", "name"),
        "target_type": _find_text(obs_area, "Target_Identification", "type"),
        "discipline_area_present": discipline_area is not None,
        "display_settings_present": display_settings is not None,
        "special_constants_present": special_constants is not None,
        "referenced_file_name": _find_text(file_node, "file_name"),
        "creation_date_time": _find_text(file_node, "creation_date_time"),
        "xml_file_size": parsed_size,
        "xml_md5_checksum": _find_text(file_node, "md5_checksum"),
        "comment": _find_text(file_node, "comment"),
        "xml_array_offset": _find_text(arr_node, "offset"),
        "xml_array_axes": _find_text(arr_node, "axes"),
        "xml_array_axis_order": _find_text(arr_node, "axis_index_order"),
        "xml_array_data_type": _find_text(arr_node, "Element_Array", "data_type"),
        "xml_array_lines": axes.get("Line"),
        "xml_array_samples": axes.get("Sample"),
    }


@dataclass(frozen=True)
class ProductSemantics:
    product_id: str
    map_kind: str
    element: str | None
    numerator_element: str | None
    denominator_element: str | None
    product_version: str
    processing_level: str
    display_name: str
    unit_hint_from_xml: str


def classify_product_semantics(
    stem: str,
    xml_meta: dict[str, Any] | None,
) -> ProductSemantics:
    """Derive canonical map identity strictly from filename and verified PDS4 XML metadata."""
    comment = (xml_meta or {}).get("comment") or ""
    xml_proc_level = (xml_meta or {}).get("processing_level") or "Derived"

    m_elem = _ELEMENT_PATTERN.match(stem)
    if m_elem:
        elem_sym = m_elem.group(1).capitalize()
        ver = f"v{m_elem.group(2)}"
        elem_name = ELEMENT_NAMES.get(elem_sym, elem_sym)
        unit_hint = "wt%" if "wt%" in comment.lower() else "unspecified"
        return ProductSemantics(
            product_id=stem.lower(),
            map_kind="elemental_abundance",
            element=elem_sym,
            numerator_element=None,
            denominator_element=None,
            product_version=ver,
            processing_level="L2" if "_l2_" in stem.lower() else xml_proc_level,
            display_name=f"{elem_name} ({elem_sym}) Abundance Map",
            unit_hint_from_xml=unit_hint,
        )

    m_ratio = _RATIO_PATTERN.match(stem)
    if m_ratio:
        num = m_ratio.group(1).capitalize()
        den = m_ratio.group(2).capitalize()
        ver = f"v{m_ratio.group(3)}"
        ratio_sym = f"{num}/{den}"
        unit_hint = (
            "line intensity ratio (dimensionless)"
            if "line intensity ratio" in comment.lower()
            else "ratio (dimensionless)"
        )
        return ProductSemantics(
            product_id=stem.lower(),
            map_kind="elemental_ratio",
            element=ratio_sym,
            numerator_element=num,
            denominator_element=den,
            product_version=ver,
            processing_level="L1.5" if "_l1-5_" in stem.lower() else xml_proc_level,
            display_name=f"{ratio_sym} Line Intensity Ratio Map",
            unit_hint_from_xml=unit_hint,
        )

    return ProductSemantics(
        product_id=stem.lower(),
        map_kind="unknown",
        element=None,
        numerator_element=None,
        denominator_element=None,
        product_version="v1",
        processing_level=xml_proc_level,
        display_name=stem,
        unit_hint_from_xml="unspecified",
    )


def _is_rgba_display_raster(src: Any) -> bool:
    return bool(
        src.count == 4
        and src.dtypes[0] == "uint8"
        and tuple(src.colorinterp[:4])
        == (ColorInterp.red, ColorInterp.green, ColorInterp.blue, ColorInterp.alpha)
    )


def inspect_geotiff_windowed(tif_path: Path) -> dict[str, Any]:
    """Inspect GeoTIFF structure and compute exact valid pixel stats via block windows."""
    with rasterio.open(tif_path) as src:
        width = int(src.width)
        height = int(src.height)
        band_count = int(src.count)
        dtypes = [str(dt) for dt in src.dtypes]
        colorinterp = [c.name for c in src.colorinterp]
        crs_text = src.crs.to_wkt() if src.crs else None
        epsg = src.crs.to_epsg() if src.crs else None
        is_geographic = bool(src.crs.is_geographic) if src.crs else None
        transform = tuple(float(v) for v in src.transform)[:6]
        bounds = (
            float(src.bounds.left),
            float(src.bounds.bottom),
            float(src.bounds.right),
            float(src.bounds.top),
        )
        res = (float(src.res[0]), float(src.res[1]))
        nodata = float(src.nodata) if src.nodata is not None else None
        scale = float(src.scales[0]) if src.scales else 1.0
        offset = float(src.offsets[0]) if src.offsets else 0.0
        compression = str(src.compression.name) if src.compression else None
        is_tiled = bool(
            src.block_shapes
            and (src.block_shapes[0][0] < height and src.block_shapes[0][1] < width)
        )
        block_shapes = [[int(x) for x in blk] for blk in src.block_shapes]
        overviews = [list(src.overviews(i)) for i in src.indexes]
        mask_flags = [[flag.name for flag in band_flags] for band_flags in src.mask_flag_enums]
        is_rgba = _is_rgba_display_raster(src)

        total_pixels = width * height
        valid_pixels = 0
        nodata_pixels = 0
        non_finite_unmasked = 0

        if is_rgba:
            # Accumulate exact Band-1 Red histogram over alpha > 0 without loading whole 36 MB
            hist = np.zeros(256, dtype=np.int64)
            for _, window in src.block_windows(1):
                band1 = src.read(1, window=window)
                alpha = src.read(4, window=window)
                valid_mask = alpha > 0
                n_val = int(valid_mask.sum())
                valid_pixels += n_val
                nodata_pixels += int(alpha.size - n_val)
                if n_val > 0:
                    vals = band1[valid_mask]
                    hist += np.bincount(vals.ravel(), minlength=256)

            rgba_b1_stats = _stats_from_uint8_histogram(hist)
            valid_min = valid_max = valid_mean = valid_median = valid_stddev = None
            p02 = p98 = None
            band2_summary = None
        else:
            rgba_b1_stats = None
            valid_chunks: list[np.ndarray] = []
            b2_chunks: list[np.ndarray] = []
            b2_mask_matches = True

            for _, window in src.block_windows(1):
                arr = src.read(1, window=window, masked=True)
                unmasked = ~np.ma.getmaskarray(arr)
                data_raw = np.asarray(arr.data, dtype=np.float64)
                if scale != 1.0 or offset != 0.0:
                    data_scaled = data_raw * scale + offset
                else:
                    data_scaled = data_raw

                finite_mask = np.isfinite(data_scaled)
                non_finite_unmasked += int(np.sum(unmasked & ~finite_mask))
                valid_mask = unmasked & finite_mask
                n_val = int(valid_mask.sum())
                valid_pixels += n_val
                nodata_pixels += int(data_raw.size - n_val)

                if n_val > 0:
                    valid_chunks.append(data_scaled[valid_mask].astype(np.float32, copy=False))

                if band_count >= 2:
                    arr2 = src.read(2, window=window, masked=True)
                    m2 = ~np.ma.getmaskarray(arr2)
                    if not np.array_equal(unmasked, m2):
                        b2_mask_matches = False
                    if n_val > 0:
                        d2 = np.asarray(arr2.data, dtype=np.float32)
                        v2 = d2[valid_mask]
                        v2 = v2[np.isfinite(v2)]
                        if v2.size > 0:
                            b2_chunks.append(v2)

            if valid_chunks:
                combined = np.concatenate(valid_chunks)
                valid_min = float(np.min(combined))
                valid_max = float(np.max(combined))
                valid_mean = float(np.mean(combined, dtype=np.float64))
                valid_median = float(np.median(combined))
                valid_stddev = float(np.std(combined, dtype=np.float64))
                q02, q98 = np.percentile(combined, [2.0, 98.0])
                p02 = float(q02)
                p98 = float(q98)
            else:
                valid_min = valid_max = valid_mean = valid_median = valid_stddev = None
                p02 = p98 = None

            if band_count >= 2 and b2_chunks:
                c2 = np.concatenate(b2_chunks)
                band2_summary = {
                    "present": True,
                    "mask_matches_band1": b2_mask_matches,
                    "min": float(np.min(c2)),
                    "max": float(np.max(c2)),
                    "mean": float(np.mean(c2, dtype=np.float64)),
                    "median": float(np.median(c2)),
                }
            elif band_count >= 2:
                band2_summary = {"present": True, "mask_matches_band1": b2_mask_matches}
            else:
                band2_summary = None

        coverage_pct = round(100.0 * valid_pixels / total_pixels, 4) if total_pixels else 0.0

    return {
        "driver": src.driver,
        "width": width,
        "height": height,
        "band_count": band_count,
        "dtypes": dtypes,
        "primary_dtype": dtypes[0],
        "colorinterp": colorinterp,
        "is_rgba_display": is_rgba,
        "crs_wkt": crs_text,
        "epsg": epsg,
        "is_geographic": is_geographic,
        "affine_transform": list(transform),
        "bounds": {
            "west": bounds[0],
            "south": bounds[1],
            "east": bounds[2],
            "north": bounds[3],
        },
        "pixel_size_x": res[0],
        "pixel_size_y": res[1],
        "nodata_value": nodata,
        "mask_flags": mask_flags,
        "compression": compression,
        "is_tiled": is_tiled,
        "block_shapes": block_shapes,
        "overviews": overviews,
        "scale": scale,
        "offset": offset,
        "total_pixels": total_pixels,
        "valid_pixel_count": valid_pixels,
        "nodata_pixel_count": nodata_pixels,
        "non_finite_unmasked_count": non_finite_unmasked,
        "coverage_percentage": coverage_pct,
        "valid_min": valid_min,
        "valid_max": valid_max,
        "valid_mean": valid_mean,
        "valid_median": valid_median,
        "valid_stddev": valid_stddev,
        "display_p02": p02,
        "display_p98": p98,
        "rgba_band1_diagnostics": rgba_b1_stats,
        "band2_summary": band2_summary,
    }


def _stats_from_uint8_histogram(hist: np.ndarray) -> dict[str, float | int | None]:
    total = int(hist.sum())
    if total == 0:
        return {"min": None, "max": None, "mean": None, "median": None, "stddev": None}
    nz = np.nonzero(hist)[0]
    vmin = int(nz[0])
    vmax = int(nz[-1])
    vals = np.arange(256, dtype=np.float64)
    mean = float(np.sum(vals * hist) / total)
    var = float(np.sum(((vals - mean) ** 2) * hist) / total)
    cdf = np.cumsum(hist)
    med_idx = int(np.searchsorted(cdf, (total - 1) // 2))
    return {
        "min": float(vmin),
        "max": float(vmax),
        "mean": mean,
        "median": float(med_idx),
        "stddev": math.sqrt(var),
    }


def validate_product_pair(
    tif_path: Path | None,
    xml_path: Path | None,
    tif_info: dict[str, Any] | None,
    xml_meta: dict[str, Any] | None,
    semantics: ProductSemantics,
    actual_tif_size: int | None,
    actual_tif_md5: str | None,
) -> tuple[str, list[str], list[str]]:
    """Validate paired GeoTIFF and PDS4 XML strictly; return (status, warnings, errors)."""
    warnings: list[str] = []
    errors: list[str] = []

    if tif_path is None or not tif_path.is_file():
        errors.append("MISSING_TIFF: GeoTIFF file is absent.")
        return "invalid", warnings, errors

    if xml_path is None or not xml_path.is_file() or xml_meta is None:
        errors.append("MISSING_XML: Matching PDS4 XML label is absent or unparseable.")
        return "invalid", warnings, errors

    if tif_info is None:
        errors.append("UNREADABLE_TIFF: GeoTIFF could not be opened by Rasterio.")
        return "invalid", warnings, errors

    ref_name = xml_meta.get("referenced_file_name")
    if ref_name and ref_name != tif_path.name:
        errors.append(f"XML_FILENAME_MISMATCH: XML references '{ref_name}' != '{tif_path.name}'.")

    xml_size = xml_meta.get("xml_file_size")
    if xml_size is not None and actual_tif_size is not None and xml_size != actual_tif_size:
        errors.append(
            f"FILE_SIZE_MISMATCH: XML specifies {xml_size} bytes, actual file is {actual_tif_size}."
        )

    xml_md5 = xml_meta.get("xml_md5_checksum")
    if xml_md5 and actual_tif_md5 and xml_md5.lower() != actual_tif_md5.lower():
        errors.append(f"MD5_MISMATCH: XML MD5 '{xml_md5}' != actual MD5 '{actual_tif_md5}'.")

    if tif_info["width"] <= 0 or tif_info["height"] <= 0 or tif_info["band_count"] < 1:
        errors.append("INVALID_DIMENSIONS: GeoTIFF must have positive width, height, and bands.")

    if tif_info["non_finite_unmasked_count"] > 0:
        errors.append("NON_FINITE_UNMASKED_PIXELS: Unmasked pixels contain NaN or Inf values.")

    if tif_info["valid_pixel_count"] <= 0:
        errors.append("ZERO_VALID_COVERAGE: Raster has zero valid (non-nodata) pixels.")

    bounds = tif_info["bounds"]
    west, south, east, north = bounds["west"], bounds["south"], bounds["east"], bounds["north"]
    if not all(math.isfinite(v) for v in (west, south, east, north)):
        errors.append("NON_FINITE_BOUNDS: Bounding box contains non-finite numbers.")
    else:
        if south < -90.001 or north > 90.001 or south >= north:
            errors.append(
                f"INVALID_LUNAR_LATITUDE_BOUNDS: south={south}, north={north} out of [-90, 90]."
            )
        if west >= east or west < -180.001 or east > 360.001:
            errors.append(f"INVALID_LUNAR_LONGITUDE_BOUNDS: west={west}, east={east}.")

    # Check affine consistency against bounds
    a, b, c, d, e, f = tif_info["affine_transform"]
    if abs(b) > 1e-12 or abs(d) > 1e-12 or a <= 0 or e >= 0:
        errors.append(
            "UNSUPPORTED_ROTATED_OR_INVERTED_TRANSFORM: Expected north-up rectilinear grid."
        )
    expected_east = c + a * tif_info["width"]
    expected_south = f + e * tif_info["height"]
    if abs(expected_east - east) > 1e-5 or abs(expected_south - south) > 1e-5:
        errors.append(
            "TRANSFORM_BOUNDS_MISMATCH: Affine transform inconsistent with GeoTIFF bounds."
        )

    # Reject Earth-projected (non-degree) CRSs such as Web Mercator or UTM
    epsg = tif_info.get("epsg")
    is_geo = tif_info.get("is_geographic")
    if tif_info.get("crs_wkt") and is_geo is False:
        errors.append(
            f"UNSUPPORTED_PROJECTED_CRS: Projected CRS (EPSG={epsg}) without verified transform."
        )

    if errors:
        status = (
            "unsupported" if any(err.startswith("UNSUPPORTED_") for err in errors) else "invalid"
        )
        return status, warnings, errors

    # Non-fatal integrity warnings documented strictly
    xml_lines = xml_meta.get("xml_array_lines")
    xml_samples = xml_meta.get("xml_array_samples")
    xml_dtype = xml_meta.get("xml_array_data_type")
    if (
        xml_lines != tif_info["height"]
        or xml_samples != tif_info["width"]
        or (xml_dtype == "SignedLSB2" and tif_info["primary_dtype"] != "int16")
        or tif_info["band_count"] != 1
    ):
        warnings.append(
            f"XML_ARRAY_METADATA_MISMATCH: PDS4 XML <Array_2D_Image> lists "
            f"{xml_lines}x{xml_samples} {xml_dtype} (1x2D), while verified GeoTIFF header is "
            f"{tif_info['height']}x{tif_info['width']} {tif_info['primary_dtype']} "
            f"({tif_info['band_count']} bands). GeoTIFF header governs spatial raster decoding."
        )

    target_name = (xml_meta.get("target_name") or "").strip().lower()
    if target_name == "moon" and epsg == 4326:
        warnings.append(
            "TERRESTRIAL_CRS_TAG_ON_LUNAR_TARGET: Source GeoTIFF carries WGS 84 (EPSG:4326) "
            "header tags despite PDS4 target 'Moon'; treated as planetocentric lunar degrees "
            "[-180, 180] East-positive longitude and [-90, 90] latitude without Earth reprojection."
        )

    if tif_info["is_rgba_display"]:
        warnings.append(
            "RGBA_DISPLAY_ONLY_NO_SCALAR_LUT: Product is encoded as a 4-band uint8 RGBA raster "
            "(R,G,B display palette with Alpha=0 nodata mask) and omits a scalar wt% colorbar "
            "mapping table; quantitative wt% sampling at coordinates is withheld (null)."
        )

    if semantics.map_kind == "elemental_ratio" and tif_info["band_count"] >= 2:
        warnings.append(
            "UNLABELLED_SECONDARY_BAND: Band 1 stores the derived line intensity ratio; Band 2 is "
            "an unlabelled auxiliary float32 array in XML/TIFF, not confirmed as uncertainty."
        )

    if tif_info["nodata_value"] is None and not tif_info["is_rgba_display"]:
        warnings.append(
            "NO_EXPLICIT_NODATA_VALUE: GeoTIFF does not define an explicit nodata scalar."
        )

    status = "valid_with_warnings" if warnings else "valid"
    return status, warnings, errors


class PradanMapAdapter:
    """Inspects and validates genuine PRADAN Chandrayaan-2 CLASS derived map GeoTIFF/XML pairs."""

    def __init__(self, raw_dir: Path) -> None:
        self.raw_dir = raw_dir

    def describe_dataset(self) -> dict[str, Any]:
        return {
            "id": PRADAN_RASTER_DATASET_ID,
            "name": PRADAN_RASTER_DATASET_NAME,
            "mission": PRADAN_MISSION,
            "instrument": PRADAN_INSTRUMENT,
            "source_archive": PRADAN_SOURCE_ARCHIVE,
            "source_url": PRADAN_SOURCE_URL,
            "acknowledgement": PRADAN_ACKNOWLEDGEMENT,
            "data_origin": "mission_derived",
        }

    def inspect_all(self) -> dict[str, Any]:
        """Discover, pair, inspect, and validate every GeoTIFF and XML file under raw_dir."""
        if not self.raw_dir.is_dir():
            return {
                "raw_dir_exists": False,
                "dataset": self.describe_dataset(),
                "file_count": 0,
                "tif_count": 0,
                "xml_count": 0,
                "products": [],
                "unpaired_files": [],
                "alignment": {"aligned_groups": {}, "all_products_aligned": False},
            }

        tifs = {p.stem: p for p in sorted(self.raw_dir.glob("*.tif"))}
        xmls = {p.stem: p for p in sorted(self.raw_dir.glob("*.xml"))}
        all_stems = sorted(set(tifs.keys()) | set(xmls.keys()))

        products: list[dict[str, Any]] = []
        unpaired: list[str] = []

        for stem in all_stems:
            tif_path = tifs.get(stem)
            xml_path = xmls.get(stem)
            if tif_path is None or xml_path is None:
                if tif_path is not None:
                    unpaired.append(tif_path.name)
                if xml_path is not None:
                    unpaired.append(xml_path.name)

            tif_size = tif_path.stat().st_size if tif_path and tif_path.is_file() else None
            xml_size = xml_path.stat().st_size if xml_path and xml_path.is_file() else None
            tif_sha256 = sha256_file(tif_path) if tif_path and tif_path.is_file() else None
            tif_md5 = md5_file(tif_path) if tif_path and tif_path.is_file() else None
            xml_sha256 = sha256_file(xml_path) if xml_path and xml_path.is_file() else None

            xml_meta: dict[str, Any] | None = None
            xml_error: str | None = None
            if xml_path and xml_path.is_file():
                try:
                    xml_meta = parse_pds4_label(xml_path)
                except Exception as exc:  # noqa: BLE001
                    xml_error = str(exc)

            semantics = classify_product_semantics(stem, xml_meta)

            tif_info: dict[str, Any] | None = None
            tif_error: str | None = None
            if tif_path and tif_path.is_file():
                try:
                    tif_info = inspect_geotiff_windowed(tif_path)
                except Exception as exc:  # noqa: BLE001
                    tif_error = str(exc)

            status, warnings, errors = validate_product_pair(
                tif_path=tif_path,
                xml_path=xml_path,
                tif_info=tif_info,
                xml_meta=xml_meta,
                semantics=semantics,
                actual_tif_size=tif_size,
                actual_tif_md5=tif_md5,
            )
            if xml_error:
                errors.append(f"XML_PARSE_ERROR: {xml_error}")
                status = "invalid"
            if tif_error:
                errors.append(f"TIFF_OPEN_ERROR: {tif_error}")
                status = "invalid"

            is_rgba = bool(tif_info["is_rgba_display"]) if tif_info else False
            if semantics.map_kind == "elemental_abundance":
                canonical_unit = (
                    "wt% (RGBA display — numeric LUT absent in file)"
                    if is_rgba
                    else semantics.unit_hint_from_xml
                )
                numeric_avail = not is_rgba
            else:
                canonical_unit = semantics.unit_hint_from_xml
                numeric_avail = bool(tif_info and not is_rgba)

            alignment_group = (
                f"{tif_info['width']}x{tif_info['height']}_{tif_info['primary_dtype']}_"
                f"b{tif_info['band_count']}"
                if tif_info
                else "unreadable"
            )

            rel_tif = _safe_relative_ref(tif_path) if tif_path else f"missing:{stem}.tif"
            rel_xml = _safe_relative_ref(xml_path) if xml_path else f"missing:{stem}.xml"

            products.append(
                {
                    "id": semantics.product_id,
                    "product_id": semantics.product_id,
                    "logical_identifier": (xml_meta or {}).get("logical_identifier"),
                    "source_filename": tif_path.name if tif_path else f"{stem}.tif",
                    "xml_filename": xml_path.name if xml_path else f"{stem}.xml",
                    "source_path_reference": rel_tif,
                    "xml_path_reference": rel_xml,
                    "file_size": tif_size,
                    "xml_file_size": xml_size,
                    "checksum_sha256": tif_sha256,
                    "xml_checksum_sha256": xml_sha256,
                    "md5_checksum": tif_md5,
                    "product_version": semantics.product_version,
                    "processing_level": semantics.processing_level,
                    "map_kind": semantics.map_kind,
                    "element": semantics.element,
                    "numerator_element": semantics.numerator_element,
                    "denominator_element": semantics.denominator_element,
                    "display_name": semantics.display_name,
                    "unit": canonical_unit,
                    "numeric_values_available": numeric_avail,
                    "description": (xml_meta or {}).get("comment"),
                    "start_time": (xml_meta or {}).get("start_time"),
                    "end_time": (xml_meta or {}).get("stop_time"),
                    "longitude_convention": "planetocentric_east_positive_-180_to_180_deg",
                    "latitude_convention": "planetocentric_-90_to_90_deg",
                    "projection_name": (
                        "Simple Cylindrical (Lunar degrees; source tagged EPSG:4326)"
                        if tif_info and tif_info.get("epsg") == 4326
                        else "Simple Cylindrical (Lunar degrees)"
                    ),
                    "xml_metadata": xml_meta,
                    "geotiff_metadata": tif_info,
                    "alignment_group": alignment_group,
                    "validation_status": status,
                    "validation_warnings": warnings,
                    "validation_errors": errors,
                }
            )

        # Prefer higher versions if multiple versions share the same (map_kind, element)
        _flag_superseded_versions(products)

        alignment = analyze_grid_alignment(products)
        return {
            "raw_dir_exists": True,
            "dataset": self.describe_dataset(),
            "file_count": len(tifs) + len(xmls),
            "tif_count": len(tifs),
            "xml_count": len(xmls),
            "products": products,
            "unpaired_files": unpaired,
            "alignment": alignment,
        }


def _flag_superseded_versions(products: list[dict[str, Any]]) -> None:
    grouped: dict[tuple[str, str | None], list[dict[str, Any]]] = {}
    for prod in products:
        if prod["validation_status"] in ("valid", "valid_with_warnings"):
            key = (prod["map_kind"], prod["element"])
            grouped.setdefault(key, []).append(prod)
    for items in grouped.values():
        if len(items) <= 1:
            continue
        versions = sorted(
            items,
            key=lambda x: (
                int(x["product_version"].lstrip("v"))
                if x["product_version"].lstrip("v").isdigit()
                else 0
            ),
            reverse=True,
        )
        newest = versions[0]["product_version"]
        for older in versions[1:]:
            older["validation_warnings"].append(
                f"SUPERSEDED_VERSION: Replaced by newer version {newest} for {older['element']}."
            )
            older["validation_status"] = "unsupported"


def analyze_grid_alignment(products: list[dict[str, Any]]) -> dict[str, Any]:
    """Compare shape, transform, bounds, and resolution across validated raster products."""
    groups: dict[str, dict[str, Any]] = {}
    for prod in products:
        geo = prod.get("geotiff_metadata")
        if geo is None:
            continue
        key = prod["alignment_group"]
        entry = groups.setdefault(
            key,
            {
                "products": [],
                "width": geo["width"],
                "height": geo["height"],
                "band_count": geo["band_count"],
                "primary_dtype": geo["primary_dtype"],
                "affine_transform": geo["affine_transform"],
                "bounds": geo["bounds"],
                "pixel_size_x": geo["pixel_size_x"],
                "pixel_size_y": geo["pixel_size_y"],
                "transform_identical_within_group": True,
                "bounds_identical_within_group": True,
            },
        )
        entry["products"].append(prod["product_id"])
        if entry["affine_transform"] != geo["affine_transform"]:
            entry["transform_identical_within_group"] = False
        if entry["bounds"] != geo["bounds"]:
            entry["bounds_identical_within_group"] = False

    return {
        "group_count": len(groups),
        "all_products_aligned": len(groups) == 1
        and all(
            g["transform_identical_within_group"] and g["bounds_identical_within_group"]
            for g in groups.values()
        ),
        "aligned_groups": groups,
    }


def _safe_relative_ref(path: Path) -> str:
    try:
        return path.resolve().relative_to(REPO_ROOT.resolve()).as_posix()
    except ValueError:
        return path.name
