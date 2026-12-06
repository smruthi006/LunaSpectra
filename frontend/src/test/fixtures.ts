import type {
  DatasetsResponse,
  DatasetSummary,
  ElementsResponse,
  HealthResponse,
  MapAvailability,
  MapLegend,
  MapsSummary,
  ObservationAbundancesResponse,
  ObservationDetail,
  ObservationLineFluxesResponse,
  ObservationSpectraResponse,
  PaginatedObservationsResponse,
  PixelSample,
  RasterLayerDetail,
  RasterLayersResponse,
  SampleAllResponse,
} from '../types/api';

// Test-only fixtures matching verified backend Pydantic shapes (never shipped in app code).
export const TEST_HEALTH: HealthResponse = {
  status: 'ok',
  application: 'LunaSpectra',
  api_version: 'v1',
  database_status: 'connected',
  active_dataset: 'class_mendeley_v1',
  dataset_doi: '10.17632/6mmd96j5bg.1',
  data_origin: 'mission',
  observation_count: 2,
  spectrum_count: 8,
  abundance_count: 4,
};

export const TEST_DATASETS: DatasetsResponse = {
  items: [
    {
      id: 'class_mendeley_v1',
      name: 'CLASS_CHANDRAYAAN2',
      doi: '10.17632/6mmd96j5bg.1',
      version: '1',
      contributor: 'Shyama Narendranath',
      institution: 'Indian Space Research Organisation',
      license: 'CC BY 4.0',
      source_url: 'https://data.mendeley.com/datasets/6mmd96j5bg/1',
      data_origin: 'mission',
      description: 'Genuine Chandrayaan-2 CLASS lunar X-ray spectral data.',
      observation_count: 2,
      available_content_types: ['abundance', 'background', 'line_flux', 'solar_xsm', 'source'],
      created_at: '2026-11-24T18:11:27+00:00',
    },
  ],
  total_items: 1,
};

export const TEST_SUMMARY: DatasetSummary = {
  dataset_id: 'class_mendeley_v1',
  name: 'CLASS_CHANDRAYAAN2',
  doi: '10.17632/6mmd96j5bg.1',
  version: '1',
  contributor: 'Shyama Narendranath',
  institution: 'Indian Space Research Organisation',
  license: 'CC BY 4.0',
  source_url: 'https://data.mendeley.com/datasets/6mmd96j5bg/1',
  data_origin: 'mission',
  observation_count: 2,
  spectrum_count: 8,
  background_spectrum_count: 2,
  calibration_spectrum_count: 2,
  solar_spectrum_count: 2,
  available_elements: ['Al', 'Ca', 'Fe', 'Mg', 'Na', 'O', 'Si'],
  abundance_record_count: 4,
  line_flux_record_count: 26,
  date_range: {
    earliest_date: '2019-11-18',
    latest_date: '2020-05-29',
    distinct_dates: ['2019-11-18', '2020-05-29'],
  },
  coordinate_availability: {
    available: false,
    coordinate_record_count: 0,
    footprint_record_count: 0,
    note: 'Geospatial coordinates and footprint polygons are absent in DOI 10.17632/6mmd96j5bg.1.',
  },
  missing_field_summary: {
    acquisition_start_time: 1,
    latitude: 2,
    longitude: 2,
    footprint_geometry: 2,
  },
  known_limitations: ['Only two lunar observation dates are present.'],
};

export const TEST_ELEMENTS: ElementsResponse = {
  items: [
    {
      element: 'Mg',
      element_name: 'Magnesium',
      measurement_types: ['abundance', 'line_flux'],
      units: ['photons/cm2/s', 'wt%'],
      abundance_record_count: 1,
      line_flux_record_count: 4,
      total_record_count: 5,
      uncertainty_available: true,
    },
    {
      element: 'Ca',
      element_name: 'Calcium',
      measurement_types: ['abundance', 'line_flux'],
      units: ['photons/cm2/s', 'wt%'],
      abundance_record_count: 1,
      line_flux_record_count: 6,
      total_record_count: 7,
      uncertainty_available: true,
    },
  ],
  total_items: 2,
};

