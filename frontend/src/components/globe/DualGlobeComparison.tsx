import { Canvas } from '@react-three/fiber';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { API_ENDPOINTS } from '../../api/endpoints';
import { useMapLegendQuery, useSampleMapQuery } from '../../api/queries';
import type { RasterLayerSummary } from '../../types/api';
import { Alert } from '../common/Alert';
import { Button } from '../common/Button';
import { Card } from '../common/Card';
import { SectionHeader } from '../common/SectionHeader';
import { type CameraFlyTarget, type SharedCameraPose } from './GlobeCameraController';
import { GlobeErrorBoundary } from './GlobeErrorBoundary';
import { GlobeLoadingState } from './GlobeLoadingState';
import { GlobeQualityBadges } from './GlobeQualityBadges';
import {
  DEFAULT_CAMERA_POSITION,
  detectWebGLSupport,
  type LunarCoordinate,
  type VisualizationMode,
} from './globeCoordinates';
import { useLunarBaseTexture, usePradanOverlayTexture } from './globeTextures';
import { LunarGlobeScene } from './LunarGlobeScene';
import { SelectedLocationInterpretation } from './SelectedLocationInterpretation';

export interface DualGlobeComparisonProps {
  layers: RasterLayerSummary[];
  initialLeftLayerId: string;
  opacity: number;
  visualMode: VisualizationMode;
  showGrid: boolean;
  selectedCoord: LunarCoordinate | null;
  resetCounter: number;
  flyTarget: CameraFlyTarget | null;
  onSelectCoord: (coord: LunarCoordinate) => void;
  onHoverCoord: (coord: LunarCoordinate | null) => void;
  onExitComparison: () => void;
  onFallbackTo2D: () => void;
}

function getCompatibilityNotice(
  left: RasterLayerSummary,
  right: RasterLayerSummary,
): string | null {
  if (left.product_id === right.product_id) {
    return 'Both globes show the same product. Choose a second layer on the right to compare across products.';
  }
  const sameElem =
    left.element && right.element && left.element.toLowerCase() === right.element.toLowerCase();
  if (left.numeric_values_available !== right.numeric_values_available) {
    const gridDiff = `${left.start_time?.slice(0, 7) ?? '?'}–${left.end_time?.slice(0, 7) ?? '?'} (${left.resolution.pixel_size_x.toFixed(3)}°) vs ${right.start_time?.slice(0, 7) ?? '?'}–${right.end_time?.slice(0, 7) ?? '?'} (${right.resolution.pixel_size_x.toFixed(3)}°)`;
    if (sameElem) {
      const numeric = left.numeric_values_available ? left : right;
      const visual = left.numeric_values_available ? right : left;
      return `V1 numeric vs V2 visual comparison for ${left.element}: ${numeric.display_name} supplies derived Float32 wt% values while ${visual.display_name} provides newer higher-resolution RGBA visual coverage across a different grid & epoch (${gridDiff}). Values are never subtracted (V2 has no scalar LUT).`;
    }
    return `Unit & semantic mismatch guard (${gridDiff}): ${left.display_name} (${left.numeric_values_available ? left.unit : 'display-only RGBA, no scalar wt%'}) and ${right.display_name} (${right.numeric_values_available ? right.unit : 'display-only RGBA, no scalar wt%'}) cannot be subtracted or numerically ratioed together.`;
  }
  if (!left.numeric_values_available && !right.numeric_values_available) {
    return 'Visual coverage comparison only: both selected L2 V2 layers are pre-rendered RGBA overlays without recoverable scalar wt% values.';
  }
  if (left.map_kind === 'elemental_abundance' && right.map_kind === 'elemental_abundance') {
    const naWarning =
      left.element === 'Na' || right.element === 'Na'
        ? ' Note: Na V1 uses a shifted 1000×2000 grid and shorter 2021-04 to 2022-05 window.'
        : '';
    return `Numeric V1 wt% comparison (${left.element} vs ${right.element}): interpret each derived map within its own element range.${naWarning}`;
  }
  return `Independent numeric layers (${left.element} vs ${right.element}): interpret each layer within its own legend unit and observation window.`;
}

