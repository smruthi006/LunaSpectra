"""Aggregate existing scientific services without fitting models or retaining user reports."""

from __future__ import annotations

import hashlib
import json
import math
import re
from datetime import UTC, datetime
from typing import Any

from app.core.constants import PRADAN_ACKNOWLEDGEMENT
from app.db.models import RasterProductModel
from app.schemas.map import PixelSampleOut
from app.schemas.report import (
    LocationReportData,
    LocationReportRequest,
    ReportAnalysis,
    ReportCoordinate,
    ReportSample,
)
from app.services.analysis_service import AnalysisService
from app.services.map_service import MapService
from fastapi import HTTPException
from sqlalchemy.orm import Session

GROUPING_NOTICE = (
    "This is a mathematical grouping of derived abundance values, not a verified geological "
    "or mineral class."
)
BASE_LIMITATIONS = [
    "Values are derived orbital abundance estimates, not in-situ measurements.",
    "No per-pixel uncertainty raster or verified quality flags are supplied for the V1 maps.",
    "The displayed elements are only a subset of lunar composition and are not expected to sum "
    "to 100%. Oxygen, calcium, titanium, and other constituents may not be represented "
    "in this report.",
    "Al near 20 wt% and Fe near 1 or 20 wt% may reflect product boundaries, not unusual geology.",
]
NASA_NOTICE = (
    "Base lunar surface imagery: NASA Scientific Visualization Studio CGI Moon Kit (LROC WAC "
    "mosaic). Educational visualization; no ISRO, ISSDC, or NASA endorsement implied."
)


def public_evidence(value: Any) -> Any:
    """Strip paths and sensitive keys even if future metadata introduces local configuration."""
    if isinstance(value, dict):
        return {
            str(k): public_evidence(v)
            for k, v in value.items()
            if not re.search(r"path|secret|password|token|auth|username|environment", str(k), re.I)
        }
    if isinstance(value, (list, tuple)):
        return [public_evidence(v) for v in value]
    if isinstance(value, str):
        return re.sub(
            r"(?:[A-Za-z]:[\\/]|\\\\|/(?:Users|home|tmp|dev)/)\S+", "[local path withheld]", value
        )
    return value


def coordinate_label(latitude: float, longitude: float) -> str:
    return (
        f"{abs(latitude):.5f} {'N' if latitude >= 0 else 'S'}, "
        f"{abs(longitude):.5f} {'E' if longitude >= 0 else 'W'}"
    )


def describe_sample(sample: PixelSampleOut, row: RasterProductModel) -> ReportSample:
    kind = (
        "ratio"
        if row.map_kind == "elemental_ratio"
        else ("abundance" if row.numeric_values_available else "visual")
    )
    label = (
        f"{row.numerator_element}/{row.denominator_element}"
        if kind == "ratio"
        else row.element or row.display_name
    )
    valid = bool(
        sample.valid
        and sample.value is not None
        and math.isfinite(sample.value)
        and kind != "visual"
    )
    if kind == "visual":
        interpretation = (
            "Visual V2 coverage only. RGB colours do not provide a numeric wt% "
            "value and are never differenced against V1."
        )
    elif not valid:
        interpretation = f"No valid {label} value is available here. Missing coverage is not zero."
    elif kind == "ratio":
        interpretation = (
            f"The {label} value reports an X-ray line-intensity ratio of "
            f"{sample.value:.3f} in this derived product. It is dimensionless, "
            "not an elemental weight percentage."
        )
    else:
        interpretation = (
            f"The V1 derived map reports {label} at approximately "
            f"{sample.value:.2f} wt% at this coordinate."
        )
        if sample.boundary_warning:
            interpretation += (
                " This value is near a suspected product boundary; interpret cautiously."
            )
    return ReportSample(
        label=label,
        kind=kind,
        product_id=row.product_id,
        version=row.product_version,
        processing_level=row.processing_level,
        value=sample.value if valid else None,
        unit="dimensionless"
        if kind == "ratio"
        else "wt%"
        if kind == "abundance"
        else "visual-only",
        valid=valid,
        in_coverage=sample.in_coverage,
        status=sample.status,
        observation_start=row.start_time,
        observation_end=row.end_time,
        grid_id=row.grid_id,
        pixel=sample.pixel.model_dump() if sample.pixel else None,
        checksum_sha256=row.checksum_sha256,
        boundary_warning=sample.boundary_warning,
        uncertainty_available=sample.uncertainty_available,
        quality_flags_available=sample.quality_flags_available,
        auxiliary_band_warning=sample.auxiliary_band_note,
        dataset_median=row.valid_median if kind != "visual" else None,
        source_min=row.valid_min if kind != "visual" else None,
        source_max=row.valid_max if kind != "visual" else None,
        interpretation=interpretation,
        warnings=public_evidence(sample.warnings),
    )


