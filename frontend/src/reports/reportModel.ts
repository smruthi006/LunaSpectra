import { z } from 'zod';
import { apiFetch } from '../api/client';

const RecordData = z.record(z.string(), z.unknown());

export const ReportRequestSchema = z.object({
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-360).max(360),
  analysis_run_id: z
    .string()
    .regex(/^tier-a-[a-f0-9]{20}$/)
    .nullable()
    .default(null),
  report_type: z.enum(['summary', 'technical']),
  title: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .regex(/^[\x20-\x3b\x3d\x3f-\x7e]*$/)
    .refine((s) => !/javascript:|[A-Za-z]:[\\/]|\\\\|\/(?:Users|home|tmp|dev)\//i.test(s)),
  include_abundances: z.boolean(),
  include_ratios: z.boolean(),
  include_analysis: z.boolean(),
  include_methodology: z.boolean(),
  include_technical_appendix: z.boolean(),
  explorer_state: z.object({
    view: z.enum(['2d', '3d']),
    layer: z.string().nullable(),
    opacity: z.number().min(0).max(1),
    visual: z.enum(['data', 'coverage', 'surface']),
    grid: z.boolean(),
    preset: z.enum(['near', 'far', 'north', 'south', 'custom']),
  }),
});

export const ReportSampleSchema = z.object({
  label: z.string(),
  kind: z.enum(['abundance', 'ratio', 'visual']),
  product_id: z.string().nullable(),
  version: z.string().nullable(),
  processing_level: z.string().nullable(),
  value: z.number().finite().nullable(),
  unit: z.string(),
  valid: z.boolean(),
  in_coverage: z.boolean(),
  status: z.string(),
  observation_start: z.string().nullable(),
  observation_end: z.string().nullable(),
  grid_id: z.string().nullable(),
  pixel: z.record(z.string(), z.number().int()).nullable(),
  checksum_sha256: z.string().nullable(),
  boundary_warning: z.string().nullable(),
  uncertainty_available: z.boolean(),
  quality_flags_available: z.boolean(),
  auxiliary_band_warning: z.string().nullable(),
  dataset_median: z.number().nullable(),
  source_min: z.number().nullable(),
  source_max: z.number().nullable(),
  interpretation: z.string(),
  warnings: z.array(z.string()),
});

const Analysis = z.object({
  run_id: z.string(),
  tier: z.string(),
  status: z.string(),
  created_at: z.string(),
  features: z.array(z.string()),
  selected_k: z.number(),
  row_count: z.number(),
  scaling: z.string(),
  cluster_id: z.number().nullable(),
  cluster_size: z.number().nullable(),
  cluster_summary: z.string(),
  cluster_medians: z.record(z.string(), z.number()),
  dataset_medians: z.record(z.string(), z.number()),
  selected_values: z.record(z.string(), z.number()).nullable(),
  anomaly_method: z.string(),
  anomaly_score: z.number().nullable(),
  anomaly_percentile: z.number().nullable(),
  anomaly_rank: z.number().nullable(),
  flagged: z.boolean(),
  threshold_percentile: z.number(),
  product_boundary: z.boolean(),
  boundary_withheld: z.boolean(),
  anomaly_summary: z.string(),
  pca_coordinate: z.record(z.string(), z.number()).nullable(),
  parameters: RecordData,
  spatial_sampling: RecordData,
  limitations: z.array(z.string()),
});

export const LocationReportSchema = z.object({
  schema_version: z.literal('1.0.0'),
  report_data_version: z.literal('5.0.0'),
  report_id: z.string(),
  generated_at_utc: z.string(),
  coordinate: z.object({
    latitude: z.number(),
    longitude: z.number(),
    convention: z.string(),
  }),
  coordinate_display: z.string(),
  location_identifier: z.string(),
  request: ReportRequestSchema,
  explorer_state: ReportRequestSchema.shape.explorer_state,
  executive_summary: z.string(),
  data_availability: z.record(z.string(), z.union([z.number(), z.boolean()])),
  abundance_profile: z.array(ReportSampleSchema),
  missing_elements: z.array(z.string()),
  ratio_profile: z.array(ReportSampleSchema),
  visual_product_coverage: z.array(ReportSampleSchema),
  analysis_result: Analysis.nullable(),
  cluster_summary: z.string(),
  anomaly_summary: z.string(),
  pca_summary: RecordData,
  methodology: RecordData,
  product_provenance: z.array(RecordData),
  model_provenance: RecordData.nullable(),
  warnings: z.array(z.string()),
  limitations: z.array(z.string()),
  acknowledgements: z.array(z.string()),
  glossary: z.record(z.string(), z.string()),
  evidence_manifest: RecordData,
});

export type LocationReport = z.infer<typeof LocationReportSchema>;
export type ReportRequest = z.infer<typeof ReportRequestSchema>;
export type ReportSample = z.infer<typeof ReportSampleSchema>;

export type ReportProgress =
  | 'Collecting data'
  | 'Building charts'
  | 'Rendering PDF'
  | 'Calculating checksums'
  | 'Ready'
  | 'Failed';

export interface ReportRenderOptions {
  includeQr: boolean;
  includeEvidence: boolean;
}

export interface ReportVisualization {
  dataUrl: string;
  kind: '2d' | '3d';
  caption: string;
}

export function fetchLocationReport(request: ReportRequest, signal?: AbortSignal) {
  return apiFetch('/reports/location-data', LocationReportSchema, {
    method: 'POST',
    body: ReportRequestSchema.parse(request),
    signal,
    timeoutMs: 30000,
  });
}

