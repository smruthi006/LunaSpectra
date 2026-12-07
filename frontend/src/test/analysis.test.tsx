import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import {
  AnalysisRunSchema,
  AnalysisSampleSchema,
  analysisExport,
  analysisImageUrl,
} from '../api/analysis';
import { AnalysisPanel } from '../components/analysis/AnalysisPanel';
import { LunarExplorerPage } from '../pages/LunarExplorerPage';
import * as coordinates from '../components/globe/globeCoordinates';
import {
  installFetchMock,
  TEST_MAP_AVAILABLE_PRADAN,
  TEST_RASTER_LAYERS,
  TEST_RASTER_DETAIL_AL,
  TEST_MAP_LEGEND_AL,
  TEST_SAMPLE_RGBA_AL,
  TEST_SAMPLE_ALL,
} from './fixtures';
import { renderWithProviders } from './renderWithProviders';

// Explicit synthetic model metadata: fixtures are not scientific results.
const id = 'tier-a-0123456789abcdef0123';
const other = 'tier-a-abcdef0123456789abcd';
const brief = {
  run_id: id,
  tier: 'tier_a',
  status: 'complete',
  created_at: '2026-12-07T00:00:00Z',
  row_count: 100,
  features: ['al_wt_pct', 'fe_wt_pct', 'mg_wt_pct', 'si_wt_pct'],
  selected_k: 2,
  algorithm: 'KMeans + PCA + robust MAD + IsolationForest',
  warnings: ['No verified quality flags.'],
};
const limitation =
  'This is a mathematical grouping of derived abundance values, not a verified geological or mineral class.';
const run = {
  ...brief,
  bounds: { west: -170, south: -80, east: 175, north: 85 },
  config: { seeds: [17, 29] },
  preprocessing: { scaler: 'RobustScaler' },
  spatial: { block_size: 64, evaluation_count: 80 },
  selection_rule:
    'Composite rule considers silhouette, Davies–Bouldin, balance, stability and simplicity.',
  selection_fallback: false,
  candidates: [2, 3].map((k) => ({
    k,
    silhouette: 0.5,
    davies_bouldin: 0.7,
    calinski_harabasz: 123,
    stability_mean_ari: 0.95,
    min_fraction: 0.3,
    balance: 0.9,
    eligible: true,
    selection_score: 0.7,
  })),
  clusters: [1, 2].map((n) => ({
    cluster_id: n,
    name: `Cluster ${n}`,
    color: n === 1 ? '#38bdf8' : '#f59e0b',
    count: 50,
    median: { al_wt_pct: 10 },
    summary: `Cluster ${n} has comparatively higher median Al. ${limitation}`,
  })),
  pca: {
    loadings: [[1, 0, 0, 0]],
    explained_variance_ratio: [0.6, 0.4],
    cumulative_variance: [0.6, 1],
    summaries: ['PC1 is most strongly influenced by Fe and Al in this run.'],
    sample: [
      { pixel_id: 1, pc1: -1, pc2: 2, cluster_id: 1 },
      { pixel_id: 2, pc1: 1, pc2: -2, cluster_id: 2 },
    ],
  },
  anomaly: {
    method: 'IsolationForest',
    threshold_percentile: 99,
    flagged_count: 1,
    boundary_excluded_count: 2,
  },
  limitations: [limitation, 'No per-pixel uncertainty or verified quality flags.'],
  acknowledgement: 'ISRO / ISSDC PRADAN',
};
const sample = {
  run_id: id,
  tier: 'tier_a',
  status: 'valid',
  requested_coordinate: { latitude: 29, longitude: -60 },
  values: { al_wt_pct: 8.768, fe_wt_pct: 19.93, mg_wt_pct: 6.5, si_wt_pct: 17.2 },
  cluster_id: 1,
  cluster_summary: run.clusters[0]!.summary,
  anomaly_score: 0.54,
  anomaly_percentile: 98.6,
  anomaly_rank: 14,
  flagged: false,
  product_boundary: true,
  boundary_warnings: ['Possible product boundary; flag withheld.'],
  method: 'IsolationForest',
  parameters: { trees: 150, threshold_percentile: 99 },
  limitations: run.limitations,
  summary: 'This location ranks in the top 1.40% of multivariate anomaly scores for this run.',
  acknowledgement: run.acknowledgement,
};
const routes = () => ({
  '/analysis/summary': {
    run_count: 2,
    primary_tier: 'tier_a',
    runs: [brief, { ...brief, run_id: other }],
    tier_b_status: 'Tier B deferred: Na alignment and epoch study required.',
  },
  [`/analysis/runs/${id}`]: run,
  [`/analysis/runs/${other}`]: { ...run, run_id: other },
  [`/analysis/runs/${id}/sample`]: sample,
});
const coord = { latitude: 29, longitude: -60 };
const overlay = vi.hoisted(() => ({ url: '', opacity: 0, bounds: '' }));
vi.mock('@react-three/fiber', () => ({
  Canvas: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock('../components/globe/globeTextures', () => ({
  useLunarBaseTexture: () => ({ texture: null, isLoading: false, error: null, retry: vi.fn() }),
  usePradanOverlayTexture: (url?: string) => {
    overlay.url = url ?? '';
    return { texture: null, isLoading: false, error: null, retry: vi.fn() };
  },
}));
vi.mock('../components/globe/LunarGlobeScene', () => ({
  LunarGlobeScene: () => <div data-testid="analysis-globe-scene" />,
}));
vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  SVGOverlay: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  ImageOverlay: ({ url, opacity, bounds }: { url: string; opacity: number; bounds: unknown }) => {
    overlay.opacity = opacity;
    overlay.bounds = JSON.stringify(bounds);
    return <img alt="Analysis map artifact" src={url} />;
  },
  CircleMarker: () => null,
  useMap: () => ({ fitBounds: vi.fn(), setView: vi.fn(), getZoom: () => 1 }),
  useMapEvents: () => null,
}));

