import type { SelectedLocationInterpretationProps } from '../globe/SelectedLocationInterpretation';
import { SelectedLocationInterpretation } from '../globe/SelectedLocationInterpretation';
import { getElementFullName, interpretPixelSample } from '../globe/sampleInterpretation';
import { AnalysisDisclosure } from '../analysis/AnalysisShared';
import { Badge } from '../common/Badge';
import { PlainLanguageSummary } from './PlainLanguageSummary';

export function SelectedLocationOverview(props: SelectedLocationInterpretationProps) {
  const { sample, layer } = props;
  const result = interpretPixelSample(sample, layer);
  const numeric = result.kind === 'abundance_valid';
  const ratio = result.kind === 'ratio_valid';
  const visual = result.kind === 'l2_covered';
  const elementName = getElementFullName(sample.element).toLowerCase();
  const summary = numeric
    ? `This location has a valid ${elementName} estimate in the V1 map. Weight percent (wt%) means parts per hundred by mass in this derived estimate.`
    : ratio
      ? `This number compares the ${sample.element ?? 'selected'} X-ray line intensities at this location. ${result.comparisonNote ?? 'It is a dimensionless signal ratio.'}`
      : visual
        ? `The official ${elementName} colour is available here. This visual-only map does not provide an exact abundance percentage.`
        : 'No valid measurement is available at this coordinate. Missing data does not mean zero or that an element is absent.';
  return (
    <div className="space-y-4">
      <section aria-label="Primary coordinate result" className="coordinate-result">
        <h3 className="text-sm font-semibold">{result.heading}</h3>
        <p className="mt-3 font-mono text-3xl font-semibold tabular-nums text-lunar-text">
          {numeric
            ? `${result.formattedAbundanceValue} wt%`
            : ratio
              ? result.formattedRatioValue
              : visual
                ? 'Visual coverage only'
                : 'No data'}
        </p>
        <p className="mt-2 text-xs text-lunar-muted">
          {numeric
            ? 'Valid derived abundance estimate'
            : ratio
              ? 'Dimensionless X-ray ratio'
              : visual
                ? 'Exact percentage unavailable'
                : 'No valid measurement in this product'}
        </p>
      </section>
      <PlainLanguageSummary>{summary}</PlainLanguageSummary>
      <p className="text-xs leading-relaxed text-lunar-muted">
        {numeric
          ? 'Derived orbital estimate. It does not identify pure metal, a mineral or a resource.'
          : ratio
            ? 'This signal ratio is not an abundance percentage or mineral identification.'
            : visual
              ? 'Do not infer an exact numeric abundance from the colour.'
              : 'A coverage gap does not establish the absence of an element.'}
      </p>
      <div className="flex flex-wrap gap-2">
        <Badge tone="cyan">
          {sample.processing_level} · {sample.version.toUpperCase()}
        </Badge>
        <span className="text-xs text-lunar-muted">ISRO / ISSDC PRADAN</span>
      </div>
      <AnalysisDisclosure title="Scientific details">
        <SelectedLocationInterpretation {...props} detailsOnly />
      </AnalysisDisclosure>
    </div>
  );
}
