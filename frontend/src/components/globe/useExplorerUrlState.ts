import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { RasterLayerSummary } from '../../types/api';
import {
  type CameraPresetId,
  clampLatitude,
  type LunarCoordinate,
  type VisualizationMode,
  wrapLongitude,
} from './globeCoordinates';

export type InsightsTab = 'overview' | 'composition' | 'layers' | 'analysis';
const VALID_INSIGHTS = new Set<string>(['overview', 'composition', 'layers', 'analysis']);

export interface ExplorerState {
  insight?: InsightsTab;
  viewMode: '3d' | '2d';
  layerId: string | null;
  selectedCoord: LunarCoordinate | null;
  opacity: number;
  visualMode: VisualizationMode;
  showGrid: boolean;
  preset: CameraPresetId;
}

const VALID_VIEWS = new Set<'3d' | '2d'>(['3d', '2d']);
const VALID_VISUALS = new Set<VisualizationMode>(['data', 'coverage', 'surface']);
const VALID_PRESETS = new Set<CameraPresetId>(['near', 'far', 'north', 'south', 'custom']);

const EXPLORER_URL_KEYS = [
  'view',
  'layer',
  'lat',
  'lon',
  'opacity',
  'visual',
  'grid',
  'preset',
  'insight',
];

export function getDefaultGridVisibility(): boolean {
  if (typeof window === 'undefined') {
    return true;
  }
  return window.innerWidth >= 768;
}

