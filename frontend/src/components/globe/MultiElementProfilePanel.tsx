import { PlainLanguageSummary } from '../explorer/PlainLanguageSummary';
import { Download, Info } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { MultiElementSampleResponse } from '../../types/api';
import { Alert } from '../common/Alert';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { Card } from '../common/Card';
import { ErrorState } from '../common/ErrorState';
import { LoadingSkeleton } from '../common/LoadingSkeleton';
import { SectionHeader } from '../common/SectionHeader';
import {
  ABUNDANCE_EXPORT_DISCLAIMER,
  buildMultiElementCsv,
  buildMultiElementHumanSummary,
  formatReadableAbundanceValue,
} from './sampleInterpretation';

export interface MultiElementProfilePanelProps {
  data: MultiElementSampleResponse | undefined;
  isLoading: boolean;
  error: Error | null;
  onRetry: () => void;
  compact?: boolean;
}

const ELEMENT_COLORS: Record<string, string> = {
  Al: '#38bdf8',
  Fe: '#f59e0b',
  Mg: '#34d399',
  Na: '#a78bfa',
  Si: '#22d3ee',
};

function triggerTextDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function formatDateRange(start: string | null | undefined, end: string | null | undefined): string {
  const s = start ? start.slice(0, 10) : '—';
  const e = end ? end.slice(0, 10) : '—';
  return `${s} to ${e}`;
}

