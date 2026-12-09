import { explorerLink, type LocationReport, type ReportSample } from './reportModel';

// Presentation only: never mutate the scientific evidence or checksum bytes.
export function pdfText(value: unknown): string {
  return displayValue(value)
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/\u2265/g, '>=')
    .replace(/\u2264/g, '<=')
    .replace(/\u00d7/g, 'x')
    .replace(/[\u2192\u2794]/g, 'to')
    .replace(/\u00b0/g, ' deg')
    .replace(/\u2026/g, '...')
    .replace(/[\u00a0\u202f]/g, ' ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[^\x20-\x7e\n]/g, ' ');
}

export function displayValue(value: unknown): string {
  if (value == null) return 'Unavailable';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (Array.isArray(value)) return value.map(displayValue).join(', ');
  return 'See evidence JSON';
}

export function formatUtcTimestamp(value: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return 'Unavailable';
  const day = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(date);
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date);
  return `${day}, ${time} UTC`;
}

export function shortHash(value: unknown): string {
  return typeof value === 'string' && /^[a-f0-9]{64}$/i.test(value)
    ? `${value.slice(0, 16)}...`
    : 'Unavailable';
}
export function chunkHash(value: unknown, groupsPerLine = 8): string {
  return typeof value === 'string' && /^[a-f0-9]{64}$/i.test(value)
    ? value
        .match(/.{8}/g)!
        .map((group, i) => `${i > 0 ? (i % groupsPerLine === 0 ? '\n' : ' ') : ''}${group}`)
        .join('')
    : 'Unavailable';
}
export function shortRunId(value: string | null | undefined): string {
  return value ? `${value.slice(0, 14)}...${value.slice(-4)}` : 'None';
}
export function featureLabel(value: string): string {
  const symbol = value.replace(/_wt_pct$/, '');
  return symbol.charAt(0).toUpperCase() + symbol.slice(1);
}
export function displayLabel(value: string): string {
  const labels: Record<string, string> = {
    n_init: 'K-Means initializations',
    trees: 'Isolation Forest trees',
    candidates: 'Candidate k values',
    fit_max: 'Maximum fit pixels',
    metric_max: 'Metric sample limit',
    max_iter: 'Maximum iterations',
    threshold_percentile: 'Candidate threshold percentile',
    v1_role: 'Numeric V1 products',
    v2_role: 'Visual V2 products',
    ratio_role: 'Ratio products',
    source: 'Mission and archive',
    report_software: 'Report software',
    sampling: 'Sampling method',
  };
  const label = labels[value] ?? value.replaceAll('_', ' ');
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function softwareRows(report: LocationReport): string[][] {
  const software = report.model_provenance?.software;
  if (!software || typeof software !== 'object' || Array.isArray(software)) return [];
  const versions = software as Record<string, unknown>;
  return [
    ['python', 'Python'],
    ['numpy', 'NumPy'],
    ['pandas', 'pandas'],
    ['sklearn', 'scikit-learn'],
    ['rasterio', 'Rasterio'],
    ['scipy', 'SciPy'],
  ]
    .filter(([key]) => versions[key!] != null)
    .map(([key, label]) => [label!, displayValue(versions[key!])]);
}
export function preprocessingRows(report: LocationReport): string[][] {
  const raw = report.model_provenance?.preprocessing;
  const data =
    raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const order = Array.isArray(data.feature_order)
    ? data.feature_order.filter((v): v is string => typeof v === 'string')
    : (report.analysis_result?.features ?? []);
  return [
    ['Features / order', order.map(featureLabel).join(', ') || 'Unavailable'],
    ['Scaler', displayValue(data.scaler ?? report.analysis_result?.scaling)],
    ['Sum normalization', displayValue(data.sum_normalization)],
    ['Clipping', displayValue(data.clipping)],
    ['Fit scope', displayValue(data.fit_scope)],
    [
      'Boundary indicators',
      report.analysis_result ? 'Retained in coordinate evidence' : 'Unavailable',
    ],
  ];
}

const WARNING_MEANINGS: Record<string, string> = {
  XML_ARRAY_METADATA_MISMATCH:
    'XML array metadata differs from the GeoTIFF header; the verified GeoTIFF header governs raster decoding.',
  TERRESTRIAL_CRS_TAG_ON_LUNAR_TARGET:
    'The Earth CRS tag describes degree coordinates on the lunar target; it is not used as an Earth datum.',
  NO_PER_PIXEL_UNCERTAINTY_OR_QUALITY_FLAGS:
    'No per-pixel uncertainty or verified quality-flag raster is supplied.',
  POSSIBLE_UPPER_SATURATION:
    'The Al product reaches its observed upper boundary near 20 wt%; this may be a processing limit.',
  POSSIBLE_RANGE_CLAMPING:
    'The Fe product reaches observed boundaries near 1 and 20 wt%; these may be processing limits.',
  RGBA_DISPLAY_ONLY_NO_SCALAR_LUT:
    'The V2 map contains display colours without a verified scalar calibration; no numeric abundance is inferred.',
  UNLABELLED_SECONDARY_BAND:
    'The secondary ratio band is unlabelled and is not treated as verified uncertainty.',
};
export function warningExplanation(code: string, original = ''): string {
  return (
    WARNING_MEANINGS[code] ??
    ((original.includes(':') ? original.slice(original.indexOf(':') + 1).trim() : original) ||
      'See the complete product warning in evidence JSON.')
  );
}
export function warningRows(report: LocationReport): string[][] {
  const warnings = new Map<string, string>();
  report.product_provenance.forEach((product) => {
    if (!Array.isArray(product.warnings)) return;
    product.warnings
      .filter((w): w is string => typeof w === 'string')
      .forEach((warning) => {
        const code = warning.split(':')[0]!.trim();
        warnings.set(code, warningExplanation(code, warning));
      });
  });
  return Array.from(warnings, ([code, meaning]) => [code.replaceAll('_', '_ '), meaning]);
}
export function ratioWarnings(ratios: ReportSample[]): { warning: string; labels: string[] }[] {
  const grouped = new Map<string, string[]>();
  ratios.forEach((ratio) => {
    if (!ratio.auxiliary_band_warning) return;
    const labels = grouped.get(ratio.auxiliary_band_warning) ?? [];
    labels.push(ratio.label);
    grouped.set(ratio.auxiliary_band_warning, labels);
  });
  return Array.from(grouped, ([warning, labels]) => ({ warning, labels }));
}

export function isPublicAppUrl(value: string | undefined): boolean {
  if (!value?.trim()) return false;
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    return (
      ['https:', 'http:'].includes(url.protocol) &&
      !url.username &&
      !url.password &&
      !/^(localhost|.*\.localhost|127\..*|0\.0\.0\.0|::1|10\..*|192\.168\..*|169\.254\..*|172\.(1[6-9]|2\d|3[01])\..*)$/.test(
        host,
      )
    );
  } catch {
    return false;
  }
}
export function reportLink(report: LocationReport, origin: string, publicUrl?: string) {
  const isPublic = isPublicAppUrl(publicUrl);
  return {
    url: explorerLink(report, isPublic ? publicUrl! : origin),
    isPublic,
    label: isPublic ? 'Open this location in LunaSpectra' : 'Local explorer link',
    note: isPublic
      ? 'Explorer link / QR uses the configured public application URL.'
      : 'Works only while LunaSpectra is running on this computer. QR, if included, is local-only.',
  };
}
