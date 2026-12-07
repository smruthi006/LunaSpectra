import { useId } from 'react';
import type { AnalysisRun } from '../../api/analysis';
import { Badge } from '../common/Badge';
import { Card } from '../common/Card';
import { DataTable } from '../common/DataTable';
import { AnalysisDisclosure } from './AnalysisShared';
import { clusterStyle } from './analysisPresentation';

export function PcaProjectionCard({ run }: { run: AnalysisRun }) {
  const descriptionId = useId();
  const points = run.pca.sample;
  const xs = points.map((p) => p.pc1),
    ys = points.map((p) => p.pc2);
  const xmin = points.length ? Math.min(...xs) : 0;
  const ymin = points.length ? Math.min(...ys) : 0;
  const xrange = (points.length ? Math.max(...xs) - xmin : 0) || 1;
  const yrange = (points.length ? Math.max(...ys) - ymin : 0) || 1;
  const variance = (index: number) =>
    `${((run.pca.explained_variance_ratio[index] ?? 0) * 100).toFixed(2)}%`;
  const rows = run.pca.explained_variance_ratio.map((value, i) => ({
    component: `PC${i + 1}`,
    variance: value,
    // Reformat the existing interpretation only; do not infer new feature contributions.
    influence:
      run.pca.summaries[i]
        ?.replace(/^PC\d+ is most strongly influenced by /, '')
        .replace(/ in this run\.$/, '') ?? 'See full loading details',
  }));
  return (
    <Card className="min-w-0 space-y-4 !p-4">
      <div>
        <h3 className="text-sm font-semibold text-lunar-text">PCA projection</h3>
        <p id={descriptionId} className="mt-1 text-xs leading-relaxed text-lunar-muted">
          {points.length.toLocaleString()} sampled points show scaled feature variation. PC1
          explains {variance(0)} and PC2 explains {variance(1)}. Axes describe composition patterns,
          not geological units.
        </p>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs" aria-label="PCA cluster legend">
        {run.clusters.map((c) => (
          <span key={c.cluster_id} className="inline-flex items-center gap-2 text-lunar-muted">
            <span
              className={`h-2.5 w-2.5 rounded-full ${clusterStyle(c.cluster_id).dot}`}
              aria-hidden="true"
            />
            {c.name}
          </span>
        ))}
      </div>
      <div className="min-w-0 overflow-hidden rounded-md border border-lunar-border bg-lunar-bg/70">
        {points.length ? (
          <svg
            viewBox="0 0 640 320"
            role="img"
            aria-label="PCA sampled projection, PC1 horizontal and PC2 vertical"
            aria-describedby={descriptionId}
            className="block h-auto w-full font-sans"
            fontFamily="Inter, ui-sans-serif, system-ui, sans-serif"
          >
            <rect x="70" y="24" width="540" height="240" rx="4" className="fill-lunar-surface" />
            {[0, 1, 2, 3, 4].map((tick) => (
              <g key={tick} className="stroke-lunar-border" strokeWidth="0.75">
                <line x1={70 + tick * 135} y1="24" x2={70 + tick * 135} y2="264" />
                <line x1="70" y1={24 + tick * 60} x2="610" y2={24 + tick * 60} />
              </g>
            ))}
            {points.map((p) => (
              <circle
                key={p.pixel_id}
                cx={78 + (524 * (p.pc1 - xmin)) / xrange}
                cy={256 - (224 * (p.pc2 - ymin)) / yrange}
                r="2.1"
                fillOpacity="0.75"
                className={clusterStyle(p.cluster_id).fill}
              />
            ))}
            <g className="fill-lunar-muted font-sans text-[18px] sm:text-[12px]">
              <text x="70" y="282">
                {xmin.toFixed(1)}
              </text>
              <text x="610" y="282" textAnchor="end">
                {(xmin + xrange).toFixed(1)}
              </text>
              <text x="58" y="36" textAnchor="end">
                {(ymin + yrange).toFixed(1)}
              </text>
              <text x="58" y="264" textAnchor="end">
                {ymin.toFixed(1)}
              </text>
              <text x="340" y="308" textAnchor="middle">
                PC1 · {variance(0)} explained variance
              </text>
              <text x="18" y="144" textAnchor="middle" transform="rotate(-90 18 144)">
                PC2 · {variance(1)}
              </text>
            </g>
          </svg>
        ) : (
          <p className="p-6 text-center text-xs text-lunar-muted">
            No sampled PCA projection is available for this run.
          </p>
        )}
      </div>
      <p className="text-xs leading-relaxed text-lunar-muted">
        Nearby points have similar projected scaled features. Colours identify mathematical
        clusters; the projection is not a lunar surface map.
      </p>
      <DataTable
        caption="PCA interpretation"
        rows={rows}
        getRowKey={(r) => r.component}
        columns={[
          {
            key: 'component',
            header: 'Component',
            render: (r) => <span className="font-semibold">{r.component}</span>,
          },
          {
            key: 'variance',
            header: 'Explained variance',
            align: 'right',
            render: (r) => (
              <span className="font-mono tabular-nums">{(r.variance * 100).toFixed(2)}%</span>
            ),
          },
          {
            key: 'influence',
            header: 'Strongest contributing features',
            render: (r) => r.influence,
          },
        ]}
      />
      <AnalysisDisclosure title="PCA loadings and cumulative variance">
        <pre className="max-h-80 max-w-full overflow-auto rounded-md bg-lunar-bg p-3 font-mono text-[11px] leading-relaxed text-lunar-muted">
          {JSON.stringify(
            {
              features: run.features,
              loadings: run.pca.loadings,
              cumulative: run.pca.cumulative_variance,
            },
            null,
            2,
          )}
        </pre>
      </AnalysisDisclosure>
    </Card>
  );
}

