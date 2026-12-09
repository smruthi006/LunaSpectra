import { z } from 'zod';

export const ApiErrorDetailSchema = z.object({
  code: z.string(),
  message: z.string(),
  details: z.record(z.string(), z.unknown()).default({}),
});

export const ApiErrorResponseSchema = z.object({
  error: ApiErrorDetailSchema,
});

export const PaginationMetaSchema = z.object({
  page: z.number().int().min(1),
  page_size: z.number().int().min(1),
  total_items: z.number().int().min(0),
  total_pages: z.number().int().min(0),
});

export const HealthSchema = z.object({
  status: z.string(),
  application: z.string(),
  api_version: z.string(),
  database_status: z.string(),
  active_dataset: z.string().nullable(),
  dataset_doi: z.string().nullable(),
  data_origin: z.string().nullable(),
  observation_count: z.number().int().min(0),
  spectrum_count: z.number().int().min(0),
  abundance_count: z.number().int().min(0),
});

export const DatasetSchema = z.object({
  id: z.string(),
  name: z.string(),
  doi: z.string(),
  version: z.string(),
  contributor: z.string(),
  institution: z.string(),
  license: z.string(),
  source_url: z.string(),
  data_origin: z.string(),
  description: z.string().nullable(),
  observation_count: z.number().int().min(0),
  available_content_types: z.array(z.string()),
  created_at: z.string(),
});

export const DatasetsResponseSchema = z.object({
  items: z.array(DatasetSchema),
  total_items: z.number().int().min(0),
});

export const DateRangeSchema = z.object({
  earliest_date: z.string().nullable(),
  latest_date: z.string().nullable(),
  distinct_dates: z.array(z.string()),
});

export const CoordinateAvailabilitySchema = z.object({
  available: z.boolean(),
  coordinate_record_count: z.number().int().min(0),
  footprint_record_count: z.number().int().min(0),
  note: z.string(),
});

export const DatasetSummarySchema = z.object({
  dataset_id: z.string(),
  name: z.string(),
  doi: z.string(),
  version: z.string(),
  contributor: z.string(),
  institution: z.string(),
  license: z.string(),
  source_url: z.string(),
  data_origin: z.string(),
  observation_count: z.number().int().min(0),
  spectrum_count: z.number().int().min(0),
  background_spectrum_count: z.number().int().min(0),
  calibration_spectrum_count: z.number().int().min(0),
  solar_spectrum_count: z.number().int().min(0),
  available_elements: z.array(z.string()),
  abundance_record_count: z.number().int().min(0),
  line_flux_record_count: z.number().int().min(0),
  date_range: DateRangeSchema,
  coordinate_availability: CoordinateAvailabilitySchema,
  missing_field_summary: z.record(z.string(), z.number().int().min(0)),
  known_limitations: z.array(z.string()),
});

export const MapAvailabilitySchema = z.object({
  available: z.boolean(),
  reason: z.string(),
  coordinate_record_count: z.number().int().min(0),
  footprint_record_count: z.number().int().min(0),
  raster_maps_available: z.boolean(),
  observation_points_available: z.boolean(),
  observation_footprints_available: z.boolean(),
  active_raster_layer_count: z.number().int().min(0),
  numeric_abundance_layers_available: z.boolean().default(false),
  numeric_elements: z.array(z.string()).default([]),
  numeric_v1_layer_count: z.number().int().min(0).default(0),
  visual_v2_layer_count: z.number().int().min(0).default(0),
  numeric_ratio_layer_count: z.number().int().min(0).default(0),
  coordinate_system_status: z.string(),
  limitations: z.array(z.string()),
});

export const ElementSchema = z.object({
  element: z.string(),
  element_name: z.string().nullable(),
  measurement_types: z.array(z.string()),
  units: z.array(z.string()),
  abundance_record_count: z.number().int().min(0),
  line_flux_record_count: z.number().int().min(0),
  total_record_count: z.number().int().min(0),
  uncertainty_available: z.boolean(),
});

