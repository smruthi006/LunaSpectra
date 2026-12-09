import type {
  MapLegend,
  MultiElementSampleResponse,
  PixelSample,
  RasterLayerSummary,
} from '../../types/api';
import { formatEastLongitude, formatLunarLatitude } from './globeCoordinates';

export const WHY_NO_EXACT_NUMBER_TOOLTIP =
  'The downloaded map stores rendered red, green, blue and transparency values rather than the original numeric abundance array. It also lacks the conversion table required to translate each colour into an exact weight percentage.';

export const WT_PERCENT_GLOSSARY =
  'Weight percentage (wt%) describes how much of a material’s mass is associated with an element—for example, 5 wt% means 5 parts by mass out of 100.';

export const ABUNDANCE_EXPORT_DISCLAIMER =
  'Educational visualization, not an official mission report. Values are derived orbital estimates, not in-situ measurements or mineral/resource discoveries. Missing data is not zero abundance. No per-pixel uncertainties or verified quality flags are available. These five elements are not a complete composition and must not be normalized to 100 wt%.';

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
  kind:
    | 'abundance_valid'
    | 'abundance_nodata'
    | 'l2_covered'
    | 'l2_nodata'
    | 'ratio_valid'
    | 'ratio_nodata';
  subjectName: string;
  heading: string;
  explanation: string;
  wtPercentExplanation: string | null;
  limitationOrConclusion: string;
  scientificLimitationsList: string[];
  conciseSummary: string;
  comparisonNote: string | null;
  formattedRatioValue: string | null;
  formattedAbundanceValue: string | null;
  measuredUnit: string | null;
  observationPeriod: string | null;
  boundaryWarning: string | null;
  plainBadges: PlainStatusBadge[];
  sourceAttribution: string;
  auxiliaryBandExplanation: string | null;
}

export interface HumanLegendDescription {
  heading: string;
  supportingText: string;
  scaleCaption: string;
  isRatio: boolean;
  isNumericAbundance: boolean;
  showWhyNoExactNumber: boolean;
}

