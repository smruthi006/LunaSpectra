import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  FileText,
  ChevronDown,
  ChevronUp,
  Columns2,
  Globe,
  HelpCircle,
  Info,
  Layers,
  Loader2,
  Map,
  MapPin,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { API_ENDPOINTS } from '../api/endpoints';
import type { AnalysisOverlay } from '../api/analysis';
import { AnalysisPanel } from '../components/analysis/AnalysisPanel';
import {
  useMapAvailabilityQuery,
  useMapDetailQuery,
  useMapLegendQuery,
  useMapsQuery,
  useSampleAllMapsQuery,
  useSampleElementsQuery,
  useSampleMapQuery,
} from '../api/queries';
import { Alert } from '../components/common/Alert';
import { Badge } from '../components/common/Badge';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';
import { EmptyState } from '../components/common/EmptyState';
import { ErrorState } from '../components/common/ErrorState';
import { LoadingSkeleton } from '../components/common/LoadingSkeleton';
import { PageHeader } from '../components/common/PageHeader';
import { SectionHeader } from '../components/common/SectionHeader';
import type { CameraFlyTarget } from '../components/globe/GlobeCameraController';
import {
  buildExportFilename,
  buildExportMetadata,
  exportGlobeVisualizationPng,
} from '../components/globe/GlobeExport';
import {
  appendHistoryEntry,
  clearStoredLocationHistory,
  createHistoryEntryFromSample,
  loadLocationHistory,
  type LocationHistoryEntry,
  saveLocationHistory,
} from '../components/globe/GlobeLocationHistory';
import { GlobeLocationHistoryPanel } from '../components/globe/GlobeLocationHistoryPanel';
import { GlobeQualityBadges } from '../components/globe/GlobeQualityBadges';
import { GlobeSearchControls } from '../components/globe/GlobeSearchControls';
import { MultiElementProfilePanel } from '../components/globe/MultiElementProfilePanel';
import {
  CAMERA_PRESETS,
  type CameraPresetId,
  formatEastLongitude,
  formatLunarLatitude,
  isCoordinateWithinBounds,
  type LunarCoordinate,
  VISUALIZATION_MODE_OPTIONS,
} from '../components/globe/globeCoordinates';
import { SelectedLocationInterpretation } from '../components/globe/SelectedLocationInterpretation';
import {
  describeLegendHuman,
  formatReadableAbundanceValue,
  formatReadableRatioValue,
  WHY_NO_EXACT_NUMBER_TOOLTIP,
  WT_PERCENT_GLOSSARY,
} from '../components/globe/sampleInterpretation';
import {
  pickDefaultExplorerLayerId,
  useExplorerUrlState,
} from '../components/globe/useExplorerUrlState';
import type { RasterLayerSummary } from '../types/api';
import type { ReportVisualization } from '../reports/reportModel';

const ReportBuilder = lazy(() =>
  import('../reports/ReportBuilder').then((module) => ({ default: module.ReportBuilder })),
);

const LunarGlobe = lazy(() =>
  import('../components/globe/LunarGlobe').then((m) => ({ default: m.LunarGlobe })),
);
const LunarMapCanvas = lazy(() =>
  import('../components/map/LunarMapCanvas').then((m) => ({ default: m.LunarMapCanvas })),
);
const DualGlobeComparison = lazy(() =>
  import('../components/globe/DualGlobeComparison').then((m) => ({
    default: m.DualGlobeComparison,
  })),
);

function statusBadgeTone(status: string): 'emerald' | 'amber' | 'red' | 'cyan' {
  if (status === 'valid') return 'emerald';
  if (status === 'display_only_rgba' || status === 'valid_with_warnings') return 'amber';
  if (status === 'nodata' || status === 'outside_coverage') return 'cyan';
  return 'red';
}