export const TEST_MAP_UNAVAILABLE: MapAvailability = {
  available: false,
  reason: 'The active real dataset does not provide verified geospatial coordinates.',
  coordinate_record_count: 0,
  footprint_record_count: 0,
  raster_maps_available: false,
  observation_points_available: false,
  observation_footprints_available: false,
  active_raster_layer_count: 0,
  coordinate_system_status: 'no_geospatial_coordinates',
  limitations: ['No active validated PRADAN raster layers are seeded in SQLite.'],
};

export const TEST_MAP_AVAILABLE_PRADAN: MapAvailability = {
  available: true,
  reason:
    '2 genuine PRADAN CLASS raster layers are available; Mendeley observation point coordinates remain unavailable.',
  coordinate_record_count: 0,
  footprint_record_count: 0,
  raster_maps_available: true,
  observation_points_available: false,
  observation_footprints_available: false,
  active_raster_layer_count: 2,
  coordinate_system_status: 'planetocentric_lunar_degrees_-180_180_lon_-90_90_lat',
  limitations: [
    'Mendeley CLASS_CHANDRAYAAN2 spectrum observations remain non-geolocated.',
    'No calcium derived raster map exists in this PRADAN download.',
  ],
};

export const TEST_OBSERVATIONS: PaginatedObservationsResponse = {
  items: [
    {
      id: 'obs_class_20191118',
      observation_id: 'CLASS_20191118',
      dataset_id: 'class_mendeley_v1',
      observation_date: '2019-11-18',
      acquisition_start_time: '2019-11-18T12:58:48.000',
      acquisition_end_time: '2019-11-18T13:05:04.000',
      latitude: null,
      longitude: null,
      footprint_geometry: null,
      exposure: 368.0,
      data_origin: 'mission',
      spectrum_count: 4,
      background_spectrum_count: 1,
      abundance_count: 0,
      line_flux_count: 5,
      elements: ['Al', 'Mg', 'Na', 'O', 'Si'],
    },
    {
      id: 'obs_class_20200529',
      observation_id: 'CLASS_20200529',
      dataset_id: 'class_mendeley_v1',
      observation_date: '2020-05-29',
      acquisition_start_time: null,
      acquisition_end_time: '2020-05-29T10:45:48.257',
      latitude: null,
      longitude: null,
      footprint_geometry: null,
      exposure: 16.0,
      data_origin: 'mission',
      spectrum_count: 2,
      background_spectrum_count: 1,
      abundance_count: 4,
      line_flux_count: 21,
      elements: ['Al', 'Ca', 'Fe', 'Mg', 'O', 'Si'],
    },
  ],
  pagination: { page: 1, page_size: 20, total_items: 2, total_pages: 1 },
};