describe('Phase 4 analysis interfaces', () => {
  beforeEach(() => {
    installFetchMock(routes());
  });

  it('renders scientifically qualified metrics, PCA, legends, coordinate values and accessible controls', async () => {
    renderWithProviders(<AnalysisPanel coordinate={coord} onOverlay={vi.fn()} />);
    expect(
      await screen.findByRole('table', { name: 'Candidate clustering metrics' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /PCA sampled projection/ })).toBeInTheDocument();
    expect(screen.getByLabelText('Cluster legend')).toHaveTextContent('Cluster 1');
    expect(screen.getByLabelText('Anomaly legend')).toHaveTextContent('percentile ≥99');
    expect(await screen.findByText(sample.summary)).toBeInTheDocument();
    expect(screen.getByText('8.76800 wt%')).toBeInTheDocument();
    expect(screen.getByText(sample.boundary_warnings[0]!)).toBeInTheDocument();
    expect(screen.queryByText(/accuracy/i)).not.toBeInTheDocument();
    expect(
      screen.queryByText(/confirmed anomaly|verified mineral class|resource discovery/i),
    ).not.toBeInTheDocument();
  });

  it('selects runs, toggles exclusive overlays, opacity and the deferred tier', async () => {
    const changed = vi.fn();
    renderWithProviders(<AnalysisPanel coordinate={null} onOverlay={changed} />);
    fireEvent.click(await screen.findByLabelText('Cluster overlay'));
    await waitFor(() =>
      expect(changed).toHaveBeenLastCalledWith(
        expect.objectContaining({
          mode: 'clusters',
          url: analysisImageUrl(id, 'clusters'),
          bounds: run.bounds,
        }),
      ),
    );
    fireEvent.change(screen.getByLabelText('Analysis overlay opacity'), {
      target: { value: '0.4' },
    });
    await waitFor(() =>
      expect(changed).toHaveBeenLastCalledWith(expect.objectContaining({ opacity: 0.4 })),
    );
    fireEvent.click(screen.getByLabelText('Anomaly overlay'));
    expect(screen.getByLabelText('Cluster overlay')).not.toBeChecked();
    await waitFor(() =>
      expect(changed).toHaveBeenLastCalledWith(expect.objectContaining({ mode: 'anomalies' })),
    );
    fireEvent.change(screen.getByLabelText('Model run'), { target: { value: other } });
    await waitFor(() => expect(changed).toHaveBeenLastCalledWith(null));
    expect(screen.getByLabelText('Model run')).toHaveValue(other);
    fireEvent.change(screen.getByLabelText('Analysis tier'), { target: { value: 'tier_b' } });
    expect(screen.getByText(/Tier B deferred/)).toBeInTheDocument();
  });

  it('exports selected coordinate provenance, parameters and scientific limits in JSON and CSV', async () => {
    const parsed = AnalysisSampleSchema.parse(sample);
    const csv = analysisExport(parsed, 'csv');
    expect(csv).toContain('ISRO / ISSDC');
    expect(csv).toContain('threshold_percentile');
    expect(csv).toContain('boundary_warnings');
    expect(csv).toContain(id);
    expect(
      AnalysisSampleSchema.parse(JSON.parse(analysisExport(parsed, 'json'))).values?.al_wt_pct,
    ).toBe(8.768);
    const create = vi.fn(() => 'blob:analysis');
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: create });
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    renderWithProviders(<AnalysisPanel coordinate={coord} onOverlay={vi.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Export coordinate analysis JSON' }));
    fireEvent.click(screen.getByRole('button', { name: 'Export coordinate analysis CSV' }));
    expect(create).toHaveBeenCalledTimes(2);
    expect(click).toHaveBeenCalledTimes(2);
  });

  it('shows initial loading and the no-run empty state', async () => {
    installFetchMock({
      '/analysis/summary': {
        run_count: 0,
        primary_tier: 'tier_a',
        runs: [],
        tier_b_status: 'Deferred',
      },
    });
    renderWithProviders(<AnalysisPanel coordinate={null} onOverlay={vi.fn()} />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading analysis runs');
    expect(await screen.findByText(/No analysis runs registered/)).toBeInTheDocument();
  });

  it('shows recoverable API errors', async () => {
    installFetchMock({ '/analysis/summary': new Error('offline') });
    renderWithProviders(<AnalysisPanel coordinate={null} onOverlay={vi.fn()} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Analysis API unavailable');
    expect(screen.getByRole('button', { name: 'Retry analysis' })).toBeInTheDocument();
  });

  it('rejects invalid numeric schemas and preserves null unavailable samples', () => {
    expect(AnalysisRunSchema.safeParse({ ...run, selected_k: 'two' }).success).toBe(false);
    expect(AnalysisSampleSchema.safeParse({ ...sample, anomaly_score: 'rare' }).success).toBe(
      false,
    );
    expect(
      AnalysisSampleSchema.parse({
        ...sample,
        status: 'unavailable',
        values: null,
        cluster_id: null,
      }).values,
    ).toBeNull();
  });

  it('wires analysis URL and native bounds through the actual explorer 3D and 2D components', async () => {
    vi.spyOn(coordinates, 'detectWebGLSupport').mockReturnValue(true);
    installFetchMock({
      ...routes(),
      '/map/availability': TEST_MAP_AVAILABLE_PRADAN,
      '/maps': TEST_RASTER_LAYERS,
      '/maps/ch2_cla_l2_map_al_v2': TEST_RASTER_DETAIL_AL,
      '/maps/ch2_cla_l2_map_al_v2/legend': TEST_MAP_LEGEND_AL,
      '/maps/ch2_cla_l2_map_al_v2/sample': TEST_SAMPLE_RGBA_AL,
      '/maps/sample-all': TEST_SAMPLE_ALL,
    });
    renderWithProviders(<LunarExplorerPage />, ['/explorer']);
    fireEvent.click(await screen.findByLabelText('Cluster overlay'));
    await waitFor(() => expect(overlay.url).toBe(analysisImageUrl(id, 'clusters')));
    expect(await screen.findByTestId('analysis-globe-scene')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '2D Map' }));
    expect(await screen.findByRole('img', { name: 'Analysis map artifact' })).toHaveAttribute(
      'src',
      analysisImageUrl(id, 'clusters'),
    );
    expect(overlay.bounds).toBe(
      JSON.stringify([
        [-80, -170],
        [85, 175],
      ]),
    );
    fireEvent.click(screen.getByLabelText('Anomaly overlay'));
    await waitFor(() =>
      expect(screen.getByRole('img', { name: 'Analysis map artifact' })).toHaveAttribute(
        'src',
        analysisImageUrl(id, 'anomalies'),
      ),
    );
    fireEvent.change(screen.getByLabelText('Analysis overlay opacity'), {
      target: { value: '0.35' },
    });
    await waitFor(() => expect(overlay.opacity).toBe(0.35));
  });
});
