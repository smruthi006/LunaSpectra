import { PlainLanguageSummary } from '../explorer/PlainLanguageSummary';
import { Activity, Download, MapPin } from 'lucide-react';
import type { AnalysisRun, AnalysisSample } from '../../api/analysis';
import { isApiClientError } from '../../api/client';
import { Alert } from '../common/Alert';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { Card } from '../common/Card';
import { EmptyState } from '../common/EmptyState';
import { LoadingSkeleton } from '../common/LoadingSkeleton';
import { AnalysisErrorState } from './AnalysisShared';
import { clusterStyle, withoutSharedDisclaimer } from './analysisPresentation';

export function AnalysisSummaryCards({ run }: { run: AnalysisRun }) {
  return (
    <div className="space-y-3">
      <div className="grid min-w-0 gap-3 md:grid-cols-2 xl:grid-cols-3">
        <div aria-label="Cluster legend" className="contents">
          {run.clusters.map((cluster) => (
            <Card
              key={cluster.cluster_id}
              aria-label={`${cluster.name} summary`}
              className={`min-w-0 space-y-3 !p-4 ${clusterStyle(cluster.cluster_id).border}`}
            >
              <div className="flex items-center justify-between gap-2">
                <h3
                  className={`inline-flex items-center gap-2 text-sm font-semibold ${clusterStyle(cluster.cluster_id).text}`}
                >
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${clusterStyle(cluster.cluster_id).dot}`}
                    aria-hidden="true"
                  />
                  {cluster.name}
                </h3>
                <Badge tone="neutral">Mathematical group</Badge>
              </div>
              <div>
                <p className="font-mono text-xl font-semibold tabular-nums text-lunar-text">
                  {cluster.count.toLocaleString()}{' '}
                  <span className="font-sans text-xs font-normal text-lunar-muted">pixels</span>
                </p>
                {run.row_count > 0 && (
                  <p className="mt-1 text-xs text-lunar-muted">
                    {((cluster.count / run.row_count) * 100).toFixed(2)}% of valid Tier A pixels
                  </p>
                )}
              </div>
              <p className="text-xs leading-relaxed text-lunar-muted">
                {withoutSharedDisclaimer(cluster.summary, run.limitations[0])}
              </p>
            </Card>
          ))}
        </div>
        <Card aria-label="Anomaly legend" className="min-w-0 space-y-3 !border-rose-400/30 !p-4">
          <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-rose-200">
            <Activity className="h-4 w-4" aria-hidden="true" />
            Anomaly ranking
          </h3>
          <p className="text-xs text-lunar-muted">
            {run.anomaly.method} · percentile ≥{run.anomaly.threshold_percentile}
          </p>
          <dl className="grid grid-cols-2 gap-3">
            <div>
              <dt className="text-xs text-lunar-muted">Flagged candidates</dt>
              <dd className="mt-1 font-mono text-xl font-semibold tabular-nums text-rose-200">
                {run.anomaly.flagged_count.toLocaleString()}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-lunar-muted">Boundary-withheld</dt>
              <dd className="mt-1 font-mono text-xl font-semibold tabular-nums text-lunar-text">
                {run.anomaly.boundary_excluded_count.toLocaleString()}
              </dd>
            </div>
          </dl>
          <p className="text-xs leading-relaxed text-lunar-muted">
            Compositionally unusual relative to this dataset. The threshold is a ranking choice, not
            confirmation of scientific importance. Product-boundary pixels retain scores but are
            withheld from flags.
          </p>
        </Card>
      </div>
      {run.limitations[0] && (
        <p className="rounded-md border border-lunar-border bg-lunar-bg/40 px-3 py-2 text-xs leading-relaxed text-lunar-muted">
          {run.limitations[0]}
        </p>
      )}
    </div>
  );
}

export function SelectedCoordinateAnalysis({
  coordinate,
  data,
  isLoading,
  error,
  run,
  onRetry,
  onExport,
  onGenerateReport,
  essentials = false,
}: {
  coordinate: { latitude: number; longitude: number } | null;
  data: AnalysisSample | undefined;
  isLoading: boolean;
  error: unknown;
  run: AnalysisRun;
  onRetry: () => void;
  onExport: (format: 'json' | 'csv') => void;
  onGenerateReport?: () => void;
  essentials?: boolean;
}) {
  let message = 'Coordinate analysis unavailable.';
  if (isApiClientError(error) && error.status === 404)
    message = 'The coordinate-analysis artifact or selected run is unavailable.';
  if (isApiClientError(error) && error.status === 409)
    message = 'The coordinate-analysis artifact could not be verified.';
  return (
    <Card className="min-w-0 space-y-4 !p-4" aria-label="Selected-coordinate analysis">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="inline-flex items-center gap-2 text-sm font-semibold text-lunar-text">
            <MapPin className="h-4 w-4 text-lunar-cyan" aria-hidden="true" />
            {essentials ? 'What the model found here' : 'Selected-coordinate analysis'}
          </h3>
          {coordinate && !essentials && (
            <p className="mt-1 font-mono text-xs tabular-nums text-lunar-muted">
              Latitude {coordinate.latitude.toFixed(5)}° · Longitude{' '}
              {coordinate.longitude.toFixed(5)}° E
            </p>
          )}
        </div>
        {data && coordinate && !isLoading && !error && (
          <div className="flex flex-wrap gap-2">
            {onGenerateReport && (
              <Button size="sm" onClick={onGenerateReport}>
                Generate Location Report
              </Button>
            )}
            <Button
              size="sm"
              variant="secondary"
              aria-label="Export coordinate analysis JSON"
              onClick={() => onExport('json')}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              JSON
            </Button>
            <Button
              size="sm"
              variant="secondary"
              aria-label="Export coordinate analysis CSV"
              onClick={() => onExport('csv')}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              CSV
            </Button>
          </div>
        )}
      </div>
      {!coordinate ? (
        <EmptyState
          title="Inspect a lunar location"
          description="Select a covered lunar location to inspect its cluster and anomaly results."
          icon={<MapPin className="h-5 w-5" aria-hidden="true" />}
        />
      ) : isLoading ? (
        <LoadingSkeleton rows={2} label="Loading coordinate analysis…" />
      ) : error ? (
        <AnalysisErrorState
          message={message}
          onRetry={onRetry}
          retryLabel="Retry coordinate analysis"
        />
      ) : data ? (
        <>
          <div className="flex flex-wrap gap-2">
            <Badge
              tone={data.cluster_id === 1 ? 'cyan' : data.cluster_id === 2 ? 'amber' : 'neutral'}
            >
              {data.cluster_id === null ? 'Cluster unavailable' : `Cluster ${data.cluster_id}`}
            </Badge>
            <Badge tone={data.flagged ? 'red' : 'neutral'}>
              {data.status !== 'valid'
                ? 'Analysis unavailable'
                : data.flagged
                  ? 'Flagged candidate'
                  : 'Not flagged'}
            </Badge>
            {data.product_boundary && <Badge tone="amber">Product boundary</Badge>}
          </div>
          {essentials && (
            <>
              <PlainLanguageSummary title="In simple terms">
                {data.status !== 'valid'
                  ? 'This model has no validated result at this coordinate. That is different from a valid result that was not flagged.'
                  : `${data.cluster_id === null ? 'No cluster assignment is available.' : `This location belongs to Cluster ${data.cluster_id}, a mathematical group of similar derived elemental patterns.`} ${data.flagged ? 'It was flagged as unusual relative to this dataset and threshold.' : 'It was not flagged by the selected anomaly threshold.'}`}
              </PlainLanguageSummary>
              <p className="text-xs text-lunar-muted">
                Exploratory result, not a geological classification or discovery. Not flagged does
                not mean scientifically uninteresting.
              </p>
            </>
          )}
          <details className="scientific-explanation" open={!essentials}>
            <summary>Coordinate analysis scientific details</summary>
            <p className="text-xs leading-relaxed text-lunar-text">{data.summary}</p>
            {data.cluster_summary && (
              <p className="text-xs leading-relaxed text-lunar-muted">
                {withoutSharedDisclaimer(data.cluster_summary, run.limitations[0])}
              </p>
            )}
            <dl className="grid gap-3 rounded-md border border-lunar-border bg-lunar-bg/40 p-3 text-xs sm:grid-cols-3">
              <div>
                <dt className="text-lunar-muted">Anomaly rank</dt>
                <dd className="mt-1 font-mono tabular-nums text-lunar-text">
                  {data.anomaly_rank?.toLocaleString() ?? 'Unavailable'}
                </dd>
              </div>
              <div>
                <dt className="text-lunar-muted">Anomaly percentile</dt>
                <dd className="mt-1 font-mono tabular-nums text-lunar-text">
                  {data.anomaly_percentile?.toFixed(2) ?? 'Unavailable'}
                </dd>
              </div>
              <div>
                <dt className="text-lunar-muted">Raw score</dt>
                <dd className="mt-1 font-mono tabular-nums text-lunar-text">
                  {data.anomaly_score?.toFixed(5) ?? 'Unavailable'}
                </dd>
              </div>
            </dl>
            {data.values && (
              <dl
                className="grid grid-cols-2 gap-3 sm:grid-cols-4"
                aria-label="Source elemental values"
              >
                {Object.entries(data.values).map(([feature, value]) => (
                  <div
                    key={feature}
                    className="rounded-md border border-lunar-border bg-lunar-panel/50 p-3"
                  >
                    <dt className="text-xs font-semibold text-lunar-muted">
                      {feature
                        .replace('_wt_pct', '')
                        .replace(/^./, (letter) => letter.toUpperCase())}
                    </dt>
                    <dd className="mt-1 font-mono text-xs tabular-nums text-lunar-text">
                      {value.toFixed(5)} wt%
                    </dd>
                  </div>
                ))}
              </dl>
            )}
            {data.boundary_warnings.map((warning) => (
              <Alert key={warning} tone="warning" title="Product-boundary warning">
                {warning}
              </Alert>
            ))}
            <p className="break-all border-t border-lunar-border pt-3 font-mono text-[11px] text-lunar-muted">
              Run: {data.run_id}
            </p>
          </details>
        </>
      ) : (
        <p className="text-xs text-lunar-muted">No coordinate result is available for this run.</p>
      )}
    </Card>
  );
}