export const TEST_OBS_DETAIL_NOV: ObservationDetail = {
  id: 'obs_class_20191118',
  observation_id: 'CLASS_20191118',
  dataset_id: 'class_mendeley_v1',
  observation_date: '2019-11-18',
  acquisition_start_time: '2019-11-18T12:58:48.000',
  acquisition_end_time: '2019-11-18T13:05:04.000',
  latitude: null,
  longitude: null,
  footprint_geometry: null,
  exposure: 368.0,
  data_origin: 'mission',
  created_at: '2026-11-24T18:11:27+00:00',
  source_products: [
    {
      id: 'sp_nov_src',
      dataset_id: 'class_mendeley_v1',
      original_filename: 'ch2_cla_scd_all_time_added_20191118T125848000-20191118T130504000.fits',
      relative_path: 'data_repository/181120/ch2_cla_scd.fits',
      checksum_sha256: 'f65183eb504d5b29ea02477cbd594cf8606578a07d7bcba7bff7bf2bb8dc85ea',
      format: 'FITS',
      file_size: 20160,
      source_url: 'https://data.mendeley.com/datasets/6mmd96j5bg/1',
      parse_status: 'parsed',
      parse_error: null,
    },
  ],
  spectra: [
    {
      id: 'spec_nov_src',
      observation_id: 'obs_class_20191118',
      source_product_id: 'sp_nov_src',
      spectrum_type: 'source',
      point_count: 4,
      returned_point_count: 4,
      downsampled: false,
      energy_or_channel: [0, 1, 2, 3],
      measured_value: [1, 5, 12, 4],
      uncertainty: null,
      energy_unit: 'channel',
      value_unit: 'count',
    },
    {
      id: 'spec_nov_bg',
      observation_id: 'obs_class_20191118',
      source_product_id: 'sp_nov_src',
      spectrum_type: 'background',
      point_count: 4,
      returned_point_count: 4,
      downsampled: false,
      energy_or_channel: [0, 1, 2, 3],
      measured_value: [2, 3, 2, 1],
      uncertainty: null,
      energy_unit: 'channel',
      value_unit: 'count',
    },
    {
      id: 'spec_nov_xsm',
      observation_id: 'obs_class_20191118',
      source_product_id: 'sp_nov_src',
      spectrum_type: 'solar_xsm',
      point_count: 4,
      returned_point_count: 4,
      downsampled: false,
      energy_or_channel: [0, 1, 2, 3],
      measured_value: [0, 10, 20, 15],
      uncertainty: [0, 3, 4, 3],
      energy_unit: 'channel',
      value_unit: 'count',
    },
  ],
  line_fluxes: [
    {
      id: 'flux_nov_mg',
      observation_id: 'obs_class_20191118',
      source_product_id: 'sp_nov_src',
      element: 'Mg',
      spectral_line: null,
      line_energy: null,
      line_flux: 0.02,
      uncertainty: 0.005,
      unit: 'photons/cm2/s',
    },
    {
      id: 'flux_nov_na',
      observation_id: 'obs_class_20191118',
      source_product_id: 'sp_nov_src',
      element: 'Na',
      spectral_line: null,
      line_energy: null,
      line_flux: 0.013,
      uncertainty: 0.0003,
      unit: 'photons/cm2/s',
    },
  ],
  abundances: [],
  provenance: {
    dataset_name: 'CLASS_CHANDRAYAAN2',
    doi: '10.17632/6mmd96j5bg.1',
    contributor: 'Shyama Narendranath',
    institution: 'Indian Space Research Organisation',
    license: 'CC BY 4.0',
    source_url: 'https://data.mendeley.com/datasets/6mmd96j5bg/1',
  },
  missing_fields: ['latitude', 'longitude', 'footprint_geometry', 'verified_abundances'],
};

