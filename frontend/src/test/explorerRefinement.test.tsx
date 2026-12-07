import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { SelectedLocationOverview } from '../components/explorer/SelectedLocationOverview';
import { PlainLanguageSummary } from '../components/explorer/PlainLanguageSummary';
import { ScientificGlossary } from '../components/explorer/ScientificGlossary';
import { MultiElementProfilePanel } from '../components/globe/MultiElementProfilePanel';
import { formatReadableAbundanceValue } from '../components/globe/sampleInterpretation';
import {
  TEST_SAMPLE_NUMERIC_AL_V1,
  TEST_SAMPLE_RGBA_AL,
  TEST_SAMPLE_NODATA_AL_SI,
  TEST_SAMPLE_VALID_AL_SI,
  TEST_MULTI_ELEMENT_MISSING_NA,
} from './fixtures';
import { renderWithProviders } from './renderWithProviders';
import workspaceCss from '../components/explorer/workspace.css?raw';

describe('Essentials and scientific evidence', () => {
  it('shows a V1 value once with a simple explanation and keeps full limitations available on demand', async () => {
    renderWithProviders(<SelectedLocationOverview sample={TEST_SAMPLE_NUMERIC_AL_V1} />);
    expect(
      screen.getAllByText(`${formatReadableAbundanceValue(TEST_SAMPLE_NUMERIC_AL_V1.value!)} wt%`),
    ).toHaveLength(1);
    expect(screen.getByRole('region', { name: 'In simple terms' })).toHaveTextContent(
      /valid aluminium estimate/,
    );
    expect(screen.getByText(/does not identify pure metal, a mineral or a resource/)).toBeVisible();
    const details = screen.getByRole('button', { name: 'Scientific details' });
    expect(details).toHaveAttribute('aria-expanded', 'false');
    expect(
      screen.queryByText(/No per-pixel uncertainty raster is supplied/),
    ).not.toBeInTheDocument();
    await userEvent.click(details);
    expect(screen.getByText(/No per-pixel uncertainty raster is supplied/)).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Technical details' }));
    expect(screen.getByText(/uncertainty_available=false/)).toBeVisible();
    expect(
      screen.getByText(
        TEST_SAMPLE_NUMERIC_AL_V1.value!.toFixed(5) + ' (' + TEST_SAMPLE_NUMERIC_AL_V1.unit + ')',
      ),
    ).toBeVisible();
  });

  it('explains V2 coverage without converting a colour to a number', () => {
    renderWithProviders(<SelectedLocationOverview sample={TEST_SAMPLE_RGBA_AL} />);
    expect(screen.getByRole('region', { name: 'In simple terms' })).toHaveTextContent(
      /visual-only map does not provide an exact abundance percentage/,
    );
    const result = screen.getByRole('region', { name: 'Primary coordinate result' });
    expect(result).toHaveTextContent('Visual coverage only');
    expect(result).not.toHaveTextContent(/\d+.*wt%|RGBA/);
  });

  it('explains nodata as a missing measurement rather than zero or request failure', () => {
    renderWithProviders(<SelectedLocationOverview sample={TEST_SAMPLE_NODATA_AL_SI} />);
    expect(screen.getByRole('region', { name: 'In simple terms' })).toHaveTextContent(
      'Missing data does not mean zero',
    );
    expect(screen.getByRole('region', { name: 'Primary coordinate result' })).toHaveTextContent(
      'No data',
    );
    expect(screen.queryByRole('button', { name: /Retry/ })).not.toBeInTheDocument();
  });

  it('preserves a genuine zero result when it is marked valid by the source response', () => {
    renderWithProviders(
      <SelectedLocationOverview sample={{ ...TEST_SAMPLE_NUMERIC_AL_V1, value: 0 }} />,
    );
    expect(screen.getByRole('region', { name: 'Primary coordinate result' })).toHaveTextContent(
      '0.00 wt%',
    );
  });

  it('explains a ratio as an X-ray signal comparison without assigning abundance units', () => {
    renderWithProviders(<SelectedLocationOverview sample={TEST_SAMPLE_VALID_AL_SI} />);
    const result = screen.getByRole('region', { name: 'Primary coordinate result' });
    expect(result).toHaveTextContent('1.48');
    expect(result).toHaveTextContent('Dimensionless X-ray ratio');
    expect(result).not.toHaveTextContent('wt%');
    expect(screen.getByRole('region', { name: 'In simple terms' })).toHaveTextContent(
      /X-ray line intensities/,
    );
  });

  it('uses available composition values for comparisons and keeps native-grid evidence collapsed', () => {
    renderWithProviders(
      <MultiElementProfilePanel
        compact
        data={TEST_MULTI_ELEMENT_MISSING_NA}
        isLoading={false}
        error={null}
        onRetry={() => {}}
      />,
    );
    expect(screen.getByRole('region', { name: 'In simple terms' })).toHaveTextContent(
      'Among the 4 available V1 estimates, Fe has the largest value and Mg the smallest.',
    );
    expect(screen.getByText(/not normalized to 100%/)).toBeVisible();
    expect(screen.getByRole('table')).not.toBeVisible();
    expect(
      screen.getByText('Composition scientific details', { selector: 'summary' }).parentElement,
    ).not.toHaveAttribute('open');
  });

  it('keeps the glossary keyboard accessible and its definitions out of the default content', async () => {
    renderWithProviders(<ScientificGlossary />);
    const summary = screen.getByRole('button', { name: 'Glossary' });
    expect(summary).toHaveAttribute('aria-expanded', 'false');
    await userEvent.tab();
    expect(summary).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(summary).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Nodata')).toBeVisible();
    expect(screen.getByText(/not a probability that a discovery is real/)).toBeVisible();
    expect(screen.getByText('Orbital estimate')).toBeVisible();
  });

  it('offers optional learning material without expanding the concise summary', () => {
    renderWithProviders(
      <PlainLanguageSummary more={<p>Verified supporting evidence</p>}>
        A concise result.
      </PlainLanguageSummary>,
    );
    const region = screen.getByRole('region', { name: 'In simple terms' });
    expect(region).toHaveTextContent('A concise result.');
    const summary = within(region).getByText('Learn more', { selector: 'summary' });
    expect(summary.parentElement).not.toHaveAttribute('open');
    fireEvent.click(summary);
    expect(screen.getByText('Verified supporting evidence')).toBeVisible();
  });
});

describe('Workspace containment stylesheet contract (static inspection)', () => {
  it('keeps insights in document flow with a bounded desktop workspace and an explicit content scroller', () => {
    expect(workspaceCss).not.toMatch(/position\s*:\s*(fixed|sticky)/);
    expect(workspaceCss).toMatch(/height:\s*clamp\(/);
    expect(workspaceCss).toMatch(
      /\.coordinate-insights\s*\{[^}]*min-height:\s*0;[^}]*overflow:\s*hidden/s,
    );
    expect(workspaceCss).toMatch(/\.insights-scroll\s*\{[^}]*overflow-y:\s*auto/s);
    expect(workspaceCss).toContain('overscroll-behavior-y: contain');
  });

  it('uses normal page scrolling for stacked tablet/mobile content', () => {
    const stackedRules = workspaceCss.slice(workspaceCss.indexOf('@media (max-width: 1279px)'));
    expect(stackedRules).toMatch(/\.insights-scroll\s*\{[^}]*overflow:\s*visible/s);
    expect(stackedRules).toContain('overscroll-behavior-y: auto');
  });
});
