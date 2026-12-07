import { ScientificGlossary } from './ScientificGlossary';
import { useId, useRef, type ReactNode } from 'react';
import { MapPin, Minus, Maximize2, Minimize2, FileText, X } from 'lucide-react';
import type { LunarCoordinate } from '../globe/globeCoordinates';
import { formatEastLongitude, formatLunarLatitude } from '../globe/globeCoordinates';
import type { PixelSample, RasterLayerSummary } from '../../types/api';
import type { InsightsTab } from '../globe/useExplorerUrlState';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import './workspace.css';

export type InsightsMode = 'normal' | 'minimized' | 'expanded';
const tabs = [
  ['overview', 'Overview'],
  ['composition', 'Composition'],
  ['layers', 'All Layers'],
  ['analysis', 'Analysis'],
] as const;

export function CoordinateInsightsPanel({
  coordinate,
  layer,
  sample,
  loading,
  failed,
  tab,
  mode,
  onTab,
  onMode,
  onClear,
  onReport,
  children,
}: {
  coordinate: LunarCoordinate | null;
  layer: RasterLayerSummary;
  sample?: PixelSample;
  loading: boolean;
  failed: boolean;
  tab: InsightsTab;
  mode: InsightsMode;
  onTab: (tab: InsightsTab) => void;
  onMode: (mode: InsightsMode) => void;
  onClear: () => void;
  onReport: () => void;
  children: Record<InsightsTab, ReactNode>;
}) {
  const id = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const openRef = useRef<HTMLButtonElement>(null);
  const minimizeRef = useRef<HTMLButtonElement>(null);
  const coords = coordinate
    ? `${formatLunarLatitude(coordinate.latitude, 4)}, ${formatEastLongitude(coordinate.longitude, 4)}`
    : 'No location selected';
  const status = !coordinate
    ? 'Awaiting selection'
    : loading
      ? 'Checking availability…'
      : failed
        ? 'Request failed — retry in Overview'
        : sample?.status === 'display_only_rgba'
          ? 'Official colour available · visual only'
          : sample?.valid
            ? 'Valid source data available'
            : sample
              ? 'No valid measurement · missing is not zero'
              : 'Availability pending';
  return (
    <section aria-label="Coordinate Insights" className="coordinate-insights" data-mode={mode}>
      <div hidden={mode !== 'minimized'} className="space-y-3 p-4">
        <h2 className="font-semibold">Coordinate Insights</h2>
        <p className="text-xs font-mono text-lunar-cyan">{coords}</p>
        <p className="text-xs text-lunar-muted">{status}</p>
        <button
          type="button"
          className="insights-action"
          ref={openRef}
          onClick={() => {
            onMode('normal');
            requestAnimationFrame(() => minimizeRef.current?.focus());
          }}
        >
          Open insights
        </button>
      </div>
      <div hidden={mode === 'minimized'} className="insights-frame">
        <header className="insights-header">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold">Coordinate Insights</h2>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="insights-icon-action"
                aria-label="Minimize insights"
                title="Minimize insights"
                ref={minimizeRef}
                onClick={() => {
                  onMode('minimized');
                  requestAnimationFrame(() => openRef.current?.focus());
                }}
              >
                <Minus className="h-4 w-4" aria-hidden="true" />
              </button>
              <Button
                size="sm"
                variant="ghost"
                className="insights-icon-action"
                aria-label={mode === 'expanded' ? 'Normal panel' : 'Expand insights'}
                title={mode === 'expanded' ? 'Normal panel' : 'Expand insights'}
                aria-pressed={mode === 'expanded'}
                onClick={() => onMode(mode === 'expanded' ? 'normal' : 'expanded')}
              >
                {mode === 'expanded' ? (
                  <Minimize2 className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Maximize2 className="h-4 w-4" aria-hidden="true" />
                )}
              </Button>
            </div>
          </div>
          <p className="font-mono text-sm text-lunar-cyan">{coords}</p>
          <p className="text-xs text-lunar-muted" aria-live="polite">
            {status}
          </p>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="min-w-0 truncate" title={layer.display_name}>
              {layer.display_name}
            </span>
            <Badge tone="cyan">
              {layer.processing_level} · {layer.version.toUpperCase()}
            </Badge>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              aria-label="Generate Location Report"
              disabled={!coordinate}
              title={
                !coordinate ? 'Select a lunar location before generating a report.' : undefined
              }
              onClick={onReport}
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              Report
            </Button>
            <Button
              size="sm"
              variant="ghost"
              aria-label="Clear selection"
              disabled={!coordinate}
              onClick={onClear}
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Clear
            </Button>
          </div>
          {!coordinate && (
            <p className="text-xs text-lunar-muted">
              Select a lunar location before generating a report.
            </p>
          )}
        </header>
        <div role="tablist" aria-label="Coordinate insights views" className="insights-tabs">
          {tabs.map(([value, label], index) => (
            <button
              key={value}
              ref={(el) => {
                refs.current[index] = el;
              }}
              type="button"
              role="tab"
              id={`${id}-tab-${value}`}
              aria-controls={`${id}-panel-${value}`}
              aria-selected={tab === value}
              tabIndex={tab === value ? 0 : -1}
              onClick={() => onTab(value)}
              onKeyDown={(event) => {
                let next = index;
                if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
                else if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
                else if (event.key === 'Home') next = 0;
                else if (event.key === 'End') next = tabs.length - 1;
                else return;
                event.preventDefault();
                onTab(tabs[next]![0]);
                refs.current[next]?.focus();
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="insights-scroll" role="region" aria-label="Insights tab content">
          {tabs.map(([value]) => (
            <div
              key={value}
              role="tabpanel"
              id={`${id}-panel-${value}`}
              aria-labelledby={`${id}-tab-${value}`}
              hidden={tab !== value}
              tabIndex={0}
              className="insights-content"
            >
              {!coordinate && (
                <div className="space-y-3 p-6 text-center">
                  <MapPin className="mx-auto h-9 w-9 text-lunar-cyan" aria-hidden="true" />
                  <h3 className="text-base font-semibold">Select a lunar location</h3>
                  <p className="text-sm text-lunar-muted">
                    See composition, product availability and exploratory analysis for one lunar
                    location.
                  </p>
                  <ol className="space-y-2 text-left text-sm text-lunar-muted">
                    <li>1. Click the globe or map, or use Coordinates &amp; camera.</li>
                    <li>2. Review the result here.</li>
                  </ol>
                </div>
              )}
              <div hidden={!coordinate && value !== 'analysis'}>{children[value]}</div>
              <ScientificGlossary />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