export function getElementFullName(symbolOrName: string | null | undefined): string {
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

export function formatReadableAbundanceValue(value: number): string {
  if (!Number.isFinite(value)) return '—';
  return value.toFixed(2);
}

function formatObsPeriod(
  start: string | null | undefined,
  end: string | null | undefined,
): string | null {
  const s = start ? start.slice(0, 10) : '';
  const e = end ? end.slice(0, 10) : '';
  return s && e ? `${s} to ${e}` : null;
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
    | 'version'
    | 'start_time'
    | 'end_time'
    | 'element'
    | 'numerator_element'
    | 'denominator_element'
    | 'map_kind'
    | 'range_warning'
  > | null,
): SampleInterpretation {
  const mapKind = sample.map_kind || layer?.map_kind || 'elemental_abundance';
  const sourceAttribution = 'Chandrayaan-2 CLASS (ISRO / ISSDC PRADAN)';
  const auxiliaryBandExplanation =
    sample.auxiliary_band_value !== null ? AUXILIARY_BAND_EXPLANATION : null;
  const observationPeriod = formatObsPeriod(
    sample.observation_start ?? layer?.start_time,
    sample.observation_end ?? layer?.end_time,
  );
  const boundaryWarning = sample.boundary_warning ?? null;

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
        wtPercentExplanation: null,
        limitationOrConclusion:
          'This is a dimensionless X-ray line-intensity ratio. It is not an elemental weight percentage, mineral classification or resource-detection result.',
        scientificLimitationsList: [
          'Dimensionless X-ray fluorescence line-intensity ratio, not elemental weight percentage (wt%).',
          'Not a mineral classification or resource-detection result.',
        ],
        conciseSummary: `The ${ratioCode} X-ray line-intensity ratio at this location is ${formattedVal}; this describes measured X-ray signals, not elemental weight percentages.`,
        comparisonNote,
        formattedRatioValue: formattedVal,
        formattedAbundanceValue: null,
        measuredUnit: 'Dimensionless X-ray line-intensity ratio',
        observationPeriod,
        boundaryWarning: null,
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
      wtPercentExplanation: null,
      limitationOrConclusion:
        'Unmeasured pixels must not be interpreted as zero ratio or zero elemental abundance.',
      scientificLimitationsList: [
        'Missing or unmeasured pixel; never interpreted as zero abundance.',
      ],
      conciseSummary: `No valid ${ratioCode} ratio is available at this location.`,
      comparisonNote: null,
      formattedRatioValue: null,
      formattedAbundanceValue: null,
      measuredUnit: null,
      observationPeriod,
      boundaryWarning: null,
      plainBadges: [
        { label: 'No ratio measurement here', tone: 'cyan' },
        { label: 'Missing data is not zero', tone: 'neutral' },
      ],
      sourceAttribution,
      auxiliaryBandExplanation,
    };
  }

  // Elemental abundance (numeric V1 wt% OR display-only V2 RGBA)
  const elemCap = getElementFullName(sample.element ?? layer?.element);
  const elemLower = elemCap.toLowerCase();
  const subjectName = sample.element ? `${elemCap} (${sample.element})` : elemCap;

  if (sample.numeric_values_available) {
    if (sample.status === 'valid' && sample.valid && sample.value !== null) {
      const formattedWt = formatReadableAbundanceValue(sample.value);
      const article = /^[aeiou]/i.test(elemLower) ? 'an' : 'a';
      const limitations = [
        'Derived orbital remote-sensing estimate, not an in-situ laboratory measurement.',
        'No per-pixel uncertainty raster is supplied in the downloaded V1 file.',
        'No verified per-pixel quality flag is supplied in the downloaded V1 file.',
        observationPeriod
          ? `Aggregated observation period: ${observationPeriod}.`
          : 'Aggregated orbital observation period.',
        'Not a mineral identification and not a resource-discovery claim.',
      ];
      if (boundaryWarning) {
        limitations.push(boundaryWarning);
      }
      if (sample.element === 'Na') {
        limitations.push(
          'Na V1 uses its own shifted grid and a shorter observation period than Al, Fe, Mg and Si; native pixel indices are not interchangeable.',
        );
      }

      return {
        kind: 'abundance_valid',
        subjectName: `${subjectName} — Numeric V1`,
        heading: `${elemCap} abundance estimate available`,
        explanation: `The Chandrayaan-2 CLASS V1 derived map reports ${article} ${elemLower} abundance of approximately ${formattedWt} wt% at this mapped location.`,
        wtPercentExplanation: `Weight percent describes mass fraction: ${formattedWt} wt% means approximately ${formattedWt} parts by mass out of 100 in this derived product.`,
        limitationOrConclusion:
          'Derived orbital remote-sensing estimate without per-pixel uncertainty or verified quality flags; it is not a mineral identification or resource-discovery claim.',
        scientificLimitationsList: limitations,
        conciseSummary: `The V1 derived ${elemLower} map reports ${formattedWt} wt% at this location (derived map value without per-pixel uncertainty).`,
        comparisonNote: null,
        formattedRatioValue: null,
        formattedAbundanceValue: formattedWt,
        measuredUnit: 'wt% (derived map estimate)',
        observationPeriod,
        boundaryWarning,
        plainBadges: [
          { label: 'Reported map value (V1)', tone: 'emerald' },
          { label: `${formattedWt} wt%`, tone: 'cyan' },
          ...(boundaryWarning
            ? [{ label: 'Boundary notice', tone: 'amber' as const }]
            : [{ label: 'No uncertainty band', tone: 'neutral' as const }]),
        ],
        sourceAttribution,
        auxiliaryBandExplanation,
      };
    }

    return {
      kind: 'abundance_nodata',
      subjectName: `${subjectName} — Numeric V1`,
      heading: `No ${elemLower} abundance value is available at this location`,
      explanation: `This point falls outside the valid coverage of the Chandrayaan-2 CLASS V1 ${elemLower} map. Missing coverage does not mean that ${elemLower} is absent or has zero concentration.`,
      wtPercentExplanation: null,
      limitationOrConclusion:
        'Nodata (0.0 in the raw file) indicates unavailable coverage and never equals zero abundance.',
      scientificLimitationsList: [
        'Missing or nodata pixel; never interpreted as 0.0 wt% abundance.',
      ],
      conciseSummary: `No valid V1 ${elemLower} abundance value is available at this location; this does not mean ${elemLower} is absent.`,
      comparisonNote: null,
      formattedRatioValue: null,
      formattedAbundanceValue: null,
      measuredUnit: null,
      observationPeriod,
      boundaryWarning: null,
      plainBadges: [
        { label: 'No V1 coverage here', tone: 'cyan' },
        { label: 'Missing data is not zero', tone: 'neutral' },
      ],
      sourceAttribution,
      auxiliaryBandExplanation,
    };
  }

  if (sample.status === 'display_only_rgba') {
    return {
      kind: 'l2_covered',
      subjectName,
      heading: `${elemCap} map data is available at this location`,
      explanation: `This location is covered by the Chandrayaan-2 ${elemLower} map. The downloaded product provides a coloured visualization, but it does not include the underlying numeric weight-percentage value needed to report an exact ${elemLower} abundance.`,
      wtPercentExplanation: null,
      limitationOrConclusion:
        'LunaSpectra therefore shows the official map colour but does not estimate or invent a percentage.',
      scientificLimitationsList: ['V2 display-only RGBA overlay omits a scalar wt% lookup table.'],
      conciseSummary: `Chandrayaan-2 ${elemLower} map coverage exists here, but this file does not provide an exact numeric ${elemLower} percentage.`,
      comparisonNote: null,
      formattedRatioValue: null,
      formattedAbundanceValue: null,
      measuredUnit: null,
      observationPeriod,
      boundaryWarning: null,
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
    wtPercentExplanation: null,
    limitationOrConclusion:
      'Transparent or empty map regions indicate unavailable data and never equal zero abundance.',
    scientificLimitationsList: [
      'Transparent nodata region indicates unavailable coverage, never zero abundance.',
    ],
    conciseSummary: `This location has no valid ${elemLower}-map coverage; this does not mean ${elemLower} is absent.`,
    comparisonNote: null,
    formattedRatioValue: null,
    formattedAbundanceValue: null,
    measuredUnit: null,
    observationPeriod,
    boundaryWarning: null,
    plainBadges: [
      { label: 'No map coverage here', tone: 'cyan' },
      { label: 'Missing data is not zero', tone: 'neutral' },
    ],
    sourceAttribution,
    auxiliaryBandExplanation,
  };
}

