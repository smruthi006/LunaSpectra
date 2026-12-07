import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ValidatedLayersTab } from '../components/explorer/ValidatedLayersTab';
import { MultiElementProfilePanel } from '../components/globe/MultiElementProfilePanel';
import {
  parseExplorerSearchParams,
  serializeExplorerSearchParams,
} from '../components/globe/useExplorerUrlState';
import {
  TEST_MULTI_ELEMENT_SAMPLE,
  TEST_MULTI_ELEMENT_MISSING_NA,
  TEST_SAMPLE_RGBA_AL,
  TEST_SAMPLE_VALID_AL_SI,
} from './fixtures';
import { renderWithProviders } from './renderWithProviders';
import type { SampleAllResponse } from '../types/api';

const allLayers: SampleAllResponse = {
  requested_coordinate: TEST_MULTI_ELEMENT_SAMPLE.requested_coordinate,
  active_layer_count: 12,
  samples: [
    ...TEST_MULTI_ELEMENT_SAMPLE.elements,
    ...['Al', 'Fe', 'Mg', 'Na', 'Si'].map((element) => ({
      ...TEST_SAMPLE_RGBA_AL,
      element,
      product_id: `${element}-v2`,
    })),
    TEST_SAMPLE_VALID_AL_SI,
    { ...TEST_SAMPLE_VALID_AL_SI, element: 'Mg/Al', product_id: 'mg-al-ratio' },
  ],
  notes: ['Each product is sampled independently on its native grid.'],
};