function parseFiniteParam(raw: string | null): number | null {
  if (raw === null) return null;
  const trimmed = raw.trim();
  if (trimmed.length === 0) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

export function parseExplorerSearchParams(
  params: URLSearchParams,
  defaultGrid = getDefaultGridVisibility(),
): ExplorerState {
  const viewRaw = params.get('view');
  const viewMode: '3d' | '2d' =
    viewRaw && VALID_VIEWS.has(viewRaw as '3d' | '2d') ? (viewRaw as '3d' | '2d') : '3d';

  const layerRaw = params.get('layer')?.trim() || null;

  const latNum = parseFiniteParam(params.get('lat'));
  const lonNum = parseFiniteParam(params.get('lon'));
  let selectedCoord: LunarCoordinate | null = null;
  if (latNum !== null && lonNum !== null && latNum >= -90 && latNum <= 90) {
    selectedCoord = {
      latitude: clampLatitude(latNum),
      longitude: wrapLongitude(lonNum),
    };
  }

  const opacityRaw = parseFiniteParam(params.get('opacity'));
  const opacity =
    opacityRaw !== null && opacityRaw >= 0.1 && opacityRaw <= 1
      ? Math.round(opacityRaw * 100) / 100
      : 0.85;

  const visualRaw = params.get('visual');
  const visualMode: VisualizationMode =
    visualRaw && VALID_VISUALS.has(visualRaw as VisualizationMode)
      ? (visualRaw as VisualizationMode)
      : 'data';

  const gridRaw = params.get('grid');
  const showGrid = gridRaw === '1' ? true : gridRaw === '0' ? false : defaultGrid;

  const presetRaw = params.get('preset');
  const preset: CameraPresetId =
    presetRaw && VALID_PRESETS.has(presetRaw as CameraPresetId)
      ? (presetRaw as CameraPresetId)
      : 'custom';

  return {
    insight: VALID_INSIGHTS.has(params.get('insight') ?? '')
      ? (params.get('insight') as InsightsTab)
      : 'overview',
    viewMode,
    layerId: layerRaw,
    selectedCoord,
    opacity,
    visualMode,
    showGrid,
    preset,
  };
}

export function serializeExplorerSearchParams(
  state: ExplorerState,
  existingParams?: URLSearchParams,
): URLSearchParams {
  const next = new URLSearchParams(existingParams);
  for (const key of EXPLORER_URL_KEYS) {
    next.delete(key);
  }

  next.set('insight', state.insight ?? 'overview');
  next.set('view', state.viewMode);
  if (state.layerId) {
    next.set('layer', state.layerId);
  }
  if (state.selectedCoord) {
    next.set('lat', String(state.selectedCoord.latitude));
    next.set('lon', String(state.selectedCoord.longitude));
  }
  next.set('opacity', String(Number(state.opacity.toFixed(2))));
  next.set('visual', state.visualMode);
  next.set('grid', state.showGrid ? '1' : '0');
  next.set('preset', state.preset);
  return next;
}

function areExplorerStatesEquivalent(a: ExplorerState, b: ExplorerState): boolean {
  const sameCoord =
    (a.selectedCoord === null && b.selectedCoord === null) ||
    (a.selectedCoord !== null &&
      b.selectedCoord !== null &&
      Math.abs(a.selectedCoord.latitude - b.selectedCoord.latitude) < 1e-12 &&
      Math.abs(a.selectedCoord.longitude - b.selectedCoord.longitude) < 1e-12);

  return (
    (a.insight ?? 'overview') === (b.insight ?? 'overview') &&
    a.viewMode === b.viewMode &&
    a.layerId === b.layerId &&
    sameCoord &&
    Math.abs(a.opacity - b.opacity) < 1e-3 &&
    a.visualMode === b.visualMode &&
    a.showGrid === b.showGrid &&
    a.preset === b.preset
  );
}

/**
 * Pick the default layer (prefer V1 numeric Aluminium abundance, then any V1 numeric abundance).
 */
export function pickDefaultExplorerLayerId(layers: RasterLayerSummary[]): string | null {
  if (layers.length === 0) return null;
  const preferredAlV1 = layers.find(
    (l) => l.map_kind === 'elemental_abundance' && l.numeric_values_available && l.element === 'Al',
  );
  if (preferredAlV1) return preferredAlV1.product_id;
  const firstNumericAbundance = layers.find(
    (l) => l.map_kind === 'elemental_abundance' && l.numeric_values_available,
  );
  if (firstNumericAbundance) return firstNumericAbundance.product_id;
  return layers[0]?.product_id ?? null;
}

/**
 * Validated, debounced URL search-parameter hook for the Lunar Explorer.
 * Prevents render loops, rejects invalid params safely, validates layer IDs
 * against loaded PRADAN products, and uses `replace` updates to avoid flooding history.
 */
export function useExplorerUrlState(layers: RasterLayerSummary[]) {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialParsed = useMemo(
    () => parseExplorerSearchParams(searchParams),
    // Parse initial mount query params once; subsequent external URL changes are checked below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const [state, setState] = useState<ExplorerState>(initialParsed);
  const [copyFeedback, setCopyFeedback] = useState<{
    tone: 'ok' | 'error';
    message: string;
  } | null>(null);
  const lastSerializedRef = useRef<string | null>(null);
  const searchParamsString = searchParams.toString();

  // Validate requested layer ID once PRADAN layer list is available.
  const effectiveLayerId = useMemo(() => {
    if (layers.length === 0) return state.layerId;
    if (state.layerId && layers.some((layer) => layer.product_id === state.layerId)) {
      return state.layerId;
    }
    return pickDefaultExplorerLayerId(layers);
  }, [layers, state.layerId]);

  useEffect(() => {
    if (layers.length === 0) return;
    if (effectiveLayerId && state.layerId !== effectiveLayerId) {
      setState((prev) => ({ ...prev, layerId: effectiveLayerId }));
    }
  }, [layers.length, effectiveLayerId, state.layerId]);

  // Synchronize external URL changes (e.g., programmatic router navigation) without looping.
  useEffect(() => {
    if (lastSerializedRef.current === searchParamsString) {
      return;
    }
    const parsedFromUrl = parseExplorerSearchParams(new URLSearchParams(searchParamsString));
    setState((prev) => (areExplorerStatesEquivalent(prev, parsedFromUrl) ? prev : parsedFromUrl));
  }, [searchParamsString]);

  // Debounced URL replace write so rapid opacity sliders or quick clicks don't flood browser history.
  useEffect(() => {
    if (layers.length === 0 && !state.layerId) {
      return;
    }

    const handle = window.setTimeout(() => {
      const canonicalState: ExplorerState = {
        ...state,
        layerId: effectiveLayerId,
      };
      const nextParams = serializeExplorerSearchParams(
        canonicalState,
        new URLSearchParams(searchParamsString),
      );
      const nextString = nextParams.toString();
      if (nextString !== searchParamsString) {
        lastSerializedRef.current = nextString;
        setSearchParams(nextParams, { replace: true });
      } else {
        lastSerializedRef.current = nextString;
      }
    }, 150);

    return () => window.clearTimeout(handle);
  }, [state, effectiveLayerId, layers.length, searchParamsString, setSearchParams]);

  const setInsight = useCallback((insight: InsightsTab) => {
    setState((prev) => ({ ...prev, insight }));
  }, []);

  const setViewMode = useCallback((viewMode: '3d' | '2d') => {
    setState((prev) => ({ ...prev, viewMode }));
  }, []);

  const setLayerId = useCallback((layerId: string) => {
    setState((prev) => ({ ...prev, layerId }));
  }, []);

  const setSelectedCoord = useCallback((selectedCoord: LunarCoordinate | null) => {
    setState((prev) => ({
      ...prev,
      insight: 'overview',
      selectedCoord: selectedCoord
        ? {
            latitude: clampLatitude(selectedCoord.latitude),
            longitude: wrapLongitude(selectedCoord.longitude),
          }
        : null,
    }));
  }, []);

  const setOpacity = useCallback((opacity: number) => {
    const clamped = Math.max(0.1, Math.min(1, Math.round(opacity * 100) / 100));
    setState((prev) => ({ ...prev, opacity: clamped }));
  }, []);

  const setVisualMode = useCallback((visualMode: VisualizationMode) => {
    setState((prev) => ({ ...prev, visualMode }));
  }, []);

  const setShowGrid = useCallback((showGrid: boolean) => {
    setState((prev) => ({ ...prev, showGrid }));
  }, []);

  const setPreset = useCallback((preset: CameraPresetId) => {
    setState((prev) => ({ ...prev, preset }));
  }, []);

  const buildShareUrl = useCallback((): string => {
    const canonicalState: ExplorerState = {
      ...state,
      layerId: effectiveLayerId,
    };
    const nextParams = serializeExplorerSearchParams(
      canonicalState,
      new URLSearchParams(window.location.search),
    );
    const url = new URL(window.location.href);
    url.search = nextParams.toString();
    return url.toString();
  }, [state, effectiveLayerId]);

  const copyShareLink = useCallback(async () => {
    const url = buildShareUrl();
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
        throw new Error('Clipboard API unavailable in this browser context.');
      }
      await navigator.clipboard.writeText(url);
      setCopyFeedback({ tone: 'ok', message: 'Shareable explorer URL copied to clipboard.' });
    } catch {
      setCopyFeedback({
        tone: 'error',
        message: 'Could not copy automatically. Copy the browser address bar URL instead.',
      });
    }
  }, [buildShareUrl]);

  useEffect(() => {
    if (!copyFeedback) return;
    const timer = window.setTimeout(() => setCopyFeedback(null), 4000);
    return () => window.clearTimeout(timer);
  }, [copyFeedback]);

  return {
    state: {
      ...state,
      layerId: effectiveLayerId,
    },
    hadInitialCoordinate: initialParsed.selectedCoord !== null,
    copyFeedback,
    setInsight,
    setViewMode,
    setLayerId,
    setSelectedCoord,
    setOpacity,
    setVisualMode,
    setShowGrid,
    setPreset,
    copyShareLink,
  };
}