export function compositionRows(report: LocationReport) {
  return report.abundance_profile.filter(
    (s): s is ReportSample & { value: number } =>
      s.valid && s.value !== null && s.kind === 'abundance' && s.version === 'v1',
  );
}

export function explorerLink(report: LocationReport, origin: string) {
  const url = new URL('/explorer', origin);
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Unsupported explorer origin');

  url.username = '';
  url.password = '';

  const state = report.explorer_state;
  const pairs = {
    view: state.view,
    layer: state.layer ?? 'ch2_cla_l2_map_al_v1',
    lat: String(report.coordinate.latitude),
    lon: String(report.coordinate.longitude),
    opacity: String(state.opacity),
    visual: state.visual,
    grid: state.grid ? '1' : '0',
    preset: state.preset,
  };

  for (const [key, value] of Object.entries(pairs)) url.searchParams.set(key, value);

  return url.toString();
}

export function reportFilename(report: LocationReport) {
  const { latitude, longitude } = report.coordinate;
  const suffix =
    report.report_id
      .split('-')
      .at(-1)
      ?.replace(/[^a-zA-Z0-9]/g, '')
      .slice(0, 10) || 'report';

  return `LunaSpectra_Location_${Math.abs(latitude).toFixed(3)}${latitude >= 0 ? 'N' : 'S'}_${Math.abs(longitude).toFixed(3)}${longitude >= 0 ? 'E' : 'W'}_${report.generated_at_utc.slice(0, 10).replace(/[^0-9-]/g, '')}_${suffix}`;
}

export function canonicalJson(value: unknown): string {
  if (value === null || typeof value === 'string' || typeof value === 'boolean')
    return JSON.stringify(value);

  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error('Nonfinite evidence value');
    return JSON.stringify(value);
  }

  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;

  if (typeof value === 'object')
    return `{${Object.entries(value as Record<string, unknown>)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([key, item]) => `${JSON.stringify(key)}:${canonicalJson(item)}`)
      .join(',')}}`;

  throw new Error('Unsupported evidence value');
}

export async function sha256(bytes: Uint8Array | string) {
  const data = typeof bytes === 'string' ? new TextEncoder().encode(bytes) : bytes;
  const digest = await crypto.subtle.digest('SHA-256', new Uint8Array(data).buffer);

  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function validateVisualization(image: ReportVisualization): Uint8Array {
  const match = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(image.dataUrl);

  if (!match || image.dataUrl.length > 5_600_000 || !['2d', '3d'].includes(image.kind))
    throw new Error('Use an application-generated PNG or JPEG up to 4 MiB');

  const bytes = Uint8Array.from(atob(match[2]!), (char) => char.charCodeAt(0));

  if (bytes.length > 4 * 1024 * 1024 || bytes.length < 32)
    throw new Error('Invalid or oversized visualization');

  let width = 0;
  let height = 0;

  if (match[1] === 'png') {
    if (
      ![137, 80, 78, 71, 13, 10, 26, 10].every((b, i) => bytes[i] === b) ||
      String.fromCharCode(...bytes.slice(12, 16)) !== 'IHDR'
    )
      throw new Error('Invalid PNG visualization');

    const view = new DataView(bytes.buffer);
    width = view.getUint32(16);
    height = view.getUint32(20);
  } else {
    if (bytes[0] !== 255 || bytes[1] !== 216) throw new Error('Invalid JPEG visualization');

    for (let i = 2; i + 9 < bytes.length;) {
      if (bytes[i] !== 255) throw new Error('Invalid JPEG marker');

      const marker = bytes[i + 1]!;

      if ([192, 193, 194].includes(marker)) {
        height = (bytes[i + 5]! << 8) + bytes[i + 6]!;
        width = (bytes[i + 7]! << 8) + bytes[i + 8]!;
        break;
      }

      const length = (bytes[i + 2]! << 8) + bytes[i + 3]!;
      if (length < 2) throw new Error('Invalid JPEG segment');

      i += length + 2;
    }
  }

  if (!width || !height || width > 8192 || height > 8192 || width * height > 16_000_000)
    throw new Error('Visualization dimensions are unsupported');

  return bytes;
}

export async function buildEvidence(
  report: LocationReport,
  options: ReportRenderOptions,
  link: string,
  image?: ReportVisualization,
) {
  const payload = {
    schema_version: '1.0.0',
    report_data: report,
    render_options: options,
    explorer_link: link,
    visualization: image
      ? {
          kind: image.kind,
          caption: image.caption,
          sha256: await sha256(validateVisualization(image)),
        }
      : null,
  };

  const fingerprint = await sha256(canonicalJson(payload));

  const json = canonicalJson({
    evidence_hash: {
      algorithm: 'SHA-256',
      scope: 'canonical(payload); excludes evidence_hash',
      value: fingerprint,
    },
    payload,
  });

  return { json, fingerprint, jsonSha256: await sha256(json) };
}

export function checksumFile(pdfHash: string, jsonHash: string, basename: string) {
  if (
    !/^[a-f0-9]{64}$/.test(pdfHash) ||
    !/^[a-f0-9]{64}$/.test(jsonHash) ||
    !/^[A-Za-z0-9_.-]+$/.test(basename)
  )
    throw new Error('Invalid checksum manifest');

  return `${pdfHash}  ${basename}.pdf\n${jsonHash}  ${basename}_evidence.json\n`;
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);

  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
