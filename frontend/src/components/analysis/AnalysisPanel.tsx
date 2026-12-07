import { useEffect, useState } from 'react';
import {
  analysisExport,
  analysisImageUrl,
  type AnalysisOverlay,
  type AnalysisRun,
  useAnalysisRun,
  useAnalysisSample,
  useAnalysisSummary,
} from '../../api/analysis';

function PCAChart({ run }: { run: AnalysisRun }) {
  const points = run.pca.sample;
  const xs = points.map((p) => p.pc1),
    ys = points.map((p) => p.pc2);
  const xmin = Math.min(...xs),
    ymin = Math.min(...ys);
  const xrange = Math.max(...xs) - xmin || 1,
    yrange = Math.max(...ys) - ymin || 1;
  return (
    <figure>
      <figcaption>PCA projection — exploratory scaled feature variation</figcaption>
      <svg
        viewBox="0 0 600 240"
        role="img"
        aria-label="PCA sampled projection, PC1 horizontal and PC2 vertical"
        className="w-full max-w-2xl"
      >
        {points.map((p) => (
          <circle
            key={p.pixel_id}
            cx={20 + (560 * (p.pc1 - xmin)) / xrange}
            cy={220 - (200 * (p.pc2 - ymin)) / yrange}
            r="2"
            fill={run.clusters.find((c) => c.cluster_id === p.cluster_id)?.color ?? '#38bdf8'}
          />
        ))}
        <text x="280" y="238" fill="currentColor">
          PC1
        </text>
        <text x="0" y="15" fill="currentColor">
          PC2
        </text>
      </svg>
      <p>
        Explained variance:{' '}
        {run.pca.explained_variance_ratio
          .map((v, i) => `PC${i + 1}: ${(v * 100).toFixed(2)}%`)
          .join('; ')}
      </p>
      {run.pca.summaries.map((s) => (
        <p key={s}>{s}</p>
      ))}
      <details>
        <summary>PCA loadings and cumulative variance</summary>
        <pre className="overflow-auto">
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
      </details>
    </figure>
  );
}

export function AnalysisDashboard() {
  const query = useAnalysisSummary();
  return (
    <section
      aria-label="Analysis dashboard"
      className="rounded-lg border border-lunar-border p-4 text-xs space-y-2"
    >
      <h2>Elemental analysis model runs</h2>
      {query.isLoading ? (
        <p role="status">Loading analysis summary…</p>
      ) : query.isError ? (
        <p role="alert">Analysis summary unavailable.</p>
      ) : (
        <>
          <p>{query.data?.run_count ?? 0} available model runs · Primary tier: Tier A</p>
          {query.data?.runs.map((r) => (
            <p key={r.run_id}>
              {r.run_id}: {r.features.length} features · {r.row_count.toLocaleString()} valid pixels
              · selected k={r.selected_k} · {r.selected_k} clusters · {r.algorithm} · created{' '}
              {r.created_at}. {r.warnings.join(' ')}
            </p>
          ))}
        </>
      )}
    </section>
  );
}

