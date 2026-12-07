import { AnalysisDisclosure } from '../analysis/AnalysisShared';

const terms = [
  [
    'wt%',
    'Weight percent: parts out of 100 by mass in the derived map estimate; not a percentage of pure metal.',
  ],
  [
    'V1 / V2',
    'Product versions 1 and 2. The validated V1 abundance maps contain numbers; V2 maps contain official display colours.',
  ],
  [
    'L1.5 / L2',
    'Processing levels 1.5 and 2. Here, L1.5 products contain X-ray line-intensity ratios and L2 products contain derived elemental estimates or their visual representations.',
  ],
  [
    'Numeric map',
    'A map whose source pixels provide measured or derived numerical values with stated units.',
  ],
  [
    'Visual-only map',
    'A map of colours and transparency (RGBA), without the numeric abundance values or a verified conversion from colour to abundance.',
  ],
  [
    'Ratio',
    'One X-ray line intensity divided by another. It has no unit and is not a mass or elemental-abundance ratio.',
  ],
  [
    'Nodata',
    'No valid measurement in this product at this coordinate. Missing data does not mean zero.',
  ],
  [
    'Cluster',
    'A mathematical group of similar derived elemental patterns, not a verified rock type or geological unit.',
  ],
  [
    'Anomaly',
    'An unusual pattern relative to this dataset and model threshold, not proof of a discovery or scientific importance.',
  ],
  [
    'Percentile',
    'A position in a ranked dataset. An anomaly percentile is a relative score ranking, not a probability that a discovery is real.',
  ],
  [
    'Orbital estimate',
    'A value derived from spacecraft observations and processing, rather than a laboratory or on-site measurement.',
  ],
  [
    'PCA',
    'Principal component analysis: a mathematical summary of variation across several features, not a geological classification.',
  ],
];

export function ScientificGlossary() {
  return (
    <AnalysisDisclosure title="Glossary">
      <dl className="space-y-3">
        {terms.map(([term, definition]) => (
          <div key={term}>
            <dt className="font-semibold text-lunar-cyan">{term}</dt>
            <dd className="mt-1 text-lunar-muted">{definition}</dd>
          </div>
        ))}
      </dl>
    </AnalysisDisclosure>
  );
}
