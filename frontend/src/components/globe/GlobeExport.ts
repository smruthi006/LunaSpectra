import type { MapLegend, PixelSample, RasterLayerSummary } from '../../types/api';
import {
  formatEastLongitude,
  formatLunarLatitude,
  type LunarCoordinate,
  type VisualizationMode,
} from './globeCoordinates';
import { describeLegendHuman, interpretPixelSample } from './sampleInterpretation';

export const ISRO_EXPORT_ATTRIBUTION =
  'We acknowledge the use of data from the Chandrayaan-II, second lunar mission of the Indian Space Research Organisation (ISRO), archived at the Indian Space Science Data Centre (ISSDC).';

export const NASA_EXPORT_ATTRIBUTION =
  'Base lunar surface imagery: NASA Scientific Visualization Studio CGI Moon Kit (LROC WAC mosaic). Educational visualization; no ISRO, ISSDC, or NASA endorsement implied.';

export interface ExportCompositionMetadata {
  title: string;
  layerName: string;
  productId: string;
  elementOrRatio: string;
  processingLevel: string;
  visualizationModeLabel: string;
  coordinateText: string;
  valueText: string;
  statusText: string;
  legendText: string;
  observationPeriod: string;
  uncertaintyQualityNotice: string;
  rangeWarningNotice: string | null;
  disclaimer: string;
  isroAttribution: string;
  nasaAttribution: string;
  generatedAt: string;
}

