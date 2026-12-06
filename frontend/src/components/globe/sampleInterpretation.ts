import type { MapLegend, PixelSample, RasterLayerSummary } from '../../types/api';

export const WHY_NO_EXACT_NUMBER_TOOLTIP =
  'The downloaded map stores rendered red, green, blue and transparency values rather than the original numeric abundance array. It also lacks the conversion table required to translate each colour into an exact weight percentage.';

export const WT_PERCENT_GLOSSARY =
  'Weight percentage (wt%) describes how much of a material’s mass is associated with an element—for example, 5 wt% means 5 parts by mass out of 100. This product does not expose the numeric wt% value for individual pixels.';

export const AUXILIARY_BAND_EXPLANATION =
  'The source file contains a second numeric band, but its scientific meaning is not defined in the available product metadata. LunaSpectra preserves it but does not interpret it as uncertainty.';

const ELEMENT_FULL_NAMES: Record<string, string> = {
  al: 'Aluminium',
  fe: 'Iron',
  mg: 'Magnesium',
  na: 'Sodium',
  si: 'Silicon',
  ca: 'Calcium',
  o: 'Oxygen',
};

export interface PlainStatusBadge {
  label: string;
  tone: 'emerald' | 'amber' | 'cyan' | 'neutral';
}

export interface SampleInterpretation {
  kind: 'l2_covered' | 'l2_nodata' | 'ratio_valid' | 'ratio_nodata';
  subjectName: string;
  heading: string;
  explanation: string;
  limitationOrConclusion: string;
  conciseSummary: string;
  comparisonNote: string | null;
  formattedRatioValue: string | null;
  measuredUnit: string | null;
  plainBadges: PlainStatusBadge[];
  sourceAttribution: string;
  auxiliaryBandExplanation: string | null;
}

export interface HumanLegendDescription {
  heading: string;
  supportingText: string;
  scaleCaption: string;
  isRatio: boolean;
  showWhyNoExactNumber: boolean;
}