def analysis_evidence(meta: dict[str, Any], sample: dict[str, Any]) -> ReportAnalysis:
    cluster = next((c for c in meta["clusters"] if c["cluster_id"] == sample["cluster_id"]), None)
    summary = (
        cluster["summary"] if cluster else "No cluster assignment is available at this location."
    )
    if cluster and GROUPING_NOTICE not in summary:
        summary += " " + GROUPING_NOTICE
    percentile = sample["anomaly_percentile"]
    anomaly = "No anomaly ranking is available at this location. Missing analysis is not zero."
    if percentile is not None:
        anomaly = (
            f"This coordinate ranks within the top {100 - percentile:.1f}% of multivariate "
            "anomaly scores for the selected run. The ranking is relative to this dataset "
            "and may reflect product limits, processing effects, spatial dependence or "
            "missing uncertainty information."
        )
    if sample["product_boundary"] and percentile is not None:
        anomaly += (
            " A product-boundary warning applies; the candidate flag is withheld when "
            "the ranking exceeds the configured threshold."
        )
    pixel = sample.get("pixel")
    pixel_id = (pixel["row"] * meta["shape"][1] + pixel["column"]) if pixel else None
    pca_point = next((p for p in meta["pca"]["sample"] if p["pixel_id"] == pixel_id), None)
    spatial_keys = (
        "strategy",
        "block_size",
        "occupied_blocks",
        "fit_count",
        "evaluation_count",
        "metric_max",
        "seed",
        "sampling",
    )
    return ReportAnalysis(
        run_id=meta["run_id"],
        tier=meta["tier"],
        status=sample["status"],
        created_at=meta["created_at"],
        features=meta["features"],
        selected_k=meta["selected_k"],
        row_count=meta["row_count"],
        scaling=meta["preprocessing"]["scaler"],
        cluster_id=sample["cluster_id"],
        cluster_size=cluster["count"] if cluster else None,
        cluster_summary=summary,
        cluster_medians=cluster["median"] if cluster else {},
        dataset_medians=meta["dataset_medians"],
        selected_values=sample["values"],
        anomaly_method=meta["anomaly"]["method"],
        anomaly_score=sample["anomaly_score"],
        anomaly_percentile=percentile,
        anomaly_rank=sample["anomaly_rank"],
        flagged=sample["flagged"],
        product_boundary=sample["product_boundary"],
        threshold_percentile=meta["anomaly"]["threshold_percentile"],
        boundary_withheld=bool(
            sample["product_boundary"]
            and percentile is not None
            and percentile >= meta["anomaly"]["threshold_percentile"]
        ),
        anomaly_summary=anomaly,
        pca_coordinate={"pc1": pca_point["pc1"], "pc2": pca_point["pc2"]} if pca_point else None,
        parameters=public_evidence(meta["config"]),
        spatial_sampling={k: meta["spatial"][k] for k in spatial_keys if k in meta["spatial"]},
        limitations=public_evidence(meta["limitations"]),
    )


