"""Versioned location-report evidence contracts; accepts no HTML, images or filesystem paths."""

from __future__ import annotations

import math
import re
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, StrictBool, field_validator
from pydantic_core import PydanticCustomError


class ExplorerReportState(BaseModel):
    model_config = ConfigDict(extra="forbid")
    view: Literal["2d", "3d"] = "3d"
    layer: str | None = Field(default=None, pattern=r"^[a-z0-9_-]{1,96}$")
    opacity: float = Field(default=0.85, ge=0, le=1, allow_inf_nan=False)
    visual: Literal["data", "coverage", "surface"] = "data"
    grid: StrictBool = True
    preset: Literal["near", "far", "north", "south", "custom"] = "custom"


class LocationReportRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    latitude: float = Field(ge=-90, le=90, allow_inf_nan=False)
    longitude: float = Field(ge=-360, le=360, allow_inf_nan=False)
    analysis_run_id: str | None = Field(default=None, pattern=r"^tier-a-[a-f0-9]{20}$")
    report_type: Literal["summary", "technical"] = "summary"
    title: str = Field(default="Lunar Location Analysis Report", min_length=1, max_length=100)
    include_abundances: StrictBool = True
    include_ratios: StrictBool = True
    include_analysis: StrictBool = True
    include_methodology: StrictBool = True
    include_technical_appendix: StrictBool = True
    explorer_state: ExplorerReportState = Field(default_factory=ExplorerReportState)

    @field_validator("longitude")
    @classmethod
    def normalize_longitude(cls, value: float) -> float:
        normalized = (value + 180) % 360 - 180
        return 0.0 if normalized == 0 else normalized

    @field_validator("title")
    @classmethod
    def plain_title(cls, value: str) -> str:
        value = value.strip()
        if not value or re.search(
            r"[^\x20-\x7e]|[<>]|javascript:|[A-Za-z]:[\\/]|\\\\|/(?:Users|home|tmp|dev)/",
            value,
            re.IGNORECASE,
        ):
            raise PydanticCustomError(
                "plain_report_title",
                "Use 1 to 100 printable ASCII title characters without markup, scripts "
                "or local paths",
            )
        return value


class ReportCoordinate(BaseModel):
    latitude: float
    longitude: float
    convention: str = "Planetocentric lunar latitude; east-positive longitude [-180, 180]"


class ReportSample(BaseModel):
    label: str
    kind: Literal["abundance", "ratio", "visual"]
    product_id: str | None = None
    version: str | None = None
    processing_level: str | None = None
    value: float | None = None
    unit: str
    valid: bool = False
    in_coverage: bool = False
    status: str
    observation_start: str | None = None
    observation_end: str | None = None
    grid_id: str | None = None
    pixel: dict[str, int] | None = None
    checksum_sha256: str | None = None
    boundary_warning: str | None = None
    uncertainty_available: bool = False
    quality_flags_available: bool = False
    auxiliary_band_warning: str | None = None
    dataset_median: float | None = None
    source_min: float | None = None
    source_max: float | None = None
    interpretation: str
    warnings: list[str] = Field(default_factory=list)

    @field_validator("value", "dataset_median", "source_min", "source_max")
    @classmethod
    def finite_or_null(cls, value: float | None) -> float | None:
        return value if value is None or math.isfinite(value) else None


class ReportAnalysis(BaseModel):
    run_id: str
    tier: str
    status: str
    created_at: str
    features: list[str]
    selected_k: int
    row_count: int
    scaling: str
    cluster_id: int | None = None
    cluster_size: int | None = None
    cluster_summary: str
    cluster_medians: dict[str, float] = Field(default_factory=dict)
    dataset_medians: dict[str, float] = Field(default_factory=dict)
    selected_values: dict[str, float] | None = None
    anomaly_method: str
    anomaly_score: float | None = None
    anomaly_percentile: float | None = None
    anomaly_rank: int | None = None
    flagged: bool = False
    threshold_percentile: float
    product_boundary: bool = False
    boundary_withheld: bool = False
    anomaly_summary: str
    pca_coordinate: dict[str, float] | None = None
    parameters: dict[str, Any]
    spatial_sampling: dict[str, Any]
    limitations: list[str]


class LocationReportData(BaseModel):
    schema_version: Literal["1.0.0"] = "1.0.0"
    report_data_version: Literal["5.0.0"] = "5.0.0"
    report_id: str
    generated_at_utc: str
    coordinate: ReportCoordinate
    coordinate_display: str
    location_identifier: str
    request: LocationReportRequest
    explorer_state: ExplorerReportState
    executive_summary: str
    data_availability: dict[str, int | bool]
    abundance_profile: list[ReportSample]
    missing_elements: list[str]
    ratio_profile: list[ReportSample]
    visual_product_coverage: list[ReportSample]
    analysis_result: ReportAnalysis | None = None
    cluster_summary: str
    anomaly_summary: str
    pca_summary: dict[str, Any]
    methodology: dict[str, Any]
    product_provenance: list[dict[str, Any]]
    model_provenance: dict[str, Any] | None = None
    warnings: list[str]
    limitations: list[str]
    acknowledgements: list[str]
    glossary: dict[str, str]
    evidence_manifest: dict[str, Any]
