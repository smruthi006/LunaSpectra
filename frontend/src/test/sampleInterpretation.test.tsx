import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { buildExportMetadata } from '../components/globe/GlobeExport';
import { createHistoryEntryFromSample } from '../components/globe/GlobeLocationHistory';
import {
  AUXILIARY_BAND_EXPLANATION,
  describeLegendHuman,
  interpretPixelSample,
  WHY_NO_EXACT_NUMBER_TOOLTIP,
  WT_PERCENT_GLOSSARY,
} from '../components/globe/sampleInterpretation';
import { SelectedLocationInterpretation } from '../components/globe/SelectedLocationInterpretation';
import type { PixelSample, RasterLayerSummary } from '../types/api';
import {
  TEST_MAP_LEGEND_AL,
  TEST_MAP_LEGEND_AL_SI,
  TEST_RASTER_LAYERS,
  TEST_SAMPLE_NODATA_AL_SI,
  TEST_SAMPLE_RGBA_AL,
  TEST_SAMPLE_VALID_AL_SI,
} from './fixtures';

const SODIUM_L2_LAYER: RasterLayerSummary = {
  ...TEST_RASTER_LAYERS.items[0]!,
  id: 'ch2_cla_l2_map_na_v2',
  product_id: 'ch2_cla_l2_map_na_v2',
  display_name: 'Sodium (Na) Abundance Map',
  element: 'Na',
};

const SODIUM_COVERED_SAMPLE: PixelSample = {
  ...TEST_SAMPLE_RGBA_AL,
  product_id: 'ch2_cla_l2_map_na_v2',
  display_name: 'Sodium (Na) Abundance Map',
  element: 'Na',
};

const SODIUM_NODATA_SAMPLE: PixelSample = {
  ...SODIUM_COVERED_SAMPLE,
  in_coverage: false,
  valid: false,
  status: 'nodata',
  raw_rgba: [0, 0, 0, 0],
};

const MG_AL_LAYER: RasterLayerSummary = {
  ...TEST_RASTER_LAYERS.items[1]!,
  id: 'ch2_cla_l1-5_map_mg-al_combined_v1',
  product_id: 'ch2_cla_l1-5_map_mg-al_combined_v1',
  display_name: 'Mg/Al Line Intensity Ratio Map',
  element: 'Mg/Al',
  numerator_element: 'Mg',
  denominator_element: 'Al',
};

describe('Human-readable sample interpretation & scientific guardrails', () => {
  it('generates plain-language L2 covered explanation without inventing abundance or minerals', () => {
    const interp = interpretPixelSample(SODIUM_COVERED_SAMPLE, SODIUM_L2_LAYER);
    expect(interp.heading).toBe('Sodium map data is available at this location');
    expect(interp.explanation).toMatch(
      /does not include the underlying numeric weight-percentage value/i,
    );
    expect(interp.limitationOrConclusion).toMatch(/does not estimate or invent a percentage/i);
    expect(interp.conciseSummary).toBe(
      'Chandrayaan-2 sodium map coverage exists here, but this file does not provide an exact numeric sodium percentage.',
    );
    expect(interp.formattedRatioValue).toBeNull();
    expect(interp.plainBadges.map((b) => b.label)).toEqual([
      'Map coverage available',
      'Exact percentage unavailable',
      'Official colour visualization',
    ]);
    expect(interp.explanation + interp.limitationOrConclusion).not.toMatch(
      /\b(mineral|ore|resource)s?\b/i,
    );
  });

  it('generates L2 nodata explanation never equating empty pixels to zero', () => {
    const interp = interpretPixelSample(SODIUM_NODATA_SAMPLE, SODIUM_L2_LAYER);
    expect(interp.heading).toBe('No sodium map value is available at this location');
    expect(interp.explanation).toMatch(
      /empty area does not mean that the element is absent or has zero abundance/i,
    );
    expect(interp.conciseSummary).toBe(
      'This location has no valid sodium-map coverage; this does not mean sodium is absent.',
    );
    expect(interp.formattedRatioValue).toBeNull();
  });

  it('interprets Al/Si ratios below, near, and above 1 accurately without abundance/mineral claims', () => {
    const ratioLayer = TEST_RASTER_LAYERS.items[1]!;

    const low = interpretPixelSample({ ...TEST_SAMPLE_VALID_AL_SI, value: 0.72 }, ratioLayer);
    expect(low.heading).toBe('Aluminium-to-silicon X-ray ratio available');
    expect(low.explanation).toMatch(/approximately 0\.72 times the silicon/i);
    expect(low.comparisonNote).toBe(
      'The aluminium line intensity is lower than the silicon line intensity at this location.',
    );

    const near = interpretPixelSample({ ...TEST_SAMPLE_VALID_AL_SI, value: 1.01 }, ratioLayer);
    expect(near.comparisonNote).toBe(
      'The two measured line intensities are similar at this location.',
    );

    const high = interpretPixelSample({ ...TEST_SAMPLE_VALID_AL_SI, value: 1.48 }, ratioLayer);
    expect(high.comparisonNote).toBe(
      'The aluminium line intensity is higher than the silicon line intensity at this location.',
    );
    expect(high.conciseSummary).toBe(
      'The Al/Si X-ray line-intensity ratio at this location is 1.48; this describes measured X-ray signals, not elemental weight percentages.',
    );
    expect(high.limitationOrConclusion).toMatch(
      /not an elemental weight percentage, mineral classification or resource-detection result/i,
    );
  });

  it('interprets Mg/Al ratios and ratio nodata cleanly', () => {
    const mgLowSample: PixelSample = {
      ...TEST_SAMPLE_VALID_AL_SI,
      product_id: 'ch2_cla_l1-5_map_mg-al_combined_v1',
      display_name: 'Mg/Al Line Intensity Ratio Map',
      element: 'Mg/Al',
      value: 0.64,
    };
    const mgLow = interpretPixelSample(mgLowSample, MG_AL_LAYER);
    expect(mgLow.heading).toBe('Magnesium-to-aluminium X-ray ratio available');
    expect(mgLow.explanation).toMatch(
      /magnesium X-ray line intensity is approximately 0\.64 times the aluminium/i,
    );
    expect(mgLow.comparisonNote).toBe(
      'The magnesium line intensity is lower than the aluminium line intensity at this location.',
    );

    const nodata = interpretPixelSample(TEST_SAMPLE_NODATA_AL_SI, TEST_RASTER_LAYERS.items[1]);
    expect(nodata.heading).toBe('No Al/Si X-ray ratio is available at this location');
    expect(nodata.conciseSummary).toBe('No valid Al/Si ratio is available at this location.');
    expect(nodata.formattedRatioValue).toBeNull();
  });

  it('describes L2 and ratio legends cleanly without low/high percentage claims', () => {
    const l2Legend = describeLegendHuman(TEST_MAP_LEGEND_AL, SODIUM_L2_LAYER);
    expect(l2Legend.heading).toBe('Official sodium map colour scale');
    expect(l2Legend.scaleCaption).toBe('Source-product colour scale');
    expect(l2Legend.showWhyNoExactNumber).toBe(true);

    const ratioLegend = describeLegendHuman(TEST_MAP_LEGEND_AL_SI, MG_AL_LAYER);
    expect(ratioLegend.heading).toBe('Mg/Al X-ray intensity ratio scale');
    expect(ratioLegend.showWhyNoExactNumber).toBe(false);
  });
});

