// Synthetic report evidence for contracts and renderer tests; not mission measurements.
import {
  LocationReportSchema,
  type LocationReport,
  type ReportSample,
} from '../reports/reportModel';

export function syntheticReport(includeAnalysis = false): LocationReport {
  const sample = (label: string, value: number): ReportSample => ({
    label,
    kind: 'abundance',
    product_id: `synthetic_${label.toLowerCase()}_v1`,
    version: 'v1',
    processing_level: 'L2',
    value,
    unit: 'wt%',
    valid: true,
    in_coverage: true,
    status: 'valid',
    observation_start: '2021-04-01',
    observation_end: label === 'Na' ? '2022-05-31' : '2022-08-31',
    grid_id: label === 'Na' ? 'synthetic_na' : 'synthetic_aligned',
    pixel: { col: 2, row: 3 },
    checksum_sha256: 'a'.repeat(64),
    boundary_warning: label === 'Fe' ? 'Synthetic boundary caution' : null,
    uncertainty_available: false,
    quality_flags_available: false,
    auxiliary_band_warning: null,
    dataset_median: value - 0.1,
    source_min: 0.1,
    source_max: 20,
    interpretation: `Synthetic ${label} estimate: ${value} wt%. Derived orbital data only.`,
    warnings: [],
  });
  const abundances = ['Al', 'Fe', 'Mg', 'Na', 'Si'].map((label, i) =>
    sample(label, [8, 19.9, 6, 0.3, 17][i]!),
  );
  const report = LocationReportSchema.parse({
    schema_version: '1.0.0',
    report_data_version: '5.0.0',
    report_id: 'LS-20261207-29N060W-ABCDEF1234',
    generated_at_utc: '2026-12-07T00:00:00Z',
    coordinate: {
      latitude: 29.20853,
      longitude: -60.48671,
      convention: 'Planetocentric; east-positive',
    },
    coordinate_display: '29.20853 N, 60.48671 W',
    location_identifier: 'synthetic-coordinate',
    request: {
      latitude: 29.20853,
      longitude: -60.48671,
      analysis_run_id: null,
      report_type: 'summary',
      title: 'Synthetic Location Report',
      include_abundances: true,
      include_ratios: true,
      include_analysis: false,
      include_methodology: true,
      include_technical_appendix: false,
      explorer_state: {
        view: '3d',
        layer: 'synthetic_al_v1',
        opacity: 0.85,
        visual: 'data',
        grid: true,
        preset: 'custom',
      },
    },
    explorer_state: {
      view: '3d',
      layer: 'synthetic_al_v1',
      opacity: 0.85,
      visual: 'data',
      grid: true,
      preset: 'custom',
    },
    executive_summary:
      'Synthetic coordinate with five available V1 estimates; no analysis run selected.',
    data_availability: { abundances: 5, ratios: 1, analysis: false },
    abundance_profile: abundances,
    missing_elements: [],
    ratio_profile: [
      {
        ...sample('Al/Si', 1.42),
        kind: 'ratio',
        unit: 'dimensionless',
        interpretation: 'X-ray line-intensity ratio; not an elemental weight percentage.',
        auxiliary_band_warning: 'Secondary band is not verified uncertainty.',
      },
    ],
    visual_product_coverage: [
      {
        ...sample('Al', 0),
        kind: 'visual',
        version: 'v2',
        value: null,
        valid: false,
        unit: 'visual-only',
        interpretation: 'Display-only RGBA; no numeric wt%.',
      },
    ],
    analysis_result: null,
    cluster_summary: 'No cluster result included.',
    anomaly_summary: 'No anomaly result included.',
    pca_summary: {},
    methodology: { sampling: 'Exact native Band-1 pixels; Na uses its own affine grid.' },
    product_provenance: abundances.map((s) => ({ ...s, source_filename: `${s.product_id}.tif` })),
    model_provenance: null,
    warnings: ['Synthetic boundary caution'],
    limitations: [
      'Derived orbital measurements; missing uncertainty and verified quality flags.',
      'The displayed subset is not expected to sum to 100%.',
      'No geological ground truth; exploratory mathematical interpretation only.',
    ],
    acknowledgements: [
      'We acknowledge the use of data from the Chandrayaan-II, second lunar mission of the Indian Space Research Organisation (ISRO), archived at the Indian Space Science Data Centre (ISSDC).',
      'NASA SVS CGI Moon Kit. No endorsement implied. LunaSpectra student project.',
    ],
    glossary: { 'wt%': 'Parts by mass per 100 parts of material.' },
    evidence_manifest: {
      algorithm: 'SHA-256',
      factual_payload_sha256: 'b'.repeat(64),
      source_products: [],
      model_artifacts: [],
    },
  });
  if (includeAnalysis) {
    const id = 'tier-a-0123456789abcdef0123';
    report.request.analysis_run_id = id;
    report.request.include_analysis = true;
    report.data_availability.analysis = true;
    report.analysis_result = {
      run_id: id,
      tier: 'tier_a',
      status: 'valid',
      created_at: report.generated_at_utc,
      features: ['al_wt_pct', 'fe_wt_pct', 'mg_wt_pct', 'si_wt_pct'],
      selected_k: 2,
      row_count: 100,
      scaling: 'RobustScaler',
      cluster_id: 1,
      cluster_size: 45,
      cluster_summary:
        'Synthetic cluster has higher median Fe. This is a mathematical grouping of derived abundance values, not a verified geological or mineral class.',
      cluster_medians: { al_wt_pct: 8, fe_wt_pct: 18, mg_wt_pct: 6, si_wt_pct: 17 },
      dataset_medians: { al_wt_pct: 7, fe_wt_pct: 10, mg_wt_pct: 7, si_wt_pct: 18 },
      selected_values: { al_wt_pct: 8, fe_wt_pct: 19.9, mg_wt_pct: 6, si_wt_pct: 17 },
      anomaly_method: 'MAD + Isolation Forest',
      anomaly_score: 0.7,
      anomaly_percentile: 99.5,
      anomaly_rank: 1,
      flagged: false,
      threshold_percentile: 99,
      product_boundary: true,
      boundary_withheld: true,
      anomaly_summary:
        'Synthetic unusual composition ranking; candidate withheld at a product boundary.',
      pca_coordinate: null,
      parameters: { seeds: [17, 29], n_init: 2, trees: 12 },
      spatial_sampling: { strategy: 'Native blocks; held-out spatial evaluation', seed: 17 },
      limitations: ['No geological ground truth.'],
    };
    report.cluster_summary = report.analysis_result.cluster_summary;
    report.anomaly_summary = report.analysis_result.anomaly_summary;
    report.pca_summary = { explained_variance_ratio: [0.6, 0.3, 0.08, 0.02] };
    report.model_provenance = {
      software: { sklearn: 'synthetic' },
      preprocessing: { scaler: 'RobustScaler' },
      artifacts: [{ name: 'synthetic.parquet', sha256: 'a'.repeat(64) }],
      candidates: [
        {
          k: 2,
          silhouette: 0.5,
          davies_bouldin: 0.4,
          calinski_harabasz: 50,
          stability_mean_ari: 0.9,
        },
      ],
    };
  }
  return report;
}
