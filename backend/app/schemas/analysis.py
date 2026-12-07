"""Analysis response contracts, retaining detailed provenance and method-specific metadata."""

from typing import Any, Literal

from pydantic import BaseModel, ConfigDict


class AnalysisBriefOut(BaseModel):
    run_id: str
    tier: Literal["tier_a"]
    status: str
    created_at: str
    row_count: int
    features: list[str]
    selected_k: int
    algorithm: str
    warnings: list[str]


class AnalysisSummaryOut(BaseModel):
    run_count: int
    primary_tier: str
    runs: list[AnalysisBriefOut]
    tier_b_status: str


class AnalysisRunsOut(BaseModel):
    runs: list[AnalysisBriefOut]


class AnalysisRunOut(BaseModel):
    model_config = ConfigDict(extra="allow")
    run_id: str
    tier: Literal["tier_a"]
    status: str
    row_count: int
    selected_k: int
    features: list[str]
    bounds: dict[str, float]
    config: dict[str, Any]
    preprocessing: dict[str, Any]
    spatial: dict[str, Any]
    candidates: list[dict[str, Any]]
    pca: dict[str, Any]
    anomaly: dict[str, Any]
    artifacts: list[dict[str, Any]]
    limitations: list[str]
    acknowledgement: str


class AnalysisSampleOut(BaseModel):
    model_config = ConfigDict(extra="allow")
    run_id: str
    tier: str
    requested_coordinate: dict[str, float]
    status: Literal["valid", "unavailable"]
    values: dict[str, float] | None
    cluster_id: int | None
    anomaly_score: float | None
    anomaly_percentile: float | None
    anomaly_rank: int | None
    flagged: bool
    product_boundary: bool
    boundary_warnings: list[str]
    method: str
    parameters: dict[str, Any]
    summary: str
    limitations: list[str]
    acknowledgement: str