export const ElementsResponseSchema = z.object({
  items: z.array(ElementSchema),
  total_items: z.number().int().min(0),
});

export const SourceProductSchema = z.object({
  id: z.string(),
  dataset_id: z.string(),
  original_filename: z.string(),
  relative_path: z.string(),
  checksum_sha256: z.string(),
  format: z.string(),
  file_size: z.number().int().min(0),
  source_url: z.string().nullable(),
  parse_status: z.string(),
  parse_error: z.string().nullable(),
});

export const SpectrumSchema = z.object({
  id: z.string(),
  observation_id: z.string(),
  source_product_id: z.string(),
  spectrum_type: z.string(),
  point_count: z.number().int().min(0),
  returned_point_count: z.number().int().min(0),
  downsampled: z.boolean(),
  energy_or_channel: z.array(z.number()),
  measured_value: z.array(z.number()),
  uncertainty: z.array(z.number()).nullable(),
  energy_unit: z.string().nullable(),
  value_unit: z.string(),
});

export const ObservationSpectraResponseSchema = z.object({
  observation_id: z.string(),
  spectrum_count: z.number().int().min(0),
  spectra: z.array(SpectrumSchema),
});

export const LineFluxSchema = z.object({
  id: z.string(),
  observation_id: z.string(),
  source_product_id: z.string(),
  element: z.string(),
  spectral_line: z.string().nullable(),
  line_energy: z.number().nullable(),
  line_flux: z.number().nullable(),
  uncertainty: z.number().nullable(),
  unit: z.string(),
});

export const AbundanceSchema = z.object({
  id: z.string(),
  observation_id: z.string(),
  source_product_id: z.string(),
  element: z.string(),
  abundance: z.number().nullable(),
  uncertainty: z.number().nullable(),
  uncertainty_upper: z.number().nullable(),
  uncertainty_lower: z.number().nullable(),
  unit: z.string(),
  derivation_note: z.string().nullable(),
});

