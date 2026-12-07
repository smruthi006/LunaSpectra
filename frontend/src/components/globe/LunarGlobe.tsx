import { Canvas } from '@react-three/fiber';
import { Maximize2, Minimize2, Map, X, Grid, RotateCcw } from 'lucide-react';
import { type MutableRefObject, useEffect, useRef, useState } from 'react';
import type { MapLegend, PixelSample, RasterLayerSummary } from '../../types/api';
import { Button } from '../common/Button';
import type { CameraFlyTarget } from './GlobeCameraController';
import { GlobeErrorBoundary } from './GlobeErrorBoundary';
import { GlobeLoadingState } from './GlobeLoadingState';
import {
  DEFAULT_CAMERA_POSITION,
  detectWebGLSupport,
  formatEastLongitude,
  formatLunarLatitude,
  type LunarCoordinate,
  VISUALIZATION_MODE_OPTIONS,
  type VisualizationMode,
} from './globeCoordinates';
import { useLunarBaseTexture, usePradanOverlayTexture } from './globeTextures';
import { LunarGlobeScene } from './LunarGlobeScene';
import { describeLegendHuman } from './sampleInterpretation';
import { SelectedLocationInterpretation } from './SelectedLocationInterpretation';
import { useFullscreen } from './useFullscreen';

export interface LunarGlobeProps {
  layer: RasterLayerSummary;
  layers: RasterLayerSummary[];
  imageUrl: string;
  overlayLabel?: string;
  opacity: number;
  visualMode: VisualizationMode;
  showGrid: boolean;
  hoverCoord: LunarCoordinate | null;
  selectedCoord: LunarCoordinate | null;
  sample: PixelSample | null | undefined;
  sampleLoading: boolean;
  legend: MapLegend | null | undefined;
  resetCounter: number;
  flyTarget: CameraFlyTarget | null;
  captureCanvasRef?: MutableRefObject<(() => HTMLCanvasElement) | null>;
  onSelectCoord: (coord: LunarCoordinate) => void;
  onHoverCoord: (coord: LunarCoordinate | null) => void;
  onClearSelection: () => void;
  onSelectLayer: (layerId: string) => void;
  onChangeOpacity: (opacity: number) => void;
  onChangeVisualMode: (mode: VisualizationMode) => void;
  onToggleGrid: (visible: boolean) => void;
  onResetView: () => void;
  onSwitchTo2D: () => void;
  onGenerateReport?: () => void;
}

