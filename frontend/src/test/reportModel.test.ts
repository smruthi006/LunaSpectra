// @vitest-environment node
import { describe, expect, it } from 'vitest';
import QRCode from 'qrcode';
import {
  buildEvidence,
  canonicalJson,
  checksumFile,
  compositionRows,
  explorerLink,
  ReportRequestSchema,
  reportFilename,
  sha256,
  validateVisualization,
} from '../reports/reportModel';
import { syntheticReport } from './reportFixtures';
import {
  parseExplorerSearchParams,
  serializeExplorerSearchParams,
} from '../components/globe/useExplorerUrlState';

describe('report evidence contracts', () => {
  it('preserves raw values without normalization and excludes missing or display-only chart data', () => {
    const report = syntheticReport();
    expect(compositionRows(report).map((s) => s.value)).toEqual([8, 19.9, 6, 0.3, 17]);
    report.abundance_profile[3]!.valid = false;
    report.abundance_profile[3]!.value = null;
    expect(compositionRows(report).map((s) => s.label)).toEqual(['Al', 'Fe', 'Mg', 'Si']);
    report.abundance_profile[0]!.version = 'v2';
    expect(compositionRows(report)).toHaveLength(3);
  });
  it('canonicalizes recursively and rejects nonfinite or unsupported evidence', () => {
    expect(canonicalJson({ z: [{ b: 2, a: 1 }], a: null })).toBe('{"a":null,"z":[{"a":1,"b":2}]}');
    expect(() => canonicalJson({ value: NaN })).toThrow('Nonfinite');
    expect(() => canonicalJson(undefined)).toThrow('Unsupported');
  });
  it('hashes canonical evidence, avoids self-reference and detects modifications', async () => {
    expect(await sha256('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
    const report = syntheticReport(),
      options = { includeQr: true, includeEvidence: true };
    const first = await buildEvidence(
      report,
      options,
      explorerLink(report, 'https://example.test'),
    );
    expect(first).toEqual(
      await buildEvidence(report, options, explorerLink(report, 'https://example.test')),
    );
    const parsed = JSON.parse(first.json) as { payload: unknown; evidence_hash: { value: string } };
    expect(parsed.evidence_hash.value).toBe(await sha256(canonicalJson(parsed.payload)));
    expect(first.jsonSha256).toBe(await sha256(first.json));
    expect(first.jsonSha256).not.toBe(first.fingerprint);
    expect(first.json).not.toMatch(/C:\\\\|source_path|password|token|data:image/);
    report.abundance_profile[0]!.value = 9;
    expect((await buildEvidence(report, options, 'https://example.test')).jsonSha256).not.toBe(
      first.jsonSha256,
    );
  });
  it('creates safe bounded coordinate filenames independent of a malicious title', () => {
    const report = syntheticReport();
    report.request.title = '../../" | secret';
    const name = reportFilename(report);
    expect(name).toMatch(/^LunaSpectra_Location_29\.209N_60\.487W_2026-12-07_ABCDEF1234$/);
    expect(name.length).toBeLessThan(140);
    expect(() => checksumFile('a'.repeat(64), 'b'.repeat(64), '../bad')).toThrow();
    expect(checksumFile('a'.repeat(64), 'b'.repeat(64), name).split('\n')[0]).toBe(
      `${'a'.repeat(64)}  ${name}.pdf`,
    );
  });
  it('preserves explorer state and full coordinate precision in URL and real QR data', async () => {
    const link = explorerLink(syntheticReport(), 'https://example.test/private?token=secret');
    const url = new URL(link);
    expect(url.pathname).toBe('/explorer');
    expect(url.searchParams.get('lat')).toBe('29.20853');
    expect(url.searchParams.get('lon')).toBe('-60.48671');
    expect(url.searchParams.get('view')).toBe('3d');
    const restored = parseExplorerSearchParams(url.searchParams);
    expect(restored.selectedCoord?.latitude).toBe(29.20853);
    expect(restored.selectedCoord?.longitude).toBeCloseTo(-60.48671, 10);
    expect(serializeExplorerSearchParams(restored).get('lat')).toBe('29.20853');
    expect(url.searchParams.get('token')).toBeNull();
    expect(await QRCode.toDataURL(link)).toMatch(/^data:image\/png;base64,/);
    expect(() => explorerLink(syntheticReport(), 'file:///tmp/local')).toThrow();
  });
  it.each([
    '',
    '<b>Report</b>',
    'javascript:alert(1)',
    'C:\\Users\\person',
    'x'.repeat(101),
    'Moon\nReport',
  ])('rejects unsafe title %s', (title) => {
    expect(ReportRequestSchema.safeParse({ ...syntheticReport().request, title }).success).toBe(
      false,
    );
  });
  it('accepts plain custom titles and rejects coordinate overflow', () => {
    expect(
      ReportRequestSchema.parse({ ...syntheticReport().request, title: 'My lunar report' }).title,
    ).toBe('My lunar report');
    expect(
      ReportRequestSchema.safeParse({ ...syntheticReport().request, latitude: 91 }).success,
    ).toBe(false);
  });
  it.each([
    'data:image/svg+xml;base64,AAAA',
    'data:image/png;base64,AAAA',
    'https://example.test/image.png',
    'data:image/jpeg;base64,' + 'A'.repeat(5_600_001),
  ])('rejects invalid or oversized images', (dataUrl) => {
    expect(() => validateVisualization({ kind: '2d', caption: 'Synthetic', dataUrl })).toThrow();
  });
  it('validates application PNG dimensions and stores only its fingerprint in evidence', async () => {
    const dataUrl = await QRCode.toDataURL('synthetic');
    const image = { kind: '3d' as const, caption: '3D synthetic application capture', dataUrl };
    expect(validateVisualization(image).length).toBeGreaterThan(32);
    const evidence = await buildEvidence(
      syntheticReport(),
      { includeQr: false, includeEvidence: true },
      'https://example.test',
      image,
    );
    expect(evidence.json).toContain(await sha256(validateVisualization(image)));
    expect(evidence.json).not.toContain('base64');
    const bytes = validateVisualization(image);
    new DataView(bytes.buffer).setUint32(16, 9000);
    expect(() =>
      validateVisualization({
        ...image,
        dataUrl: `data:image/png;base64,${Buffer.from(bytes).toString('base64')}`,
      }),
    ).toThrow('dimensions');
  });
});