/**
 * Deterministic, template-based multi-element summary across Al, Fe, Mg, Na, and Si (zero LLM).
 */
export function buildMultiElementHumanSummary(multi: MultiElementSampleResponse): string {
  const coord = `${formatLunarLatitude(multi.requested_coordinate.latitude, 3)}, ${formatEastLongitude(multi.requested_coordinate.longitude, 3)}`;
  if (multi.available_elements.length === 0) {
    return 'No valid V1 numeric elemental-abundance coverage is available at this coordinate. This does not mean the elements are absent.';
  }

  const validMap = new Map<string, string>();
  for (const item of multi.elements) {
    if (item.valid && item.value !== null && item.element) {
      validMap.set(item.element, formatReadableAbundanceValue(item.value));
    }
  }

  const hasCore4 = ['Al', 'Fe', 'Mg', 'Si'].every((el) => validMap.has(el));
  if (hasCore4 && multi.missing_elements.includes('Na') && multi.missing_elements.length === 1) {
    return `Numeric Al, Fe, Mg and Si values are available here at ${coord} (Al ${validMap.get('Al')} wt%, Fe ${validMap.get('Fe')} wt%, Mg ${validMap.get('Mg')} wt%, Si ${validMap.get('Si')} wt%), while the Na product has no valid coverage at this coordinate.`;
  }

  const parts = multi.elements
    .filter((item) => item.valid && item.value !== null && item.element)
    .map((item) => `${item.element} ${formatReadableAbundanceValue(item.value!)} wt%`);

  const joined =
    parts.length > 1
      ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`
      : (parts[0] ?? '');

  if (multi.all_elements_available) {
    return `At ${coord}, the V1 derived maps report ${joined}. These are derived map estimates from overlapping observation periods, not a complete 100% compositional analysis.`;
  }

  return `At ${coord}, the V1 derived maps report ${joined} (no valid coverage for ${multi.missing_elements.join(', ')}). These are derived map estimates across non-identical observation windows, not a complete 100% compositional analysis.`;
}

/**
 * Build CSV content for downloaded multi-element coordinate sample profiles (no raw rasters).
 */
export function buildMultiElementCsv(data: MultiElementSampleResponse): string {
  const header = [
    'latitude_deg',
    'longitude_deg',
    'element',
    'product_id',
    'version',
    'status',
    'value_wt_pct',
    'unit',
    'pixel_col',
    'pixel_row',
    'grid_id',
    'observation_start',
    'observation_end',
    'uncertainty_available',
    'quality_flags_available',
    'boundary_warning',
    'source_filename',
    'checksum_sha256',
    'disclaimer',
    'acknowledgement',
    'na_grid_epoch_warning',
    'cross_product_comparability_warning',
  ].join(',');

  const rows = data.elements.map((item: PixelSample) =>
    [
      data.requested_coordinate.latitude.toFixed(5),
      data.requested_coordinate.longitude.toFixed(5),
      item.element ?? '',
      item.product_id,
      item.version,
      item.status,
      item.valid && item.value !== null ? item.value.toFixed(5) : '',
      `"${item.unit}"`,
      item.pixel ? String(item.pixel.col) : '',
      item.pixel ? String(item.pixel.row) : '',
      item.grid_id,
      item.observation_start ?? '',
      item.observation_end ?? '',
      String(item.uncertainty_available),
      String(item.quality_flags_available),
      `"${(item.boundary_warning ?? '').replace(/"/g, '""')}"`,
      item.source_filename,
      item.checksum_sha256,
      ...[
        ABUNDANCE_EXPORT_DISCLAIMER,
        data.acknowledgement,
        data.na_grid_epoch_warning,
        data.cross_product_comparability_warning,
      ].map((text) => `"${text.replace(/"/g, '""')}"`),
    ].join(','),
  );

  return [header, ...rows].join('\n');
}

