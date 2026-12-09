import { type FormEvent, useEffect, useState } from 'react';
import { Compass, Grid, Navigation, RotateCcw, X } from 'lucide-react';
import { Button } from '../common/Button';
import {
  CAMERA_PRESETS,
  type CameraPresetId,
  type LunarCoordinate,
  parseCoordinateInputs,
} from './globeCoordinates';

export interface GlobeSearchControlsProps {
  viewMode: '3d' | '2d';
  selectedCoord: LunarCoordinate | null;
  activePreset: CameraPresetId;
  showGrid: boolean;
  onFlyTo: (coord: LunarCoordinate) => void;
  onSelectPreset: (presetId: Exclude<CameraPresetId, 'custom'>) => void;
  onResetView: () => void;
  onToggleGrid: (visible: boolean) => void;
  onClearSelection: () => void;
}

export function GlobeSearchControls({
  viewMode,
  selectedCoord,
  activePreset,
  showGrid,
  onFlyTo,
  onSelectPreset,
  onResetView,
  onToggleGrid,
  onClearSelection,
}: GlobeSearchControlsProps) {
  const [latInput, setLatInput] = useState(selectedCoord ? String(selectedCoord.latitude) : '0');
  const [lonInput, setLonInput] = useState(selectedCoord ? String(selectedCoord.longitude) : '0');
  const [latError, setLatError] = useState<string | null>(null);
  const [lonError, setLonError] = useState<string | null>(null);
  const [formNotice, setFormNotice] = useState<string | null>(null);

  useEffect(() => {
    if (selectedCoord) {
      setLatInput(String(selectedCoord.latitude));
      setLonInput(String(selectedCoord.longitude));
      setLatError(null);
      setLonError(null);
    }
  }, [selectedCoord]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = parseCoordinateInputs(latInput, lonInput);
    if (!parsed.ok) {
      setLatError(parsed.latError ?? null);
      setLonError(parsed.lonError ?? null);
      setFormNotice(null);
      return;
    }

    setLatError(null);
    setLonError(null);
    setFormNotice(parsed.normalizedNotice);
    setLatInput(String(parsed.coord.latitude));
    setLonInput(String(parsed.coord.longitude));
    onFlyTo(parsed.coord);
  }

  return (
    <div className="space-y-3">
      {/* Coordinate search and fly-to */}
      <form onSubmit={handleSubmit} noValidate className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-medium text-lunar-text">
            Coordinate Search &amp; Fly-To (Planetocentric)
          </p>
          {selectedCoord ? (
            <button
              type="button"
              onClick={() => {
                setFormNotice(null);
                onClearSelection();
              }}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-lunar-muted hover:bg-lunar-panel hover:text-lunar-text"
              aria-label="Clear selected point"
            >
              <X className="h-3 w-3" aria-hidden="true" />
              Clear
            </button>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="sample-lat" className="block text-[11px] text-lunar-muted">
              Latitude (-90°..90°)
            </label>
            <input
              id="sample-lat"
              type="text"
              inputMode="decimal"
              value={latInput}
              onChange={(e) => setLatInput(e.target.value)}
              aria-invalid={Boolean(latError)}
              aria-describedby={latError ? 'sample-lat-error' : undefined}
              placeholder="e.g. 10.25"
              className="mt-1 w-full rounded border border-lunar-border bg-lunar-panel px-2 py-1 text-xs font-mono text-lunar-text"
            />
            {latError ? (
              <p id="sample-lat-error" role="alert" className="mt-1 text-[11px] text-red-300">
                {latError}
              </p>
            ) : null}
          </div>

          <div>
            <label htmlFor="sample-lon" className="block text-[11px] text-lunar-muted">
              Longitude (East-pos °)
            </label>
            <input
              id="sample-lon"
              type="text"
              inputMode="decimal"
              value={lonInput}
              onChange={(e) => setLonInput(e.target.value)}
              aria-invalid={Boolean(lonError)}
              aria-describedby={lonError ? 'sample-lon-error' : undefined}
              placeholder="e.g. 20 or 270"
              className="mt-1 w-full rounded border border-lunar-border bg-lunar-panel px-2 py-1 text-xs font-mono text-lunar-text"
            />
            {lonError ? (
              <p id="sample-lon-error" role="alert" className="mt-1 text-[11px] text-red-300">
                {lonError}
              </p>
            ) : null}
          </div>
        </div>

        {formNotice ? (
          <p role="status" className="text-[11px] text-lunar-cyan">
            {formNotice}
          </p>
        ) : null}

        <Button type="submit" size="sm" className="w-full justify-center">
          <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
          {viewMode === '3d' ? 'Fly to & Sample Coordinate' : 'Jump & Sample Coordinate'}
        </Button>
      </form>

      {/* Camera presets + Reset */}
      {viewMode === '3d' ? (
        <div className="space-y-2 border-t border-lunar-border pt-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-lunar-text">
              <Compass className="h-3.5 w-3.5 text-lunar-accent" aria-hidden="true" />
              Camera Presets
            </span>
            <span className="font-mono text-[10px] uppercase text-lunar-subtle">
              {activePreset}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Camera presets">
            {CAMERA_PRESETS.map((preset) => {
              const active = activePreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectPreset(preset.id)}
                  aria-pressed={active}
                  title={preset.description}
                  className={`rounded border px-2.5 py-1.5 text-xs font-medium transition ${
                    active
                      ? 'border-lunar-accent bg-lunar-accent/15 text-lunar-text'
                      : 'border-lunar-border bg-lunar-panel/60 text-lunar-muted hover:border-lunar-subtle hover:text-lunar-text'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2 border-t border-lunar-border pt-3">
        {viewMode === '3d' ? (
          <button
            type="button"
            aria-pressed={showGrid}
            onClick={() => onToggleGrid(!showGrid)}
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded border px-2.5 py-1.5 text-xs font-medium transition ${
              showGrid
                ? 'border-lunar-cyan/70 bg-lunar-cyan/15 text-lunar-text'
                : 'border-lunar-border bg-lunar-panel/60 text-lunar-muted hover:text-lunar-text'
            }`}
          >
            <Grid className="h-3.5 w-3.5" aria-hidden="true" />
            {showGrid ? 'Graticule: On' : 'Graticule: Off'}
          </button>
        ) : null}

        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={onResetView}
          className="flex-1 justify-center"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          {viewMode === '3d' ? 'Reset' : 'Reset 2D View'}
        </Button>
      </div>
    </div>
  );
}