export const TEST_OBS_DETAIL_MAY: ObservationDetail = {
  id: 'obs_class_20200529',
  observation_id: 'CLASS_20200529',
  dataset_id: 'class_mendeley_v1',
  observation_date: '2020-05-29',
  acquisition_start_time: null,
  acquisition_end_time: '2020-05-29T10:45:48.257',
  latitude: null,
  longitude: null,
  footprint_geometry: null,
  exposure: 16.0,
  data_origin: 'mission',
  created_at: '2026-11-24T18:11:27+00:00',
  source_products: [
    {
      id: 'sp_may_src',
      dataset_id: 'class_mendeley_v1',
      original_filename: 'ch2_cla_scd_all_time_added_20200529T104532257-20200529T104548257.fits',
      relative_path: 'data_repository/290520/ch2_cla_scd.fits',
      checksum_sha256: 'a9df7e37f34961172bd5ba1943920bb0019d39aabc9459ebc261dbbaabd79989',
      format: 'FITS',
      file_size: 20160,
      source_url: 'https://data.mendeley.com/datasets/6mmd96j5bg/1',
      parse_status: 'parsed',
      parse_error: null,
    },
  ],
  spectra: [
    {
      id: 'spec_may_src',
      observation_id: 'obs_class_20200529',
      source_product_id: 'sp_may_src',
      spectrum_type: 'source',
      point_count: 4,
      returned_point_count: 4,
      downsampled: false,
      energy_or_channel: [0, 1, 2, 3],
      measured_value: [0, 2, 8, 3],
      uncertainty: null,
      energy_unit: 'channel',
      value_unit: 'count',
    },
  ],
  line_fluxes: [
    {
      id: 'flux_may_mg_1',
      observation_id: 'obs_class_20200529',
      source_product_id: 'sp_may_src',
      element: 'Mg',
      spectral_line: null,
      line_energy: null,
      line_flux: 0.32,
      uncertainty: 0.05,
      unit: 'photons/cm2/s',
    },
    {
      id: 'flux_may_mg_2',
      observation_id: 'obs_class_20200529',
      source_product_id: 'sp_may_src',
      element: 'Mg',
      spectral_line: null,
      line_energy: null,
      line_flux: 0.68,
      uncertainty: 0.09,
      unit: 'photons/cm2/s',
    },
    {
      id: 'flux_may_ca_ka',
      observation_id: 'obs_class_20200529',
      source_product_id: 'sp_may_src',
      element: 'Ca',
      spectral_line: 'Ca-Ka',
      line_energy: null,
      line_flux: 0.47,
      uncertainty: 0.03,
      unit: 'photons/cm2/s',
    },
  ],
  abundances: [
    {
      id: 'abund_may_mg',
      observation_id: 'obs_class_20200529',
      source_product_id: 'sp_may_src',
      element: 'Mg',
      abundance: 3,
      uncertainty: 1,
      uncertainty_upper: 1,
      uncertainty_lower: 1,
      unit: 'wt%',
      derivation_note: 'Derived using X2ABUNDANCE code',
    },
    {
      id: 'abund_may_ca',
      observation_id: 'obs_class_20200529',
      source_product_id: 'sp_may_src',
      element: 'Ca',
      abundance: 9,
      uncertainty: null,
      uncertainty_upper: 3,
      uncertainty_lower: 1,
      unit: 'wt%',
      derivation_note: 'Asymmetric uncertainty preserved',
    },
  ],
  provenance: {
    dataset_name: 'CLASS_CHANDRAYAAN2',
    doi: '10.17632/6mmd96j5bg.1',
    contributor: 'Shyama Narendranath',
    institution: 'Indian Space Research Organisation',
    license: 'CC BY 4.0',
    source_url: 'https://data.mendeley.com/datasets/6mmd96j5bg/1',
  },
  missing_fields: ['acquisition_start_time', 'latitude', 'longitude', 'footprint_geometry'],
};

export const TEST_SPECTRA_NOV: ObservationSpectraResponse = {
  observation_id: 'CLASS_20191118',
  spectrum_count: TEST_OBS_DETAIL_NOV.spectra.length,
  spectra: TEST_OBS_DETAIL_NOV.spectra,
};

export const TEST_SPECTRA_MAY: ObservationSpectraResponse = {
  observation_id: 'CLASS_20200529',
  spectrum_count: TEST_OBS_DETAIL_MAY.spectra.length,
  spectra: TEST_OBS_DETAIL_MAY.spectra,
};

export const TEST_ABUND_NOV: ObservationAbundancesResponse = {
  observation_id: 'CLASS_20191118',
  count: 0,
  abundances: [],
  notes: [
    '181120/R2_abundance.txt lists 5 header elements (Na, Mg, Al, Si, Ca) vs 4 values; records are withheld rather than guessing element assignment.',
  ],
};

export const TEST_ABUND_MAY: ObservationAbundancesResponse = {
  observation_id: 'CLASS_20200529',
  count: 2,
  abundances: TEST_OBS_DETAIL_MAY.abundances,
  notes: [],
};

export const TEST_FLUX_NOV: ObservationLineFluxesResponse = {
  observation_id: 'CLASS_20191118',
  count: TEST_OBS_DETAIL_NOV.line_fluxes.length,
  line_fluxes: TEST_OBS_DETAIL_NOV.line_fluxes,
};

export const TEST_FLUX_MAY: ObservationLineFluxesResponse = {
  observation_id: 'CLASS_20200529',
  count: TEST_OBS_DETAIL_MAY.line_fluxes.length,
  line_fluxes: TEST_OBS_DETAIL_MAY.line_fluxes,
};

const COMMON_ACK =
  'We acknowledge the use of data from the Chandrayaan-II, second lunar mission of the Indian Space Research Organisation (ISRO), archived at the Indian Space Science Data Centre (ISSDC).';