export function MultiElementProfilePanel({
  data,
  isLoading,
  error,
  onRetry,
  compact = false,
}: MultiElementProfilePanelProps) {
  if (isLoading) {
    return (
      <Card className="space-y-3">
        <SectionHeader
          title="Multi-Element V1 Abundance Profile"
          subtitle="Sampling Al, Fe, Mg, Na, and Si on each element’s native GeoTIFF grid"
        />
        <LoadingSkeleton rows={3} label="Loading five-element V1 composition profile" />
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="space-y-3">
        <SectionHeader
          title="Multi-Element V1 Abundance Profile"
          subtitle="Independent native-grid query (/api/v1/maps/sample-elements)"
        />
        <ErrorState error={error} onRetry={onRetry} />
      </Card>
    );
  }

  if (!data) {
    return null;
  }

  const summarySentence = buildMultiElementHumanSummary(data);
  const chartData = data.elements.map((item) => ({
    element: item.element ?? item.product_id,
    value: item.valid && item.value !== null ? Number(item.value.toFixed(4)) : null,
    available: item.valid && item.value !== null,
    status: item.status,
  }));

  const available = data.elements.filter(
    (item) => item.valid && item.value !== null && Number.isFinite(item.value),
  );
  const ranked = [...available].sort((a, b) => a.value! - b.value!);
  const lowest = ranked[0];
  const highest = ranked[ranked.length - 1];
  const comparison =
    !lowest || !highest
      ? 'No valid V1 estimates are available here; missing data is not zero.'
      : ranked.length === 1
        ? `${lowest.element ?? lowest.product_id} is the only available V1 estimate here.`
        : lowest.value === highest.value
          ? 'The available V1 estimates have equal source values.'
          : `Among the ${ranked.length} available V1 estimates, ${highest.element ?? highest.product_id} has the largest value and ${lowest.element ?? lowest.product_id} the smallest.`;
  const coordTag = `${data.requested_coordinate.latitude.toFixed(2)}_${data.requested_coordinate.longitude.toFixed(2)}`;

  return (
    <Card className={`space-y-4 ${compact ? '!border-0 !bg-transparent !p-0 !shadow-none' : ''}`}>
      <SectionHeader
        title="Multi-Element V1 Composition Profile (Al, Fe, Mg, Na, Si)"
        subtitle={
          compact
            ? undefined
            : 'Each element is queried on its own native affine transform without cross-grid resampling'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() =>
                triggerTextDownload(
                  `lunaspectra_v1_elements_${coordTag}.json`,
                  JSON.stringify({ ...data, disclaimer: ABUNDANCE_EXPORT_DISCLAIMER }, null, 2),
                  'application/json',
                )
              }
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export JSON
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() =>
                triggerTextDownload(
                  `lunaspectra_v1_elements_${coordTag}.csv`,
                  buildMultiElementCsv(data),
                  'text/csv;charset=utf-8',
                )
              }
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export CSV
            </Button>
          </div>
        }
      />

      {compact ? (
        <PlainLanguageSummary>{comparison}</PlainLanguageSummary>
      ) : (
        <p className="rounded-md border border-lunar-cyan/35 bg-lunar-cyan/10 px-3 py-2 text-xs">
          {summarySentence}
        </p>
      )}
      {compact && (
        <div className="grid grid-cols-2 gap-2" aria-label="Five-element estimates">
          {data.elements.map((item) => (
            <div key={item.product_id} className="rounded border border-lunar-border p-2">
              <h4 className="text-xs text-lunar-muted">{item.element ?? item.product_id}</h4>
              <p className="font-mono text-sm tabular-nums">
                {item.valid && item.value !== null ? `${item.value.toFixed(4)} wt%` : 'No data'}
              </p>
            </div>
          ))}
        </div>
      )}
      {/* Bar Chart (only positive available values have bars; unavailable stay empty) */}
      <div className="h-56 w-full rounded-md border border-lunar-border bg-lunar-panel/40 p-2">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 10, right: 16, left: 4, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
            <XAxis dataKey="element" tick={{ fill: '#cbd5e1', fontSize: 12 }} />
            <YAxis unit=" wt%" tick={{ fill: '#94a3b8', fontSize: 11 }} domain={[0, 'auto']} />
            <Tooltip
              contentStyle={{
                backgroundColor: '#0b1220',
                borderColor: '#334155',
                fontSize: '12px',
              }}
              formatter={(
                value: unknown,
                _name: unknown,
                props: { payload?: { available?: boolean } },
              ) => {
                if (!props?.payload?.available) {
                  return ['No coverage (nodata)', 'Reported'];
                }
                return [`${Number(value).toFixed(4)} wt%`, 'V1 derived estimate'];
              }}
            />
            <Bar dataKey="value" radius={[4, 4, 0, 0]}>
              {chartData.map((entry) => (
                <Cell
                  key={entry.element}
                  fill={entry.available ? (ELEMENT_COLORS[entry.element] ?? '#38bdf8') : '#334155'}
                  fillOpacity={entry.available ? 0.9 : 0.25}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <details className="scientific-explanation" open={!compact}>
        <summary>Composition scientific details</summary>
        <p>Each element is sampled on its own native affine grid without cross-grid resampling.</p>
        {/* Accessible Data Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-lunar-border text-[11px] uppercase text-lunar-subtle">
              <tr>
                <th className="py-2 pr-3">Element</th>
                <th className="py-2 pr-3">Reported Value</th>
                <th className="py-2 pr-3">Native Pixel (col, row)</th>
                <th className="py-2 pr-3">Observation Window</th>
                <th className="py-2">Notes &amp; Warnings</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-lunar-border/60">
              {data.elements.map((item) => {
                const hasVal = item.valid && item.value !== null;
                return (
                  <tr key={item.product_id}>
                    <td className="py-2 pr-3 font-semibold text-lunar-text">
                      {item.element ?? item.product_id}{' '}
                      <span className="font-normal text-lunar-muted">
                        ({item.version.toUpperCase()})
                      </span>
                    </td>
                    <td className="py-2 pr-3 font-mono text-lunar-text">
                      {hasVal && item.value !== null ? (
                        <span>
                          {formatReadableAbundanceValue(item.value)} wt%{' '}
                          <span className="text-[11px] text-lunar-subtle">
                            ({item.value.toFixed(4)})
                          </span>
                        </span>
                      ) : (
                        <Badge tone="cyan">No valid coverage</Badge>
                      )}
                    </td>
                    <td className="py-2 pr-3 font-mono text-[11px] text-lunar-muted">
                      {item.pixel ? `[${item.pixel.col}, ${item.pixel.row}]` : '—'}
                    </td>
                    <td className="py-2 pr-3 font-mono text-[11px] text-lunar-muted">
                      {formatDateRange(item.observation_start, item.observation_end)}
                    </td>
                    <td className="py-2 text-[11px] text-lunar-muted">
                      {item.boundary_warning ??
                        (hasVal
                          ? 'No per-pixel uncertainty / quality flags'
                          : 'Nodata (0.0) — not zero abundance')}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </details>
      {/* Mandatory Scientific Disclosures */}
      {compact && (
        <p className="text-xs text-lunar-muted">
          Separate derived maps; these five values are not a complete composition and are not
          normalized to 100%.
        </p>
      )}
      <details className="scientific-explanation" open={!compact}>
        <summary>How to read this</summary>
        <p>
          V1 (version 1) values are derived elemental abundance estimates in weight percent (wt%),
          not a complete mineral composition. Nodata means no valid measurement. Each element uses
          its own native grid.
        </p>
        <Alert tone="warning" title="Non-100% Mass Balance & Cross-Product Disclosures">
          <div className="space-y-1.5 text-[11px] leading-relaxed">
            <p>
              <strong>Why these five elements do not sum to 100%:</strong> Oxygen, calcium,
              titanium, and minor elements are not represented in this five-element V1 panel. Do not
              rescale these values to 100 wt% or infer mineralogy from them.
            </p>
            <p>{data.na_grid_epoch_warning}</p>
            <p className="flex items-start gap-1.5 text-lunar-muted">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{data.cross_product_comparability_warning}</span>
            </p>
          </div>
        </Alert>
      </details>
    </Card>
  );
}
