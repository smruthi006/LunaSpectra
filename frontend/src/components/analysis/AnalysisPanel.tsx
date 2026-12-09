import { Activity, BarChart3, Layers, SlidersHorizontal } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import {
  analysisExport,
  analysisImageUrl,
  type AnalysisOverlay,
  type AnalysisSample,
  useAnalysisRun,
  useAnalysisSample,
  useAnalysisSummary,
} from '../../api/analysis';
import { Alert } from '../common/Alert';
import { Badge } from '../common/Badge';
import { Card } from '../common/Card';
import { EmptyState } from '../common/EmptyState';
import { LoadingSkeleton } from '../common/LoadingSkeleton';
import { Select } from '../common/Select';
import {
  AnalysisMethodologyDetails,
  ModelMetricsTable,
  PcaProjectionCard,
} from './AnalysisDetails';
import { AnalysisDisclosure, AnalysisErrorState } from './AnalysisShared';
import { runDate, shortRunId } from './analysisPresentation';
import { AnalysisSummaryCards, SelectedCoordinateAnalysis } from './AnalysisSummaries';

export function AnalysisDashboard() {
  const query = useAnalysisSummary();
  return (
    <Card aria-label="Analysis dashboard" className="min-w-0 space-y-3">
      <h2 className="inline-flex items-center gap-2 text-sm font-semibold text-lunar-text">
        <BarChart3 className="h-4 w-4 text-lunar-accent" aria-hidden="true" />
        Elemental analysis model runs
      </h2>
      {query.isLoading ? (
        <LoadingSkeleton rows={2} label="Loading analysis summary…" />
      ) : query.isError ? (
        <AnalysisErrorState
          message="Analysis summary unavailable."
          onRetry={() => void query.refetch()}
        />
      ) : (
        <>
          <p className="text-xs text-lunar-muted">
            {query.data?.run_count ?? 0} available model runs · Primary tier: Tier A
          </p>
          <div className="grid min-w-0 gap-3 lg:grid-cols-2">
            {query.data?.runs.map((run) => (
              <div
                key={run.run_id}
                className="min-w-0 space-y-2 rounded-md border border-lunar-border bg-lunar-panel/40 p-3"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span title={run.run_id} className="font-mono text-xs text-lunar-text">
                    {shortRunId(run.run_id)}
                  </span>
                  <Badge tone="accent">k={run.selected_k}</Badge>
                  <span className="text-xs text-lunar-muted">{runDate(run.created_at)}</span>
                </div>
                <p className="text-xs leading-relaxed text-lunar-muted">
                  {run.features.length} features · {run.row_count.toLocaleString()} valid pixels ·{' '}
                  {run.selected_k} clusters · {run.algorithm}
                </p>
                <AnalysisDisclosure title={`Run details: ${shortRunId(run.run_id)}`}>
                  <p className="break-all font-mono text-[11px] text-lunar-muted">
                    {run.run_id} · Created {run.created_at}
                  </p>
                  <ul className="list-disc space-y-1 pl-4 text-xs leading-relaxed text-lunar-muted">
                    {run.warnings.map((warning) => (
                      <li key={warning}>{warning}</li>
                    ))}
                  </ul>
                </AnalysisDisclosure>
              </div>
            ))}
          </div>
        </>
      )}
    </Card>
  );
}

