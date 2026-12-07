// @vitest-environment node
import { isValidElement, type ReactElement, type ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { Link, Page, Text, View } from '@react-pdf/renderer';
import { LocationReportDocument } from '../reports/LocationReportDocument';
import { syntheticReport } from './reportFixtures';

type Node = ReactElement<Record<string, unknown>>;
function expand(value: unknown): Node[] {
  if (Array.isArray(value)) return value.flatMap(expand);
  if (!isValidElement<Record<string, unknown>>(value)) return [];
  if (typeof value.type === 'function')
    return expand((value.type as (props: Record<string, unknown>) => ReactNode)(value.props));
  return [value, ...expand(value.props.children)];
}
function content(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  if (Array.isArray(value)) return value.map(content).join('');
  if (!isValidElement<Record<string, unknown>>(value)) return '';
  if (typeof value.type === 'function')
    return content((value.type as (props: Record<string, unknown>) => ReactNode)(value.props));
  return content(value.props.children);
}
function document(image = false) {
  const report = syntheticReport(true);
  report.request.report_type = 'technical';
  report.request.include_technical_appendix = true;
  report.generated_at_utc = '2026-12-07T14:39:37.594573+00:00';
  return LocationReportDocument({
    report,
    evidenceHash: 'a'.repeat(64),
    explorerUrl: 'http://localhost:5173/explorer?lat=29.20853',
    linkIsPublic: false,
    visualization: image
      ? {
          kind: '3d',
          caption:
            '3D current globe visualization: Aluminium abundance - Numeric V1. NASA LROC visual context.',
          dataUrl: 'data:image/png;base64,fixture',
        }
      : undefined,
  });
}

describe('native PDF layout contracts', () => {
  it('keeps Summary scientific interpretations once and preserves its evidence', () => {
    const report = syntheticReport(true),
      before = JSON.stringify(report);
    const rendered = content(
      LocationReportDocument({
        report,
        evidenceHash: 'a'.repeat(64),
        explorerUrl: 'http://localhost:5173/explorer',
        linkIsPublic: false,
      }),
    );
    expect(rendered.split(report.cluster_summary)).toHaveLength(2);
    expect(rendered.split(report.anomaly_summary)).toHaveLength(2);
    report.ratio_profile.forEach((ratio) => expect(rendered).toContain(ratio.interpretation));
    expect(rendered).toContain('not a verified geological or mineral class');
    expect(JSON.stringify(report)).toBe(before);
  });
  it('has one primary cover title, separate wordmark/tagline and no internal cover header', () => {
    const pages = expand(document()).filter((node) => node.type === Page);
    const cover = pages[0]!;
    const labels = expand(cover.props.children)
      .filter((node) => node.type === Text)
      .map((node) => content(node.props.children));
    expect(labels.filter((label) => label === 'Synthetic Location Report')).toHaveLength(1);
    expect(labels.filter((label) => label === 'LunaSpectra')).toHaveLength(1);
    expect(labels).toContain('Explore the Moon through data');
    expect(content(cover)).not.toContain('Lunar Location Analysis Report');
    const brand = expand(cover.props.children).find(
      (node) => node.type === View && content(node) === 'LunaSpectraExplore the Moon through data',
    );
    expect(brand?.props.wrap).toBe(false);
  });
  it.each([true, false])('keeps image/fallback states mutually exclusive (image=%s)', (image) => {
    const cover = expand(document(image)).find((node) => node.type === Page)!;
    expect(
      content(cover).includes(
        'A coordinate card is used because no visualization image was supplied.',
      ),
    ).toBe(!image);
    expect(content(cover).includes('SELECTED LUNAR LOCATION')).toBe(!image);
    expect(content(cover).includes('Visualization:')).toBe(image);
    if (image)
      expect(content(cover)).toContain(
        'Note: Numeric values come from backend source-raster sampling, not image colours.',
      );
  });
  it('uses one consistent fixed brand header on every non-cover template and a fixed footer everywhere', () => {
    const pages = expand(document()).filter((node) => node.type === Page);
    expect(pages).toHaveLength(9);
    pages.forEach((page, index) => {
      const fixed = expand(page.props.children).filter(
        (node) => node.type === View && node.props.fixed === true,
      );
      expect(
        fixed.some((node) => content(node).includes('Educational scientific visualization')),
      ).toBe(true);
      const headers = fixed.filter(
        (node) =>
          content(node).includes('TECHNICAL REPORT') && content(node).includes('LunaSpectra'),
      );
      expect(headers).toHaveLength(index === 0 ? 0 : 1);
    });
  });
  it('uses readable dates outside appendix and retains exact timestamps only in appendix', () => {
    const pages = expand(document()).filter((node) => node.type === Page);
    expect(content(pages[0])).toContain('07 December 2026, 14:39 UTC');
    pages
      .slice(0, -1)
      .forEach((page) => expect(content(page)).not.toContain('2026-12-07T14:39:37.594573+00:00'));
    expect(content(pages.at(-1))).toContain('2026-12-07T14:39:37.594573+00:00');
  });
  it('never renders unbroken full hashes, long explorer URLs or raw methodology JSON', () => {
    const nodes = expand(document());
    const textNodes = nodes
      .filter((node) => node.type === Text)
      .map((node) => content(node.props.children));
    textNodes.forEach((label) =>
      expect(label).not.toMatch(/[a-f0-9]{64}|http:\/\/localhost|\{"|\[17,/),
    );
    expect(textNodes.join(' ')).toContain('Recorded software');
    expect(textNodes.join(' ')).toContain('Preprocessing');
    expect(textNodes.join(' ')).toContain('Sum normalization');
    const links = nodes.filter((node) => node.type === Link);
    expect(links).toHaveLength(2);
    links.forEach((link) => expect(content(link)).toBe('Local explorer link'));
    expect(
      nodes
        .filter((node) => node.type === Text)
        .every((node) => !content(node.props.children).includes('\n')),
    ).toBe(true);
  });
});
