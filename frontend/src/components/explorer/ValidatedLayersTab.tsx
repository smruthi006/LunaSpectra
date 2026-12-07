import type { SampleAllResponse } from '../../types/api';
import { Badge } from '../common/Badge';
import { LoadingSkeleton } from '../common/LoadingSkeleton';
import { ErrorState } from '../common/ErrorState';
import {
  formatReadableAbundanceValue,
  formatReadableRatioValue,
} from '../globe/sampleInterpretation';

export function ValidatedLayersTab({
  data,
  loading,
  error,
  retry,
}: {
  data?: SampleAllResponse;
  loading: boolean;
  error: Error | null;
  retry: () => void;
}) {
  const groups = [
    {
      title: 'Numeric abundance maps — V1',
      explanation: 'Derived weight percentages from numeric source pixels.',
      samples:
        data?.samples.filter(
          (s) => s.map_kind === 'elemental_abundance' && s.numeric_values_available,
        ) ?? [],
    },
    {
      title: 'Visual coverage maps — V2',
      explanation: 'Official colours show coverage, without exact abundance percentages.',
      samples:
        data?.samples.filter(
          (s) => s.map_kind === 'elemental_abundance' && !s.numeric_values_available,
        ) ?? [],
    },
    {
      title: 'X-ray ratios — L1.5',
      explanation: 'Dimensionless X-ray signal comparisons, not mass percentages.',
      samples: data?.samples.filter((s) => s.map_kind === 'elemental_ratio') ?? [],
    },
  ];
  const numericCount =
    data?.samples.filter((s) => s.valid && s.numeric_values_available && s.value !== null).length ??
    0;
  const visualCount =
    data?.samples.filter(
      (s) => s.valid && s.status === 'display_only_rgba' && !s.numeric_values_available,
    ).length ?? 0;
  const missingCount = (data?.samples.length ?? 0) - numericCount - visualCount;
  return (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold">
        All Validated PRADAN Layers at This Coordinate{data ? ` (${data.active_layer_count})` : ''}
      </h3>
      <p className="text-xs text-lunar-muted">
        Each product reports its own coverage and source meaning. Missing data is not zero; visual
        colours are not exact percentages.
      </p>
      {loading ? (
        <LoadingSkeleton rows={4} label="Checking all validated layers" />
      ) : error ? (
        <ErrorState error={error} onRetry={retry} />
      ) : data ? (
        <>
          <dl aria-label="Product availability summary" className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <dt>Validated products checked</dt>
              <dd className="font-mono text-xl">{data.samples.length}</dd>
            </div>
            <div>
              <dt>Numeric results</dt>
              <dd className="font-mono text-xl">{numericCount}</dd>
            </div>
            <div>
              <dt>Visual-coverage results</dt>
              <dd className="font-mono text-xl">{visualCount}</dd>
            </div>
            <div>
              <dt>Unavailable results</dt>
              <dd className="font-mono text-xl">{missingCount}</dd>
            </div>
          </dl>
          {groups.map((group) => (
            <details key={group.title} className="scientific-explanation">
              <summary>
                <span className="text-lunar-cyan">
                  {group.title} ({group.samples.length})
                </span>
                <span className="block font-normal text-lunar-muted">{group.explanation}</span>
              </summary>
              {group.samples.length === 0 ? (
                <p className="text-xs text-lunar-muted">No products in this group.</p>
              ) : (
                <div
                  className="overflow-x-auto"
                  tabIndex={0}
                  role="region"
                  aria-label={group.title}
                >
                  <table className="w-full text-left text-xs">
                    <caption className="sr-only">{group.title} at the selected coordinate</caption>
                    <thead className="bg-lunar-panel text-lunar-muted">
                      <tr>
                        <th className="p-2">Layer</th>
                        <th className="p-2">Availability</th>
                        <th className="p-2 text-right">Result</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-lunar-border">
                      {group.samples.map((s) => (
                        <tr key={s.product_id}>
                          <th scope="row" className="p-2 font-medium">
                            {s.element ?? s.product_id}
                            <span className="block text-lunar-muted">
                              {s.processing_level} {s.version.toUpperCase()}
                            </span>
                          </th>
                          <td className="p-2">
                            <Badge
                              tone={
                                s.status === 'display_only_rgba'
                                  ? 'amber'
                                  : s.valid
                                    ? 'emerald'
                                    : 'cyan'
                              }
                            >
                              {s.status === 'display_only_rgba'
                                ? 'Visual coverage only'
                                : s.valid
                                  ? 'Numeric value available'
                                  : 'No data at this location'}
                            </Badge>
                          </td>
                          <td className="p-2 text-right font-mono tabular-nums">
                            {s.status === 'display_only_rgba'
                              ? 'Official colour only'
                              : s.numeric_values_available && s.valid && s.value !== null
                                ? s.map_kind === 'elemental_abundance'
                                  ? `${formatReadableAbundanceValue(s.value)} wt%`
                                  : formatReadableRatioValue(s.value)
                                : 'Unavailable'}
                            <span className="block font-sans text-lunar-muted">
                              {s.status === 'display_only_rgba'
                                ? 'Exact percentage unavailable'
                                : !s.valid || s.value === null
                                  ? 'Missing data is not zero'
                                  : s.map_kind === 'elemental_ratio'
                                    ? 'Dimensionless ratio'
                                    : 'Derived V1 abundance estimate'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </details>
          ))}
        </>
      ) : (
        <p className="text-xs text-lunar-muted">Select a location to check the validated layers.</p>
      )}
      <details className="scientific-explanation">
        <summary>How to read layer results</summary>
        <p>
          V1 (version 1) L2 (Level 2) numeric abundances are genuine source weight percentages
          (wt%). V2 (version 2) RGBA (red, green, blue, alpha) products provide official visual
          coverage only. L1.5 (Level 1.5) ratios compare X-ray line intensities; they are
          dimensionless and are not abundance ratios. Nodata means a missing measurement.
        </p>
        {data?.notes.map((note) => (
          <p key={note}>{note}</p>
        ))}
      </details>
    </div>
  );
}