export const TEST_RASTER_LAYERS: RasterLayersResponse = {
  items: [
    {
      id: 'ch2_cla_l2_map_al_v2',
      product_id: 'ch2_cla_l2_map_al_v2',
      display_name: 'Aluminium (Al) Abundance Map',
      map_kind: 'elemental_abundance',
      element: 'Al',
      numerator_element: null,
      denominator_element: null,
      unit: 'wt% (RGBA display — numeric LUT absent in file)',
      numeric_values_available: false,
      version: 'v2',
      processing_level: 'L2',
      start_time: '2021-04-01T00:00:00.000Z',
      end_time: '2023-05-31T23:59:59.999Z',
      bounds: { west: -179.674, south: -88.187, east: 179.852, north: 87.999 },
      resolution: { pixel_size_x: 0.1198, pixel_size_y: 0.0587, unit: 'degrees' },
      valid_range: { min: null, max: null },
      display_range: { min: null, max: null },
      coverage_percentage: 24.52,
      alignment_group: '3000x3000_uint8_b4',
      validation_status: 'valid_with_warnings',
      acknowledgement: COMMON_ACK,
    },
    {
      id: 'ch2_cla_l1-5_map_al-si_combined_v1',
      product_id: 'ch2_cla_l1-5_map_al-si_combined_v1',
      display_name: 'Al/Si Line Intensity Ratio Map',
      map_kind: 'elemental_ratio',
      element: 'Al/Si',
      numerator_element: 'Al',
      denominator_element: 'Si',
      unit: 'line intensity ratio (dimensionless)',
      numeric_values_available: true,
      version: 'v1',
      processing_level: 'L1.5',
      start_time: '2019-11-01T00:00:00.000Z',
      end_time: '2024-07-31T23:59:59.999Z',
      bounds: { west: -180, south: -90, east: 180, north: 90 },
      resolution: { pixel_size_x: 0.1758, pixel_size_y: 0.1758, unit: 'degrees' },
      valid_range: { min: 0.6499, max: 14.7893 },
      display_range: { min: 0.8674, max: 1.8547 },
      coverage_percentage: 98.45,
      alignment_group: '2048x1024_float32_b2',
      validation_status: 'valid_with_warnings',
      acknowledgement: COMMON_ACK,
    },
  ],
  total_items: 2,
  dataset_name: 'CHANDRAYAAN2_CLASS_PRADAN_DERIVED_MAPS',
  source_archive: 'ISRO Science Data Archive / PRADAN (ISSDC)',
  acknowledgement: COMMON_ACK,
};

export const TEST_RASTER_DETAIL_AL: RasterLayerDetail = {
  ...TEST_RASTER_LAYERS.items[0]!,
  source_filename: 'ch2_cla_l2_map_al_v2.tif',
  xml_filename: 'ch2_cla_l2_map_al_v2.xml',
  checksum_sha256: '8a9a0c836193b10c',
  xml_checksum_sha256: 'xmlsha1',
  md5_checksum: '65d6d0d2a041b5af71bb6ac21b39c867',
  description: 'Aluminium wt% derived from CLASS X-ray spectra.',
  width: 3000,
  height: 3000,
  band_count: 4,
  data_type: 'uint8',
  nodata_value: null,
  scale: 1.0,
  offset: 0.0,
  longitude_convention: 'planetocentric_east_positive_-180_to_180_deg',
  latitude_convention: 'planetocentric_-90_to_90_deg',
  projection_name: 'Simple Cylindrical (Lunar degrees; source tagged EPSG:4326)',
  valid_pixel_count: 2206613,
  nodata_pixel_count: 6793387,
  valid_mean: null,
  valid_median: null,
  valid_stddev: null,
  validation_warnings: ['RGBA_DISPLAY_ONLY_NO_SCALAR_LUT'],
  source_path_reference: 'data/raw/pradan_class/derived_maps/ch2_cla_l2_map_al_v2.tif',
  processed_path_reference: 'data/processed/pradan_class/maps/ch2_cla_l2_map_al_v2_overlay.png',
  raster_available: true,
  artifacts: [],
};