export function DualGlobeComparison({
  layers,
  initialLeftLayerId,
  opacity,
  visualMode,
  showGrid,
  selectedCoord,
  resetCounter,
  flyTarget,
  onSelectCoord,
  onHoverCoord,
  onExitComparison,
  onFallbackTo2D,
}: DualGlobeComparisonProps) {
  const defaultRightId =
    layers.find((l) => l.product_id !== initialLeftLayerId)?.product_id ?? initialLeftLayerId;

  const [leftLayerId, setLeftLayerId] = useState(initialLeftLayerId);
  const [rightLayerId, setRightLayerId] = useState(defaultRightId);

  const leftLayer = layers.find((l) => l.product_id === leftLayerId) ?? layers[0]!;
  const rightLayer = layers.find((l) => l.product_id === rightLayerId) ?? layers[0]!;

  const [webglSupported] = useState(() => detectWebGLSupport());
  const baseTex = useLunarBaseTexture();
  const leftOverlay = usePradanOverlayTexture(
    API_ENDPOINTS.mapImageUrl(leftLayer.product_id, 'overlay'),
  );
  const rightOverlay = usePradanOverlayTexture(
    API_ENDPOINTS.mapImageUrl(rightLayer.product_id, 'overlay'),
  );

  const leftSample = useSampleMapQuery(leftLayer.product_id, selectedCoord);
  const rightSample = useSampleMapQuery(rightLayer.product_id, selectedCoord);
  const leftLegend = useMapLegendQuery(leftLayer.product_id);
  const rightLegend = useMapLegendQuery(rightLayer.product_id);

  // Camera synchronization without feedback loops
  const activeDriverRef = useRef<'left' | 'right' | null>(null);
  const [poseForRight, setPoseForRight] = useState<SharedCameraPose | null>(null);
  const [poseForLeft, setPoseForLeft] = useState<SharedCameraPose | null>(null);

  const handleLeftPoseChange = useCallback((pose: SharedCameraPose) => {
    if (activeDriverRef.current === 'right') return;
    activeDriverRef.current = 'left';
    setPoseForRight(pose);
    queueMicrotask(() => {
      if (activeDriverRef.current === 'left') {
        activeDriverRef.current = null;
      }
    });
  }, []);

  const handleRightPoseChange = useCallback((pose: SharedCameraPose) => {
    if (activeDriverRef.current === 'left') return;
    activeDriverRef.current = 'right';
    setPoseForLeft(pose);
    queueMicrotask(() => {
      if (activeDriverRef.current === 'right') {
        activeDriverRef.current = null;
      }
    });
  }, []);

  if (!webglSupported) {
    return (
      <Card className="space-y-3">
        <SectionHeader
          title="Synchronized 3D Globe Comparison Unavailable"
          subtitle="WebGL context is unavailable in this browser environment."
          actions={
            <Button type="button" size="sm" variant="secondary" onClick={onFallbackTo2D}>
              Switch to 2D Map
            </Button>
          }
        />
      </Card>
    );
  }

  const compatNotice = getCompatibilityNotice(leftLayer, rightLayer);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-lunar-text">
            Synchronized Dual-Globe Comparison
          </h3>
          <p className="text-xs text-lunar-muted">
            Rotation, zoom, and clicked coordinates stay synchronized across left and right PRADAN
            layers.
          </p>
        </div>
        <Button type="button" size="sm" variant="secondary" onClick={onExitComparison}>
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Return to single globe
        </Button>
      </div>

      {compatNotice ? (
        <Alert tone="warning" title="Semantic & Compatibility Notice">
          <span className="inline-flex items-start gap-2 text-xs">
            <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{compatNotice}</span>
          </span>
        </Alert>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        {[
          {
            side: 'left' as const,
            label: 'Left Comparison Globe',
            layer: leftLayer,
            setLayerId: setLeftLayerId,
            overlay: leftOverlay,
            legend: leftLegend.data,
            sample: leftSample.data,
            sampleLoading: leftSample.isLoading,
            externalPose: poseForLeft,
            onPoseChange: handleLeftPoseChange,
          },
          {
            side: 'right' as const,
            label: 'Right Comparison Globe',
            layer: rightLayer,
            setLayerId: setRightLayerId,
            overlay: rightOverlay,
            legend: rightLegend.data,
            sample: rightSample.data,
            sampleLoading: rightSample.isLoading,
            externalPose: poseForRight,
            onPoseChange: handleRightPoseChange,
          },
        ].map((pane) => (
          <Card key={pane.side} className="space-y-3">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor={`compare-layer-${pane.side}`}
                  className="text-xs font-semibold text-lunar-text"
                >
                  {pane.label}
                </label>
                <GlobeQualityBadges layer={pane.layer} />
              </div>
              <select
                id={`compare-layer-${pane.side}`}
                value={pane.layer.product_id}
                onChange={(e) => pane.setLayerId(e.target.value)}
                className="w-full rounded border border-lunar-border bg-lunar-panel px-2.5 py-1.5 text-xs text-lunar-text"
              >
                {layers.map((item) => (
                  <option key={item.product_id} value={item.product_id}>
                    {item.display_name} ({item.processing_level})
                  </option>
                ))}
              </select>
            </div>

            <GlobeErrorBoundary onFallbackTo2D={onFallbackTo2D}>
              <div
                className="relative h-[340px] w-full overflow-hidden rounded-lg border border-lunar-border bg-[#050812]"
                role="region"
                aria-label={`${pane.label} displaying ${pane.layer.display_name}`}
              >
                <GlobeLoadingState
                  baseLoading={baseTex.isLoading}
                  overlayLoading={pane.overlay.isLoading}
                  baseError={baseTex.error}
                  overlayError={pane.overlay.error}
                  onRetryOverlay={pane.overlay.retry}
                  onFallbackTo2D={onFallbackTo2D}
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
                    overlayTexture={pane.overlay.texture}
                    bounds={pane.layer.bounds}
                    opacity={opacity}
                    visualMode={visualMode}
                    showGrid={showGrid}
                    showGridLabels={false}
                    selectedCoord={selectedCoord}
                    resetCounter={resetCounter}
                    flyTarget={flyTarget}
                    externalPose={pane.externalPose}
                    onCameraPoseChange={pane.onPoseChange}
                    onSelectCoord={onSelectCoord}
                    onHoverCoord={onHoverCoord}
                  />
                </Canvas>
              </div>
            </GlobeErrorBoundary>

            <div className="space-y-2 rounded border border-lunar-border bg-lunar-panel/50 p-2.5 text-xs">
              {pane.sampleLoading ? (
                <p className="text-[11px] text-lunar-muted">Sampling source GeoTIFF...</p>
              ) : pane.sample ? (
                <SelectedLocationInterpretation sample={pane.sample} layer={pane.layer} compact />
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-lunar-muted">
                  <span>Click either globe to inspect this coordinate.</span>
                  <span className="text-lunar-subtle">
                    {pane.layer.coverage_percentage.toFixed(2)}% coverage ·{' '}
                    {pane.layer.start_time?.slice(0, 7) ?? '—'} to{' '}
                    {pane.layer.end_time?.slice(0, 7) ?? '—'}
                  </span>
                </div>
              )}
              {pane.legend ? (
                <p className="border-t border-lunar-border/60 pt-1.5 text-[11px] text-lunar-muted">
                  Scale ({pane.layer.version.toUpperCase()}):{' '}
                  {pane.legend.numeric_values_available && pane.legend.ticks.length > 0
                    ? `${pane.legend.ticks.join(' → ')} (${pane.legend.unit})`
                    : 'Source-product colour scale (V2 visual-only)'}
                </p>
              ) : null}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