function LayerGroupList({
  title,
  subtitle,
  layers,
  selectedId,
  onSelect,
}: {
  title: string;
  subtitle: string;
  layers: RasterLayerSummary[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  if (layers.length === 0) return null;
  return (
    <div className="space-y-2">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-lunar-subtle">{title}</p>
        <p className="text-[11px] text-lunar-muted">{subtitle}</p>
      </div>
      <div className="space-y-1.5" role="radiogroup" aria-label={title}>
        {layers.map((layer) => {
          const active = layer.product_id === selectedId;
          const repLabel =
            layer.map_kind === 'elemental_ratio'
              ? 'Numeric ratio'
              : layer.numeric_values_available
                ? 'Numeric wt%'
                : 'Visual-only RGBA';
          const periodLabel =
            layer.start_time && layer.end_time
              ? `${layer.start_time.slice(0, 7)} → ${layer.end_time.slice(0, 7)}`
              : '—';
          return (
            <button
              key={layer.product_id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onSelect(layer.product_id)}
              className={`w-full rounded-md border px-3 py-2 text-left transition ${
                active
                  ? 'border-lunar-accent bg-lunar-accent/15 text-lunar-text'
                  : 'border-lunar-border bg-lunar-panel/50 text-lunar-muted hover:border-lunar-subtle hover:text-lunar-text'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold">{layer.display_name}</span>
                <Badge
                  tone={
                    layer.map_kind === 'elemental_ratio'
                      ? 'cyan'
                      : layer.numeric_values_available
                        ? 'emerald'
                        : 'amber'
                  }
                >
                  {layer.processing_level} · {layer.version.toUpperCase()}
                </Badge>
              </div>
              <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-lunar-subtle">
                <span>
                  {layer.coverage_percentage.toFixed(2)}% coverage · {periodLabel}
                </span>
                <span>{repLabel}</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function LunarExplorerPage() {
  const availability = useMapAvailabilityQuery();
  const mapsQuery = useMapsQuery();

  const layers = useMemo(() => mapsQuery.data?.items ?? [], [mapsQuery.data?.items]);
  const numericAbundanceLayers = useMemo(
    () =>
      layers.filter(
        (l) => l.map_kind === 'elemental_abundance' && Boolean(l.numeric_values_available),
      ),
    [layers],
  );
  const visualAbundanceLayers = useMemo(
    () => layers.filter((l) => l.map_kind === 'elemental_abundance' && !l.numeric_values_available),
    [layers],
  );
  const ratioLayers = useMemo(
    () => layers.filter((l) => l.map_kind === 'elemental_ratio'),
    [layers],
  );

  const urlState = useExplorerUrlState(layers);
  const {
    viewMode,
    layerId: effectiveLayerId,
    selectedCoord,
    opacity,
    visualMode,
    showGrid,
    preset: activePreset,
  } = urlState.state;

  const activeLayer = useMemo(() => {
    const defaultId = pickDefaultExplorerLayerId(layers);
    return (
      layers.find((l) => l.product_id === effectiveLayerId) ??
      layers.find((l) => l.product_id === defaultId) ??
      layers[0] ??
      null
    );
  }, [layers, effectiveLayerId]);

  const [compareMode, setCompareMode] = useState(false);
  const [showScientificNotes, setShowScientificNotes] = useState(false);
  const [mobileControlsOpen, setMobileControlsOpen] = useState(true);
  const [hoverCoord, setHoverCoord] = useState<LunarCoordinate | null>(null);
  const [resetCounter, setResetCounter] = useState(0);
  const flySeqRef = useRef(1);
  const [flyTarget, setFlyTarget] = useState<CameraFlyTarget | null>(() => {
    const preset = CAMERA_PRESETS.find((item) => item.id === urlState.state.preset);
    if (preset) return { seq: 1, coord: preset.center, distance: preset.distance };
    return urlState.state.selectedCoord ? { seq: 1, coord: urlState.state.selectedCoord } : null;
  });
  const [sampleAllEnabled, setSampleAllEnabled] = useState(urlState.hadInitialCoordinate);
  const [surfaceWarning, setSurfaceWarning] = useState<string | null>(null);

  // Inspection history (session-only, max 5 entries)
  const [locationHistory, setLocationHistory] = useState<LocationHistoryEntry[]>(() =>
    loadLocationHistory(),
  );
  const lastRecordedKeyRef = useRef<string | null>(null);

  // PNG Export state
  const captureCanvasRef = useRef<(() => HTMLCanvasElement) | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState<{
    tone: 'ok' | 'error';
    message: string;
  } | null>(null);
  const [legendHelp, setLegendHelp] = useState<'none' | 'why' | 'wt'>('none');

  const detailQuery = useMapDetailQuery(activeLayer?.product_id);
  const [analysisOverlay, setAnalysisOverlay] = useState<AnalysisOverlay | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportRunId, setReportRunId] = useState<string | null>(null);
  async function openLocationReport() {
    if (!selectedCoord) return;
    if (document.fullscreenElement && document.exitFullscreen) await document.exitFullscreen();
    setReportOpen(true);
  }
  async function captureReportVisualization(): Promise<ReportVisualization> {
    if (viewMode === '3d') {
      const canvas = captureCanvasRef.current?.();
      if (!canvas) throw new Error('Current visualization is unavailable');
      return {
        dataUrl: canvas.toDataURL('image/png'),
        kind: '3d',
        caption: `3D current globe visualization: ${analysisOverlay?.mode ?? activeLayer?.display_name ?? 'lunar surface'}. NASA LROC visual context; not the source of numeric values.`,
      };
    }
    if (!activeLayer) throw new Error('No selected layer');
    const response = await fetch(
      analysisOverlay?.url ?? API_ENDPOINTS.mapImageUrl(activeLayer.product_id, 'preview'),
    );
    if (!response.ok) throw new Error('Visualization image unavailable');
    const blob = await response.blob();
    if (blob.size > 4 * 1024 * 1024 || !['image/png', 'image/jpeg'].includes(blob.type))
      throw new Error('Visualization image unsupported');
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () =>
        typeof reader.result === 'string'
          ? resolve(reader.result)
          : reject(new Error('Visualization could not be read'));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    return {
      dataUrl,
      kind: '2d',
      caption: `2D ${analysisOverlay?.mode ?? activeLayer.display_name} raster overview, not a capture of the current map viewport.`,
    };
  }
  const analysisLayer =
    activeLayer && analysisOverlay
      ? {
          ...activeLayer,
          bounds: analysisOverlay.bounds,
          display_name: `Tier A ${analysisOverlay.mode} — ${analysisOverlay.runId}`,
        }
      : activeLayer;
  const legendQuery = useMapLegendQuery(activeLayer?.product_id);
  const sampleQuery = useSampleMapQuery(activeLayer?.product_id, selectedCoord);
  const sampleAllQuery = useSampleAllMapsQuery(selectedCoord, sampleAllEnabled);
  const sampleElementsQuery = useSampleElementsQuery(
    selectedCoord,
    Boolean(selectedCoord && numericAbundanceLayers.length > 0),
    'v1',
  );

  // Persist genuine sampled observations into bounded session history.
  useEffect(() => {
    const sample = sampleQuery.data;
    if (!sample || !activeLayer || sample.product_id !== activeLayer.product_id) {
      return;
    }
    const key = `${sample.product_id}:${sample.requested_coordinate.latitude.toFixed(4)}:${sample.requested_coordinate.longitude.toFixed(4)}:${sample.status}`;
    if (lastRecordedKeyRef.current === key) {
      return;
    }
    lastRecordedKeyRef.current = key;
    const nextEntry = createHistoryEntryFromSample(sample, activeLayer);
    setLocationHistory((prev) => {
      const updated = appendHistoryEntry(prev, nextEntry);
      saveLocationHistory(updated);
      return updated;
    });
  }, [sampleQuery.data, activeLayer]);

  useEffect(() => {
    if (!exportStatus) return;
    const timer = window.setTimeout(() => setExportStatus(null), 5000);
    return () => window.clearTimeout(timer);
  }, [exportStatus]);

  function nextFlySeq(): number {
    flySeqRef.current += 1;
    return flySeqRef.current;
  }

  function handleSelectLayer(layerId: string) {
    setSurfaceWarning(null);
    urlState.setLayerId(layerId);
  }

  function handleSelectOnCanvas(coord: LunarCoordinate) {
    if (visualMode === 'surface' && !compareMode) {
      setSurfaceWarning(
        'Lunar surface reference mode is active. Switch to Data overlay or Coverage mask, or use Fly to & Sample Coordinate, to run backend raster sampling.',
      );
      return;
    }
    setSurfaceWarning(null);
    urlState.setPreset('custom');
    urlState.setSelectedCoord(coord);
    setSampleAllEnabled(true);
  }

  function handleFlyTo(coord: LunarCoordinate) {
    setSurfaceWarning(null);
    urlState.setPreset('custom');
    urlState.setSelectedCoord(coord);
    setSampleAllEnabled(true);
    setFlyTarget({ seq: nextFlySeq(), coord });
  }

  function handleSelectPreset(presetId: Exclude<CameraPresetId, 'custom'>) {
    const found = CAMERA_PRESETS.find((item) => item.id === presetId);
    if (!found) return;
    setSurfaceWarning(null);
    urlState.setPreset(presetId);
    setFlyTarget({ seq: nextFlySeq(), coord: found.center, distance: found.distance });
  }

  function handleResetView() {
    urlState.setPreset('custom');
    setResetCounter((c) => c + 1);
  }

  function handleClearSelection() {
    urlState.setSelectedCoord(null);
    setSampleAllEnabled(false);
    setSurfaceWarning(null);
    lastRecordedKeyRef.current = null;
  }

  function handleSelectHistoryEntry(entry: LocationHistoryEntry) {
    setSurfaceWarning(null);
    urlState.setLayerId(entry.layerId);
    if (visualMode === 'surface') {
      urlState.setVisualMode('data');
    }
    const coord = { latitude: entry.latitude, longitude: entry.longitude };
    urlState.setPreset('custom');
    urlState.setSelectedCoord(coord);
    setSampleAllEnabled(true);
    setFlyTarget({ seq: nextFlySeq(), coord });
  }

  function handleClearHistory() {
    clearStoredLocationHistory();
    setLocationHistory([]);
    lastRecordedKeyRef.current = null;
  }

  function handleSwitchTo2D() {
    setCompareMode(false);
    setSurfaceWarning(null);
    urlState.setViewMode('2d');
  }

  function handleSwitchTo3D() {
    urlState.setViewMode('3d');
  }

  async function handleExportPng() {
    if (!activeLayer) return;
    const captureFn = captureCanvasRef.current;
    if (viewMode !== '3d' || compareMode || !captureFn) {
      setExportStatus({
        tone: 'error',
        message: 'Switch to the single 3D Globe view to capture and export a visualization PNG.',
      });
      return;
    }

    setIsExporting(true);
    setExportStatus(null);
    try {
      const sourceCanvas = captureFn();
      const now = new Date();
      const filename = buildExportFilename(activeLayer.product_id, selectedCoord, now);
      const metadata = buildExportMetadata({
        layer: activeLayer,
        visualMode,
        selectedCoord,
        sample: sampleQuery.data,
        legend: legendQuery.data,
        now,
      });
      await exportGlobeVisualizationPng({
        sourceCanvas,
        metadata,
        legend: legendQuery.data,
        visualMode,
        filename,
      });
      setExportStatus({
        tone: 'ok',
        message: `Exported educational visualization PNG (${filename}).`,
      });
    } catch (err) {
      setExportStatus({
        tone: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Unable to export visualization PNG in this browser.',
      });
    } finally {
      setIsExporting(false);
    }
  }

  const isLoading = availability.isLoading || mapsQuery.isLoading;
  const topError = availability.error ?? mapsQuery.error;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Lunar Explorer"
        description="Interactive planetocentric Chandrayaan-2 CLASS derived GeoTIFF explorer (ISRO / ISSDC PRADAN)."
        badge={
          activeLayer ? (
            <Badge tone="emerald">{layers.length} Validated PRADAN Layers</Badge>
          ) : (
            <Badge tone="amber">Checking Map Availability</Badge>
          )
        }
      />

      {reportOpen && selectedCoord && (
        <Suspense fallback={<LoadingSkeleton label="Loading report builder" rows={2} />}>
          <ReportBuilder
            coordinate={selectedCoord}
            analysisRunId={reportRunId}
            onClose={() => setReportOpen(false)}
            captureVisualization={captureReportVisualization}
            explorerState={{
              view: viewMode,
              layer: activeLayer?.product_id ?? null,
              opacity,
              visual: visualMode,
              grid: showGrid,
              preset: activePreset,
            }}
          />
        </Suspense>
      )}

      {isLoading ? (
        <LoadingSkeleton rows={6} label="Checking PRADAN raster map availability" />
      ) : topError ? (
        <ErrorState
          error={topError}
          onRetry={() => {
            void availability.refetch();
            void mapsQuery.refetch();
          }}
        />
      ) : !availability.data?.raster_maps_available || !activeLayer ? (
        <Card className="space-y-4">
          <EmptyState
            title="Interactive Lunar Map Unavailable for Active Dataset"
            description={
              availability.data?.reason ??
              'No validated PRADAN raster layers or geolocated observations are currently seeded.'
            }
          />
          <Alert tone="info" title="Expected PRADAN Setup">
            Run <code>python backend/scripts/inspect_pradan_maps.py</code>,{' '}
            <code>process_pradan_maps.py</code>, and <code>seed_pradan_maps.py</code> to register
            genuine PRADAN CLASS GeoTIFF layers.
          </Alert>
        </Card>
      ) : (
        <>
          {/* Compact Top Scientific Honesty Notice */}
          <Alert tone="warning" title="Scientific Interpretation & Coverage Notice">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-medium text-lunar-text">
                  Genuine ISRO/ISSDC PRADAN CLASS overlays mapped over NASA LROC visual texture.
                  Transparent or empty regions represent unavailable or invalid data (never zero),
                  V1 layers report derived numeric wt%; V2 overlays remain visual-only.
                </p>
                <button
                  type="button"
                  onClick={() => setShowScientificNotes((open) => !open)}
                  aria-expanded={showScientificNotes}
                  className="inline-flex items-center gap-1 rounded border border-lunar-amber/40 bg-lunar-bg/60 px-2 py-1 text-[11px] font-medium text-lunar-text hover:bg-lunar-panel"
                >
                  {showScientificNotes ? 'Hide details' : 'Scientific details'}
                  {showScientificNotes ? (
                    <ChevronUp className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-3 w-3" aria-hidden="true" />
                  )}
                </button>
              </div>
              {showScientificNotes ? (
                <ul className="list-disc space-y-1 border-t border-lunar-amber/30 pl-4 pt-2 text-xs">
                  <li>
                    Map pixels are derived orbital products; spatial coverage does not imply direct
                    independent sampling at every displayed screen pixel.
                  </li>
                  <li>
                    Visual color normalization (2nd–98th percentile stretch on V1 numeric and ratio
                    maps, or pre-rendered RGBA colors on V2 maps) and the NASA SVS CGI Moon Kit base
                    texture are for visual reference only; scientific sampling always queries the
                    backend source GeoTIFFs.
                  </li>
                  <li>
                    <strong>Ratio layers (Al/Si, Mg/Al)</strong> represent dimensionless line
                    intensity ratios, not weight-percent abundance.{' '}
                    <strong>No calcium (Ca) derived map</strong> was downloaded in this PRADAN
                    bundle.
                  </li>
                  <li>
                    The two non-geolocated <strong>Mendeley CLASS_CHANDRAYAAN2</strong> observations
                    remain a separate dataset.
                  </li>
                </ul>
              ) : null}
            </div>
          </Alert>

          {/* Compact Top Toolbar */}
          <Card className="space-y-2 p-3">
            <div
              className="flex flex-wrap items-center justify-between gap-2"
              role="toolbar"
              aria-label="Lunar explorer toolbar"
            >
              <div className="flex flex-wrap items-center gap-2">
                {/* 3D / 2D view mode */}
                <div
                  className="inline-flex rounded-md border border-lunar-border bg-lunar-panel/60 p-0.5"
                  role="group"
                  aria-label="Lunar explorer visualization dimension"
                >
                  <button
                    type="button"
                    aria-pressed={viewMode === '3d'}
                    onClick={handleSwitchTo3D}
                    className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition ${
                      viewMode === '3d'
                        ? 'bg-lunar-accent text-white shadow-sm'
                        : 'text-lunar-muted hover:text-lunar-text'
                    }`}
                  >
                    <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                    3D Globe
                  </button>
                  <button
                    type="button"
                    aria-pressed={viewMode === '2d'}
                    onClick={handleSwitchTo2D}
                    className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-xs font-medium transition ${
                      viewMode === '2d'
                        ? 'bg-lunar-accent text-white shadow-sm'
                        : 'text-lunar-muted hover:text-lunar-text'
                    }`}
                  >
                    <Map className="h-3.5 w-3.5" aria-hidden="true" />
                    2D Map
                  </button>
                </div>

                {/* Visualization Mode (Data overlay / Coverage mask / Lunar surface) */}
                {viewMode === '3d' ? (
                  <div
                    className="inline-flex flex-wrap rounded-md border border-lunar-border bg-lunar-panel/60 p-0.5"
                    role="group"
                    aria-label="Lunar surface visualization mode"
                  >
                    {VISUALIZATION_MODE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={visualMode === opt.id}
                        title={opt.description}
                        onClick={() => {
                          setSurfaceWarning(null);
                          urlState.setVisualMode(opt.id);
                        }}
                        className={`rounded px-2.5 py-1 text-xs font-medium transition ${
                          visualMode === opt.id
                            ? 'bg-lunar-cyan/20 text-lunar-cyan'
                            : 'text-lunar-muted hover:text-lunar-text'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              {/* Actions: Compare globes, Copy link, Export PNG */}
              <div className="flex flex-wrap items-center gap-2">
                {viewMode === '3d' && layers.length >= 2 ? (
                  <Button
                    type="button"
                    size="sm"
                    variant={compareMode ? 'primary' : 'secondary'}
                    aria-pressed={compareMode}
                    onClick={() => setCompareMode((prev) => !prev)}
                  >
                    <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {compareMode ? 'Return to single globe' : 'Compare globes'}
                  </Button>
                ) : null}

                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => void urlState.copyShareLink()}
                >
                  <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Copy link
                </Button>

                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={isExporting || Boolean(analysisOverlay)}
                  onClick={() => void handleExportPng()}
                >
                  {isExporting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  Export visualization
                </Button>
              </div>
            </div>

            {urlState.copyFeedback ? (
              <p
                role={urlState.copyFeedback.tone === 'error' ? 'alert' : 'status'}
                className={`text-xs ${
                  urlState.copyFeedback.tone === 'error' ? 'text-red-300' : 'text-lunar-emerald'
                }`}
              >
                {urlState.copyFeedback.message}
              </p>
            ) : null}

            {exportStatus ? (
              <p
                role={exportStatus.tone === 'error' ? 'alert' : 'status'}
                className={`text-xs ${
                  exportStatus.tone === 'error' ? 'text-red-300' : 'text-lunar-emerald'
                }`}
              >
                {exportStatus.message}
              </p>
            ) : null}
          </Card>

          {/* Optional Synchronized Comparison Globes Mode */}
          {viewMode === '3d' && compareMode ? (
            <Suspense
              fallback={<LoadingSkeleton rows={6} label="Loading synchronized comparison globes" />}
            >
              <DualGlobeComparison
                layers={layers}
                initialLeftLayerId={activeLayer.product_id}
                opacity={opacity}
                visualMode={visualMode}
                showGrid={showGrid}
                selectedCoord={selectedCoord}
                resetCounter={resetCounter}
                flyTarget={flyTarget}
                onSelectCoord={handleSelectOnCanvas}
                onHoverCoord={setHoverCoord}
                onExitComparison={() => setCompareMode(false)}
                onFallbackTo2D={handleSwitchTo2D}
              />
            </Suspense>
          ) : (
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
              {/* Left Sidebar: Collapsible on narrow screens */}
              <aside className="min-w-0 space-y-4 xl:col-span-4">
                <div className="flex items-center justify-between xl:hidden">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    aria-expanded={mobileControlsOpen}
                    onClick={() => setMobileControlsOpen((open) => !open)}
                    className="w-full justify-between"
                  >
                    <span className="inline-flex items-center gap-2">
                      <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                      Layers, Search &amp; Globe Controls
                    </span>
                    {mobileControlsOpen ? (
                      <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </Button>
                </div>

                <div className={`${mobileControlsOpen ? 'block' : 'hidden'} space-y-4 xl:block`}>
                  <Card className="space-y-4">
                    <SectionHeader
                      title="PRADAN Map Layers"
                      subtitle="Grouped strictly by verified map kind & unit"
                      actions={<Layers className="h-4 w-4 text-lunar-accent" aria-hidden="true" />}
                    />

                    <GlobeQualityBadges layer={activeLayer} />

                    <LayerGroupList
                      title="Numeric elemental abundance — V1"
                      subtitle="Al, Fe, Mg, Na, Si · 1000×2000 Float32 wt% (Na window ends 2022-05)"
                      layers={numericAbundanceLayers}
                      selectedId={activeLayer.product_id}
                      onSelect={handleSelectLayer}
                    />

                    <LayerGroupList
                      title="Latest elemental visualization — V2"
                      subtitle="Al, Fe, Mg, Na, Si · 3000×3000 RGBA display overlays (2021-04 to 2023-05)"
                      layers={visualAbundanceLayers}
                      selectedId={activeLayer.product_id}
                      onSelect={handleSelectLayer}
                    />

                    <LayerGroupList
                      title="Numeric X-ray line-intensity ratios"
                      subtitle="Al/Si & Mg/Al · 1024×2048 Float32 dimensionless (2019-11 to 2024-07)"
                      layers={ratioLayers}
                      selectedId={activeLayer.product_id}
                      onSelect={handleSelectLayer}
                    />
                  </Card>

                  <Card className="space-y-4">
                    <SectionHeader
                      title="Globe & Layer Controls"
                      subtitle="Opacity, coordinate fly-to, presets & graticule"
                    />

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <label htmlFor="raster-opacity" className="text-lunar-muted">
                          Overlay Opacity
                        </label>
                        <span className="font-mono text-lunar-text">
                          {Math.round(opacity * 100)}%
                        </span>
                      </div>
                      <input
                        id="raster-opacity"
                        type="range"
                        min={0.1}
                        max={1}
                        step={0.05}
                        value={opacity}
                        onChange={(e) => urlState.setOpacity(Number(e.target.value))}
                        className="w-full accent-lunar-accent"
                      />
                    </div>

                    <div className="rounded-md border border-lunar-border/70 bg-lunar-panel/40 p-2.5 text-[11px] text-lunar-muted">
                      <p className="font-medium text-lunar-text">Active Layer Summary</p>
                      <p className="mt-0.5">
                        {activeLayer.display_name} &bull; {activeLayer.processing_level}{' '}
                        {activeLayer.version} &bull; {activeLayer.coverage_percentage.toFixed(2)}%
                        measured coverage &bull;{' '}
                        {activeLayer.numeric_values_available
                          ? 'Numeric Float32 sampling'
                          : 'Visual RGBA overlay only (scalar wt% withheld)'}
                      </p>
                    </div>

                    <GlobeSearchControls
                      viewMode={viewMode}
                      selectedCoord={selectedCoord}
                      activePreset={activePreset}
                      showGrid={showGrid}
                      onFlyTo={handleFlyTo}
                      onSelectPreset={handleSelectPreset}
                      onResetView={handleResetView}
                      onToggleGrid={urlState.setShowGrid}
                      onClearSelection={handleClearSelection}
                    />
                  </Card>
                </div>
              </aside>

              {/* Right Workspace: Single 3D Globe or 2D Map, Legend, Inspection & History */}
              <div className="min-w-0 space-y-4 xl:col-span-8">
                <Card className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-semibold text-lunar-text">
                        {analysisLayer?.display_name ?? activeLayer.display_name}
                      </h2>
                      <p className="text-xs text-lunar-muted">
                        {viewMode === '3d'
                          ? 'Spherical Planetocentric Projection (East-positive [-180°, 180°]) · Textured sphere (no DEM topography)'
                          : 'CRS: Planetocentric Lunar Simple Cylindrical (CRS.Simple, East positive [-180°, 180°])'}
                      </p>
                    </div>
                    <div className="rounded border border-lunar-border bg-lunar-panel px-2.5 py-1 text-xs font-mono text-lunar-cyan">
                      {hoverCoord
                        ? `Hover: ${formatLunarLatitude(hoverCoord.latitude, 3)}, ${formatEastLongitude(hoverCoord.longitude, 3)}`
                        : viewMode === '3d'
                          ? 'Hover globe for lat/lon'
                          : 'Hover map for lat/lon'}
                    </div>
                  </div>

                  {surfaceWarning ? <Alert tone="info">{surfaceWarning}</Alert> : null}

                  <Suspense
                    fallback={
                      <LoadingSkeleton
                        rows={6}
                        label={
                          viewMode === '3d'
                            ? 'Loading interactive 3D lunar globe'
                            : 'Loading 2D planetocentric map'
                        }
                      />
                    }
                  >
                    {viewMode === '3d' ? (
                      <LunarGlobe
                        onGenerateReport={() => void openLocationReport()}
                        overlayLabel={
                          analysisOverlay ? `Tier A ${analysisOverlay.mode}` : undefined
                        }
                        layer={analysisLayer ?? activeLayer}
                        layers={layers}
                        imageUrl={
                          analysisOverlay?.url ??
                          API_ENDPOINTS.mapImageUrl(activeLayer.product_id, 'overlay')
                        }
                        opacity={analysisOverlay?.opacity ?? opacity}
                        visualMode={analysisOverlay ? 'data' : visualMode}
                        showGrid={showGrid}
                        hoverCoord={hoverCoord}
                        selectedCoord={selectedCoord}
                        sample={analysisOverlay ? null : sampleQuery.data}
                        sampleLoading={sampleQuery.isLoading}
                        legend={analysisOverlay ? null : legendQuery.data}
                        resetCounter={resetCounter}
                        flyTarget={flyTarget}
                        captureCanvasRef={captureCanvasRef}
                        onSelectCoord={handleSelectOnCanvas}
                        onHoverCoord={setHoverCoord}
                        onClearSelection={handleClearSelection}
                        onSelectLayer={handleSelectLayer}
                        onChangeOpacity={urlState.setOpacity}
                        onChangeVisualMode={(mode) => {
                          setSurfaceWarning(null);
                          urlState.setVisualMode(mode);
                        }}
                        onToggleGrid={urlState.setShowGrid}
                        onResetView={handleResetView}
                        onSwitchTo2D={handleSwitchTo2D}
                      />
                    ) : (
                      <LunarMapCanvas
                        overlayLabel={
                          analysisOverlay ? `Tier A ${analysisOverlay.mode}` : undefined
                        }
                        layer={analysisLayer ?? activeLayer}
                        imageUrl={
                          analysisOverlay?.url ??
                          API_ENDPOINTS.mapImageUrl(activeLayer.product_id, 'overlay')
                        }
                        opacity={analysisOverlay?.opacity ?? opacity}
                        selectedCoord={selectedCoord}
                        resetCounter={resetCounter}
                        flyTarget={flyTarget}
                        onSelectCoord={handleSelectOnCanvas}
                        onHoverCoord={setHoverCoord}
                      />
                    )}
                  </Suspense>

                  {/* Scientific Legend Bar */}
                  <div className="rounded-md border border-lunar-border bg-lunar-panel/50 p-3 text-xs">
                    {analysisOverlay ? (
                      <p>
                        Tier A {analysisOverlay.mode} overlay. Use the analysis legends above;
                        source wt% colour scales apply only when analysis overlays are off.
                      </p>
                    ) : visualMode === 'coverage' && viewMode === '3d' ? (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-lunar-text">
                            Coverage Availability Mask ({activeLayer.display_name})
                          </span>
                          <Badge tone="cyan">Availability Only</Badge>
                        </div>
                        <div className="h-3 w-full rounded border border-lunar-border bg-cyan-400" />
                        <p className="text-[11px] text-lunar-muted">
                          Cyan marks valid source pixels (`alpha &gt; 0` / non-nodata). Transparent
                          regions show bare NASA LROC surface and indicate unavailable coverage —
                          mask brightness or colour does not indicate elemental concentration.
                        </p>
                      </div>
                    ) : legendQuery.isLoading ? (
                      <p className="text-lunar-muted">Loading colour scale and product legend...</p>
                    ) : legendQuery.data ? (
                      (() => {
                        const humanLegend = describeLegendHuman(legendQuery.data, activeLayer);
                        return (
                          <div className="space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-semibold text-lunar-text">
                                {humanLegend.heading}
                              </span>
                              <div className="flex flex-wrap items-center gap-1.5">
                                {humanLegend.showWhyNoExactNumber ? (
                                  <button
                                    type="button"
                                    title={WHY_NO_EXACT_NUMBER_TOOLTIP}
                                    aria-expanded={legendHelp === 'why'}
                                    onClick={() =>
                                      setLegendHelp((prev) => (prev === 'why' ? 'none' : 'why'))
                                    }
                                    className="inline-flex items-center gap-1 rounded border border-lunar-amber/40 bg-lunar-bg/60 px-2 py-0.5 text-[11px] text-amber-100 hover:bg-lunar-panel"
                                  >
                                    <HelpCircle className="h-3 w-3" aria-hidden="true" />
                                    Why no exact number?
                                  </button>
                                ) : null}
                                <button
                                  type="button"
                                  title={WT_PERCENT_GLOSSARY}
                                  aria-expanded={legendHelp === 'wt'}
                                  onClick={() =>
                                    setLegendHelp((prev) => (prev === 'wt' ? 'none' : 'wt'))
                                  }
                                  className="inline-flex items-center gap-1 rounded border border-lunar-border bg-lunar-bg/60 px-2 py-0.5 text-[11px] text-lunar-muted hover:text-lunar-text"
                                >
                                  <HelpCircle className="h-3 w-3" aria-hidden="true" />
                                  wt% glossary
                                </button>
                                <Badge
                                  tone={
                                    humanLegend.isRatio
                                      ? 'cyan'
                                      : humanLegend.isNumericAbundance
                                        ? 'emerald'
                                        : 'amber'
                                  }
                                >
                                  {humanLegend.isRatio
                                    ? 'Measured X-Ray Ratio'
                                    : humanLegend.isNumericAbundance
                                      ? 'Numeric V1 (wt%)'
                                      : 'Official Colour Visualization'}
                                </Badge>
                              </div>
                            </div>

                            <p className="text-[11px] text-lunar-text">
                              {humanLegend.supportingText}
                            </p>

                            <div
                              className="h-3 w-full rounded border border-lunar-border"
                              style={{
                                background: humanLegend.isRatio
                                  ? 'linear-gradient(90deg, #0d0887 0%, #7e03a8 25%, #cc4778 50%, #f89540 75%, #f0f921 100%)'
                                  : 'linear-gradient(90deg, #440154 0%, #3b528b 25%, #21918c 50%, #5ec962 75%, #fde725 100%)',
                              }}
                            />

                            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-lunar-muted">
                              {legendQuery.data.numeric_values_available &&
                              legendQuery.data.ticks.length > 0 ? (
                                legendQuery.data.ticks.map((t, i, arr) => (
                                  <span key={`${t}-${i}`}>
                                    {humanLegend.isNumericAbundance ? `${t.toFixed(2)} wt%` : t}
                                    {i === 0 ? ' (p2)' : i === arr.length - 1 ? ' (p98)' : ''}
                                  </span>
                                ))
                              ) : (
                                <span>{humanLegend.scaleCaption}</span>
                              )}
                            </div>

                            {legendHelp === 'why' ? (
                              <p
                                role="note"
                                className="rounded border border-lunar-amber/40 bg-lunar-bg/80 p-2 text-[11px] text-amber-100"
                              >
                                {WHY_NO_EXACT_NUMBER_TOOLTIP}
                              </p>
                            ) : legendHelp === 'wt' ? (
                              <p
                                role="note"
                                className="rounded border border-lunar-border bg-lunar-bg/80 p-2 text-[11px] text-lunar-text"
                              >
                                {WT_PERCENT_GLOSSARY}
                              </p>
                            ) : null}

                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-lunar-subtle">
                              <span>
                                Empty / transparent areas: No data available (never equals zero)
                              </span>
                              {legendQuery.data.valid_min !== null &&
                              legendQuery.data.valid_max !== null ? (
                                <span className="font-mono">
                                  Source observed range: {legendQuery.data.valid_min.toFixed(2)} –{' '}
                                  {legendQuery.data.valid_max.toFixed(2)} {legendQuery.data.unit}
                                </span>
                              ) : null}
                            </div>
                          </div>
                        );
                      })()
                    ) : null}
                  </div>
                </Card>

                {/* Coordinate Sample Panel */}
                <AnalysisPanel
                  coordinate={selectedCoord}
                  onOverlay={setAnalysisOverlay}
                  onRunChange={setReportRunId}
                  onGenerateReport={() => void openLocationReport()}
                />
                <Card className="space-y-4">
                  <SectionHeader
                    title="Selected Location Result"
                    subtitle={
                      visualMode === 'surface' && viewMode === '3d' && sampleQuery.data
                        ? `Showing stored result for ${sampleQuery.data.display_name} while Lunar surface reference view is active`
                        : 'Human-readable interpretation based on genuine Chandrayaan-2 CLASS data'
                    }
                    actions={
                      <div className="flex flex-wrap items-center gap-2">
                        <MapPin className="h-4 w-4 text-lunar-cyan" aria-hidden="true" />
                        <Button
                          size="sm"
                          disabled={!selectedCoord}
                          title={
                            !selectedCoord
                              ? 'Select a lunar location before generating a report.'
                              : undefined
                          }
                          onClick={() => void openLocationReport()}
                        >
                          <FileText className="h-4 w-4" aria-hidden="true" />
                          Generate Location Report
                        </Button>
                      </div>
                    }
                  />

                  {!selectedCoord ? (
                    <p className="text-xs text-lunar-muted">
                      Select a lunar location before generating a report. Click anywhere on the
                      lunar globe or map above, or use Coordinate Search &amp; Fly-To in the sidebar
                      to see a plain-language interpretation of Chandrayaan-2 CLASS data at that
                      point.
                    </p>
                  ) : sampleQuery.isLoading ? (
                    <LoadingSkeleton
                      rows={3}
                      label="Checking Chandrayaan-2 data at selected coordinate"
                    />
                  ) : sampleQuery.error ? (
                    <ErrorState
                      error={sampleQuery.error}
                      onRetry={() => void sampleQuery.refetch()}
                    />
                  ) : sampleQuery.data ? (
                    <SelectedLocationInterpretation
                      sample={sampleQuery.data}
                      layer={activeLayer}
                      isOutsideLayerBounds={
                        !isCoordinateWithinBounds(selectedCoord, activeLayer.bounds)
                      }
                    />
                  ) : null}

                  {/* Sample-All Compatible Layers Table */}
                  {selectedCoord && sampleAllQuery.data ? (
                    <div className="space-y-2 border-t border-lunar-border pt-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-semibold text-lunar-text">
                          All Validated PRADAN Layers at This Coordinate (
                          {sampleAllQuery.data.active_layer_count})
                        </h3>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-lunar-border text-[11px] uppercase text-lunar-subtle">
                            <tr>
                              <th className="py-2 pr-3">Layer</th>
                              <th className="py-2 pr-3">Availability</th>
                              <th className="py-2 pr-3">Result</th>
                              <th className="py-2">Meaning</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-lunar-border/60">
                            {sampleAllQuery.data.samples.map((s) => (
                              <tr key={s.product_id}>
                                <td className="py-2 pr-3 font-medium text-lunar-text">
                                  {s.element ?? s.product_id}{' '}
                                  <span className="font-normal text-lunar-subtle">
                                    ({s.processing_level} {s.version.toUpperCase()})
                                  </span>
                                </td>
                                <td className="py-2 pr-3">
                                  <Badge tone={statusBadgeTone(s.status)}>
                                    {s.status === 'valid'
                                      ? s.map_kind === 'elemental_abundance'
                                        ? 'Reported wt%'
                                        : 'Measured ratio'
                                      : s.status === 'display_only_rgba'
                                        ? 'Coverage available'
                                        : 'No data'}
                                  </Badge>
                                </td>
                                <td className="py-2 pr-3 font-mono text-lunar-text">
                                  {s.valid && s.value !== null
                                    ? s.map_kind === 'elemental_abundance'
                                      ? `${formatReadableAbundanceValue(s.value)} wt%`
                                      : formatReadableRatioValue(s.value)
                                    : s.status === 'display_only_rgba'
                                      ? 'Official colour only'
                                      : '—'}
                                </td>
                                <td className="py-2 text-lunar-muted">
                                  {s.valid && s.value !== null
                                    ? s.map_kind === 'elemental_abundance'
                                      ? 'Derived V1 abundance estimate'
                                      : 'Dimensionless X-ray ratio'
                                    : s.status === 'display_only_rgba'
                                      ? 'Exact percentage unavailable'
                                      : 'Missing data is not zero'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ) : null}
                </Card>

                {/* Multi-Element V1 Composition Profile (Al, Fe, Mg, Na, Si) */}
                {selectedCoord && numericAbundanceLayers.length > 0 ? (
                  <MultiElementProfilePanel
                    data={sampleElementsQuery.data}
                    isLoading={sampleElementsQuery.isLoading}
                    error={sampleElementsQuery.error}
                    onRetry={() => void sampleElementsQuery.refetch()}
                  />
                ) : null}

                {/* Session-Only Recent Inspection History (max 5) */}
                <GlobeLocationHistoryPanel
                  entries={locationHistory}
                  onSelectEntry={handleSelectHistoryEntry}
                  onClearHistory={handleClearHistory}
                />

                {/* Layer Metadata & Warnings Panel */}
                {detailQuery.data ? (
                  <Card className="space-y-3">
                    <SectionHeader
                      title="Layer Metadata, Validation & Provenance"
                      subtitle={detailQuery.data.description ?? detailQuery.data.source_filename}
                      actions={
                        <Badge tone={statusBadgeTone(detailQuery.data.validation_status)}>
                          <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                          {detailQuery.data.validation_status}
                        </Badge>
                      }
                    />
                    <dl className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
                      <div>
                        <dt className="text-lunar-muted">Time Coverage</dt>
                        <dd className="mt-0.5 font-mono text-lunar-text">
                          {detailQuery.data.start_time?.slice(0, 10) ?? '—'} →{' '}
                          {detailQuery.data.end_time?.slice(0, 10) ?? '—'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-lunar-muted">Grid Dimensions &amp; Type</dt>
                        <dd className="mt-0.5 font-mono text-lunar-text">
                          {detailQuery.data.width}×{detailQuery.data.height} ×{' '}
                          {detailQuery.data.band_count} ({detailQuery.data.data_type})
                        </dd>
                      </div>
                      <div>
                        <dt className="text-lunar-muted">Valid / Nodata Pixels</dt>
                        <dd className="mt-0.5 font-mono text-lunar-text">
                          {detailQuery.data.valid_pixel_count.toLocaleString()} /{' '}
                          {detailQuery.data.nodata_pixel_count.toLocaleString()} (
                          {detailQuery.data.coverage_percentage.toFixed(2)}%)
                        </dd>
                      </div>
                      <div>
                        <dt className="text-lunar-muted">Projection</dt>
                        <dd className="mt-0.5 text-lunar-text">
                          {detailQuery.data.projection_name}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-lunar-muted">Nodata Definition</dt>
                        <dd className="mt-0.5 font-mono text-lunar-text">
                          {detailQuery.data.nodata_value !== null
                            ? String(detailQuery.data.nodata_value)
                            : 'Alpha = 0 mask'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-lunar-muted">Source SHA-256</dt>
                        <dd className="mt-0.5 truncate font-mono text-lunar-subtle">
                          {detailQuery.data.checksum_sha256}
                        </dd>
                      </div>
                    </dl>

                    {detailQuery.data.validation_warnings.length > 0 ? (
                      <div className="space-y-1.5 border-t border-lunar-border pt-3">
                        <p className="text-xs font-medium text-lunar-text">
                          Documented Source Warnings
                        </p>
                        <ul className="space-y-1 text-[11px] text-lunar-muted">
                          {detailQuery.data.validation_warnings.map((w) => (
                            <li key={w} className="rounded bg-lunar-panel/60 px-2.5 py-1.5">
                              {w}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}

                    <Alert tone="info">
                      <span className="inline-flex items-center gap-1.5">
                        <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        {detailQuery.data.acknowledgement}
                      </span>
                    </Alert>
                  </Card>
                ) : null}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