class LocationReportService:
    def __init__(self, db: Session) -> None:
        self.maps = MapService(db)
        self.analysis = AnalysisService(db)

    def build(
        self, request: LocationReportRequest, *, now: datetime | None = None
    ) -> LocationReportData:
        now = now or datetime.now(UTC)
        lat, lon = request.latitude, request.longitude
        rows = self.maps.repo.list_raster_products(active_only=True)
        samples = []
        warnings = []
        provenance = []
        for row in rows:
            try:
                sample = self.maps.sample_coordinate(row.product_id, lat, lon)
            except (OSError, ValueError):
                sample = None
            if sample:
                samples.append(describe_sample(sample, row))
            else:
                kind = (
                    "ratio"
                    if row.map_kind == "elemental_ratio"
                    else ("abundance" if row.numeric_values_available else "visual")
                )
                samples.append(
                    ReportSample(
                        label=row.element or row.display_name,
                        kind=kind,
                        product_id=row.product_id,
                        version=row.product_version,
                        processing_level=row.processing_level,
                        unit=row.unit,
                        status="source_unavailable",
                        interpretation="Source raster unavailable; no numeric value is reported.",
                    )
                )
                warnings.append(f"SOURCE_UNAVAILABLE: {row.product_id}")
            provenance.append(
                public_evidence(
                    {
                        "product_id": row.product_id,
                        "version": row.product_version,
                        "kind": row.map_kind,
                        "role": row.scientific_role,
                        "unit": row.unit,
                        "processing_level": row.processing_level,
                        "grid_id": row.grid_id,
                        "source_filename": re.split(r"[/\\]", row.source_filename)[-1],
                        "checksum_sha256": row.checksum_sha256,
                        "xml_checksum_sha256": row.xml_checksum_sha256,
                        "observation_start": row.start_time,
                        "observation_end": row.end_time,
                        "resolution": [row.pixel_size_x, row.pixel_size_y],
                        "warnings": json.loads(row.validation_warnings_json),
                    }
                )
            )
        abundances = [s for s in samples if s.kind == "abundance" and s.version == "v1"]
        for element in ("Al", "Fe", "Mg", "Na", "Si"):
            if not any(s.label == element for s in abundances):
                abundances.append(
                    ReportSample(
                        label=element,
                        kind="abundance",
                        unit="wt%",
                        status="not_available",
                        interpretation=f"No numeric V1 {element} product is available.",
                    )
                )
        abundances.sort(key=lambda s: ["Al", "Fe", "Mg", "Na", "Si"].index(s.label))
        ratios = [s for s in samples if s.kind == "ratio"]
        visual = [s for s in samples if s.kind == "visual"]
        missing = [s.label for s in abundances if not s.valid]
        result = None
        model_provenance = None
        pca_summary: dict[str, Any] = {}
        if request.analysis_run_id:
            # Missing IDs are errors; unavailable coordinate artifacts are contextual warnings.
            meta = self.analysis.detail(request.analysis_run_id)
            if request.include_analysis:
                model_provenance = public_evidence(
                    {
                        "run_id": meta["run_id"],
                        "created_at": meta["created_at"],
                        "pipeline_version": meta["pipeline_version"],
                        "software": meta["software"],
                        "parameters": meta["config"],
                        "preprocessing": meta["preprocessing"],
                        "candidates": meta["candidates"],
                        "selection_rule": meta["selection_rule"],
                        "artifacts": [
                            {
                                "name": re.split(r"[/\\]", a["relative_path"])[-1],
                                "sha256": a["sha256"],
                                "type": a["type"],
                                "width": a.get("width"),
                                "height": a.get("height"),
                            }
                            for a in meta["artifacts"]
                        ],
                    }
                )
                pca_summary = {
                    k: meta["pca"][k]
                    for k in (
                        "feature_order",
                        "explained_variance_ratio",
                        "cumulative_variance",
                        "loadings",
                        "summaries",
                        "fit_scope",
                    )
                    if k in meta["pca"]
                }
                try:
                    result = analysis_evidence(meta, self.analysis.sample(meta["run_id"], lat, lon))
                except HTTPException as exc:
                    if exc.status_code not in (404, 409):
                        raise
                    warnings.append(
                        "ANALYSIS_ARTIFACT_UNAVAILABLE: coordinate results withheld; "
                        "choose another run or regenerate local analysis artifacts."
                    )
        limitations = list(BASE_LIMITATIONS)
        if any(s.label == "Na" and s.product_id for s in abundances):
            limitations.append(
                "Na V1 uses its own shifted native grid and shorter observation period "
                "ending 2022-05-31; other V1 elements end 2022-08-31. No indices are reused."
            )
        if model_provenance:
            limitations += [
                "Spatial autocorrelation and orbital-track sampling bias remain.",
                "ML clusters and rankings are exploratory; no geological ground truth exists.",
            ]
        if missing:
            warnings.append("MISSING_ELEMENTS: " + ", ".join(missing))
        warnings += [s.boundary_warning for s in samples if s.boundary_warning]
        warnings += [w for s in samples for w in s.warnings]
        valid_elements = (
            [s.label for s in abundances if s.valid] if request.include_abundances else []
        )
        executive = f"At {coordinate_label(lat, lon)}, "
        executive += (
            "CLASS V1 derived maps provide valid numeric estimates for "
            + ", ".join(valid_elements)
            + ". "
            if valid_elements
            else "no numeric abundance values are included or available. "
        )
        if request.include_ratios:
            executive += (
                f"{sum(s.valid for s in ratios)} valid line-intensity ratios are available. "
            )
        if result and result.cluster_id is not None:
            executive += (
                f"The selected {result.tier} analysis assigns Cluster {result.cluster_id}. "
            )
            if result.anomaly_percentile is not None:
                executive += (
                    f"Its anomaly score ranks within the top "
                    f"{100 - result.anomaly_percentile:.1f}% for this run. "
                )
            if result.product_boundary:
                executive += "A product-boundary warning applies. "
            if result.boundary_withheld:
                executive += "The anomaly candidate flag is withheld at this product boundary. "
        elif request.include_analysis:
            executive += "No coordinate-level analysis result is included or available. "
        executive += (
            "These are derived orbital patterns and do not establish mineral "
            "identification or resource discovery."
        )
        core = dict(
            coordinate=ReportCoordinate(latitude=lat, longitude=lon),
            coordinate_display=coordinate_label(lat, lon),
            location_identifier=f"{lat:.5f}_{lon:.5f}",
            request=request,
            explorer_state=request.explorer_state,
            executive_summary=executive,
            data_availability={
                "abundances": sum(s.valid for s in abundances),
                "ratios": sum(s.valid for s in ratios),
                "analysis": bool(result and result.status == "valid"),
            },
            abundance_profile=abundances if request.include_abundances else [],
            missing_elements=missing,
            ratio_profile=ratios if request.include_ratios else [],
            visual_product_coverage=visual,
            analysis_result=result,
            cluster_summary=result.cluster_summary if result else "No cluster result included.",
            anomaly_summary=result.anomaly_summary if result else "No anomaly result included.",
            pca_summary=pca_summary,
            methodology={
                "sampling": (
                    "Exact source Band-1 pixels; independent native affine transforms, "
                    "no cross-grid interpolation."
                ),
                "v1_role": "Numeric Float32 wt% derived abundances; nodata 0.0 becomes null.",
                "v2_role": "Display-only RGBA coverage; no numeric differences against V1.",
                "ratio_role": (
                    "L1.5 Band-1 line-intensity ratios; secondary band unlabelled, "
                    "not verified uncertainty."
                ),
                "source": "ISRO / ISSDC PRADAN Chandrayaan-2 CLASS",
                "report_software": "LunaSpectra reports 5.0.0",
            },
            product_provenance=provenance,
            model_provenance=model_provenance,
            warnings=list(dict.fromkeys(public_evidence(warnings))),
            limitations=limitations,
            acknowledgements=[
                PRADAN_ACKNOWLEDGEMENT,
                NASA_NOTICE,
                "PRADAN archive: https://pradan.issdc.gov.in/pradan/",
                "LunaSpectra student educational project: https://github.com/smruthi006/LunaSpectra",
                "Mendeley spectral observations are a separate non-geolocated dataset "
                "and are not used for this location report.",
            ],
            glossary={
                "wt%": (
                    "Mass fraction: parts by mass per 100 parts of material; "
                    "the listed elements are incomplete."
                ),
                "Line-intensity ratio": (
                    "Ratio of measured X-ray line intensities, not elemental wt%."
                ),
                "Cluster": GROUPING_NOTICE,
                "Anomaly percentile": (
                    "Dataset-relative algorithmic ranking, not scientific importance."
                ),
                "PCA": "A projection of scaled feature variation; axes are not geological units.",
                "Nodata": "Unavailable coverage, never zero abundance.",
            },
        )
        # Validate before fingerprinting; exclude only explicitly variable ID and timestamp.
        provisional = LocationReportData(
            report_id="pending", generated_at_utc="pending", evidence_manifest={}, **core
        )
        stable = provisional.model_dump(
            mode="json", exclude={"report_id", "generated_at_utc", "evidence_manifest"}
        )
        fingerprint = hashlib.sha256(
            json.dumps(
                stable, sort_keys=True, separators=(",", ":"), ensure_ascii=False, allow_nan=False
            ).encode()
        ).hexdigest()
        suffix = hashlib.sha256((fingerprint + now.isoformat()).encode()).hexdigest()[:10].upper()
        identifier = (
            f"LS-{now:%Y%m%d}-{abs(lat):02.0f}{'N' if lat >= 0 else 'S'}"
            f"{abs(lon):03.0f}{'E' if lon >= 0 else 'W'}-{suffix}"
        )
        return provisional.model_copy(
            update={
                "report_id": identifier,
                "generated_at_utc": now.isoformat(),
                "evidence_manifest": {
                    "algorithm": "SHA-256",
                    "factual_payload_sha256": fingerprint,
                    "scope": (
                        "Validated report payload excluding ID, timestamp and evidence_manifest"
                    ),
                    "source_products": [
                        {"product_id": p["product_id"], "sha256": p["checksum_sha256"]}
                        for p in provenance
                    ],
                    "model_artifacts": model_provenance["artifacts"] if model_provenance else [],
                },
            }
        )