describe('Coordinate Insights scientific results', () => {
  it('represents all 12 layers in three groups with numeric units and visual-only V2 states', () => {
    renderWithProviders(
      <ValidatedLayersTab data={allLayers} loading={false} error={null} retry={vi.fn()} />,
    );
    expect(
      screen.getByRole('heading', { name: 'All Validated PRADAN Layers at This Coordinate (12)' }),
    ).toBeVisible();
    for (const table of screen.getAllByRole('table')) expect(table).not.toBeVisible();
    for (const title of screen.getAllByText(/maps —|ratios —/, { selector: 'span' }))
      fireEvent.click(title.closest('summary')!);
    const tables = screen.getAllByRole('table');
    expect(tables).toHaveLength(3);
    expect(tables.map((table) => within(table).getAllByRole('row').length - 1)).toEqual([5, 5, 2]);
    expect(within(tables[0]!).getByText('8.77 wt%')).toBeVisible();
    expect(within(tables[0]!).getByText('0.35 wt%')).toBeVisible();
    expect(within(tables[1]!).getAllByText('Official colour only')).toHaveLength(5);
    expect(tables[1]).not.toHaveTextContent(/\d+\.\d+ wt%/);
    expect(within(tables[2]!).getAllByText('Dimensionless ratio')).toHaveLength(2);
    fireEvent.click(screen.getByText('How to read layer results'));
    expect(screen.getByText(allLayers.notes[0]!)).toBeVisible();
  });

  it('shows partial coverage as missing data while retaining genuine valid values and zero', () => {
    const data = {
      ...allLayers,
      samples: allLayers.samples.map((sample, index) =>
        index === 3
          ? { ...sample, valid: false, status: 'nodata', value: null }
          : index === 0
            ? { ...sample, value: 0 }
            : sample,
      ),
    };
    renderWithProviders(
      <ValidatedLayersTab data={data} loading={false} error={null} retry={vi.fn()} />,
    );
    fireEvent.click(
      screen.getByText(/Numeric abundance maps — V1/, { selector: 'span' }).closest('summary')!,
    );
    expect(screen.getByText('Missing data is not zero')).toBeVisible();
    expect(screen.getByText('0.00 wt%')).toBeVisible();
    expect(screen.getByText('No data at this location')).toBeVisible();
    expect(screen.getByText('19.94 wt%')).toBeVisible();
    expect(screen.queryByRole('button', { name: /Retry/i })).not.toBeInTheDocument();
  });

  it('counts numeric, visual and unavailable products from the response, with accessible collapsed groups', () => {
    const data = {
      ...allLayers,
      samples: allLayers.samples.map((sample, index) =>
        index === 3 || index === 6
          ? { ...sample, valid: false, status: 'nodata', value: null }
          : sample,
      ),
    };
    renderWithProviders(
      <ValidatedLayersTab data={data} loading={false} error={null} retry={vi.fn()} />,
    );
    const counts = screen.getByLabelText('Product availability summary');
    expect(
      within(counts).getByText('Validated products checked').nextElementSibling,
    ).toHaveTextContent('12');
    expect(within(counts).getByText('Numeric results').nextElementSibling).toHaveTextContent('6');
    expect(
      within(counts).getByText('Visual-coverage results').nextElementSibling,
    ).toHaveTextContent('4');
    expect(within(counts).getByText('Unavailable results').nextElementSibling).toHaveTextContent(
      '2',
    );
    const title = screen.getByText('Numeric abundance maps — V1 (5)');
    const group = title.closest('details')!;
    expect(group).not.toHaveAttribute('open');
    fireEvent.click(title.closest('summary')!);
    expect(group).toHaveAttribute('open');
    expect(within(group).getByRole('table')).toBeVisible();
  });

  it('localizes loading and request failure with retry rather than labelling them nodata', () => {
    const retry = vi.fn();
    const { rerender } = renderWithProviders(
      <ValidatedLayersTab loading error={null} retry={retry} />,
    );
    expect(screen.getByText('Checking all validated layers')).toBeVisible();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    rerender(
      <ValidatedLayersTab
        loading={false}
        error={new Error('Layer service unavailable')}
        retry={retry}
      />,
    );
    expect(screen.queryByText('nodata', { exact: true })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(retry).toHaveBeenCalledOnce();
  });

  it('keeps composition values, native Na metadata and caveats unchanged in compact mode', () => {
    renderWithProviders(
      <MultiElementProfilePanel
        compact
        data={TEST_MULTI_ELEMENT_SAMPLE}
        isLoading={false}
        error={null}
        onRetry={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByText('Composition scientific details', { selector: 'summary' }));
    const table = screen.getByRole('table');
    for (const sample of TEST_MULTI_ELEMENT_SAMPLE.elements) {
      expect(table).toHaveTextContent(sample.value!.toFixed(4));
    }
    expect(screen.getByRole('button', { name: 'Export JSON' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Export CSV' })).toBeVisible();
    const summary = screen.getByText('How to read this', { selector: 'summary' });
    expect(summary.parentElement).not.toHaveAttribute('open');
    fireEvent.click(summary);
    expect(screen.getByText(TEST_MULTI_ELEMENT_SAMPLE.na_grid_epoch_warning)).toBeVisible();
    expect(screen.getByText(/Why these five elements do not sum to 100%/)).toBeVisible();
    expect(table).toHaveTextContent('328, 665');
  });

  it('does not chart missing Na as a zero abundance', () => {
    renderWithProviders(
      <MultiElementProfilePanel
        compact
        data={TEST_MULTI_ELEMENT_MISSING_NA}
        isLoading={false}
        error={null}
        onRetry={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByText('Composition scientific details', { selector: 'summary' }));
    const na = screen.getAllByRole('row').find((row) => within(row).queryByText('Na'))!;
    expect(na).toHaveTextContent(/No data|Nodata|Unavailable/);
    expect(na).not.toHaveTextContent('0.0000');
  });
});

describe('Insights URL state', () => {
  it('restores each supported tab, rejects invalid tabs and retains full coordinate precision', () => {
    for (const insight of ['overview', 'composition', 'layers', 'analysis']) {
      const state = parseExplorerSearchParams(
        new URLSearchParams(`insight=${insight}&lat=12.123456789&lon=45.987654321`),
      );
      expect(state.insight).toBe(insight);
      const serialized = serializeExplorerSearchParams(state);
      expect(serialized.get('insight')).toBe(insight);
      expect(serialized.get('lat')).toBe('12.123456789');
      expect(Number(serialized.get('lon'))).toBeCloseTo(45.987654321, 10);
    }
    expect(parseExplorerSearchParams(new URLSearchParams('insight=invalid')).insight).toBe(
      'overview',
    );
  });
});
