import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { apiFetch } from './client';
import { getApiBaseUrl } from './endpoints';

const Bounds = z.object({
  west: z.number(),
  south: z.number(),
  east: z.number(),
  north: z.number(),
});

export const AnalysisBriefSchema = z.object({
  run_id: z.string(),
  tier: z.literal('tier_a'),
  status: z.string(),
  created_at: z.string(),
  row_count: z.number().int(),
  features: z.array(z.string()),
  selected_k: z.number().int(),
  algorithm: z.string(),
  warnings: z.array(z.string()),
});

export const AnalysisSummarySchema = z.object({
  run_count: z.number().int(),
  primary_tier: z.string(),
  runs: z.array(AnalysisBriefSchema),
  tier_b_status: z.string(),
});

export const AnalysisRunSchema = z.object({
  run_id: z.string(),
  tier: z.literal('tier_a'),
  created_at: z.string(),
  row_count: z.number(),
  features: z.array(z.string()),
  selected_k: z.number(),
  bounds: Bounds,
  config: z.record(z.string(), z.unknown()),
  preprocessing: z.record(z.string(), z.unknown()),
  spatial: z.record(z.string(), z.unknown()),
  selection_rule: z.string(),
  selection_fallback: z.boolean(),
  candidates: z.array(
    z.object({
      k: z.number(),
      silhouette: z.number(),
      davies_bouldin: z.number(),
      calinski_harabasz: z.number(),
      stability_mean_ari: z.number(),
      min_fraction: z.number(),
      balance: z.number(),
      eligible: z.boolean(),
      selection_score: z.number(),
    }),
  ),
  clusters: z.array(
    z.object({
      cluster_id: z.number(),
      name: z.string(),
      color: z.string(),
      count: z.number(),
      summary: z.string(),
      median: z.record(z.string(), z.number()),
    }),
  ),
  pca: z.object({
    explained_variance_ratio: z.array(z.number()),
    cumulative_variance: z.array(z.number()),
    loadings: z.array(z.array(z.number())),
    summaries: z.array(z.string()),
    sample: z.array(
      z.object({
        pixel_id: z.number(),
        pc1: z.number(),
        pc2: z.number(),
        cluster_id: z.number(),
      }),
    ),
  }),
  anomaly: z
    .object({
      method: z.string(),
      threshold_percentile: z.number(),
      flagged_count: z.number(),
      boundary_excluded_count: z.number(),
    })
    .passthrough(),
  limitations: z.array(z.string()),
  acknowledgement: z.string(),
});

export const AnalysisSampleSchema = z
  .object({
    run_id: z.string(),
    tier: z.string(),
    status: z.enum(['valid', 'unavailable']),
    requested_coordinate: z.object({
      latitude: z.number(),
      longitude: z.number(),
    }),
    values: z.record(z.string(), z.number()).nullable(),
    cluster_id: z.number().nullable(),
    cluster_summary: z.string().optional(),
    anomaly_score: z.number().nullable(),
    anomaly_percentile: z.number().nullable(),
    anomaly_rank: z.number().nullable(),
    flagged: z.boolean(),
    product_boundary: z.boolean(),
    boundary_warnings: z.array(z.string()),
    method: z.string(),
    parameters: z.record(z.string(), z.unknown()),
    limitations: z.array(z.string()),
    summary: z.string(),
    acknowledgement: z.string(),
  })
  .passthrough();

export type AnalysisRun = z.infer<typeof AnalysisRunSchema>;
export type AnalysisSample = z.infer<typeof AnalysisSampleSchema>;

export interface AnalysisOverlay {
  runId: string;
  mode: 'clusters' | 'anomalies';
  url: string;
  bounds: z.infer<typeof Bounds>;
  opacity: number;
}

export const analysisImageUrl = (runId: string, mode: 'clusters' | 'anomalies') =>
  `${getApiBaseUrl()}/analysis/runs/${encodeURIComponent(runId)}/${mode === 'clusters' ? 'cluster-image' : 'anomaly-image'}`;

export function useAnalysisSummary() {
  return useQuery({
    queryKey: ['analysis-summary'],
    queryFn: ({ signal }) => apiFetch('/analysis/summary', AnalysisSummarySchema, { signal }),
    retry: false,
  });
}

export function useAnalysisRun(runId: string) {
  return useQuery({
    queryKey: ['analysis-run', runId],
    enabled: Boolean(runId),
    queryFn: ({ signal }) =>
      apiFetch(`/analysis/runs/${encodeURIComponent(runId)}`, AnalysisRunSchema, { signal }),
    retry: false,
  });
}

export function useAnalysisSample(
  runId: string,
  coord: { latitude: number; longitude: number } | null,
) {
  return useQuery({
    queryKey: ['analysis-sample', runId, coord],
    enabled: Boolean(runId && coord),
    queryFn: ({ signal }) =>
      apiFetch(
        `/analysis/runs/${encodeURIComponent(runId)}/sample?latitude=${coord?.latitude}&longitude=${coord?.longitude}`,
        AnalysisSampleSchema,
        { signal },
      ),
    retry: false,
  });
}

export function analysisExport(sample: AnalysisSample, format: 'json' | 'csv'): string {
  if (format === 'json') return JSON.stringify(sample, null, 2);

  const entries = Object.entries(sample).map(([key, value]) => [
    key,
    typeof value === 'string' ? value : (JSON.stringify(value) ?? ''),
  ]);

  const quote = (s: string) => `"${s.replaceAll('"', '""')}"`;

  return ['field,value', ...entries.map((row) => row.map(quote).join(','))].join('\r\n');
}