const METRICS = [
  {
    name: 'Silhouette',
    description:
      'Separation versus cohesion on the held-out spatial sample; higher is generally better.',
  },
  {
    name: 'Davies–Bouldin',
    description:
      'Relative within-cluster spread and between-cluster separation; lower is generally better.',
  },
  {
    name: 'Calinski–Harabasz',
    description: 'Between-cluster versus within-cluster dispersion; compare within this run.',
  },
  {
    name: 'Mean ARI',
    description:
      'Adjusted Rand index across fixed seeds on the same held-out sample; higher means more stable groupings despite arbitrary cluster labels.',
  },
  {
    name: 'Smallest cluster fraction',
    description:
      'Smallest full-dataset cluster fraction across seeds; very small groups can be unstable.',
  },
  {
    name: 'Selection score',
    description:
      'The recorded composite of separation, compactness, stability, balance and simplicity; higher is preferred among eligible candidates.',
  },
];

export function ModelMetricsTable({ run }: { run: AnalysisRun }) {
  return (
    <Card className="min-w-0 space-y-4 !p-4">
      <div>
        <h3 className="text-sm font-semibold text-lunar-text">Candidate model configurations</h3>
        <p className="mt-1 text-xs leading-relaxed text-lunar-muted">
          Internal metrics describe this run’s exploratory groupings on a bounded held-out spatial
          sample. They do not establish predictive performance or geological validity.
        </p>
      </div>
      <div
        role="region"
        aria-label="Candidate metrics table scroll area"
        tabIndex={0}
        className="max-w-full overflow-x-auto rounded-lg border border-lunar-border"
      >
        <table
          className="min-w-full divide-y divide-lunar-border text-left text-xs"
          aria-label="Candidate clustering metrics"
        >
          <caption className="sr-only">
            Candidate clustering metrics; selected configuration k={run.selected_k}
          </caption>
          <thead className="bg-lunar-panel">
            <tr>
              {['k', ...METRICS.map((m) => m.name), 'Eligibility'].map((h, i) => (
                <th
                  key={h}
                  scope="col"
                  className={`whitespace-nowrap px-3 py-3 font-semibold text-lunar-muted ${i > 0 && i < 7 ? 'text-right' : 'text-left'}`}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-lunar-border/70">
            {run.candidates.map((c) => (
              <tr
                key={c.k}
                aria-selected={c.k === run.selected_k}
                className={
                  c.k === run.selected_k
                    ? 'bg-lunar-accent/10'
                    : 'even:bg-lunar-panel/30 hover:bg-lunar-panel/50'
                }
              >
                <th
                  scope="row"
                  className="whitespace-nowrap px-3 py-3 font-semibold text-lunar-text"
                >
                  <span className="mr-2">{c.k}</span>
                  {c.k === run.selected_k && <Badge tone="accent">Selected</Badge>}
                </th>
                {[
                  c.silhouette.toFixed(3),
                  c.davies_bouldin.toFixed(3),
                  c.calinski_harabasz.toFixed(1),
                  c.stability_mean_ari.toFixed(3),
                  `${(c.min_fraction * 100).toFixed(2)}%`,
                  c.selection_score.toFixed(4),
                ].map((value, i) => (
                  <td
                    key={i}
                    className="whitespace-nowrap px-3 py-3 text-right font-mono tabular-nums text-lunar-text"
                  >
                    {value}
                  </td>
                ))}
                <td className="px-3 py-3">
                  <Badge tone={c.eligible ? 'emerald' : 'amber'}>
                    {c.eligible ? 'Eligible' : 'Review needed'}
                  </Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <AnalysisDisclosure title="Metric glossary">
        <dl className="grid gap-3 text-xs sm:grid-cols-2">
          {METRICS.map((m) => (
            <div key={m.name}>
              <dt className="font-semibold text-lunar-text">{m.name}</dt>
              <dd className="mt-1 leading-relaxed text-lunar-muted">{m.description}</dd>
            </div>
          ))}
        </dl>
      </AnalysisDisclosure>
      <AnalysisDisclosure title="How the model configuration was selected">
        <p className="text-xs leading-relaxed text-lunar-muted">
          The recorded rule combines several criteria rather than selecting by one metric.
          Eligibility safeguards and tie-breaking remain exactly as recorded for this run.
        </p>
        <p className="break-words rounded-md border border-lunar-border bg-lunar-bg/60 p-3 font-mono text-xs leading-relaxed text-lunar-text">
          {run.selection_rule}
        </p>
      </AnalysisDisclosure>
    </Card>
  );
}

export function AnalysisMethodologyDetails({ run }: { run: AnalysisRun }) {
  return (
    <AnalysisDisclosure title="Parameters, preprocessing and spatial methodology">
      <div className="grid gap-4 text-xs sm:grid-cols-2">
        <div>
          <h4 className="font-semibold text-lunar-text">Native Tier A features</h4>
          <p className="mt-1 break-words text-lunar-muted">{run.features.join(', ')}</p>
        </div>
        <div>
          <h4 className="font-semibold text-lunar-text">Boundary handling</h4>
          <p className="mt-1 leading-relaxed text-lunar-muted">
            Original source values and ranks are retained. Suspected Al/Fe product-boundary pixels
            are withheld from flagged candidates.
          </p>
        </div>
      </div>
      <p className="text-xs leading-relaxed text-lunar-muted">
        The complete recorded parameters below include scaling, seeds, candidate k values and
        held-out spatial sampling. No model configuration is changed by these display controls.
      </p>
      <pre className="max-h-96 max-w-full overflow-auto rounded-md border border-lunar-border bg-lunar-bg p-3 font-mono text-[11px] leading-relaxed text-lunar-muted">
        {JSON.stringify(
          { parameters: run.config, preprocessing: run.preprocessing, spatial: run.spatial },
          null,
          2,
        )}
      </pre>
    </AnalysisDisclosure>
  );
}
