import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import {
  AnalysisRunSchema,
  AnalysisSampleSchema,
  analysisExport,
  analysisImageUrl,
} from '../api/analysis';
import { AnalysisPanel } from '../components/analysis/AnalysisPanel';
import { PcaProjectionCard } from '../components/analysis/AnalysisDetails';
import { SelectedCoordinateAnalysis } from '../components/analysis/AnalysisSummaries';
import { GlobeLoadingState } from '../components/globe/GlobeLoadingState';
import { ApiClientError } from '../api/client';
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
  ImageOverlay: ({
    url,
    opacity,
    bounds,
    eventHandlers,
  }: {
    url: string;
    opacity: number;
    bounds: unknown;
    eventHandlers?: { error?: () => void };
  }) => {
    overlay.opacity = opacity;
    overlay.bounds = JSON.stringify(bounds);
    return <img alt="Analysis map artifact" src={url} onError={() => eventHandlers?.error?.()} />;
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
    fireEvent.click(await screen.findByRole('button', { name: 'PCA, metrics and model details' }));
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

  it('focuses workspace analysis on the coordinate and discloses global diagnostics and scientific safeguards', async () => {
    renderWithProviders(<AnalysisPanel workspace coordinate={coord} onOverlay={vi.fn()} />);
    await screen.findByText('Not flagged');
    const finding = screen.getByRole('heading', { name: 'What the model found here' });
    const settings = screen.getByText('Analysis settings & overlays', { selector: 'summary' });
    expect(
      finding.compareDocumentPosition(settings) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(settings.parentElement).not.toHaveAttribute('open');
    expect(screen.getByRole('button', { name: 'Scientific limitations' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    fireEvent.click(
      screen.getByText('Coordinate analysis scientific details', { selector: 'summary' }),
    );
    expect(await screen.findByText(sample.summary)).toBeVisible();
    expect(screen.getByText('Not flagged')).toBeVisible();
    expect(screen.getByText(sample.boundary_warnings[0]!)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Export coordinate analysis JSON' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Export coordinate analysis CSV' })).toBeVisible();
    const advanced = screen.getByRole('button', { name: 'Advanced analysis details' });
    expect(advanced).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('img', { name: /PCA sampled projection/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'What this analysis means' }));
    expect(
      screen.getAllByText(/Not flagged does not mean scientifically uninteresting/)[0],
    ).toBeVisible();
    expect(
      screen.getByText(/not a verified geological unit, rock type or mineral classification/),
    ).toBeVisible();
    expect(screen.getByText(/not proof of scientific importance or a discovery/)).toBeVisible();
    expect(
      screen.getByText(/Measurement uncertainty and geological ground truth are unavailable/),
    ).toBeVisible();
    fireEvent.click(advanced);
    expect(screen.getByRole('img', { name: /PCA sampled projection/ })).toBeVisible();
  });

  it('labels an unavailable coordinate analysis separately from a non-flagged valid result', () => {
    renderWithProviders(
      <SelectedCoordinateAnalysis
        coordinate={coord}
        data={AnalysisSampleSchema.parse({
          ...sample,
          status: 'unavailable',
          values: null,
          cluster_id: null,
          anomaly_rank: null,
          anomaly_percentile: null,
          anomaly_score: null,
        })}
        isLoading={false}
        error={null}
        run={AnalysisRunSchema.parse(run)}
        onRetry={vi.fn()}
        onExport={vi.fn()}
      />,
    );
    expect(screen.getByText('Analysis unavailable')).toBeVisible();
    expect(screen.queryByText('Not flagged')).not.toBeInTheDocument();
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
    expect(screen.getByRole('option', { name: /Tier B/ })).toBeDisabled();
    expect(screen.getByText(/Tier B is deferred pending Na alignment/)).toBeInTheDocument();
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
    expect(screen.getByRole('status')).toHaveTextContent('Loading analysis run');
    expect(
      await screen.findByText('No completed elemental-analysis run is available.'),
    ).toBeInTheDocument();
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

  it('uses the application card and header, with compact labelled controls and a disabled deferred tier', async () => {
    renderWithProviders(<AnalysisPanel coordinate={null} onOverlay={vi.fn()} />);
    const root = screen.getByRole('region', { name: 'Elemental analysis' });
    expect(root).toHaveClass('bg-lunar-surface', 'min-w-0', 'font-sans');
    expect(
      screen.getByRole('heading', { level: 2, name: 'Exploratory Elemental Analysis' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Exploratory — not geological classification')).toBeInTheDocument();
    expect(screen.getByLabelText('Analysis tier')).toHaveAccessibleDescription(
      /shared native grid/,
    );
    const selector = await screen.findByRole('combobox', { name: 'Model run' });
    expect(selector).toHaveAttribute('title', id);
    const selectedOption = within(selector).getByRole('option', { selected: true });
    expect(selectedOption).toHaveTextContent('2026-12-07 · k=2');
    expect(selectedOption.textContent).not.toContain(id);
    expect(screen.getByRole('option', { name: /Tier B/ })).toBeDisabled();
    expect(await screen.findByRole('slider', { name: 'Analysis overlay opacity' })).toHaveAttribute(
      'aria-valuetext',
      '80 percent',
    );
  });

  it('shows cluster counts, fractions and anomaly safeguards without repeating the shared disclaimer', async () => {
    renderWithProviders(<AnalysisPanel coordinate={coord} onOverlay={vi.fn()} />);
    const first = await screen.findByRole('region', { name: 'Cluster 1 summary' });
    expect(first).toHaveTextContent('50 pixels');
    expect(first).toHaveTextContent('50.00% of valid Tier A pixels');
    expect(first).toHaveTextContent('Cluster 1 has comparatively higher median Al.');
    expect(screen.getByRole('region', { name: 'Cluster 2 summary' })).toHaveTextContent(
      '50 pixels',
    );
    const anomaly = screen.getByRole('region', { name: 'Anomaly legend' });
    expect(anomaly).toHaveTextContent('IsolationForest · percentile ≥99');
    expect(within(anomaly).getByText('Flagged candidates').nextElementSibling).toHaveTextContent(
      '1',
    );
    expect(within(anomaly).getByText('Boundary-withheld').nextElementSibling).toHaveTextContent(
      '2',
    );
    expect(anomaly).toHaveTextContent('not confirmation of scientific importance');
    await screen.findByText(sample.summary);
    expect(screen.getAllByText(limitation)).toHaveLength(1);
  });

  it('keeps detailed charts and tables collapsed until requested, with accessible disclosure state', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AnalysisPanel coordinate={null} onOverlay={vi.fn()} />);
    const disclosure = await screen.findByRole('button', {
      name: 'PCA, metrics and model details',
    });
    expect(disclosure).toHaveAttribute('aria-expanded', 'false');
    expect(
      screen.queryByRole('table', { name: 'Candidate clustering metrics' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /PCA sampled projection/ })).not.toBeInTheDocument();
    disclosure.focus();
    await user.keyboard('{Enter}');
    expect(disclosure).toHaveAttribute('aria-expanded', 'true');
    expect(document.getElementById(disclosure.getAttribute('aria-controls')!)).not.toHaveAttribute(
      'hidden',
    );
    expect(screen.getByRole('table', { name: 'PCA interpretation' })).toBeInTheDocument();
    await user.keyboard('{Enter}');
    expect(disclosure).toHaveAttribute('aria-expanded', 'false');
  });

  it('retains native keyboard select and checkbox semantics, and announces opacity as a percentage', async () => {
    const user = userEvent.setup();
    const changed = vi.fn();
    renderWithProviders(<AnalysisPanel coordinate={null} onOverlay={changed} />);
    await screen.findByRole('checkbox', { name: 'Cluster overlay' });
    await user.tab();
    expect(screen.getByLabelText('Analysis tier')).toHaveFocus();
    await user.tab();
    expect(screen.getByLabelText('Model run')).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('checkbox', { name: 'Cluster overlay' })).toHaveFocus();
    await user.keyboard(' ');
    await waitFor(() =>
      expect(changed).toHaveBeenLastCalledWith(expect.objectContaining({ mode: 'clusters' })),
    );
    await user.tab();
    expect(screen.getByRole('checkbox', { name: 'Anomaly overlay' })).toHaveFocus();
    await user.keyboard(' ');
    expect(screen.getByRole('checkbox', { name: 'Cluster overlay' })).not.toBeChecked();
    await user.tab();
    const slider = screen.getByRole('slider', { name: 'Analysis overlay opacity' });
    expect(slider).toHaveFocus();
    fireEvent.change(slider, { target: { value: '0.55' } });
    expect(slider).toHaveAttribute('aria-valuetext', '55 percent');
    expect(screen.getByText('55%')).toBeInTheDocument();
  });

  it('describes PCA accessibly and preserves recorded variance and feature influences in a structured table', () => {
    renderWithProviders(<PcaProjectionCard run={AnalysisRunSchema.parse(run)} />);
    const chart = screen.getByRole('img', { name: /PCA sampled projection/ });
    expect(chart).toHaveAttribute('font-family', 'Inter, ui-sans-serif, system-ui, sans-serif');
    expect(chart).toHaveAccessibleDescription(/2 sampled points.*60.00%.*40.00%/);
    const table = screen.getByRole('table', { name: 'PCA interpretation' });
    expect(within(table).getByText('60.00%')).toBeInTheDocument();
    expect(within(table).getByText('Fe and Al')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'PCA loadings and cumulative variance' }),
    ).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(screen.getByRole('button', { name: 'PCA loadings and cumulative variance' }));
    expect(screen.getByText(/"loadings"/)).toHaveTextContent('al_wt_pct');
  });

  it('styles selected model state semantically and supplies metric glossary, selection and methodology disclosures', async () => {
    renderWithProviders(<AnalysisPanel coordinate={null} onOverlay={vi.fn()} />);
    fireEvent.click(await screen.findByRole('button', { name: 'PCA, metrics and model details' }));
    const table = screen.getByRole('table', { name: 'Candidate clustering metrics' });
    const selectedRow = within(table).getByRole('row', { selected: true });
    expect(selectedRow).toHaveTextContent('2');
    expect(within(selectedRow).getByText('Selected')).toBeInTheDocument();
    expect(within(selectedRow).getByText('Eligible')).toBeInTheDocument();
    expect(table).not.toHaveTextContent('true');
    expect(
      screen.getByRole('region', { name: 'Candidate metrics table scroll area' }),
    ).toHaveAttribute('tabindex', '0');
    fireEvent.click(screen.getByRole('button', { name: 'Metric glossary' }));
    expect(screen.getByText(/Adjusted Rand index across fixed seeds/)).toBeInTheDocument();
    expect(screen.queryByText(run.selection_rule)).not.toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: 'How the model configuration was selected' }),
    );
    expect(screen.getByText(run.selection_rule)).toBeInTheDocument();
    const methodology = screen.getByRole('button', {
      name: 'Parameters, preprocessing and spatial methodology',
    });
    expect(methodology).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(methodology);
    expect(screen.getByText(/"RobustScaler"/)).toHaveTextContent('"seeds"');
    expect(screen.getByText(/"RobustScaler"/)).toHaveTextContent('"block_size"');
  });

  it('shows a useful selected-coordinate empty state and a dedicated result card', async () => {
    renderWithProviders(<AnalysisPanel coordinate={null} onOverlay={vi.fn()} />);
    expect(
      await screen.findByText(
        'Select a covered lunar location to inspect its cluster and anomaly results.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: 'Selected-coordinate analysis' }),
    ).toBeInTheDocument();
  });

  it('explains a missing coordinate artifact and keeps a scoped retry available', () => {
    const retry = vi.fn();
    renderWithProviders(
      <SelectedCoordinateAnalysis
        coordinate={coord}
        data={undefined}
        isLoading={false}
        error={
          new ApiClientError({
            kind: 'http_error',
            code: 'HTTP_404',
            status: 404,
            message: 'missing',
          })
        }
        run={AnalysisRunSchema.parse(run)}
        onRetry={retry}
        onExport={vi.fn()}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'coordinate-analysis artifact or selected run is unavailable',
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Other explorer layers remain available');
    fireEvent.click(screen.getByRole('button', { name: 'Retry coordinate analysis' }));
    expect(retry).toHaveBeenCalledOnce();
  });

  it('names unavailable overlay images without misdirecting users to the source-map pipeline', () => {
    const retry = vi.fn();
    renderWithProviders(
      <GlobeLoadingState
        baseLoading={false}
        overlayLoading={false}
        baseError={null}
        overlayError="404"
        overlayLabel="Tier A clusters"
        onRetryOverlay={retry}
        onFallbackTo2D={vi.fn()}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Tier A clusters image artifact is unavailable',
    );
    expect(screen.getByRole('alert')).not.toHaveTextContent('process_pradan_maps.py');
    fireEvent.click(screen.getByRole('button', { name: 'Retry Overlay' }));
    expect(retry).toHaveBeenCalledOnce();
  });

  it('shows a PCA empty state instead of fabricating projection points', () => {
    renderWithProviders(
      <PcaProjectionCard
        run={AnalysisRunSchema.parse({ ...run, pca: { ...run.pca, sample: [] } })}
      />,
    );
    expect(
      screen.getByText('No sampled PCA projection is available for this run.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /PCA sampled projection/ })).not.toBeInTheDocument();
  });

  it('keeps fallback-selection warnings visible even when detailed metrics are collapsed', async () => {
    installFetchMock({
      ...routes(),
      [`/analysis/runs/${id}`]: { ...run, selection_fallback: true },
    });
    renderWithProviders(<AnalysisPanel coordinate={null} onOverlay={vi.fn()} />);
    expect(await screen.findByText('Selection safeguards require review')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'PCA, metrics and model details' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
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
    fireEvent.click(await screen.findByRole('tab', { name: 'Analysis' }));
    fireEvent.click(
      await screen.findByText('Analysis settings & overlays', { selector: 'summary' }),
    );
    fireEvent.click(await screen.findByLabelText('Cluster overlay'));
    await waitFor(() => expect(overlay.url).toBe(analysisImageUrl(id, 'clusters')));
    expect(await screen.findByTestId('analysis-globe-scene')).toBeInTheDocument();
    expect(
      screen
        .getByTestId('analysis-globe-scene')
        .compareDocumentPosition(screen.getByRole('region', { name: 'Elemental analysis' })) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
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
    fireEvent.error(screen.getByRole('img', { name: 'Analysis map artifact' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Tier A clusters image artifact is unavailable',
    );
    fireEvent.click(screen.getByLabelText('Anomaly overlay'));
    await waitFor(() =>
      expect(screen.getByRole('img', { name: 'Analysis map artifact' })).toHaveAttribute(
        'src',
        analysisImageUrl(id, 'anomalies'),
      ),
    );
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    fireEvent.change(screen.getByLabelText('Analysis overlay opacity'), {
      target: { value: '0.35' },
    });
    await waitFor(() => expect(overlay.opacity).toBe(0.35));
  });
});