function getElementFullName(symbolOrName: string | null | undefined): string {
  if (!symbolOrName) return 'Element';
  const cleaned = symbolOrName.trim();
  const mapped = ELEMENT_FULL_NAMES[cleaned.toLowerCase()];
  if (mapped) return mapped;
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

export function formatReadableRatioValue(value: number): string {
  if (!Number.isFinite(value)) return '—';
  if (Math.abs(value) > 0 && Math.abs(value) < 0.1) {
    return value.toFixed(3);
  }
  return value.toFixed(2);
}

/**
 * Deterministically translate a backend PRADAN PixelSample and layer metadata into
 * plain-language scientific explanations without inventing values or mineral claims.
 */
export function interpretPixelSample(
  sample: PixelSample,
  layer?: Pick<
    RasterLayerSummary,
    | 'display_name'
    | 'processing_level'
    | 'element'
    | 'numerator_element'
    | 'denominator_element'
    | 'map_kind'
  > | null,
): SampleInterpretation {
  const mapKind = sample.map_kind || layer?.map_kind || 'elemental_abundance';
  const sourceAttribution = 'Chandrayaan-2 CLASS (ISRO / ISSDC PRADAN)';
  const auxiliaryBandExplanation =
    sample.auxiliary_band_value !== null ? AUXILIARY_BAND_EXPLANATION : null;

  if (mapKind === 'elemental_ratio') {
    const ratioCode = sample.element ?? layer?.element ?? 'X-ray ratio';
    const numName = getElementFullName(
      layer?.numerator_element ?? ratioCode.split('/')[0] ?? 'Numerator',
    );
    const denName = getElementFullName(
      layer?.denominator_element ?? ratioCode.split('/')[1] ?? 'Denominator',
    );
    const numLower = numName.toLowerCase();
    const denLower = denName.toLowerCase();

    if (sample.status === 'valid' && sample.valid && sample.value !== null) {
      const formattedVal = formatReadableRatioValue(sample.value);
      let comparisonNote: string;
      if (Math.abs(sample.value - 1.0) <= 0.05) {
        comparisonNote = 'The two measured line intensities are similar at this location.';
      } else if (sample.value < 1.0) {
        comparisonNote = `The ${numLower} line intensity is lower than the ${denLower} line intensity at this location.`;
      } else {
        comparisonNote = `The ${numLower} line intensity is higher than the ${denLower} line intensity at this location.`;
      }

      return {
        kind: 'ratio_valid',
        subjectName: `${ratioCode} X-ray ratio`,
        heading: `${numName}-to-${denLower} X-ray ratio available`,
        explanation: `At this location, the ${numLower} X-ray line intensity is approximately ${formattedVal} times the ${denLower} X-ray line intensity.`,
        limitationOrConclusion:
          'This is a dimensionless X-ray line-intensity ratio. It is not an elemental weight percentage, mineral classification or resource-detection result.',
        conciseSummary: `The ${ratioCode} X-ray line-intensity ratio at this location is ${formattedVal}; this describes measured X-ray signals, not elemental weight percentages.`,
        comparisonNote,
        formattedRatioValue: formattedVal,
        measuredUnit: 'Dimensionless X-ray line-intensity ratio',
        plainBadges: [
          { label: 'Map coverage available', tone: 'emerald' },
          { label: 'Measured X-ray ratio', tone: 'cyan' },
        ],
        sourceAttribution,
        auxiliaryBandExplanation,
      };
    }

    return {
      kind: 'ratio_nodata',
      subjectName: `${ratioCode} X-ray ratio`,
      heading: `No ${ratioCode} X-ray ratio is available at this location`,
      explanation: `This point falls outside the valid measured coverage of the downloaded Chandrayaan-2 ${ratioCode} ratio map. Missing coverage does not mean that either element is absent or has zero concentration.`,
      limitationOrConclusion:
        'Unmeasured pixels must not be interpreted as zero ratio or zero elemental abundance.',
      conciseSummary: `No valid ${ratioCode} ratio is available at this location.`,
      comparisonNote: null,
      formattedRatioValue: null,
      measuredUnit: null,
      plainBadges: [
        { label: 'No ratio measurement here', tone: 'cyan' },
        { label: 'Missing data is not zero', tone: 'neutral' },
      ],
      sourceAttribution,
      auxiliaryBandExplanation,
    };
  }

  // L2 elemental display overlays (Al, Fe, Mg, Na, Si)
  const elemCap = getElementFullName(sample.element ?? layer?.element);
  const elemLower = elemCap.toLowerCase();
  const subjectName = sample.element ? `${elemCap} (${sample.element})` : elemCap;

  if (sample.status === 'display_only_rgba') {
    return {
      kind: 'l2_covered',
      subjectName,
      heading: `${elemCap} map data is available at this location`,
      explanation: `This location is covered by the Chandrayaan-2 ${elemLower} map. The downloaded product provides a coloured visualization, but it does not include the underlying numeric weight-percentage value needed to report an exact ${elemLower} abundance.`,
      limitationOrConclusion:
        'LunaSpectra therefore shows the official map colour but does not estimate or invent a percentage.',
      conciseSummary: `Chandrayaan-2 ${elemLower} map coverage exists here, but this file does not provide an exact numeric ${elemLower} percentage.`,
      comparisonNote: null,
      formattedRatioValue: null,
      measuredUnit: null,
      plainBadges: [
        { label: 'Map coverage available', tone: 'emerald' },
        { label: 'Exact percentage unavailable', tone: 'amber' },
        { label: 'Official colour visualization', tone: 'cyan' },
      ],
      sourceAttribution,
      auxiliaryBandExplanation,
    };
  }

  return {
    kind: 'l2_nodata',
    subjectName,
    heading: `No ${elemLower} map value is available at this location`,
    explanation: `This point falls outside the valid coverage of the downloaded Chandrayaan-2 ${elemLower} map. The empty area does not mean that the element is absent or has zero abundance.`,
    limitationOrConclusion:
      'Transparent or empty map regions indicate unavailable data and never equal zero abundance.',
    conciseSummary: `This location has no valid ${elemLower}-map coverage; this does not mean ${elemLower} is absent.`,
    comparisonNote: null,
    formattedRatioValue: null,
    measuredUnit: null,
    plainBadges: [
      { label: 'No map coverage here', tone: 'cyan' },
      { label: 'Missing data is not zero', tone: 'neutral' },
    ],
    sourceAttribution,
    auxiliaryBandExplanation,
  };
}

/**
 * Translate raw technical legend metadata into clear, non-specialist headings and explanations.
 */
export function describeLegendHuman(
  legend: MapLegend | null | undefined,
  layer: Pick<RasterLayerSummary, 'element' | 'display_name' | 'map_kind'>,
): HumanLegendDescription {
  const isRatio = legend ? legend.is_ratio : layer.map_kind === 'elemental_ratio';

  if (isRatio) {
    const ratioName = layer.element ?? layer.display_name;
    return {
      heading: `${ratioName} X-ray intensity ratio scale`,
      supportingText:
        'Colours stretch measured line-intensity ratios visually (2nd–98th percentile). Select any covered pixel to read the exact unstretched numeric ratio.',
      scaleCaption: 'Measured line-intensity ratio (dimensionless)',
      isRatio: true,
      showWhyNoExactNumber: false,
    };
  }

  const elemLower = getElementFullName(layer.element).toLowerCase();
  return {
    heading: `Official ${elemLower} map colour scale`,
    supportingText:
      'Colours reproduce the downloaded Chandrayaan-2 map. Exact weight percentages cannot be recovered from this file.',
    // Source metadata withholds a quantitative colorbar LUT, so ends are never labelled low/high wt%.
    scaleCaption: 'Source-product colour scale',
    isRatio: false,
    showWhyNoExactNumber: true,
  };
}
