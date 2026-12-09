import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, FileText, RefreshCw, X } from 'lucide-react';
import { useAnalysisSummary } from '../api/analysis';
import { Alert } from '../components/common/Alert';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { Select } from '../components/common/Select';
import logo from '../assets/lunaspectra-logo-dark.svg';
import type { GeneratedLocationReport } from './generateReport';
import {
  compositionRows,
  downloadBlob,
  fetchLocationReport,
  ReportRequestSchema,
  type LocationReport,
  type ReportProgress,
  type ReportRequest,
  type ReportVisualization,
  validateVisualization,
} from './reportModel';
import { isPublicAppUrl, reportLink } from './reportPresentation';

export interface ReportBuilderProps {
  coordinate: { latitude: number; longitude: number };
  explorerState: ReportRequest['explorer_state'];
  analysisRunId?: string | null;
  captureVisualization?: () => Promise<ReportVisualization>;
  onClose: () => void;
}
export function ReportBuilder({
  coordinate,
  explorerState,
  analysisRunId,
  captureVisualization,
  onClose,
}: ReportBuilderProps) {
  const [request, setRequest] = useState<ReportRequest>({
    ...coordinate,
    explorer_state: explorerState,
    analysis_run_id: analysisRunId || null,
    report_type: 'summary',
    title: 'Lunar Location Analysis Report',
    include_abundances: true,
    include_ratios: true,
    include_analysis: Boolean(analysisRunId),
    include_methodology: true,
    include_technical_appendix: false,
  });
  const [includeQr, setIncludeQr] = useState(isPublicAppUrl(import.meta.env.VITE_PUBLIC_APP_URL)),
    [includeEvidence, setIncludeEvidence] = useState(true);
  const [includeImage, setIncludeImage] = useState(false);
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3>(1);
  const [report, setReport] = useState<LocationReport | null>(null);
  const [generated, setGenerated] = useState<GeneratedLocationReport | null>(null);
  const [progress, setProgress] = useState<ReportProgress>('Collecting data');
  const [busy, setBusy] = useState(true),
    [error, setError] = useState<string | null>(null);
  const [snapshotKey, setSnapshotKey] = useState('');
  const dialog = useRef<HTMLDivElement>(null),
    heading = useRef<HTMLHeadingElement>(null);
  const alive = useRef(true),
    abort = useRef<AbortController | null>(null);
  const runs = useAnalysisSummary();
  const invalidTitle = !ReportRequestSchema.shape.title.safeParse(request.title).success;
  const requestKey = JSON.stringify(request);
  async function collect(value: ReportRequest) {
    abort.current?.abort();
    abort.current = new AbortController();
    const result = await fetchLocationReport(value, abort.current.signal);
    if (alive.current) {
      setReport(result);
      setSnapshotKey(JSON.stringify(value));
    }
    return result;
  }
  useEffect(() => {
    alive.current = true;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    heading.current?.focus();
    void collect(request)
      .then(() => {
        if (alive.current) setBusy(false);
      })
      .catch(() => {
        if (alive.current) {
          setError(
            'Could not collect location evidence. Check the backend and selected run, then refresh the preview.',
          );
          setBusy(false);
          setProgress('Failed');
        }
      });
    return () => {
      alive.current = false;
      abort.current?.abort();
      document.body.style.overflow = overflow;
      previous?.focus();
    };
    // The builder opens with an immutable coordinate/context; later changes use explicit preview/generate actions.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  function update(value: Partial<ReportRequest>) {
    setRequest((current) => ({ ...current, ...value }));
    setGenerated(null);
    setError(null);
  }
  async function refresh() {
    if (invalidTitle) return;
    setBusy(true);
    setError(null);
    setGenerated(null);
    setProgress('Collecting data');
    try {
      await collect(request);
    } catch {
      if (alive.current) {
        setError(
          'Could not collect location evidence. Choose an existing run or No analysis, then retry.',
        );
        setProgress('Failed');
      }
    } finally {
      if (alive.current) setBusy(false);
    }
  }
  async function generate() {
    if (invalidTitle || busy) return;
    setWizardStep(3);
    setBusy(true);
    setError(null);
    setGenerated(null);
    setProgress('Collecting data');
    try {
      const data = await collect(request);
      const image = includeImage && captureVisualization ? await captureVisualization() : undefined;
      if (image) validateVisualization(image);
      const { generateLocationReport } = await import('./generateReport');
      const result = await generateLocationReport(
        data,
        { includeQr, includeEvidence },
        window.location.origin,
        (stage) => {
          if (alive.current) setProgress(stage);
        },
        image,
      );
      if (alive.current) {
        setGenerated(result);
        setProgress('Ready');
      }
    } catch {
      if (alive.current) {
        setError(
          'Report generation failed. Refresh the evidence, choose an available run, or turn off the optional visualization and retry. A local/HTTPS secure context is needed for checksums.',
        );
        setProgress('Failed');
      }
    } finally {
      if (alive.current) setBusy(false);
    }
  }
  function trap(event: React.KeyboardEvent) {
    if (event.key === 'Escape') {
      event.preventDefault();
      onClose();
    }
    if (event.key !== 'Tab') return;
    const items = Array.from(
      dialog.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]),input:not([disabled]),select:not([disabled]),a[href]',
      ) ?? [],
    );
    const first = items[0],
      last = items.at(-1);
    if (
      event.shiftKey &&
      (document.activeElement === first || document.activeElement === heading.current)
    ) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  }
  const sectionControls = [
    {
      key: 'include_abundances',
      label: 'Include numeric abundances',
      disabled: report?.data_availability.abundances === 0,
      helper: 'Unavailable values stay in the availability table, never as zero.',
    },
    {
      key: 'include_ratios',
      label: 'Include line-intensity ratios',
      disabled: report?.data_availability.ratios === 0,
      helper: 'Dimensionless ratios remain separate from wt%.',
    },
    {
      key: 'include_analysis',
      label: 'Include ML analysis',
      disabled:
        !request.analysis_run_id ||
        (requestKey === snapshotKey && report?.data_availability.analysis === false),
      helper:
        'Requires a registered run and available coordinate result; missing analysis is never zero.',
    },
    {
      key: 'include_methodology',
      label: 'Include methodology',
      disabled: false,
      helper: 'Native sampling and recorded model configuration.',
    },
    {
      key: 'include_technical_appendix',
      label: 'Include technical appendix',
      disabled: request.report_type !== 'technical',
      helper: 'Available in Technical mode: checksums, grids, metrics and glossary.',
    },
  ] as const;
  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex max-h-[100dvh] overflow-y-auto bg-lunar-bg/95 p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="location-report-heading"
      ref={dialog}
      onKeyDown={trap}
    >
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 pb-8">
        <header className="flex items-start justify-between gap-3 rounded-lg border border-lunar-border bg-lunar-surface p-4 sm:p-5">
          <div>
            <img src={logo} alt="LunaSpectra" className="mb-4 h-11 w-auto" />
            <h2
              id="location-report-heading"
              tabIndex={-1}
              ref={heading}
              className="text-xl font-semibold text-lunar-text"
            >
              Location report builder
            </h2>
            <p className="mt-1 text-xs text-lunar-muted">
              {coordinate.latitude.toFixed(5)}° latitude · {coordinate.longitude.toFixed(5)}°
              east-positive longitude
            </p>
          </div>
          <Button size="sm" variant="ghost" onClick={onClose} aria-label="Close report builder">
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </header>
        <nav
          aria-label="Report workflow"
          className="grid shrink-0 grid-cols-3 gap-2 rounded-lg border border-lunar-border bg-lunar-surface p-2 text-xs"
        >
          {(['Report type', 'Content', 'Review and download'] as const).map((label, index) => {
            const value = (index + 1) as 1 | 2 | 3;
            return (
              <button
                key={label}
                type="button"
                aria-current={wizardStep === value ? 'step' : undefined}
                onClick={() => setWizardStep(value)}
                className={`rounded-md px-3 py-2 text-left ${wizardStep === value ? 'bg-lunar-accent text-white' : 'text-lunar-muted hover:bg-lunar-panel'}`}
              >
                <span className="font-mono">0{value}</span>
                <span className="ml-2">{label}</span>
              </button>
            );
          })}
        </nav>
        <Alert tone="warning" title="Educational scientific visualization">
          Derived orbital estimates and exploratory rankings. No geological confirmation, resource
          claim or per-pixel uncertainty is established.
        </Alert>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
            <Card className="min-w-0 space-y-4">
              <h3 className="text-base font-semibold">Report configuration</h3>
              <div className="grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() =>
                    update({ report_type: 'summary', include_technical_appendix: false })
                  }
                  className={`rounded-lg border p-3 text-left ${request.report_type === 'summary' ? 'border-lunar-accent bg-lunar-accent/15' : 'border-lunar-border bg-lunar-panel/40'}`}
                >
                  <span className="block text-sm font-semibold">Summary report</span>
                  <span className="mt-1 block text-xs text-lunar-muted">
                    A readable 3–4 page overview for presentations and general review.
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    update({ report_type: 'technical', include_technical_appendix: true })
                  }
                  className={`rounded-lg border p-3 text-left ${request.report_type === 'technical' ? 'border-lunar-accent bg-lunar-accent/15' : 'border-lunar-border bg-lunar-panel/40'}`}
                >
                  <span className="block text-sm font-semibold">Technical report</span>
                  <span className="mt-1 block text-xs text-lunar-muted">
                    Detailed methodology, provenance, diagnostics and evidence.
                  </span>
                </button>
              </div>
              <Select
                id="report-type"
                label="Report type"
                value={request.report_type}
                disabled={busy}
                onChange={(e) =>
                  update({
                    report_type: e.target.value as 'summary' | 'technical',
                    include_technical_appendix: e.target.value === 'technical',
                  })
                }
                options={[
                  { value: 'summary', label: 'Summary Report · approximately 3–4 pages' },
                  {
                    value: 'technical',
                    label: 'Technical Report · detailed provenance and appendix',
                  },
                ]}
              />
              <div>
                <label
                  htmlFor="report-title"
                  className="block text-xs font-medium text-lunar-muted"
                >
                  Report title
                </label>
                <input
                  id="report-title"
                  value={request.title}
                  maxLength={100}
                  disabled={busy}
                  aria-invalid={invalidTitle}
                  aria-describedby="report-title-help"
                  className="mt-1.5 w-full rounded-md border border-lunar-border bg-lunar-panel px-3 py-2 text-sm text-lunar-text"
                  onChange={(e) => update({ title: e.target.value })}
                />
                <p
                  id="report-title-help"
                  className={`mt-1 text-xs ${invalidTitle ? 'text-amber-200' : 'text-lunar-muted'}`}
                >
                  {invalidTitle
                    ? 'Use 1–100 printable ASCII characters, without markup, scripts or local paths.'
                    : `${request.title.length}/100 characters. Plain text only.`}
                </p>
              </div>
              <Select
                id="report-run"
                label="Analysis run"
                value={request.analysis_run_id ?? ''}
                disabled={busy}
                className="w-full min-w-0"
                onChange={(e) =>
                  update({
                    analysis_run_id: e.target.value || null,
                    include_analysis: Boolean(e.target.value),
                  })
                }
                options={[
                  { value: '', label: 'No analysis — numeric/source evidence only' },
                  ...(runs.data?.runs ?? []).map((r) => ({
                    value: r.run_id,
                    label: `${r.run_id.slice(0, 14)}…${r.run_id.slice(-4)} · k=${r.selected_k}`,
                  })),
                ]}
              />
              <fieldset className="space-y-3" disabled={busy}>
                <legend className="mb-2 text-xs font-semibold text-lunar-muted">
                  Available report sections
                </legend>
                {sectionControls.map((s) => (
                  <div key={s.key}>
                    <label className="flex items-center gap-2 text-xs text-lunar-text">
                      <input
                        type="checkbox"
                        checked={request[s.key]}
                        disabled={s.disabled}
                        className="h-4 w-4 accent-lunar-accent"
                        onChange={(e) => update({ [s.key]: e.target.checked })}
                      />
                      {s.label}
                      {s.disabled && <Badge tone="neutral">Unavailable</Badge>}
                    </label>
                    <p className="ml-6 mt-1 text-[11px] leading-relaxed text-lunar-muted">
                      {s.helper}
                    </p>
                  </div>
                ))}
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={includeQr}
                    className="h-4 w-4 accent-lunar-accent"
                    onChange={(e) => {
                      setIncludeQr(e.target.checked);
                      setGenerated(null);
                    }}
                  />
                  Include explorer QR / deep link
                </label>
                <p className="ml-6 text-[11px] text-lunar-muted">
                  {isPublicAppUrl(import.meta.env.VITE_PUBLIC_APP_URL)
                    ? 'QR and deep link use the configured public application URL.'
                    : 'Local explorer link: works only while LunaSpectra is running on this computer. Optional QR is local-only.'}
                </p>
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={includeEvidence}
                    className="h-4 w-4 accent-lunar-accent"
                    onChange={(e) => {
                      setIncludeEvidence(e.target.checked);
                      setGenerated(null);
                    }}
                  />
                  Offer evidence JSON download
                </label>
                <p className="ml-6 text-[11px] text-lunar-muted">
                  Evidence is always constructed and hashed for PDF integrity; this option controls
                  the companion download action.
                </p>
                <label className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={includeImage}
                    disabled={!captureVisualization}
                    className="h-4 w-4 accent-lunar-accent"
                    onChange={(e) => {
                      setIncludeImage(e.target.checked);
                      setGenerated(null);
                    }}
                  />
                  Include visualization
                </label>
                <p className="ml-6 text-[11px] text-lunar-muted">
                  Optional application PNG/JPEG, up to 4 MiB. A coordinate card is used without an
                  image. The image never supplies numeric values.
                </p>
              </fieldset>
              <div className="sticky bottom-0 flex flex-wrap gap-2 border-t border-lunar-border bg-lunar-surface pt-3">
                <Button size="sm" onClick={() => void generate()} disabled={busy || invalidTitle}>
                  <FileText className="h-4 w-4" aria-hidden="true" />
                  Generate PDF
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => void refresh()}
                  disabled={busy || invalidTitle}
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  Refresh preview
                </Button>
                <Button size="sm" variant="ghost" onClick={onClose}>
                  Return to explorer
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setWizardStep(2)}>
                  Next: content
                </Button>
              </div>
              <p
                role="status"
                aria-label="Report generation progress"
                aria-live="polite"
                className="text-xs text-lunar-muted"
              >
                {busy || generated || error ? progress : 'Evidence collected — preview available'}
              </p>
              {error && (
                <div
                  role="alert"
                  className="rounded-md border border-lunar-red/40 bg-lunar-red/10 p-3 text-xs text-red-100"
                >
                  {error}
                </div>
              )}
            </Card>
            <Card
              className="min-w-0 space-y-4"
              aria-label="Report preview"
              id="report-review-panel"
            >
              <h3 className="text-base font-semibold">Report preview</h3>
              <Badge tone="accent">
                {request.report_type === 'technical'
                  ? 'Technical · extended provenance and appendix'
                  : 'Summary · approximately 3–4 pages'}
              </Badge>
              <h4 className="break-words text-lg font-semibold">
                {request.title || 'Untitled report'}
              </h4>
              {report ? (
                <>
                  <p className="font-mono text-xs text-lunar-cyan">{report.coordinate_display}</p>
                  <p className="text-xs leading-relaxed text-lunar-muted">
                    {report.executive_summary}
                  </p>
                  {requestKey !== snapshotKey && (
                    <p role="note" className="text-xs text-amber-200">
                      Configuration changed. Refresh preview or generate to collect a matching
                      evidence snapshot.
                    </p>
                  )}
                  <dl className="grid gap-2 text-xs sm:grid-cols-2">
                    <div>
                      <dt className="text-lunar-muted">Numeric V1 values</dt>
                      <dd>{String(report.data_availability.abundances)} / 5</dd>
                    </div>
                    <div>
                      <dt className="text-lunar-muted">Valid ratios</dt>
                      <dd>{String(report.data_availability.ratios)}</dd>
                    </div>
                    <div>
                      <dt className="text-lunar-muted">Analysis</dt>
                      <dd>
                        {report.data_availability.analysis
                          ? 'Available'
                          : 'Not included / unavailable'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-lunar-muted">Missing elements</dt>
                      <dd>{report.missing_elements.join(', ') || 'None'}</dd>
                    </div>
                  </dl>
                  <details className="overflow-hidden rounded border border-lunar-border p-3">
                    <summary className="cursor-pointer text-xs font-semibold">
                      Preview composition data
                    </summary>
                    <div className="mt-3 overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <caption className="mb-2 text-left font-semibold">
                          Available composition chart data (wt%)
                        </caption>
                        <thead className="border-b border-lunar-border text-lunar-muted">
                          <tr>
                            <th className="py-2">Element</th>
                            <th>Value</th>
                            <th>Source period</th>
                          </tr>
                        </thead>
                        <tbody>
                          {compositionRows(report).map((s) => (
                            <tr key={s.label} className="border-b border-lunar-border/50">
                              <th scope="row" className="py-2">
                                {s.label}
                                {s.boundary_warning ? ' *' : ''}
                              </th>
                              <td>{s.value.toFixed(3)} wt%</td>
                              <td>
                                {s.observation_start?.slice(0, 10)} –{' '}
                                {s.observation_end?.slice(0, 10)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </details>
                  <div>
                    <h4 className="text-xs font-semibold">Included sections</h4>
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-lunar-muted">
                      <li>Cover, location overview, executive summary and sources</li>
                      {sectionControls
                        .filter((s) => request[s.key] && !s.disabled)
                        .map((s) => (
                          <li key={s.key}>{s.label.replace('Include ', '')}</li>
                        ))}
                      <li>Contextual scientific limitations and evidence integrity</li>
                    </ul>
                  </div>
                  <p className="break-all font-mono text-[11px] text-lunar-muted">
                    Report ID: {report.report_id}
                    <br />
                    Schema: {report.schema_version} · Report data: {report.report_data_version}
                  </p>
                  <a
                    className="block break-all text-xs text-lunar-cyan underline"
                    href={
                      reportLink(
                        report,
                        window.location.origin,
                        import.meta.env.VITE_PUBLIC_APP_URL,
                      ).url
                    }
                  >
                    {
                      reportLink(
                        report,
                        window.location.origin,
                        import.meta.env.VITE_PUBLIC_APP_URL,
                      ).label
                    }
                  </a>
                  {report.warnings.length > 0 && (
                    <details className="rounded-md border border-lunar-border p-3 text-xs">
                      <summary className="cursor-pointer font-semibold">
                        Missing-data and processing warnings ({report.warnings.length})
                      </summary>
                      <ul className="mt-2 list-disc space-y-1 pl-4 text-lunar-muted">
                        {report.warnings.map((w) => (
                          <li key={w}>{w}</li>
                        ))}
                      </ul>
                    </details>
                  )}
                  <p className="text-xs leading-relaxed text-lunar-muted">
                    Evidence status:{' '}
                    {generated
                      ? 'JSON and PDF checksums ready'
                      : 'Validated backend snapshot; file hashes will be calculated during generation'}
                    . The PDF contains the companion JSON file hash, never its own final hash.
                  </p>
                </>
              ) : (
                <p className="text-xs text-lunar-muted">
                  Collecting validated source evidence for this coordinate…
                </p>
              )}
            </Card>
          </div>
        </div>
        {generated && (
          <Card className="space-y-3" aria-label="Report downloads">
            <h3 className="text-sm font-semibold">Report ready</h3>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                onClick={() => downloadBlob(generated.pdf, `${generated.basename}.pdf`)}
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Download PDF
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={!includeEvidence}
                onClick={() =>
                  downloadBlob(generated.evidence, `${generated.basename}_evidence.json`)
                }
              >
                Download evidence JSON
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  downloadBlob(generated.checksums, `${generated.basename}_checksums.sha256`)
                }
              >
                Download checksum file
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setGenerated(null);
                  setWizardStep(1);
                }}
              >
                Generate another report
              </Button>
            </div>
            <p className="break-all font-mono text-[11px] text-lunar-muted">
              Evidence JSON SHA-256: {generated.evidenceSha256}
              <br />
              Final PDF SHA-256: {generated.pdfSha256}
            </p>
          </Card>
        )}
        <p className="text-xs leading-relaxed text-lunar-muted">
          The HTML preview and evidence JSON provide structured alternatives. PDF/UA compliance is
          not claimed. Generated reports stay in this session; no report-upload service or permanent
          backend report storage is used.
        </p>
      </div>
    </div>,
    document.body,
  );
}