export function AnalysisPanel({
  coordinate,
  onOverlay,
  onRunChange,
  onGenerateReport,
  workspace = false,
  onSampleChange,
}: {
  coordinate: { latitude: number; longitude: number } | null;
  onOverlay: (overlay: AnalysisOverlay | null) => void;
  onRunChange?: (runId: string | null) => void;
  onGenerateReport?: () => void;
  workspace?: boolean;
  onSampleChange?: (sample: AnalysisSample | undefined) => void;
}) {
  const summary = useAnalysisSummary();
  const [tier, setTier] = useState('tier_a');
  const [selected, setSelected] = useState('');
  const [mode, setMode] = useState<'none' | 'clusters' | 'anomalies'>('none');
  const [opacity, setOpacity] = useState(0.8);
  const id = useId();
  const runId = selected || summary.data?.runs[0]?.run_id || '';
  useEffect(() => {
    onRunChange?.(runId || null);
  }, [runId, onRunChange]);
  const run = useAnalysisRun(tier === 'tier_a' ? runId : '');
  const sample = useAnalysisSample(tier === 'tier_a' ? runId : '', coordinate);
  useEffect(() => {
    onSampleChange?.(sample.isFetching || sample.error ? undefined : sample.data);
  }, [sample.data, sample.isFetching, sample.error, onSampleChange]);
  useEffect(() => {
    onOverlay(
      tier === 'tier_a' && mode !== 'none' && run.data
        ? {
            runId: run.data.run_id,
            mode,
            url: analysisImageUrl(run.data.run_id, mode),
            bounds: run.data.bounds,
            opacity,
          }
        : null,
    );
  }, [run.data, mode, opacity, tier, onOverlay]);
  const download = (format: 'json' | 'csv') => {
    if (!sample.data) return;
    const url = URL.createObjectURL(
      new Blob([analysisExport(sample.data, format)], {
        type: format === 'json' ? 'application/json' : 'text/csv',
      }),
    );
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `lunaspectra_analysis_${runId}.${format}`;
    anchor.click();
    URL.revokeObjectURL(url);
  };
  const settings = (
    <div className="grid min-w-0 gap-4 rounded-lg border border-lunar-border bg-lunar-panel/40 p-4 md:grid-cols-2">
      <div className="min-w-0 space-y-2">
        <Select
          id={`${id}-tier`}
          label="Analysis tier"
          value={tier}
          className="w-full min-w-0 text-xs"
          aria-describedby={`${id}-tier-help`}
          onChange={(event) => {
            setTier(event.target.value);
            setMode('none');
          }}
          options={[
            { value: 'tier_a', label: 'Tier A — native Al, Fe, Mg, Si (primary)' },
            {
              value: 'tier_b',
              label: 'Tier B — spatially aligned Na (deferred)',
              disabled: true,
            },
          ]}
        />
        <p id={`${id}-tier-help`} className="text-[11px] leading-relaxed text-lunar-muted">
          Tier A samples four elements on their shared native grid without resampling. Tier B is
          deferred pending Na alignment and epoch analysis.
        </p>
      </div>
      {Boolean(summary.data?.runs.length) && (
        <div className="min-w-0 space-y-2">
          <Select
            id={`${id}-run`}
            label="Model run"
            value={runId}
            title={runId}
            className="w-full min-w-0 text-xs"
            onChange={(event) => {
              setSelected(event.target.value);
              setMode('none');
            }}
            options={summary.data!.runs.map((item) => ({
              value: item.run_id,
              label: `${shortRunId(item.run_id)} · ${runDate(item.created_at)} · k=${item.selected_k}`,
            }))}
          />
          <p className="break-all font-mono text-[11px] text-lunar-subtle">{runId}</p>
        </div>
      )}
    </div>
  );
  const overlays = (
    <div className="grid min-w-0 gap-4 rounded-lg border border-lunar-border bg-lunar-panel/40 p-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <fieldset className="min-w-0">
        <legend className="mb-2 text-xs font-medium text-lunar-muted">
          Analysis overlays · single-view 2D or 3D
        </legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {(
            [
              { value: 'clusters', label: 'Cluster overlay', icon: Layers },
              { value: 'anomalies', label: 'Anomaly overlay', icon: Activity },
            ] as const
          ).map((toggle) => (
            <label key={toggle.value} className="min-w-0 cursor-pointer">
              <input
                type="checkbox"
                aria-label={toggle.label}
                className="peer sr-only"
                checked={mode === toggle.value}
                onChange={(event) => setMode(event.target.checked ? toggle.value : 'none')}
              />
              <span className="flex min-h-10 items-center justify-center gap-2 rounded-md border border-lunar-border bg-lunar-panel px-3 py-2 text-xs font-medium text-lunar-muted peer-checked:border-lunar-accent peer-checked:bg-lunar-accent/15 peer-checked:text-lunar-text peer-focus-visible:ring-2 peer-focus-visible:ring-lunar-accent peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-lunar-bg hover:border-lunar-subtle">
                <toggle.icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {toggle.label}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="min-w-0 space-y-3 self-end">
        <div className="flex items-center justify-between gap-2 text-xs">
          <label htmlFor={`${id}-opacity`} className="font-medium text-lunar-muted">
            Analysis overlay opacity
          </label>
          <output htmlFor={`${id}-opacity`} className="font-mono tabular-nums text-lunar-text">
            {Math.round(opacity * 100)}%
          </output>
        </div>
        <input
          id={`${id}-opacity`}
          aria-valuetext={`${Math.round(opacity * 100)} percent`}
          className="analysis-opacity block"
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={opacity}
          onChange={(event) => setOpacity(Number(event.target.value))}
        />
      </div>
    </div>
  );
  const coordinateResult = run.data ? (
    <SelectedCoordinateAnalysis
      essentials={workspace}
      coordinate={coordinate}
      data={sample.data}
      isLoading={sample.isLoading}
      error={sample.error}
      run={run.data}
      onRetry={() => void sample.refetch()}
      onExport={download}
      onGenerateReport={onGenerateReport}
    />
  ) : null;
  return (
    <Card
      aria-label="Elemental analysis"
      className={`analysis-workspace min-w-0 space-y-4 font-sans ${workspace ? '!border-0 !bg-transparent !p-0 !shadow-none' : ''}`}
    >
      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <BarChart3 className="h-5 w-5 text-lunar-accent" aria-hidden="true" />
          <h2 className="text-base font-semibold text-lunar-text">
            {workspace ? 'Selected-coordinate analysis' : 'Exploratory Elemental Analysis'}
          </h2>
          <Badge tone="accent">Tier A</Badge>
        </div>
        <p className="max-w-3xl text-xs leading-relaxed text-lunar-muted">
          Explore mathematical composition groups and unusual multivariate patterns in the verified
          V1 abundance dataset.
        </p>
        <Badge tone="amber">Exploratory — not geological classification</Badge>
      </header>

      {!workspace && settings}
      {tier === 'tier_b' ? (
        <Alert tone="info" title="Tier B deferred">
          {summary.data?.tier_b_status ??
            'Na alignment and epoch sensitivity require a separate study.'}
        </Alert>
      ) : summary.isLoading ? (
        <LoadingSkeleton rows={2} label="Loading analysis run…" />
      ) : summary.isError ? (
        <AnalysisErrorState
          message="Analysis API unavailable."
          onRetry={() => void summary.refetch()}
        />
      ) : !summary.data?.runs.length ? (
        <EmptyState
          title="No completed elemental-analysis run is available."
          description="Phase 4 artifacts and their SQLite run registration are local runtime state, so a code checkout can have working maps without a registered analysis run. Provision or generate a trusted run, register it, then refresh Explorer. Source lunar layers remain available; see the deployment guide for the recovery sequence."
        />
      ) : run.isLoading ? (
        <LoadingSkeleton rows={2} label="Loading analysis run…" />
      ) : run.isError ? (
        <AnalysisErrorState
          message="Model metadata unavailable."
          onRetry={() => void run.refetch()}
          retryLabel="Retry model"
        />
      ) : run.data ? (
        <>
          {workspace && coordinateResult}
          {workspace ? (
            <details className="scientific-explanation">
              <summary>Analysis settings &amp; overlays</summary>
              <p>
                Choose a model run or display its mathematical groups or unusual patterns on the
                Moon. Source-product sampling stays separate.
              </p>
              {settings}
              {overlays}
            </details>
          ) : (
            overlays
          )}
          {mode !== 'none' && (
            <p
              role="status"
              className="rounded-md border border-lunar-accent/30 bg-lunar-accent/10 px-3 py-2 text-xs leading-relaxed text-lunar-muted"
            >
              Displaying {mode} for{' '}
              <span className="font-mono" title={runId}>
                {shortRunId(runId)}
              </span>
              . Source layer sampling remains separately labelled; comparison keeps source products.
              Use the coordinate analysis export for model results.
            </p>
          )}
          {!workspace && <AnalysisSummaryCards run={run.data} />}
          {!workspace && coordinateResult}
          {workspace && (
            <AnalysisDisclosure title="What this analysis means">
              <p className="text-xs leading-relaxed text-lunar-muted">
                A cluster groups similar derived abundance patterns mathematically; it is not a
                verified geological unit, rock type or mineral classification. An anomaly is unusual
                relative to this dataset and threshold, not proof of scientific importance or a
                discovery. Not flagged does not mean scientifically uninteresting. Measurement
                uncertainty and geological ground truth are unavailable.
              </p>
            </AnalysisDisclosure>
          )}
          {run.data.selection_fallback && (
            <Alert tone="warning" title="Selection safeguards require review">
              No candidate met all eligibility safeguards; inspect fallback selection before use.
            </Alert>
          )}
          <AnalysisDisclosure
            title={workspace ? 'Advanced analysis details' : 'PCA, metrics and model details'}
          >
            {workspace && <AnalysisSummaryCards run={run.data} />}
            <PcaProjectionCard run={run.data} />
            <ModelMetricsTable run={run.data} />
            <AnalysisMethodologyDetails run={run.data} />
          </AnalysisDisclosure>
          {workspace ? (
            <AnalysisDisclosure title="Scientific limitations">
              {' '}
              <div className="rounded-md border border-lunar-border bg-lunar-bg/40 p-3">
                <h3 className="inline-flex items-center gap-2 text-xs font-semibold text-lunar-text">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-lunar-muted" aria-hidden="true" />
                  Scientific limitations
                </h3>
                <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-lunar-muted">
                  {run.data.limitations.slice(1).map((limitation) => (
                    <li key={limitation}>{limitation}</li>
                  ))}
                </ul>
              </div>
            </AnalysisDisclosure>
          ) : (
            <div className="rounded-md border border-lunar-border bg-lunar-bg/40 p-3">
              <h3 className="inline-flex items-center gap-2 text-xs font-semibold text-lunar-text">
                <SlidersHorizontal className="h-3.5 w-3.5 text-lunar-muted" aria-hidden="true" />
                Scientific limitations
              </h3>
              <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-lunar-muted">
                {run.data.limitations.slice(1).map((limitation) => (
                  <li key={limitation}>{limitation}</li>
                ))}
              </ul>
            </div>
          )}
          <p className="border-t border-lunar-border pt-3 text-[11px] leading-relaxed text-lunar-subtle">
            {run.data.acknowledgement}
          </p>
        </>
      ) : null}
      {workspace && !run.data && Boolean(summary.data?.runs.length) && (
        <details className="scientific-explanation">
          <summary>Analysis settings</summary>
          {settings}
        </details>
      )}
    </Card>
  );
}
