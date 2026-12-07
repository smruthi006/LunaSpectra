// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { generateLocationReport } from '../reports/generateReport';
import { sha256 } from '../reports/reportModel';
import { syntheticReport } from './reportFixtures';
import QRCode from 'qrcode';

// Vitest's Node asset transform returns a URL rather than Vite's production data URL.
// Load the identical bundled font bytes so these remain genuine offline renderer tests.
vi.mock('../assets/fonts/NotoSans-Regular.ttf?inline', async () => {
  const { readFileSync } = await import('node:fs');
  return {
    default: `data:font/ttf;base64,${readFileSync('src/assets/fonts/NotoSans-Regular.ttf').toString('base64')}`,
  };
});
vi.mock('../assets/fonts/NotoSans-Medium.ttf?inline', async () => {
  const { readFileSync } = await import('node:fs');
  return {
    default: `data:font/ttf;base64,${readFileSync('src/assets/fonts/NotoSans-Medium.ttf').toString('base64')}`,
  };
});
vi.mock('../assets/fonts/NotoSans-SemiBold.ttf?inline', async () => {
  const { readFileSync } = await import('node:fs');
  return {
    default: `data:font/ttf;base64,${readFileSync('src/assets/fonts/NotoSans-SemiBold.ttf').toString('base64')}`,
  };
});
vi.mock('../assets/fonts/NotoSans-Bold.ttf?inline', async () => {
  const { readFileSync } = await import('node:fs');
  return {
    default: `data:font/ttf;base64,${readFileSync('src/assets/fonts/NotoSans-Bold.ttf').toString('base64')}`,
  };
});
vi.mock('../assets/fonts/NotoSansMono-Regular.ttf?inline', async () => {
  const { readFileSync } = await import('node:fs');
  return {
    default: `data:font/ttf;base64,${readFileSync('src/assets/fonts/NotoSansMono-Regular.ttf').toString('base64')}`,
  };
});

describe('real native PDF generation without browser or server', () => {
  it('encodes the configured public explorer URL in the actual QR and companion evidence', async () => {
    vi.stubEnv('VITE_PUBLIC_APP_URL', 'https://moon.example.org');
    const qr = vi.spyOn(QRCode, 'toDataURL');
    try {
      const result = await generateLocationReport(
        syntheticReport(),
        { includeQr: true, includeEvidence: true },
        'http://localhost:5173',
        () => {},
      );
      expect(qr).toHaveBeenCalledWith(
        expect.stringContaining('https://moon.example.org/explorer?'),
        expect.objectContaining({ errorCorrectionLevel: 'M' }),
      );
      expect(await result.evidence.text()).toContain('https://moon.example.org/explorer?');
      expect(result.pdf.size).toBeGreaterThan(10000);
    } finally {
      vi.unstubAllEnvs();
    }
  }, 30000);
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
      const pdfResources = new TextDecoder('latin1').decode(bytes);
      expect(pdfResources).toContain('NotoSans-Regular');
      expect(pdfResources).not.toContain('/BaseFont /Helvetica');
      expect(pdfResources).not.toContain('/BaseFont /Courier');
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