describe('SelectedLocationInterpretation component, glossary, and export/history parity', () => {
  it('hides technical metadata and auxiliary band until Technical details is expanded', async () => {
    const user = userEvent.setup();
    render(
      <SelectedLocationInterpretation
        sample={TEST_SAMPLE_VALID_AL_SI}
        layer={TEST_RASTER_LAYERS.items[1]}
      />,
    );

    // Human-readable result & summary appear immediately
    expect(screen.getByText('Aluminium-to-silicon X-ray ratio available')).toBeInTheDocument();
    expect(screen.getByText('1.48')).toBeInTheDocument();

    // Technical jargon & raw auxiliary band value stay collapsed until user requests Technical details
    expect(screen.queryByText(/Auxiliary band unlabelled/i)).not.toBeInTheDocument();
    expect(screen.queryByText(AUXILIARY_BAND_EXPLANATION)).not.toBeInTheDocument();

    const techToggle = screen.getByRole('button', { name: /Technical details/i });
    expect(techToggle).toHaveAttribute('aria-expanded', 'false');
    await user.click(techToggle);

    expect(techToggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Auxiliary band unlabelled')).toBeInTheDocument();
    expect(screen.getByText(AUXILIARY_BAND_EXPLANATION)).toBeInTheDocument();
  });

  it('exposes accessible wt% and why-no-exact-number glossaries on L2 results', async () => {
    const user = userEvent.setup();
    render(
      <SelectedLocationInterpretation sample={SODIUM_COVERED_SAMPLE} layer={SODIUM_L2_LAYER} />,
    );

    await user.click(screen.getByRole('button', { name: /What is wt%/i }));
    expect(screen.getByRole('note')).toHaveTextContent(WT_PERCENT_GLOSSARY);

    await user.click(screen.getByRole('button', { name: /Why no exact number/i }));
    expect(screen.getByRole('note')).toHaveTextContent(WHY_NO_EXACT_NUMBER_TOOLTIP);
  });

  it('shares the exact same plain-language summaries with PNG export and location history', () => {
    const interp = interpretPixelSample(SODIUM_COVERED_SAMPLE, SODIUM_L2_LAYER);

    const historyEntry = createHistoryEntryFromSample(SODIUM_COVERED_SAMPLE, SODIUM_L2_LAYER);
    expect(historyEntry.statusSummary).toBe(interp.conciseSummary);
    expect(historyEntry.numericValue).toBeNull();

    const exportMeta = buildExportMetadata({
      layer: SODIUM_L2_LAYER,
      visualMode: 'data',
      selectedCoord: { latitude: 10, longitude: 20 },
      sample: SODIUM_COVERED_SAMPLE,
      legend: TEST_MAP_LEGEND_AL,
    });
    expect(exportMeta.statusText).toBe(interp.heading);
    expect(exportMeta.valueText).toBe(interp.conciseSummary);
  });
});