export const ObservationSummarySchema = z.object({
  id: z.string(),
  observation_id: z.string(),
  dataset_id: z.string(),
  observation_date: z.string().nullable(),
  acquisition_start_time: z.string().nullable(),
  acquisition_end_time: z.string().nullable(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  footprint_geometry: z.string().nullable(),
  exposure: z.number().nullable(),
  data_origin: z.string(),
  spectrum_count: z.number().int().min(0),
  background_spectrum_count: z.number().int().min(0),
  abundance_count: z.number().int().min(0),
  line_flux_count: z.number().int().min(0),
  elements: z.array(z.string()),
});

export const PaginatedObservationsResponseSchema = z.object({
  items: z.array(ObservationSummarySchema),
  pagination: PaginationMetaSchema,
});

export const ObservationDetailSchema = z.object({
  id: z.string(),
  observation_id: z.string(),
  dataset_id: z.string(),
  observation_date: z.string().nullable(),
  acquisition_start_time: z.string().nullable(),
  acquisition_end_time: z.string().nullable(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  footprint_geometry: z.string().nullable(),
  exposure: z.number().nullable(),
  data_origin: z.string(),
  created_at: z.string(),
  source_products: z.array(SourceProductSchema),
  spectra: z.array(SpectrumSchema),
  line_fluxes: z.array(LineFluxSchema),
  abundances: z.array(AbundanceSchema),
  provenance: z.record(z.string(), z.unknown()),
  missing_fields: z.array(z.string()),
});

export const ObservationAbundancesResponseSchema = z.object({
  observation_id: z.string(),
  count: z.number().int().min(0),
  abundances: z.array(AbundanceSchema),
  notes: z.array(z.string()),
});

export const ObservationLineFluxesResponseSchema = z.object({
  observation_id: z.string(),
  count: z.number().int().min(0),
  line_fluxes: z.array(LineFluxSchema),
});

export const MapBoundsSchema = z.object({
  west: z.number(),
  south: z.number(),
  east: z.number(),
  north: z.number(),
});

export const MapResolutionSchema = z.object({
  pixel_size_x: z.number(),
  pixel_size_y: z.number(),
  unit: z.string(),
});

export const ValueRangeSchema = z.object({
  min: z.number().nullable(),
  max: z.number().nullable(),
});

export const RasterLayerSummarySchema = z.object({
  id: z.string(),
  product_id: z.string(),
  display_name: z.string(),
  map_kind: z.string(),
  representation_kind: z.string().default('unknown'),
  scientific_role: z.string().default('Derived raster layer'),
  element: z.string().nullable(),
  numerator_element: z.string().nullable(),
  denominator_element: z.string().nullable(),
  unit: z.string(),
  numeric_values_available: z.boolean(),
  uncertainty_available: z.boolean().default(false),
  quality_flags_available: z.boolean().default(false),
  range_warning: z.string().nullable().default(null),
  source_directory_kind: z.string().default('derived_maps'),
  version: z.string(),
  processing_level: z.string(),
  start_time: z.string().nullable(),
  end_time: z.string().nullable(),
  bounds: MapBoundsSchema,
  resolution: MapResolutionSchema,
  valid_range: ValueRangeSchema,
  display_range: ValueRangeSchema,
  coverage_percentage: z.number(),
  grid_id: z.string().default('unknown'),
  alignment_group: z.string(),
  requires_resampling_for_joint_analysis: z.boolean().default(true),
  validation_status: z.string(),
  acknowledgement: z.string(),
});

export const RasterLayersResponseSchema = z.object({
  items: z.array(RasterLayerSummarySchema),
  total_items: z.number().int().min(0),
  dataset_name: z.string().nullable(),
  source_archive: z.string().nullable(),
  acknowledgement: z.string(),
});

export const RasterArtifactSchema = z.object({
  id: z.string(),
  artifact_type: z.string(),
  relative_path: z.string(),
  checksum_sha256: z.string(),
  width: z.number().int().nullable(),
  height: z.number().int().nullable(),
  generated_at: z.string(),
  processing_parameters: z.record(z.string(), z.unknown()),
});

export const RasterLayerDetailSchema = RasterLayerSummarySchema.extend({
  source_filename: z.string(),
  xml_filename: z.string(),
  checksum_sha256: z.string(),
  xml_checksum_sha256: z.string(),
  md5_checksum: z.string().nullable(),
  description: z.string().nullable(),
  width: z.number().int().min(0),
  height: z.number().int().min(0),
  band_count: z.number().int().min(0),
  data_type: z.string(),
  nodata_value: z.number().nullable(),
  scale: z.number(),
  offset: z.number(),
  longitude_convention: z.string(),
  latitude_convention: z.string(),
  projection_name: z.string(),
  valid_pixel_count: z.number().int().min(0),
  nodata_pixel_count: z.number().int().min(0),
  valid_mean: z.number().nullable(),
  valid_median: z.number().nullable(),
  valid_stddev: z.number().nullable(),
  validation_warnings: z.array(z.string()),
  source_path_reference: z.string(),
  processed_path_reference: z.string(),
  raster_available: z.boolean(),
  artifacts: z.array(RasterArtifactSchema),
});

export const MapLegendSchema = z.object({
  product_id: z.string(),
  element: z.string().nullable().optional().default(null),
  display_name: z.string(),
  map_kind: z.string(),
  is_ratio: z.boolean(),
  unit: z.string(),
  numeric_values_available: z.boolean(),
  version: z.string().default('v1'),
  observation_period: z.string().nullable().optional().default(null),
  colormap: z.string(),
  normalization: z.string(),
  display_stretch_method: z.string().nullable().optional().default(null),
  display_min: z.number().nullable(),
  display_max: z.number().nullable(),
  valid_min: z.number().nullable(),
  valid_max: z.number().nullable(),
  ticks: z.array(z.number()),
  tick_labels: z.array(z.string()).default([]),
  nodata_label: z.string(),
  nodata_explanation: z.string().nullable().optional().default(null),
  saturation_warning: z.string().nullable().optional().default(null),
  disclaimer: z.string(),
});

export const RequestedCoordinateSchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
  latitude_convention: z.string(),
  longitude_convention: z.string(),
});

