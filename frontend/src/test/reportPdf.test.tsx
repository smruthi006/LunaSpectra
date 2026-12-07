// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { generateLocationReport } from '../reports/generateReport';
import { sha256 } from '../reports/reportModel';
import { syntheticReport } from './reportFixtures';
import QRCode from 'qrcode';

describe('real native PDF generation without browser or server', () => {
  it('renders a validated local PNG with a 3D caption without uploading it', async () => {
    const result = await generateLocationReport(
      syntheticReport(),
      { includeQr: false, includeEvidence: true },
      'https://example.test',
      () => {},
      {
        kind: '3d',
        caption: '3D synthetic application visualization',
        dataUrl: await QRCode.toDataURL('synthetic application image'),
      },
    );
    expect(result.pdf.size).toBeGreaterThan(10000);
    expect(await result.evidence.text()).toContain('3D synthetic application visualization');
    expect(await result.evidence.text()).not.toContain('base64');
  }, 30000);
  it.each(['summary', 'technical'] as const)(
    'renders %s, hashes final bytes and names checksum entries',
    async (mode) => {
      const report = syntheticReport(true);
      report.request.report_type = mode;
      report.request.include_technical_appendix = mode === 'technical';
      const stages: string[] = [];
      const result = await generateLocationReport(
        report,
        { includeQr: true, includeEvidence: true },
        'https://example.test',
        (s) => stages.push(s),
      );
      const bytes = new Uint8Array(await result.pdf.arrayBuffer());
      expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe('%PDF-');
      expect(bytes.length).toBeGreaterThan(10000);
      expect(result.pdf.type).toBe('application/pdf');
      expect(result.pdfSha256).toBe(await sha256(bytes));
      expect(result.evidenceSha256).toBe(await sha256(await result.evidence.text()));
      expect(await result.checksums.text()).toBe(
        `${result.pdfSha256}  ${result.basename}.pdf\n${result.evidenceSha256}  ${result.basename}_evidence.json\n`,
      );
      expect(stages).toEqual(['Building charts', 'Rendering PDF', 'Calculating checksums']);
      expect(await result.evidence.text()).not.toContain(result.pdfSha256);
    },
    30000,
  );
  it('renders partial coverage with no analysis, no ratios, image or QR', async () => {
    const report = syntheticReport();
    report.abundance_profile[3]!.value = null;
    report.abundance_profile[3]!.valid = false;
    report.missing_elements = ['Na'];
    report.ratio_profile = [];
    report.data_availability.abundances = 4;
    const result = await generateLocationReport(
      report,
      { includeQr: false, includeEvidence: true },
      'https://example.test',
      () => {},
    );
    expect(result.pdf.size).toBeGreaterThan(10000);
    expect(await result.evidence.text()).toContain('"visualization":null');
  }, 30000);
});