export function LunarGlobe({
  layer,
  layers,
  imageUrl,
  overlayLabel,
  opacity,
  visualMode,
  showGrid,
  hoverCoord,
  selectedCoord,
  sample,
  sampleLoading,
  legend,
  resetCounter,
  flyTarget,
  captureCanvasRef,
  onSelectCoord,
  onHoverCoord,
  onClearSelection,
  onSelectLayer,
  onChangeOpacity,
  onChangeVisualMode,
  onToggleGrid,
  onResetView,
  onSwitchTo2D,
  onGenerateReport,
}: LunarGlobeProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [webglSupported, setWebglSupported] = useState<boolean>(() => detectWebGLSupport());
  const [showCompactLabels, setShowCompactLabels] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 640 : true,
  );

  const shouldLoadOverlay = visualMode !== 'surface';
  const baseTex = useLunarBaseTexture();
  const overlayTex = usePradanOverlayTexture(shouldLoadOverlay ? imageUrl : undefined);
  const fullscreen = useFullscreen(containerRef);

  useEffect(() => {
    setWebglSupported(detectWebGLSupport());
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => setShowCompactLabels(window.innerWidth >= 640);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  if (!webglSupported) {
    return (
      <div
        className="flex h-[520px] flex-col items-center justify-center gap-4 rounded-lg border border-lunar-border bg-lunar-bg p-6 text-center"
        role="region"
        aria-label="Interactive 3D lunar globe fallback"
      >
        <div className="max-w-md space-y-2">
          <h3 className="text-sm font-semibold text-lunar-text">
            WebGL Context Unavailable in This Browser
          </h3>
          <p className="text-xs text-lunar-muted">
            Your browser or graphics environment could not initialize 3D WebGL rendering. The PRADAN
            CLASS layers and coordinate sampling remain fully available in the 2D Map view.
          </p>
        </div>
        <Button type="button" size="sm" onClick={onSwitchTo2D}>
          <Map className="h-3.5 w-3.5" aria-hidden="true" />
          Switch to Accessible 2D Map
        </Button>
      </div>
    );
  }

  return (
    <GlobeErrorBoundary onFallbackTo2D={onSwitchTo2D}>
      <div
        ref={containerRef}
        className={
          fullscreen.isCssFallback
            ? 'fixed inset-0 z-50 h-screen w-screen overflow-hidden bg-[#050812]'
            : 'relative h-[460px] w-full overflow-hidden rounded-lg border border-lunar-border bg-[#050812] sm:h-[540px]'
        }
        role="region"
        aria-label={`Interactive 3D lunar globe displaying ${layer.display_name}`}
      >
        <GlobeLoadingState
          baseLoading={baseTex.isLoading}
          overlayLoading={shouldLoadOverlay && overlayTex.isLoading}
          baseError={baseTex.error}
          overlayError={shouldLoadOverlay ? overlayTex.error : null}
          overlayLabel={overlayLabel}
          onRetryOverlay={overlayTex.retry}
          onFallbackTo2D={onSwitchTo2D}
        />

        <Canvas
          camera={{
            position: [
              DEFAULT_CAMERA_POSITION[0],
              DEFAULT_CAMERA_POSITION[1],
              DEFAULT_CAMERA_POSITION[2],
            ],
            fov: 40,
            near: 0.1,
            far: 50,
          }}
          dpr={[1, 2]}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
        >
          <LunarGlobeScene
            baseTexture={baseTex.texture}
            overlayTexture={overlayTex.texture}
            bounds={layer.bounds}
            opacity={opacity}
            visualMode={visualMode}
            showGrid={showGrid}
            showGridLabels={showCompactLabels}
            selectedCoord={selectedCoord}
            resetCounter={resetCounter}
            flyTarget={flyTarget}
            captureCanvasRef={captureCanvasRef}
            onSelectCoord={onSelectCoord}
            onHoverCoord={onHoverCoord}
          />
        </Canvas>

        {/* Top-left coordinate HUD & mode indicator */}
        <div className="pointer-events-none absolute left-3 top-3 z-10 flex flex-col gap-1.5">
          {hoverCoord ? (
            <div
              className="rounded border border-lunar-cyan/50 bg-lunar-bg/90 px-2.5 py-1 font-mono text-[11px] text-lunar-cyan backdrop-blur"
              aria-live="off"
            >
              Hover: {formatLunarLatitude(hoverCoord.latitude, 3)},{' '}
              {formatEastLongitude(hoverCoord.longitude, 3)}
            </div>
          ) : null}

          {visualMode === 'coverage' ? (
            <div className="max-w-xs rounded border border-cyan-400/50 bg-lunar-bg/90 px-2.5 py-1 text-[11px] text-cyan-200 backdrop-blur">
              Coverage mask shows spatial data availability from alpha/nodata only — not elemental
              concentration.
            </div>
          ) : visualMode === 'surface' ? (
            <div className="max-w-xs rounded border border-lunar-border bg-lunar-bg/90 px-2.5 py-1 text-[11px] text-lunar-muted backdrop-blur">
              Lunar surface reference mode (NASA LROC texture only; no overlay displayed).
            </div>
          ) : null}
        </div>

        {/* Top-right controls: selected pill + fullscreen button */}
        <div className="absolute right-3 top-3 z-20 flex flex-wrap items-center justify-end gap-2">
          {selectedCoord ? (
            <div className="flex items-center gap-2 rounded-md border border-lunar-border bg-lunar-bg/90 px-2.5 py-1 text-xs text-lunar-text backdrop-blur">
              <span className="font-mono text-lunar-amber">
                Selected: {formatLunarLatitude(selectedCoord.latitude, 2)},{' '}
                {formatEastLongitude(selectedCoord.longitude, 2)}
              </span>
              <button
                type="button"
                onClick={onClearSelection}
                className="rounded p-0.5 text-lunar-muted transition hover:bg-lunar-panel hover:text-lunar-text"
                aria-label="Clear selected lunar coordinate"
                title="Clear selection"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : null}

          <button
            type="button"
            onClick={() => void fullscreen.toggleFullscreen()}
            aria-label={fullscreen.isFullscreen ? 'Exit full screen' : 'Full screen'}
            className="inline-flex items-center gap-1.5 rounded-md border border-lunar-border bg-lunar-bg/90 px-2.5 py-1.5 text-xs font-medium text-lunar-text backdrop-blur transition hover:border-lunar-accent hover:bg-lunar-panel"
          >
            {fullscreen.isFullscreen ? (
              <>
                <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Exit full screen</span>
              </>
            ) : (
              <>
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Full screen</span>
              </>
            )}
          </button>
        </div>

        {/* Floating Fullscreen Explorer HUD Panel (only shown when fullscreen is active) */}
        {fullscreen.isFullscreen ? (
          <aside
            className="absolute right-3 top-14 z-30 max-h-[calc(100%-6.5rem)] w-80 space-y-3 overflow-y-auto rounded-lg border border-lunar-border bg-lunar-bg/95 p-3.5 text-xs shadow-2xl backdrop-blur"
            aria-label="Full-screen explorer controls"
          >
            <div className="flex items-center justify-between gap-2 border-b border-lunar-border pb-2">
              <span className="font-semibold text-lunar-text">Full-Screen Controls</span>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => void fullscreen.exitFullscreen()}
              >
                Exit full screen
              </Button>
            </div>

            <div className="space-y-1">
              <label htmlFor="fs-layer-select" className="block text-[11px] text-lunar-muted">
                PRADAN Layer
              </label>
              <select
                id="fs-layer-select"
                value={layer.product_id}
                onChange={(e) => onSelectLayer(e.target.value)}
                className="w-full rounded border border-lunar-border bg-lunar-panel px-2 py-1.5 text-xs text-lunar-text"
              >
                {layers.map((item) => (
                  <option key={item.product_id} value={item.product_id}>
                    {item.display_name} ({item.processing_level})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <p className="text-[11px] text-lunar-muted">Visualization Mode</p>
              <div className="grid grid-cols-3 gap-1">
                {VISUALIZATION_MODE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={visualMode === opt.id}
                    onClick={() => onChangeVisualMode(opt.id)}
                    className={`rounded border px-1.5 py-1 text-[11px] font-medium transition ${
                      visualMode === opt.id
                        ? 'border-lunar-accent bg-lunar-accent/20 text-lunar-text'
                        : 'border-lunar-border bg-lunar-panel/60 text-lunar-muted'
                    }`}
                  >
                    {opt.label.replace(' overlay', '').replace(' mask', '').replace('Lunar ', '')}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label htmlFor="fs-opacity" className="text-[11px] text-lunar-muted">
                  Opacity
                </label>
                <span className="font-mono text-lunar-text">{Math.round(opacity * 100)}%</span>
              </div>
              <input
                id="fs-opacity"
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={opacity}
                onChange={(e) => onChangeOpacity(Number(e.target.value))}
                className="w-full accent-lunar-accent"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                aria-pressed={showGrid}
                onClick={() => onToggleGrid(!showGrid)}
                className="inline-flex flex-1 items-center justify-center gap-1 rounded border border-lunar-border bg-lunar-panel px-2 py-1.5 text-[11px] text-lunar-text"
              >
                <Grid className="h-3 w-3" aria-hidden="true" />
                {showGrid ? 'Grid: On' : 'Grid: Off'}
              </button>
              <button
                type="button"
                onClick={onResetView}
                className="inline-flex flex-1 items-center justify-center gap-1 rounded border border-lunar-border bg-lunar-panel px-2 py-1.5 text-[11px] text-lunar-text"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Reset View
              </button>
            </div>

            {/* Compact Legend */}
            {onGenerateReport && (
              <Button
                size="sm"
                disabled={!selectedCoord}
                title={
                  !selectedCoord ? 'Select a lunar location before generating a report.' : undefined
                }
                onClick={onGenerateReport}
              >
                Generate Location Report
              </Button>
            )}
            {legend ? (
              <div className="space-y-1 border-t border-lunar-border pt-2">
                <p className="text-[11px] font-medium text-lunar-text">
                  {describeLegendHuman(legend, layer).heading}
                </p>
                <div
                  className="h-2.5 w-full rounded border border-lunar-border"
                  style={{
                    background:
                      visualMode === 'coverage'
                        ? '#22d3ee'
                        : visualMode === 'surface'
                          ? 'linear-gradient(90deg, #475569 0%, #cbd5e1 100%)'
                          : legend.is_ratio
                            ? 'linear-gradient(90deg, #0d0887 0%, #7e03a8 25%, #cc4778 50%, #f89540 75%, #f0f921 100%)'
                            : 'linear-gradient(90deg, #440154 0%, #3b528b 25%, #21918c 50%, #5ec962 75%, #fde725 100%)',
                  }}
                />
                {legend.ticks.length > 0 && visualMode === 'data' ? (
                  <div className="flex justify-between font-mono text-[10px] text-lunar-muted">
                    <span>
                      {legend.ticks[0]}
                      {legend.numeric_values_available && !legend.is_ratio ? ' wt%' : ''}
                    </span>
                    <span>
                      {legend.ticks[legend.ticks.length - 1]}
                      {legend.numeric_values_available && !legend.is_ratio ? ' wt%' : ''}
                    </span>
                  </div>
                ) : (
                  <p className="text-[10px] text-lunar-subtle">
                    {describeLegendHuman(legend, layer).scaleCaption}
                  </p>
                )}
              </div>
            ) : null}

            {/* Selected sample plain-language summary */}
            <div className="space-y-1.5 border-t border-lunar-border pt-2">
              {!selectedCoord ? (
                <p className="text-[11px] text-lunar-muted">Click the globe to sample.</p>
              ) : sampleLoading ? (
                <p className="text-[11px] text-lunar-muted">Sampling source GeoTIFF...</p>
              ) : sample ? (
                <SelectedLocationInterpretation sample={sample} layer={layer} compact />
              ) : null}
            </div>
          </aside>
        ) : null}

        {fullscreen.statusMessage ? (
          <div className="sr-only" role="status" aria-live="polite">
            {fullscreen.statusMessage}
          </div>
        ) : null}

        {/* Bottom hint & compact attribution */}
        <div className="pointer-events-none absolute inset-x-3 bottom-3 z-10 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="rounded border border-lunar-border/80 bg-lunar-bg/85 px-2.5 py-1 text-lunar-muted backdrop-blur">
            Drag to rotate &bull; Scroll to zoom &bull; Click a covered location to inspect
          </span>
          <span className="rounded border border-lunar-border/80 bg-lunar-bg/85 px-2.5 py-1 text-lunar-subtle backdrop-blur">
            Base: NASA SVS CGI Moon Kit (LROC) &bull; Overlay: ISRO / ISSDC PRADAN CLASS
          </span>
        </div>
      </div>
    </GlobeErrorBoundary>
  );
}
