"""Pydantic v2 response schemas for PRADAN CLASS raster map layers, legends, and sampling."""

from __future__ import annotations

from typing import Any

from pydantic import BaseModel, Field


class MapBoundsOut(BaseModel):
    west: float
    south: float
    east: float
    north: float


class MapResolutionOut(BaseModel):
    pixel_size_x: float
    pixel_size_y: float
    unit: str = "degrees"


class ValueRangeOut(BaseModel):
    min: float | None = None
    max: float | None = None


class RasterLayerSummaryOut(BaseModel):
    id: str
    product_id: str
    display_name: str
    map_kind: str
    representation_kind: str = "unknown"
    scientific_role: str = "Derived raster layer"
    element: str | None = None
    numerator_element: str | None = None
    denominator_element: str | None = None
    unit: str
    numeric_values_available: bool
    uncertainty_available: bool = False
    quality_flags_available: bool = False
    range_warning: str | None = None
    source_directory_kind: str = "derived_maps"
    version: str
    processing_level: str
    start_time: str | None = None
    end_time: str | None = None
    bounds: MapBoundsOut
    resolution: MapResolutionOut
    valid_range: ValueRangeOut
    display_range: ValueRangeOut
    coverage_percentage: float
    grid_id: str = "unknown"
    alignment_group: str
    requires_resampling_for_joint_analysis: bool = True
    validation_status: str
    acknowledgement: str


class RasterLayersResponse(BaseModel):
    items: list[RasterLayerSummaryOut]
    total_items: int
    dataset_name: str | None = None
    source_archive: str | None = None
    acknowledgement: str


class RasterArtifactOut(BaseModel):
    id: str
    artifact_type: str
    relative_path: str
    checksum_sha256: str
    width: int | None = None
    height: int | None = None
    generated_at: str
    processing_parameters: dict[str, Any] = Field(default_factory=dict)


class RasterLayerDetailOut(RasterLayerSummaryOut):
    source_filename: str
    xml_filename: str
    checksum_sha256: str
    xml_checksum_sha256: str
    md5_checksum: str | None = None
    description: str | None = None
    width: int
    height: int
    band_count: int
    data_type: str
    nodata_value: float | None = None
    scale: float
    offset: float
    longitude_convention: str
    latitude_convention: str
    projection_name: str
    valid_pixel_count: int
    nodata_pixel_count: int
    valid_mean: float | None = None
    valid_median: float | None = None
    valid_stddev: float | None = None
    validation_warnings: list[str] = Field(default_factory=list)
    source_path_reference: str
    processed_path_reference: str
    raster_available: bool
    artifacts: list[RasterArtifactOut] = Field(default_factory=list)


class MapLegendOut(BaseModel):
    product_id: str
    element: str | None = None
    display_name: str
    map_kind: str
    is_ratio: bool
    unit: str
    numeric_values_available: bool
    version: str = "v1"
    observation_period: str | None = None
    colormap: str
    normalization: str
    display_stretch_method: str | None = None
    display_min: float | None = None
    display_max: float | None = None
    valid_min: float | None = None
    valid_max: float | None = None
    ticks: list[float] = Field(default_factory=list)
    tick_labels: list[str] = Field(default_factory=list)
    nodata_label: str
    nodata_explanation: str | None = None
    saturation_warning: str | None = None
    disclaimer: str


class RequestedCoordinateOut(BaseModel):
    latitude: float
    longitude: float
    latitude_convention: str
    longitude_convention: str


class PixelCoordinateOut(BaseModel):
    col: int
    row: int


class PixelSampleOut(BaseModel):
    product_id: str
    display_name: str
    map_kind: str
    representation_kind: str = "unknown"
    element: str | None = None
    processing_level: str = "L2"
    version: str = "v1"
    observation_start: str | None = None
    observation_end: str | None = None
    requested_coordinate: RequestedCoordinateOut
    pixel: PixelCoordinateOut | None = None
    in_coverage: bool
    valid: bool
    status: str
    value: float | None = None
    auxiliary_band_value: float | None = None
    auxiliary_band_note: str | None = None
    raw_rgba: list[int] | None = None
    numeric_values_available: bool
    uncertainty_available: bool = False
    quality_flags_available: bool = False
    unit: str
    resolution: MapResolutionOut
    grid_id: str = "unknown"
    alignment_group: str
    checksum_sha256: str
    source_filename: str
    acknowledgement: str
    warning: str | None = None
    warnings: list[str] = Field(default_factory=list)
    boundary_warning: str | None = None
    provenance: dict[str, Any] = Field(default_factory=dict)


class SampleAllResponse(BaseModel):
    requested_coordinate: RequestedCoordinateOut
    active_layer_count: int
    samples: list[PixelSampleOut]
    notes: list[str] = Field(default_factory=list)


class MultiElementSampleOut(BaseModel):
    requested_coordinate: RequestedCoordinateOut
    version: str
    elements: list[PixelSampleOut]
    available_elements: list[str] = Field(default_factory=list)
    missing_elements: list[str] = Field(default_factory=list)
    all_elements_available: bool = False
    uncertainty_available: bool = False
    quality_flags_available: bool = False
    cross_product_comparability_warning: str
    na_grid_epoch_warning: str
    warnings: list[str] = Field(default_factory=list)
    acknowledgement: str


class MapsSummaryOut(BaseModel):
    active_layer_count: int
    rejected_layer_count: int
    numeric_abundance_layers_available: bool = False
    numeric_elements_available: list[str] = Field(default_factory=list)
    numeric_v1_layer_count: int = 0
    visual_v2_layer_count: int = 0
    numeric_ratio_layer_count: int = 0
    elements_available: list[str]
    ratios_available: list[str]
    total_valid_pixels: int
    coverage_by_layer: dict[str, float]
    versions: list[str]
    version_roles: dict[str, str] = Field(default_factory=dict)
    date_ranges_by_group: dict[str, str] = Field(default_factory=dict)
    units: list[str]
    validation_warnings: list[str]
    alignment_groups: dict[str, list[str]]
    ml_sample_ready: bool
    ml_executed: bool = False
    ml_sample_status: str
    ml_readiness_reasons: list[str]
    ml_readiness_tiers: dict[str, Any] = Field(default_factory=dict)
    source_archive: str | None = None
    acknowledgement: str