export const TEST_RASTER_DETAIL_AL_SI: RasterLayerDetail = {
  ...TEST_RASTER_LAYERS.items[1]!,
  source_filename: 'ch2_cla_l1-5_map_al-si_combined_v1.tif',
  xml_filename: 'ch2_cla_l1-5_map_al-si_combined_v1.xml',
  checksum_sha256: '2f022f40fab5459a',
  xml_checksum_sha256: 'xmlsha2',
  md5_checksum: 'bdbc13216205158231f2f15d4ce861ff',
  description: 'Al/Si line intensity ratio derived from CLASS lunar X-ray spectra.',
  width: 2048,
  height: 1024,
  band_count: 2,
  data_type: 'float32',
  nodata_value: 9999.0,
  scale: 1.0,
  offset: 0.0,
  longitude_convention: 'planetocentric_east_positive_-180_to_180_deg',
  latitude_convention: 'planetocentric_-90_to_90_deg',
  projection_name: 'Simple Cylindrical (Lunar degrees; source tagged EPSG:4326)',
  valid_pixel_count: 2064603,
  nodata_pixel_count: 32549,
  valid_mean: 1.4433,
  valid_median: 1.4882,
  valid_stddev: 0.2757,
  validation_warnings: ['UNLABELLED_SECONDARY_BAND'],
  source_path_reference:
    'data/raw/pradan_class/derived_maps/ch2_cla_l1-5_map_al-si_combined_v1.tif',
  processed_path_reference:
    'data/processed/pradan_class/maps/ch2_cla_l1-5_map_al-si_combined_v1_overlay.png',
  raster_available: true,
  artifacts: [],
};

export const TEST_MAP_LEGEND_AL: MapLegend = {
  product_id: 'ch2_cla_l2_map_al_v2',
  display_name: 'Aluminium (Al) Abundance Map',
  map_kind: 'elemental_abundance',
  is_ratio: false,
  unit: 'wt% (RGBA display — numeric LUT absent in file)',
  numeric_values_available: false,
  colormap: 'Pre-rendered RGBA',
  normalization: 'Source RGBA',
  display_min: null,
  display_max: null,
  valid_min: null,
  valid_max: null,
  ticks: [],
  nodata_label: 'Transparent (Alpha = 0)',
  disclaimer: 'Display colors show relative patterns only.',
};

export const TEST_MAP_LEGEND_AL_SI: MapLegend = {
  product_id: 'ch2_cla_l1-5_map_al-si_combined_v1',
  display_name: 'Al/Si Line Intensity Ratio Map',
  map_kind: 'elemental_ratio',
  is_ratio: true,
  unit: 'line intensity ratio (dimensionless)',
  numeric_values_available: true,
  colormap: 'plasma',
  normalization: '2nd-98th percentile linear display stretch',
  display_min: 0.8674,
  display_max: 1.8547,
  valid_min: 0.6499,
  valid_max: 14.7893,
  ticks: [0.8674, 1.1142, 1.3611, 1.6079, 1.8547],
  nodata_label: 'Transparent (nodata = 9999.0)',
  disclaimer: 'Coordinate sampling returns exact Band-1 source float32 ratio.',
};

export const TEST_SAMPLE_RGBA_AL: PixelSample = {
  product_id: 'ch2_cla_l2_map_al_v2',
  display_name: 'Aluminium (Al) Abundance Map',
  map_kind: 'elemental_abundance',
  element: 'Al',
  requested_coordinate: {
    latitude: 10,
    longitude: 20,
    latitude_convention: 'planetocentric_-90_to_90_deg',
    longitude_convention: 'planetocentric_east_positive_-180_to_180_deg',
  },
  pixel: { col: 1666, row: 1328 },
  in_coverage: true,
  valid: true,
  status: 'display_only_rgba',
  value: null,
  auxiliary_band_value: null,
  auxiliary_band_note: null,
  raw_rgba: [68, 1, 84, 255],
  numeric_values_available: false,
  unit: 'wt% (RGBA display — numeric LUT absent in file)',
  resolution: { pixel_size_x: 0.1198, pixel_size_y: 0.0587, unit: 'degrees' },
  alignment_group: '3000x3000_uint8_b4',
  checksum_sha256: '8a9a0c836193b10c',
  source_filename: 'ch2_cla_l2_map_al_v2.tif',
  acknowledgement: COMMON_ACK,
  warning: 'Numeric wt% calibration LUT absent; withheld.',
};

