import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ReportBuilder } from '../reports/ReportBuilder';
import * as model from '../reports/reportModel';
import { installFetchMock } from './fixtures';
import { syntheticReport } from './reportFixtures';
import { renderWithProviders } from './renderWithProviders';

const renderer = vi.hoisted(() => vi.fn());
vi.mock('../reports/generateReport', () => ({ generateLocationReport: renderer }));
const props = () => ({
  coordinate: syntheticReport().coordinate,
  explorerState: syntheticReport().explorer_state,
  onClose: vi.fn(),
});
const files = () => ({
  pdf: new Blob(['pdf']),
  evidence: new Blob(['json']),
  checksums: new Blob(['checksums']),
  basename: 'LunaSpectra_synthetic',
  evidenceFingerprint: 'c'.repeat(64),
  evidenceSha256: 'a'.repeat(64),
  pdfSha256: 'b'.repeat(64),
});
async function ready() {
  await waitFor(() => expect(screen.getByRole('button', { name: 'Generate PDF' })).toBeEnabled());
}

describe('accessible report builder', () => {
  it('defaults to public QR and a safe public explorer link when configured', async () => {
    vi.stubEnv('VITE_PUBLIC_APP_URL', 'https://moon.example.org');
    const view = renderWithProviders(<ReportBuilder {...props()} />);
    try {
      await ready();
      expect(screen.getByLabelText(/Include explorer QR/)).toBeChecked();
      expect(
        screen
          .getByRole('link', { name: 'Open this location in LunaSpectra' })
          .getAttribute('href'),
      ).toContain('https://moon.example.org/explorer?');
    } finally {
      view.unmount();
      vi.unstubAllEnvs();
    }
  });
  it('includes a selected registered ML run and previews qualified cluster and anomaly evidence', async () => {
    const report = syntheticReport(true),
      analysis = report.analysis_result!;
    installFetchMock({
      '/reports/location-data': report,
      '/analysis/summary': {
        run_count: 1,
        primary_tier: 'tier_a',
        tier_b_status: 'Deferred',
        runs: [
          {
            run_id: analysis.run_id,
            tier: 'tier_a',
            status: 'complete',
            created_at: analysis.created_at,
            row_count: 100,
            features: analysis.features,
            selected_k: 2,
            algorithm: 'Synthetic KMeans',
            warnings: [],
          },
        ],
      },
    });
    renderWithProviders(<ReportBuilder {...props()} analysisRunId={analysis.run_id} />);
    await ready();
    expect(screen.getByLabelText(/Include ML analysis/)).toBeEnabled();
    expect(screen.getByLabelText(/Include ML analysis/)).toBeChecked();
    expect(screen.getByLabelText('Analysis run')).toHaveValue(analysis.run_id);
    await userEvent.click(screen.getByRole('button', { name: 'Generate PDF' }));
    await screen.findByText('Report ready');
    const generatedEvidence: unknown = renderer.mock.calls[0]?.[0];
    expect(generatedEvidence).toMatchObject({ analysis_result: { cluster_id: 1 } });
  });
  beforeEach(() => {
    installFetchMock({ '/reports/location-data': syntheticReport() });
    renderer.mockReset();
    renderer.mockResolvedValue(files());
  });
  it('opens at selected coordinate, focuses heading, previews source values and qualifications', async () => {
    renderWithProviders(<ReportBuilder {...props()} />);
    await ready();
    expect(screen.getByRole('dialog')).toHaveAccessibleName('Location report builder');
    expect(screen.getByRole('heading', { name: 'Location report builder' })).toHaveFocus();
    expect(screen.getByText(/29.20853 N, 60.48671 W/)).toBeInTheDocument();
    expect(
      screen.getByRole('table', { name: 'Available composition chart data (wt%)' }),
    ).toHaveTextContent('19.900 wt%');
    expect(screen.getByText(syntheticReport().executive_summary)).toBeInTheDocument();
    expect(screen.getByText(/PDF\/UA compliance is/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Include ML analysis/)).toBeDisabled();
    expect(screen.getByLabelText(/Include visualization/)).toBeDisabled();
    expect(screen.getByLabelText(/Include explorer QR/)).not.toBeChecked();
    expect(screen.getByLabelText(/Include technical appendix/)).toBeDisabled();
  });
  it('switches to technical, validates title, marks stale preview and submits matching options', async () => {
    const user = userEvent.setup();
    renderWithProviders(<ReportBuilder {...props()} />);
    await ready();
    await user.selectOptions(screen.getByLabelText('Report type'), 'technical');
    expect(screen.getByLabelText(/Include technical appendix/)).toBeEnabled();
    expect(screen.getByLabelText(/Include technical appendix/)).toBeChecked();
    expect(screen.getByRole('note')).toHaveTextContent('Configuration changed');
    fireEvent.change(screen.getByLabelText('Report title'), {
      target: { value: '<script>alert(1)</script>' },
    });
    expect(screen.getByRole('button', { name: 'Generate PDF' })).toBeDisabled();
    expect(screen.getByLabelText('Report title')).toHaveAttribute('aria-invalid', 'true');
    fireEvent.change(screen.getByLabelText('Report title'), {
      target: { value: 'My lunar location' },
    });
    const fetch = vi.spyOn(globalThis, 'fetch');
    await user.click(screen.getByRole('button', { name: 'Generate PDF' }));
    await screen.findByText('Report ready');
    const init = fetch.mock.calls.find(([url]) =>
      (typeof url === 'string' ? url : url instanceof URL ? url.href : url.url).includes(
        '/reports/location-data',
      ),
    )?.[1];
    expect(init?.method).toBe('POST');
    expect(JSON.parse(typeof init?.body === 'string' ? init.body : '{}')).toMatchObject({
      title: 'My lunar location',
      report_type: 'technical',
      include_technical_appendix: true,
    });
  });
  it('disables missing sections, omits unavailable chart values and provides warnings', async () => {
    const report = syntheticReport();
    report.abundance_profile.forEach((s) => {
      s.valid = false;
      s.value = null;
    });
    report.missing_elements = ['Al', 'Fe', 'Mg', 'Na', 'Si'];
    report.data_availability.abundances = 0;
    report.ratio_profile = [];
    report.data_availability.ratios = 0;
    installFetchMock({ '/reports/location-data': report });
    renderWithProviders(<ReportBuilder {...props()} />);
    await ready();
    expect(screen.getByLabelText(/Include numeric abundances/)).toBeDisabled();
    expect(screen.getByLabelText(/Include line-intensity ratios/)).toBeDisabled();
    expect(screen.getByRole('table', { name: /composition chart/ })).not.toHaveTextContent(
      '19.900',
    );
    expect(screen.getByText('Al, Fe, Mg, Na, Si')).toBeInTheDocument();
    expect(screen.getByText(/Missing-data and processing warnings/)).toBeInTheDocument();
  });
  it('announces progress, uses image-free fallback and exposes actual download states', async () => {
    const user = userEvent.setup(),
      download = vi.spyOn(model, 'downloadBlob').mockImplementation(() => {});
    let resolve: (value: ReturnType<typeof files>) => void = () => {};
    renderer.mockImplementation((_report, _options, _origin, progress: (stage: string) => void) => {
      progress('Rendering PDF');
      return new Promise((r) => {
        resolve = r;
      });
    });
    renderWithProviders(<ReportBuilder {...props()} />);
    await ready();
    expect(screen.queryByRole('button', { name: 'Download PDF' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Generate PDF' }));
    await waitFor(() =>
      expect(screen.getByRole('status', { name: 'Report generation progress' })).toHaveTextContent(
        'Rendering PDF',
      ),
    );
    expect(screen.getByRole('button', { name: 'Generate PDF' })).toBeDisabled();
    expect(renderer.mock.calls[0]?.[4]).toBeUndefined();
    resolve(files());
    await screen.findByText('Report ready');
    expect(screen.getByRole('status', { name: 'Report generation progress' })).toHaveTextContent(
      'Ready',
    );
    await user.click(screen.getByRole('button', { name: 'Download PDF' }));
    await user.click(screen.getByRole('button', { name: 'Download evidence JSON' }));
    await user.click(screen.getByRole('button', { name: 'Download checksum file' }));
    expect(download.mock.calls.map((c) => c[1])).toEqual([
      'LunaSpectra_synthetic.pdf',
      'LunaSpectra_synthetic_evidence.json',
      'LunaSpectra_synthetic_checksums.sha256',
    ]);
    expect(screen.getByText(/Final PDF SHA-256/)).toHaveTextContent('b'.repeat(64));
  });
  it('offers retry after rendering failure and rejects malformed optional image before rendering', async () => {
    const user = userEvent.setup();
    renderer.mockRejectedValueOnce(new Error('renderer failure'));
    const capture = vi
      .fn()
      .mockResolvedValue({ kind: '2d', caption: 'Test', dataUrl: 'data:image/png;base64,AAAA' });
    renderWithProviders(<ReportBuilder {...props()} captureVisualization={capture} />);
    await ready();
    await user.click(screen.getByRole('button', { name: 'Generate PDF' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Report generation failed');
    expect(screen.getByRole('status', { name: 'Report generation progress' })).toHaveTextContent(
      'Failed',
    );
    await user.click(screen.getByLabelText(/Include visualization/));
    await user.click(screen.getByRole('button', { name: 'Generate PDF' }));
    await screen.findByRole('alert');
    expect(capture).toHaveBeenCalledOnce();
    expect(renderer).toHaveBeenCalledOnce();
    await user.click(screen.getByLabelText(/Include visualization/));
    await user.click(screen.getByRole('button', { name: 'Generate PDF' }));
    expect(await screen.findByText('Report ready')).toBeInTheDocument();
  });
  it('recovers from collection failure through refresh', async () => {
    installFetchMock({ '/reports/location-data': new Error('unavailable') });
    renderWithProviders(<ReportBuilder {...props()} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not collect');
    installFetchMock({ '/reports/location-data': syntheticReport() });
    await userEvent.click(screen.getByRole('button', { name: 'Refresh preview' }));
    await ready();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
  it('traps keyboard focus, closes on Escape and restores the initiating focus', async () => {
    const trigger = document.createElement('button');
    document.body.append(trigger);
    trigger.focus();
    const options = props();
    const view = renderWithProviders(<ReportBuilder {...options} />);
    await ready();
    const first = screen.getByRole('button', { name: 'Close report builder' });
    const last = screen.getByRole('link', { name: 'Local explorer link' });
    last.focus();
    fireEvent.keyDown(last, { key: 'Tab' });
    expect(first).toHaveFocus();
    fireEvent.keyDown(first, { key: 'Tab', shiftKey: true });
    expect(last).toHaveFocus();
    fireEvent.keyDown(last, { key: 'Escape' });
    expect(options.onClose).toHaveBeenCalledOnce();
    view.unmount();
    expect(trigger).toHaveFocus();
    expect(document.body.style.overflow).toBe('');
    trigger.remove();
  });
  it('revokes object URLs after downloads', () => {
    vi.useFakeTimers();
    const create = vi.fn().mockReturnValue('blob:synthetic'),
      revoke = vi.fn();
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke }));
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    model.downloadBlob(new Blob(['test']), 'test.pdf');
    expect(create).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(1000);
    expect(revoke).toHaveBeenCalledWith('blob:synthetic');
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
});