export function AnalysisPanel({
  coordinate,
  onOverlay,
}: {
  coordinate: { latitude: number; longitude: number } | null;
  onOverlay: (overlay: AnalysisOverlay | null) => void;
}) {
  const summary = useAnalysisSummary();
  const [tier, setTier] = useState('tier_a');
  const [selected, setSelected] = useState('');
  const [mode, setMode] = useState<'none' | 'clusters' | 'anomalies'>('none');
  const [opacity, setOpacity] = useState(0.8);
  const runId = selected || summary.data?.runs[0]?.run_id || '';
  const run = useAnalysisRun(tier === 'tier_a' ? runId : '');
  const sample = useAnalysisSample(tier === 'tier_a' ? runId : '', coordinate);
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
    const a = document.createElement('a');
    a.href = url;
    a.download = `lunaspectra_analysis_${runId}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <section
      aria-label="Elemental analysis"
      className="space-y-3 rounded-lg border border-lunar-border bg-lunar-panel p-4 text-xs"
    >
      <h2 className="text-base font-semibold">Exploratory elemental analysis</h2>
      <p>
        Mathematical clusters and unusual multivariate composition in derived orbital abundance
        estimates.
      </p>
      <label>
        Analysis tier{' '}
        <select
          aria-label="Analysis tier"
          value={tier}
          onChange={(e) => {
            setTier(e.target.value);
            setMode('none');
          }}
        >
          <option value="tier_a">Tier A — native Al, Fe, Mg, Si (primary)</option>
          <option value="tier_b">
            Exploratory five-element analysis with spatially aligned Na — deferred
          </option>
        </select>
      </label>
      {tier === 'tier_b' ? (
        <p>
          {summary.data?.tier_b_status ??
            'Tier B deferred: Na alignment and epoch sensitivity require a separate study.'}
        </p>
      ) : summary.isLoading ? (
        <p role="status">Loading analysis runs…</p>
      ) : summary.isError ? (
        <div role="alert">
          Analysis API unavailable.{' '}
          <button onClick={() => void summary.refetch()}>Retry analysis</button>
        </div>
      ) : !summary.data?.runs.length ? (
        <p>No analysis runs registered. Generate Tier A locally with run_elemental_analysis.py.</p>
      ) : (
        <>
          <label>
            Model run{' '}
            <select
              aria-label="Model run"
              value={runId}
              onChange={(e) => {
                setSelected(e.target.value);
                setMode('none');
              }}
            >
              {summary.data.runs.map((r) => (
                <option key={r.run_id} value={r.run_id}>
                  {r.run_id} · {r.created_at}
                </option>
              ))}
            </select>
          </label>
          {run.isLoading ? (
            <p role="status">Loading model metadata…</p>
          ) : run.isError ? (
            <div role="alert">
              Model metadata unavailable.{' '}
              <button onClick={() => void run.refetch()}>Retry model</button>
            </div>
          ) : run.data ? (
            <>
              <fieldset>
                <legend>Analysis overlay (single-view 2D or 3D)</legend>
                <label>
                  <input
                    type="checkbox"
                    checked={mode === 'clusters'}
                    onChange={(e) => setMode(e.target.checked ? 'clusters' : 'none')}
                  />
                  Cluster overlay
                </label>{' '}
                <label>
                  <input
                    type="checkbox"
                    checked={mode === 'anomalies'}
                    onChange={(e) => setMode(e.target.checked ? 'anomalies' : 'none')}
                  />
                  Anomaly overlay
                </label>
                <label>
                  Analysis overlay opacity{' '}
                  <input
                    aria-label="Analysis overlay opacity"
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={opacity}
                    onChange={(e) => setOpacity(Number(e.target.value))}
                  />
                </label>
              </fieldset>
              {mode !== 'none' && (
                <p role="status">
                  Displaying {mode} for {runId}; source layer sampling remains separately labelled
                  below. Comparison keeps source products. Use the coordinate analysis export for
                  model results.
                </p>
              )}
              <div aria-label="Cluster legend">
                {run.data.clusters.map((c) => (
                  <p key={c.cluster_id}>
                    <span style={{ color: c.color }}>■</span> {c.name} · {c.count.toLocaleString()}{' '}
                    pixels. {c.summary}
                  </p>
                ))}
              </div>
              <p aria-label="Anomaly legend">
                <span style={{ color: '#fb7185' }}>■</span> Compositionally unusual relative to this
                dataset: percentile ≥{run.data.anomaly.threshold_percentile}; boundary pixels
                withheld. Flagged: {run.data.anomaly.flagged_count}. Threshold is a ranking choice.
              </p>
              <PCAChart run={run.data} />
              <div className="overflow-auto">
                <table aria-label="Candidate clustering metrics">
                  <thead>
                    <tr>
                      {[
                        'k',
                        'Silhouette',
                        'Davies–Bouldin',
                        'Calinski–Harabasz',
                        'Mean ARI',
                        'Smallest fraction',
                        'Selection score',
                        'Eligible',
                      ].map((h) => (
                        <th key={h}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {run.data.candidates.map((c) => (
                      <tr key={c.k}>
                        <td>
                          {c.k}
                          {c.k === run.data?.selected_k ? ' (selected)' : ''}
                        </td>
                        {[
                          c.silhouette,
                          c.davies_bouldin,
                          c.calinski_harabasz,
                          c.stability_mean_ari,
                          c.min_fraction,
                          c.selection_score,
                        ].map((n, i) => (
                          <td key={i}>{n.toFixed(4)}</td>
                        ))}
                        <td>{String(c.eligible)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p>{run.data.selection_rule}</p>
              {run.data.selection_fallback && (
                <p role="alert">
                  No candidate met all eligibility safeguards; inspect fallback selection before
                  use.
                </p>
              )}
              <details>
                <summary>Parameters, preprocessing and spatial methodology</summary>
                <pre className="overflow-auto">
                  {JSON.stringify(
                    {
                      parameters: run.data.config,
                      preprocessing: run.data.preprocessing,
                      spatial: run.data.spatial,
                    },
                    null,
                    2,
                  )}
                </pre>
              </details>
              <h3>Selected-coordinate analysis</h3>
              {!coordinate ? (
                <p>Select a map coordinate to inspect its analysis.</p>
              ) : sample.isLoading ? (
                <p role="status">Loading coordinate analysis…</p>
              ) : sample.isError ? (
                <p role="alert">Coordinate analysis unavailable.</p>
              ) : sample.data ? (
                <>
                  <p>{sample.data.summary}</p>
                  <p>{sample.data.cluster_summary}</p>
                  <p>
                    Cluster: {sample.data.cluster_id ?? 'Unavailable'} · Score:{' '}
                    {sample.data.anomaly_score ?? 'Unavailable'} · Percentile:{' '}
                    {sample.data.anomaly_percentile ?? 'Unavailable'} · Rank:{' '}
                    {sample.data.anomaly_rank ?? 'Unavailable'} · Flagged:{' '}
                    {String(sample.data.flagged)}
                  </p>
                  <dl>
                    {Object.entries(sample.data.values ?? {}).map(([f, v]) => (
                      <div key={f}>
                        <dt>{f}</dt>
                        <dd>{v.toFixed(5)} wt%</dd>
                      </div>
                    ))}
                  </dl>
                  {sample.data.boundary_warnings.map((w) => (
                    <p key={w} role="note">
                      {w}
                    </p>
                  ))}
                  <button onClick={() => download('json')}>Export coordinate analysis JSON</button>{' '}
                  <button onClick={() => download('csv')}>Export coordinate analysis CSV</button>
                </>
              ) : null}
              <ul>
                {run.data.limitations.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
              <p>{run.data.acknowledgement}</p>
            </>
          ) : null}
        </>
      )}
    </section>
  );
}
