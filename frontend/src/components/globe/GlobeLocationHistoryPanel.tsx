import { History, Trash2 } from 'lucide-react';
import { Button } from '../common/Button';
import { Card } from '../common/Card';
import { SectionHeader } from '../common/SectionHeader';
import { Badge } from '../common/Badge';
import { formatEastLongitude, formatLunarLatitude } from './globeCoordinates';
import type { LocationHistoryEntry } from './GlobeLocationHistory';

export interface GlobeLocationHistoryPanelProps {
  entries: LocationHistoryEntry[];
  onSelectEntry: (entry: LocationHistoryEntry) => void;
  onClearHistory: () => void;
}

function statusTone(status: LocationHistoryEntry['status']): 'emerald' | 'amber' | 'cyan' {
  if (status === 'valid') return 'emerald';
  if (status === 'display_only_rgba') return 'amber';
  return 'cyan';
}

export function GlobeLocationHistoryPanel({
  entries,
  onSelectEntry,
  onClearHistory,
}: GlobeLocationHistoryPanelProps) {
  return (
    <Card className="space-y-3">
      <SectionHeader
        title="Recent Locations"
        subtitle="Up to 5 session inspections (newest first)"
        actions={
          <div className="flex items-center gap-2">
            {entries.length > 0 ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onClearHistory}
                aria-label="Clear history"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Clear history
              </Button>
            ) : null}
            <History className="h-4 w-4 text-lunar-subtle" aria-hidden="true" />
          </div>
        }
      />

      {entries.length === 0 ? (
        <p className="text-xs text-lunar-muted">
          No inspected points yet this session. Click a globe coordinate or use Fly-to to record up
          to 5 recent samples.
        </p>
      ) : (
        <ul className="space-y-2" aria-label="Recent inspected lunar locations">
          {entries.map((entry) => (
            <li key={entry.id}>
              <button
                type="button"
                onClick={() => onSelectEntry(entry)}
                className="w-full rounded-md border border-lunar-border bg-lunar-panel/50 p-2.5 text-left transition hover:border-lunar-accent/70 hover:bg-lunar-panel"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-lunar-text">
                    {entry.elementOrRatio}{' '}
                    <span className="font-normal text-lunar-muted">({entry.processingLevel})</span>
                  </span>
                  <Badge tone={statusTone(entry.status)}>
                    {entry.status === 'valid'
                      ? entry.mapKind === 'elemental_abundance'
                        ? `Reported ${entry.numericValue !== null ? `${entry.numericValue.toFixed(2)} wt%` : 'wt%'}`
                        : 'Measured X-ray ratio'
                      : entry.status === 'display_only_rgba'
                        ? 'Map coverage · % unavailable'
                        : 'No map coverage'}
                  </Badge>
                </div>
                <div className="mt-1 space-y-1 text-[11px]">
                  <span className="block font-mono text-lunar-cyan">
                    {formatLunarLatitude(entry.latitude, 3)},{' '}
                    {formatEastLongitude(entry.longitude, 3)}
                  </span>
                  <p className="text-lunar-muted">{entry.statusSummary}</p>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
