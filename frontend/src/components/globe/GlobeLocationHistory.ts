import { z } from 'zod';
import type { PixelSample, RasterLayerSummary } from '../../types/api';
import { interpretPixelSample } from './sampleInterpretation';

export const LOCATION_HISTORY_STORAGE_KEY = 'lunaspectra.explorer.history.v1';
export const MAX_LOCATION_HISTORY = 5;

export const LocationHistoryEntrySchema = z.object({
  id: z.string(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  layerId: z.string().min(1),
  layerDisplayName: z.string().min(1),
  elementOrRatio: z.string().min(1),
  mapKind: z.string().min(1),
  processingLevel: z.string().min(1),
  numericValue: z.number().nullable(),
  unit: z.string().nullable(),
  status: z.enum(['valid', 'display_only_rgba', 'nodata', 'outside_coverage']),
  statusSummary: z.string(),
  auxiliaryBandUnlabelled: z.boolean(),
  inspectedAt: z.string(),
});

export type LocationHistoryEntry = z.infer<typeof LocationHistoryEntrySchema>;

const LocationHistoryArraySchema = z.array(LocationHistoryEntrySchema).max(MAX_LOCATION_HISTORY);

export function loadLocationHistory(): LocationHistoryEntry[] {
  if (typeof window === 'undefined' || !window.sessionStorage) {
    return [];
  }
  try {
    const raw = window.sessionStorage.getItem(LOCATION_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    const validated = LocationHistoryArraySchema.safeParse(parsed);
    if (!validated.success) {
      window.sessionStorage.removeItem(LOCATION_HISTORY_STORAGE_KEY);
      return [];
    }
    return validated.data;
  } catch {
    return [];
  }
}

export function saveLocationHistory(entries: LocationHistoryEntry[]): void {
  if (typeof window === 'undefined' || !window.sessionStorage) {
    return;
  }
  try {
    window.sessionStorage.setItem(
      LOCATION_HISTORY_STORAGE_KEY,
      JSON.stringify(entries.slice(0, MAX_LOCATION_HISTORY)),
    );
  } catch {
    // Ignore sessionStorage quota or privacy-mode errors cleanly.
  }
}

export function clearStoredLocationHistory(): void {
  if (typeof window === 'undefined' || !window.sessionStorage) {
    return;
  }
  try {
    window.sessionStorage.removeItem(LOCATION_HISTORY_STORAGE_KEY);
  } catch {
    // Ignore cleanup error cleanly.
  }
}

export function createHistoryEntryFromSample(
  sample: PixelSample,
  layer: RasterLayerSummary,
  now = new Date(),
): LocationHistoryEntry {
  const lat = sample.requested_coordinate.latitude;
  const lon = sample.requested_coordinate.longitude;
  const normalizedStatus: LocationHistoryEntry['status'] =
    sample.status === 'valid' ||
    sample.status === 'display_only_rgba' ||
    sample.status === 'nodata' ||
    sample.status === 'outside_coverage'
      ? sample.status
      : 'nodata';

  const isNumericValid = normalizedStatus === 'valid' && sample.valid && sample.value !== null;
  const interpretation = interpretPixelSample(sample, layer);

  return {
    id: `${sample.product_id}:${lat.toFixed(3)}:${lon.toFixed(3)}:${now.getTime()}`,
    latitude: lat,
    longitude: lon,
    layerId: sample.product_id,
    layerDisplayName: sample.display_name,
    elementOrRatio: sample.element ?? sample.display_name,
    mapKind: sample.map_kind,
    processingLevel: layer.processing_level,
    numericValue: isNumericValid ? sample.value : null,
    unit: isNumericValid ? sample.unit : null,
    status: normalizedStatus,
    statusSummary: interpretation.conciseSummary,
    auxiliaryBandUnlabelled: sample.auxiliary_band_value !== null,
    inspectedAt: now.toISOString(),
  };
}

export function appendHistoryEntry(
  existing: LocationHistoryEntry[],
  next: LocationHistoryEntry,
): LocationHistoryEntry[] {
  const top = existing[0];
  if (
    top &&
    top.layerId === next.layerId &&
    Math.abs(top.latitude - next.latitude) < 0.01 &&
    Math.abs(top.longitude - next.longitude) < 0.01
  ) {
    // Replace top matching entry timestamp/details instead of duplicating immediately.
    return [next, ...existing.slice(1)].slice(0, MAX_LOCATION_HISTORY);
  }
  const deduplicated = existing.filter(
    (item) =>
      !(
        item.layerId === next.layerId &&
        Math.abs(item.latitude - next.latitude) < 0.01 &&
        Math.abs(item.longitude - next.longitude) < 0.01
      ),
  );
  return [next, ...deduplicated].slice(0, MAX_LOCATION_HISTORY);
}