/**
 * Translate raw technical legend metadata into clear, non-specialist headings and explanations.
 */
export function describeLegendHuman(
  legend: MapLegend | null | undefined,
  layer: Pick<
    RasterLayerSummary,
    'element' | 'display_name' | 'map_kind' | 'numeric_values_available'
  >,
): HumanLegendDescription {
  const isRatio = legend ? legend.is_ratio : layer.map_kind === 'elemental_ratio';
  const isNumericAbundance =
    !isRatio &&
    (legend ? legend.numeric_values_available : Boolean(layer.numeric_values_available));

  if (isRatio) {
    const ratioName = layer.element ?? layer.display_name;
    return {
      heading: `${ratioName} X-ray intensity ratio scale`,
      supportingText:
        'Colours stretch measured line-intensity ratios visually (2nd–98th percentile). Select any covered pixel to read the exact unstretched numeric ratio.',
      scaleCaption: 'Measured line-intensity ratio (dimensionless)',
      isRatio: true,
      isNumericAbundance: false,
      showWhyNoExactNumber: false,
    };
  }

  const elemLower = getElementFullName(layer.element).toLowerCase();
  if (isNumericAbundance) {
    const sourceRangeText =
      legend && legend.valid_min !== null && legend.valid_max !== null
        ? ` Source observed range: ${legend.valid_min.toFixed(2)}–${legend.valid_max.toFixed(2)} wt%.`
        : '';
    return {
      heading: `${getElementFullName(layer.element)} abundance scale — Numeric V1 (wt%)`,
      supportingText: `Colours apply a 2nd–98th percentile visual stretch for contrast only (never normalized to 0–100). Selecting a location returns the exact unstretched Band-1 source wt% value.${sourceRangeText}`,
      scaleCaption: 'Derived elemental abundance (wt%) — 2nd–98th percentile display stretch',
      isRatio: false,
      isNumericAbundance: true,
      showWhyNoExactNumber: false,
    };
  }

  return {
    heading: `Official ${elemLower} map colour scale`,
    supportingText:
      'Colours reproduce the downloaded Chandrayaan-2 map. Exact weight percentages cannot be recovered from this file.',
    // Source metadata withholds a quantitative colorbar LUT, so ends are never labelled low/high wt%.
    scaleCaption: 'Source-product colour scale',
    isRatio: false,
    isNumericAbundance: false,
    showWhyNoExactNumber: true,
  };
}
