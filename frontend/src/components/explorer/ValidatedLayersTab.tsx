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
      title: 'Numeric elemental abundance — V1',
      samples:
        data?.samples.filter(
          (s) => s.map_kind === 'elemental_abundance' && s.numeric_values_available,
        ) ?? [],
    },
    {
      title: 'Latest visual products — V2',
      samples:
        data?.samples.filter(
          (s) => s.map_kind === 'elemental_abundance' && !s.numeric_values_available,
        ) ?? [],
    },
    {
      title: 'X-ray line-intensity ratios — L1.5',
      samples: data?.samples.filter((s) => s.map_kind === 'elemental_ratio') ?? [],
    },
  ];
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
          {groups.map((group) => (
            <section key={group.title} className="space-y-2">
              <h4 className="text-xs font-semibold text-lunar-cyan">{group.title}</h4>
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
                    <thead className="sticky top-0 bg-lunar-panel text-lunar-muted">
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
                                s.valid
                                  ? 'emerald'
                                  : s.status === 'display_only_rgba'
                                    ? 'amber'
                                    : 'cyan'
                              }
                            >
                              {s.status === 'display_only_rgba'
                                ? 'Coverage available'
                                : s.valid
                                  ? 'Valid measurement'
                                  : s.status.replaceAll('_', ' ')}
                            </Badge>
                          </td>
                          <td className="p-2 text-right font-mono tabular-nums">
                            {s.status === 'display_only_rgba'
                              ? 'Official colour only'
                              : s.valid && s.value !== null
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
                                    ? 'Dimensionless X-ray ratio'
                                    : 'Derived V1 abundance estimate'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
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
