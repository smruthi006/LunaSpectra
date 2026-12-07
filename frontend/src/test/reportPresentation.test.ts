// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  chunkHash,
  displayLabel,
  displayValue,
  formatUtcTimestamp,
  isPublicAppUrl,
  pdfText,
  preprocessingRows,
  ratioWarnings,
  reportLink,
  shortHash,
  shortRunId,
  softwareRows,
  warningExplanation,
  warningRows,
} from '../reports/reportPresentation';
import { syntheticReport } from './reportFixtures';

describe('PDF presentation without evidence changes', () => {
  it('formats UTC dates independent of local time zone and rejects invalid dates', () => {
    expect(formatUtcTimestamp('2026-12-07T14:39:37.594573+00:00')).toBe(
      '07 December 2026, 14:39 UTC',
    );
    expect(formatUtcTimestamp('2026-12-07T20:09:37+05:30')).toBe('07 December 2026, 14:39 UTC');
    expect(formatUtcTimestamp('not a date')).toBe('Unavailable');
  });
  it('shortens and groups hashes losslessly without unbroken full-length tokens', () => {
    const hash = '0123456789abcdef'.repeat(4);
    expect(shortHash(hash)).toBe('0123456789abcdef...');
    expect(chunkHash(hash).split(' ')).toHaveLength(8);
    expect(chunkHash(hash).replace(/\s/g, '')).toBe(hash);
    expect(chunkHash(hash, 4).split('\n')).toHaveLength(2);
    expect(chunkHash(hash, 4)).not.toMatch(/[a-f0-9]{64}/);
    expect(shortHash(null)).toBe('Unavailable');
    expect(chunkHash('bad')).toBe('Unavailable');
  });
  it('normalizes unsupported punctuation without changing numeric text', () => {
    expect(pdfText('30.07010° — Al ≥ 17.46 × 2 → caution\u2011note…')).toBe(
      '30.07010 deg - Al >= 17.46 x 2 to caution-note...',
    );
    expect(pdfText('“sample”\u00a0≤ 2\u2212Na')).toBe('"sample" <= 2-Na');
    expect(pdfText('No geological ground truth.')).toBe('No geological ground truth.');
  });
  it('presents software and preprocessing as labelled facts without raw objects or scaler arrays', () => {
    const report = syntheticReport(true);
    report.model_provenance!.software = {
      python: '3.13.14',
      numpy: '2.5.5',
      sklearn: '1.8.0',
      Pillow: '11.3.0',
    };
    report.model_provenance!.preprocessing = {
      scaler: 'RobustScaler',
      sum_normalization: false,
      clipping: false,
      feature_order: ['al_wt_pct', 'fe_wt_pct', 'mg_wt_pct', 'si_wt_pct'],
      fit_scope: 'spatially balanced fit blocks only',
      center: [1, 2, 3, 4],
    };
    const before = JSON.stringify(report);
    expect(softwareRows(report)).toEqual([
      ['Python', '3.13.14'],
      ['NumPy', '2.5.5'],
      ['scikit-learn', '1.8.0'],
    ]);
    expect(preprocessingRows(report)).toContainEqual(['Features / order', 'Al, Fe, Mg, Si']);
    expect(preprocessingRows(report)).toContainEqual(['Sum normalization', 'No']);
    expect(preprocessingRows(report)).toContainEqual(['Clipping', 'No']);
    expect(preprocessingRows(report).flat().join(' ')).not.toMatch(/center|\{|\[/);
    expect(JSON.stringify(report)).toBe(before);
    expect(displayValue({ private: 'raw record' })).toBe('See evidence JSON');
    expect(displayValue([17, 29, 43])).toBe('17, 29, 43');
    expect(displayLabel('n_init')).toBe('K-Means initializations');
    expect(shortRunId(report.request.analysis_run_id)).toBe('tier-a-0123456...0123');
  });
  it('explains warning codes, deduplicates products and retains unknown warning meaning', () => {
    const report = syntheticReport();
    report.product_provenance[0]!.warnings = ['XML_ARRAY_METADATA_MISMATCH: raw details'];
    report.product_provenance[1]!.warnings = [
      'XML_ARRAY_METADATA_MISMATCH: raw details',
      'FUTURE_WARNING: Future source limitation.',
    ];
    expect(warningRows(report)).toHaveLength(2);
    expect(warningRows(report)[0]?.[1]).toContain('verified GeoTIFF header');
    expect(warningExplanation('NO_PER_PIXEL_UNCERTAINTY_OR_QUALITY_FLAGS')).toContain(
      'No per-pixel uncertainty',
    );
    expect(warningExplanation('FUTURE_WARNING', 'FUTURE_WARNING: Future source limitation.')).toBe(
      'Future source limitation.',
    );
  });
  it('consolidates identical ratio warnings while retaining distinct per-product notes', () => {
    const report = syntheticReport(),
      first = report.ratio_profile[0]!;
    const second = { ...first, label: 'Mg/Al' };
    expect(ratioWarnings([first, second])).toEqual([
      { warning: first.auxiliary_band_warning, labels: ['Al/Si', 'Mg/Al'] },
    ]);
    expect(
      ratioWarnings([first, { ...second, auxiliary_band_warning: 'Different source limitation' }]),
    ).toHaveLength(2);
  });
  it.each([
    undefined,
    '',
    'not a URL',
    'file:///tmp/local',
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://127.0.0.2',
    'http://[::1]:5173',
    'http://192.168.1.2',
    'https://user:password@example.test',
  ])('marks unavailable/non-public base %s as local-only', (value) => {
    expect(isPublicAppUrl(value)).toBe(false);
    const result = reportLink(syntheticReport(), 'http://localhost:5173', value);
    expect(result.isPublic).toBe(false);
    expect(result.label).toBe('Local explorer link');
    expect(result.note).toContain('running on this computer');
    expect(result.url).toContain('http://localhost:5173/explorer?');
  });
  it('uses a configured public URL for both QR target and safe visible link label', () => {
    const result = reportLink(
      syntheticReport(),
      'http://localhost:5173',
      'https://moon.example.org/',
    );
    expect(result.isPublic).toBe(true);
    expect(result.label).toBe('Open this location in LunaSpectra');
    expect(result.url).toContain('https://moon.example.org/explorer?');
    expect(result.url).toContain('lat=29.20853');
    expect(result.label).not.toContain('http');
  });
});