export const TEST_SAMPLE_VALID_AL_SI: PixelSample = {
  product_id: 'ch2_cla_l1-5_map_al-si_combined_v1',
  display_name: 'Al/Si Line Intensity Ratio Map',
  map_kind: 'elemental_ratio',
  element: 'Al/Si',
  requested_coordinate: {
    latitude: 10,
    longitude: 20,
    latitude_convention: 'planetocentric_-90_to_90_deg',
    longitude_convention: 'planetocentric_east_positive_-180_to_180_deg',
  },
  pixel: { col: 1137, row: 455 },
  in_coverage: true,
  valid: true,
  status: 'valid',
  value: 1.48,
  auxiliary_band_value: 0.041,
  auxiliary_band_note: 'Unlabelled Band 2 float32 value.',
  raw_rgba: null,
  numeric_values_available: true,
  unit: 'line intensity ratio (dimensionless)',
  resolution: { pixel_size_x: 0.1758, pixel_size_y: 0.1758, unit: 'degrees' },
  alignment_group: '2048x1024_float32_b2',
  checksum_sha256: '2f022f40fab5459a',
  source_filename: 'ch2_cla_l1-5_map_al-si_combined_v1.tif',
  acknowledgement: COMMON_ACK,
  warning: null,
};

export const TEST_SAMPLE_NODATA_AL_SI: PixelSample = {
  ...TEST_SAMPLE_VALID_AL_SI,
  requested_coordinate: {
    latitude: -85,
    longitude: 10,
    latitude_convention: 'planetocentric_-90_to_90_deg',
    longitude_convention: 'planetocentric_east_positive_-180_to_180_deg',
  },
  valid: false,
  status: 'nodata',
  value: null,
  auxiliary_band_value: null,
  auxiliary_band_note: null,
  warning: 'No valid derived measurement at pixel (nodata = 9999.0).',
};

export const TEST_SAMPLE_ALL: SampleAllResponse = {
  requested_coordinate: TEST_SAMPLE_VALID_AL_SI.requested_coordinate,
  active_layer_count: 2,
  samples: [TEST_SAMPLE_RGBA_AL, TEST_SAMPLE_VALID_AL_SI],
  notes: ['Sampled on native grids.'],
};

export const TEST_MAPS_SUMMARY: MapsSummary = {
  active_layer_count: 2,
  rejected_layer_count: 0,
  elements_available: ['Al'],
  ratios_available: ['Al/Si'],
  total_valid_pixels: 4271216,
  coverage_by_layer: {
    ch2_cla_l2_map_al_v2: 24.52,
    'ch2_cla_l1-5_map_al-si_combined_v1': 98.45,
  },
  versions: ['v1', 'v2'],
  units: [
    'line intensity ratio (dimensionless)',
    'wt% (RGBA display — numeric LUT absent in file)',
  ],
  validation_warnings: ['RGBA_DISPLAY_ONLY_NO_SCALAR_LUT'],
  alignment_groups: {
    '3000x3000_uint8_b4': ['ch2_cla_l2_map_al_v2'],
    '2048x1024_float32_b2': ['ch2_cla_l1-5_map_al-si_combined_v1'],
  },
  ml_sample_ready: false,
  ml_sample_status: 'withheld_scientific_guard',
  ml_readiness_reasons: ['L2 maps lack scalar wt% LUT and differ in grid resolution.'],
  source_archive: 'ISRO Science Data Archive / PRADAN (ISSDC)',
  acknowledgement: COMMON_ACK,
};

export function installFetchMock(routes: Record<string, unknown>): void {
  globalThis.fetch = (input: RequestInfo | URL) => {
    const rawUrl =
      typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const path = rawUrl.replace(/^https?:\/\/[^/]+\/api\/v1/, '');
    const cleanPath = path.split('?')[0] ?? path;
    const match = routes[path] ?? routes[cleanPath];
    if (match === undefined) {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            error: { code: 'NOT_FOUND', message: `Unmocked path: ${path}`, details: {} },
          }),
          { status: 404, headers: { 'Content-Type': 'application/json' } },
        ),
      );
    }
    if (match instanceof Error) {
      return Promise.reject(match);
    }
    return Promise.resolve(
      new Response(JSON.stringify(match), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
  };
}