function sanitizeToken(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function formatFilenameTimestamp(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const mm = String(date.getUTCMinutes()).padStart(2, '0');
  const ss = String(date.getUTCSeconds()).padStart(2, '0');
  return `${y}${m}${d}_${hh}${mm}${ss}Z`;
}

export function buildExportFilename(
  layerId: string,
  coord: LunarCoordinate | null,
  date = new Date(),
): string {
  const safeLayer = sanitizeToken(layerId) || 'lunar_layer';
  const latPart = coord ? `${coord.latitude.toFixed(2)}`.replace('-', 'S') : 'global';
  const lonPart = coord ? `${coord.longitude.toFixed(2)}`.replace('-', 'W') : 'view';
  return `lunaspectra_${safeLayer}_${sanitizeToken(latPart)}_${sanitizeToken(lonPart)}_${formatFilenameTimestamp(date)}.png`;
}

export function buildExportMetadata(params: {
  layer: RasterLayerSummary;
  visualMode: VisualizationMode;
  selectedCoord: LunarCoordinate | null;
  sample: PixelSample | null | undefined;
  legend: MapLegend | null | undefined;
  now?: Date;
}): ExportCompositionMetadata {
  const now = params.now ?? new Date();
  const visualLabel =
    params.visualMode === 'coverage'
      ? 'Coverage mask (availability only, not concentration)'
      : params.visualMode === 'surface'
        ? 'Lunar surface reference only (NASA LROC texture)'
        : 'Data overlay (PRADAN layer on NASA LROC texture)';

  const coordText = params.selectedCoord
    ? `${formatLunarLatitude(params.selectedCoord.latitude, 4)}, ${formatEastLongitude(params.selectedCoord.longitude, 4)}`
    : 'No coordinate selected';

  let statusText = 'No coordinate sampled';
  let valueText = 'Select a covered pixel to inspect genuine Chandrayaan-2 CLASS coverage.';

  if (params.selectedCoord && params.sample) {
    const interp = interpretPixelSample(params.sample, params.layer);
    statusText = interp.heading;
    valueText = interp.conciseSummary;
  } else if (params.selectedCoord) {
    statusText = 'Coordinate selected (sample loading or layer changed)';
    valueText = 'Waiting for backend sampling result.';
  }

  const humanLegend = describeLegendHuman(params.legend, params.layer);
  const legendText =
    params.legend && params.legend.numeric_values_available && params.legend.ticks.length > 0
      ? `${humanLegend.heading} (p2–p98: ${params.legend.ticks.join(' | ')})`
      : `${humanLegend.heading} — ${humanLegend.supportingText}`;

  const obsStart = (params.sample?.observation_start ?? params.layer.start_time ?? '').slice(0, 10);
  const obsEnd = (params.sample?.observation_end ?? params.layer.end_time ?? '').slice(0, 10);
  const observationPeriod = obsStart && obsEnd ? `${obsStart} to ${obsEnd}` : 'Unspecified';

  const uncertaintyQualityNotice =
    'Per-pixel uncertainty and verified per-pixel quality-flag arrays are unavailable in this PRADAN product.';
  const rangeWarningNotice = params.sample?.boundary_warning ?? null;

  return {
    title: 'LunaSpectra — Educational visualization',
    layerName: params.layer.display_name,
    productId: params.layer.product_id,
    elementOrRatio: params.layer.element ?? params.layer.display_name,
    processingLevel: `${params.layer.processing_level} (${params.layer.version})`,
    visualizationModeLabel: visualLabel,
    coordinateText: coordText,
    valueText,
    statusText,
    legendText,
    observationPeriod,
    uncertaintyQualityNotice,
    rangeWarningNotice,
    disclaimer:
      'Educational visualization only — not an official mission report. Uncovered/nodata pixels are not zero abundance, and L2 V2 RGBA colors are never converted to numeric wt%.',
    isroAttribution: ISRO_EXPORT_ATTRIBUTION,
    nasaAttribution: NASA_EXPORT_ATTRIBUTION,
    generatedAt: now.toISOString(),
  };
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Compose an educational PNG image combining the live WebGL globe frame,
 * scientific metadata, legend strip, disclaimer, and mandatory attributions.
 */
export async function exportGlobeVisualizationPng(options: {
  sourceCanvas: HTMLCanvasElement;
  metadata: ExportCompositionMetadata;
  legend: MapLegend | null | undefined;
  visualMode: VisualizationMode;
  filename: string;
}): Promise<void> {
  const { sourceCanvas, metadata, legend, visualMode, filename } = options;

  if (sourceCanvas.width === 0 || sourceCanvas.height === 0) {
    throw new Error('3D canvas has zero dimensions and cannot be exported.');
  }

  const outWidth = 1280;
  const headerHeight = 68;
  const footerHeight = 365;
  const stageWidth = 1240;
  const stageHeight = 600;
  const outHeight = headerHeight + stageHeight + footerHeight + 24;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = outWidth;
  outCanvas.height = outHeight;
  const ctx = outCanvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to create 2D export canvas context.');
  }

  // Opaque deep-space background (never transparent or empty black void).
  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, outWidth, outHeight);

  // Header
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, outWidth, headerHeight);
  ctx.strokeStyle = '#24324d';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, headerHeight);
  ctx.lineTo(outWidth, headerHeight);
  ctx.stroke();

  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
  ctx.fillText(metadata.title, 24, 30);

  ctx.fillStyle = '#38bdf8';
  ctx.font = '14px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    `${metadata.layerName} (${metadata.elementOrRatio}) · ${metadata.processingLevel} · ${metadata.visualizationModeLabel}`,
    24,
    54,
  );

  ctx.fillStyle = '#94a3b8';
  ctx.font = '12px monospace';
  const tsText = `Generated: ${metadata.generatedAt}`;
  const tsWidth = ctx.measureText(tsText).width;
  ctx.fillText(tsText, outWidth - tsWidth - 24, 30);

  // Draw captured WebGL globe preserving aspect ratio
  const stageX = 20;
  const stageY = headerHeight + 12;
  ctx.fillStyle = '#050812';
  ctx.fillRect(stageX, stageY, stageWidth, stageHeight);

  const scale = Math.min(stageWidth / sourceCanvas.width, stageHeight / sourceCanvas.height);
  const drawW = Math.round(sourceCanvas.width * scale);
  const drawH = Math.round(sourceCanvas.height * scale);
  const drawX = stageX + Math.round((stageWidth - drawW) / 2);
  const drawY = stageY + Math.round((stageHeight - drawH) / 2);

  try {
    ctx.drawImage(sourceCanvas, drawX, drawY, drawW, drawH);
    // Probe pixel read to detect CORS canvas taint early with an informative error.
    ctx.getImageData(drawX, drawY, 1, 1);
  } catch (err) {
    if (err instanceof DOMException && err.name === 'SecurityError') {
      throw new Error(
        'Export blocked by browser cross-origin (CORS) security policy on texture assets.',
      );
    }
    throw new Error('Failed to read rendered 3D WebGL frame for PNG export.');
  }

  // Footer metadata & legend panel
  const footerY = stageY + stageHeight + 12;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(20, footerY, stageWidth, footerHeight - 10);
  ctx.strokeStyle = '#24324d';
  ctx.strokeRect(20, footerY, stageWidth, footerHeight - 10);

  let y = footerY + 24;
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 13px monospace';
  for (const line of wrapLines(
    ctx,
    `Coordinate: ${metadata.coordinateText}    |    Status: ${metadata.statusText}`,
    stageWidth - 36,
  )) {
    ctx.fillText(line, 36, y);
    y += 18;
  }

  y += 4;
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '13px system-ui, -apple-system, sans-serif';
  for (const line of wrapLines(
    ctx,
    `Sample Result (${metadata.productId} · ${metadata.observationPeriod}): ${metadata.valueText}`,
    stageWidth - 36,
  )) {
    ctx.fillText(line, 36, y);
    y += 18;
  }
  ctx.fillStyle = '#94a3b8';
  ctx.font = '11px system-ui, -apple-system, sans-serif';
  ctx.fillText(metadata.uncertaintyQualityNotice, 36, y);
  y += 16;
  if (metadata.rangeWarningNotice) {
    ctx.fillStyle = '#fbbf24';
    for (const line of wrapLines(ctx, metadata.rangeWarningNotice, stageWidth - 36)) {
      ctx.fillText(line, 36, y);
      y += 15;
    }
  }

  // Legend color bar
  y += 4;
  const barW = 480;
  const barH = 12;
  const grad = ctx.createLinearGradient(36, y, 36 + barW, y);
  if (visualMode === 'coverage') {
    grad.addColorStop(0, '#22d3ee');
    grad.addColorStop(1, '#22d3ee');
  } else if (visualMode === 'surface') {
    grad.addColorStop(0, '#475569');
    grad.addColorStop(1, '#cbd5e1');
  } else if (legend?.is_ratio) {
    grad.addColorStop(0, '#0d0887');
    grad.addColorStop(0.25, '#7e03a8');
    grad.addColorStop(0.5, '#cc4778');
    grad.addColorStop(0.75, '#f89540');
    grad.addColorStop(1, '#f0f921');
  } else {
    grad.addColorStop(0, '#440154');
    grad.addColorStop(0.25, '#3b528b');
    grad.addColorStop(0.5, '#21918c');
    grad.addColorStop(0.75, '#5ec962');
    grad.addColorStop(1, '#fde725');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(36, y, barW, barH);
  ctx.strokeStyle = '#334155';
  ctx.strokeRect(36, y, barW, barH);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '11px monospace';
  y += barH + 16;
  for (const line of wrapLines(ctx, metadata.legendText, stageWidth - 36)) {
    ctx.fillText(line, 36, y);
    y += 15;
  }

  y += 8;
  ctx.fillStyle = '#fbbf24';
  ctx.font = '11px system-ui, -apple-system, sans-serif';
  for (const line of wrapLines(ctx, `Notice: ${metadata.disclaimer}`, stageWidth - 36)) {
    ctx.fillText(line, 36, y);
    y += 15;
  }

  y += 4;
  ctx.fillStyle = '#94a3b8';
  for (const line of wrapLines(ctx, metadata.isroAttribution, stageWidth - 36)) {
    ctx.fillText(line, 36, y);
    y += 15;
  }
  for (const line of wrapLines(ctx, metadata.nasaAttribution, stageWidth - 36)) {
    ctx.fillText(line, 36, y);
    y += 15;
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    outCanvas.toBlob((result) => {
      if (result) {
        resolve(result);
      } else {
        reject(new Error('PNG encoding failed while generating export image.'));
      }
    }, 'image/png');
  });

  const objectUrl = URL.createObjectURL(blob);
  try {
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