export const PixelCoordinateSchema = z.object({
  col: z.number().int(),
  row: z.number().int(),
});

export const PixelSampleSchema = z.object({
  product_id: z.string(),
  display_name: z.string(),
  map_kind: z.string(),
  representation_kind: z.string().default('unknown'),
  element: z.string().nullable(),
  processing_level: z.string().default('L2'),
  version: z.string().default('v1'),
  observation_start: z.string().nullable().default(null),
  observation_end: z.string().nullable().default(null),
  requested_coordinate: RequestedCoordinateSchema,
  pixel: PixelCoordinateSchema.nullable(),
  in_coverage: z.boolean(),
  valid: z.boolean(),
  status: z.string(),
  value: z.number().nullable(),
  auxiliary_band_value: z.number().nullable(),
  auxiliary_band_note: z.string().nullable(),
  raw_rgba: z.array(z.number().int()).nullable(),
  numeric_values_available: z.boolean(),
  uncertainty_available: z.boolean().default(false),
  quality_flags_available: z.boolean().default(false),
  unit: z.string(),
  resolution: MapResolutionSchema,
  grid_id: z.string().default('unknown'),
  alignment_group: z.string(),
  checksum_sha256: z.string(),
  source_filename: z.string(),
  acknowledgement: z.string(),
  warning: z.string().nullable(),
  warnings: z.array(z.string()).default([]),
  boundary_warning: z.string().nullable().default(null),
  provenance: z.record(z.string(), z.unknown()).default({}),
});

export const SampleAllResponseSchema = z.object({
  requested_coordinate: RequestedCoordinateSchema,
  active_layer_count: z.number().int().min(0),
  samples: z.array(PixelSampleSchema),
  notes: z.array(z.string()),
});

export const MultiElementSampleResponseSchema = z.object({
  requested_coordinate: RequestedCoordinateSchema,
  version: z.string(),
  elements: z.array(PixelSampleSchema),
  available_elements: z.array(z.string()),
  missing_elements: z.array(z.string()),
  all_elements_available: z.boolean(),
  uncertainty_available: z.boolean(),
  quality_flags_available: z.boolean(),
  cross_product_comparability_warning: z.string(),
  na_grid_epoch_warning: z.string(),
  warnings: z.array(z.string()),
  acknowledgement: z.string(),
});

export const MapsSummarySchema = z.object({
  active_layer_count: z.number().int().min(0),
  rejected_layer_count: z.number().int().min(0),
  numeric_abundance_layers_available: z.boolean().default(false),
  numeric_elements_available: z.array(z.string()).default([]),
  numeric_v1_layer_count: z.number().int().min(0).default(0),
  visual_v2_layer_count: z.number().int().min(0).default(0),
  numeric_ratio_layer_count: z.number().int().min(0).default(0),
  elements_available: z.array(z.string()),
  ratios_available: z.array(z.string()),
  total_valid_pixels: z.number().int().min(0),
  coverage_by_layer: z.record(z.string(), z.number()),
  versions: z.array(z.string()),
  version_roles: z.record(z.string(), z.string()).default({}),
  date_ranges_by_group: z.record(z.string(), z.string()).default({}),
  units: z.array(z.string()),
  validation_warnings: z.array(z.string()),
  alignment_groups: z.record(z.string(), z.array(z.string())),
  ml_sample_ready: z.boolean(),
  ml_executed: z.boolean().default(false),
  ml_sample_status: z.string(),
  ml_readiness_reasons: z.array(z.string()),
  ml_readiness_tiers: z.record(z.string(), z.unknown()).default({}),
  source_archive: z.string().nullable(),
  acknowledgement: z.string(),
});
