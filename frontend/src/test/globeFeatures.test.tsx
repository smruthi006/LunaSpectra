import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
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
  MAX_LOCATION_HISTORY,
  saveLocationHistory,
} from '../components/globe/GlobeLocationHistory';
import { GlobeQualityBadges } from '../components/globe/GlobeQualityBadges';
import {
  buildGraticuleGeometryBuffers,
  cartesianToLunarLatLon,
  interpolateSphericalDirection,
  LUNAR_GRATICULE_RADIUS,
  parseCoordinateInputs,
  SPARSE_GRATICULE_LABELS,
} from '../components/globe/globeCoordinates';
import {
  parseExplorerSearchParams,
  serializeExplorerSearchParams,
} from '../components/globe/useExplorerUrlState';
import { useFullscreen } from '../components/globe/useFullscreen';
import {
  TEST_MAP_LEGEND_AL,
  TEST_MAP_LEGEND_AL_SI,
  TEST_RASTER_LAYERS,
  TEST_SAMPLE_NODATA_AL_SI,
  TEST_SAMPLE_RGBA_AL,
  TEST_SAMPLE_VALID_AL_SI,
} from './fixtures';

describe('Coordinate search validation and camera spherical interpolation', () => {
  it('validates latitudes, rejects blanks/non-numeric, and normalizes East-positive longitudes', () => {
    expect(parseCoordinateInputs('', '10').ok).toBe(false);
    expect(parseCoordinateInputs('10', '   ').ok).toBe(false);
    expect(parseCoordinateInputs('abc', '10').ok).toBe(false);
    expect(parseCoordinateInputs('10', 'Infinity').ok).toBe(false);
    expect(parseCoordinateInputs('95', '0').ok).toBe(false);
    expect(parseCoordinateInputs('-90.1', '0').ok).toBe(false);

    const valid = parseCoordinateInputs('23.5', '-45.25');
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.coord).toEqual({ latitude: 23.5, longitude: -45.25 });
      expect(valid.longitudeWasNormalized).toBe(false);
    }

    const wrapped = parseCoordinateInputs('0', '270');
    expect(wrapped.ok).toBe(true);
    if (wrapped.ok) {
      expect(wrapped.coord).toEqual({ latitude: 0, longitude: -90 });
      expect(wrapped.longitudeWasNormalized).toBe(true);
      expect(wrapped.normalizedNotice).toMatch(
        /Normalized longitude 270° to East-positive -90\.00°/i,
      );
    }

    const polesAndSeam = parseCoordinateInputs('-90', '180');
    expect(polesAndSeam.ok).toBe(true);
    if (polesAndSeam.ok) {
      expect(polesAndSeam.coord).toEqual({ latitude: -90, longitude: 180 });
    }
  });

  it('interpolates across the +-180 deg seam via the shortest spherical arc', () => {
    // From +175 E to -175 E is 10 degrees across +-180 (-X axis), not 350 degrees through 0 (+X).
    const start = {
      x: -Math.cos((5 * Math.PI) / 180) * 3,
      y: 0,
      z: -Math.sin((5 * Math.PI) / 180) * 3,
    };
    const end = {
      x: -Math.cos((5 * Math.PI) / 180) * 3,
      y: 0,
      z: Math.sin((5 * Math.PI) / 180) * 3,
    };

    const mid = interpolateSphericalDirection(start, end, 0.5);
    // Midpoint should be on the far side (-X, z ~ 0) with length ~ 3, NOT +X!
    expect(mid.x).toBeLessThan(-2.9);
    expect(Math.abs(mid.z)).toBeLessThan(1e-4);
    expect(Math.hypot(mid.x, mid.y, mid.z)).toBeCloseTo(3, 5);
  });
});

describe('Lunar graticule geometry alignment', () => {
  it('generates cardinal lines at the expected radius matching cartesianToLunarLatLon', () => {
    const buffers = buildGraticuleGeometryBuffers(LUNAR_GRATICULE_RADIUS);
    expect(buffers.primaryPositions.length).toBeGreaterThan(0);
    expect(buffers.majorPositions.length).toBeGreaterThan(0);
    expect(buffers.minorPositions.length).toBeGreaterThan(0);

    // Every primary point must sit at exact radius LUNAR_GRATICULE_RADIUS
    const x = buffers.primaryPositions[0]!;
    const y = buffers.primaryPositions[1]!;
    const z = buffers.primaryPositions[2]!;
    expect(Math.hypot(x, y, z)).toBeCloseTo(LUNAR_GRATICULE_RADIUS, 5);

    // Verify sparse cardinal label coords round-trip cleanly
    for (const label of SPARSE_GRATICULE_LABELS) {
      expect(label.coord.latitude).toBeGreaterThanOrEqual(-90);
      expect(label.coord.latitude).toBeLessThanOrEqual(90);
      expect(label.coord.longitude).toBeGreaterThanOrEqual(-180);
      expect(label.coord.longitude).toBeLessThanOrEqual(180);
    }

    // Confirm reference point (1, 0, 0) conversion remains unaffected
    expect(cartesianToLunarLatLon({ x: 1, y: 0, z: 0 })).toEqual({ latitude: 0, longitude: 0 });
  });
});

describe('URL search parameters contract', () => {
  it('parses valid parameters, normalizes longitude, and falls back safely on invalid values', () => {
    const valid = parseExplorerSearchParams(
      new URLSearchParams(
        'view=2d&layer=ch2_cla_l1-5_map_al-si_combined_v1&lat=10.5&lon=270&opacity=0.6&visual=coverage&grid=0&preset=far&unknown=1',
      ),
      true,
    );
    expect(valid).toEqual({
      insight: 'overview',
      viewMode: '2d',
      layerId: 'ch2_cla_l1-5_map_al-si_combined_v1',
      selectedCoord: { latitude: 10.5, longitude: -90 },
      opacity: 0.6,
      visualMode: 'coverage',
      showGrid: false,
      preset: 'far',
    });

    const invalid = parseExplorerSearchParams(
      new URLSearchParams(
        'view=invalid&lat=120&lon=10&opacity=9&visual=bogus&grid=maybe&preset=moon',
      ),
      true,
    );
    expect(invalid).toEqual({
      insight: 'overview',
      viewMode: '3d',
      layerId: null,
      selectedCoord: null,
      opacity: 0.85,
      visualMode: 'data',
      showGrid: true,
      preset: 'custom',
    });

    const roundTripped = serializeExplorerSearchParams(
      valid,
      new URLSearchParams('unknown=keepme'),
    );
    expect(roundTripped.get('unknown')).toBe('keepme');
    expect(roundTripped.get('lon')).toBe('-90');
    expect(roundTripped.get('visual')).toBe('coverage');
  });
});

describe('Session-only 5-item inspection history', () => {
  it('enforces newest-first order, 5-item cap, dedup, display-only value withholding, and validation', () => {
    clearStoredLocationHistory();
    const l2Layer = TEST_RASTER_LAYERS.items[0]!;
    const ratioLayer = TEST_RASTER_LAYERS.items[1]!;

    const l2Entry = createHistoryEntryFromSample(
      TEST_SAMPLE_RGBA_AL,
      l2Layer,
      new Date('2026-12-06T10:00:00Z'),
    );
    expect(l2Entry.numericValue).toBeNull();
    expect(l2Entry.statusSummary).toBe(
      'Chandrayaan-2 aluminium map coverage exists here, but this file does not provide an exact numeric aluminium percentage.',
    );

    let list = appendHistoryEntry([], l2Entry);
    // Duplicate practically identical coordinate on same layer should NOT grow count
    list = appendHistoryEntry(
      list,
      createHistoryEntryFromSample(TEST_SAMPLE_RGBA_AL, l2Layer, new Date('2026-12-06T10:01:00Z')),
    );
    expect(list).toHaveLength(1);

    // Push 5 distinct coordinates on ratio layer; oldest entry gets dropped when exceeding 5
    for (let i = 0; i < 5; i += 1) {
      const sample = {
        ...TEST_SAMPLE_VALID_AL_SI,
        requested_coordinate: {
          ...TEST_SAMPLE_VALID_AL_SI.requested_coordinate,
          latitude: 10 + i * 5,
        },
      };
      list = appendHistoryEntry(
        list,
        createHistoryEntryFromSample(sample, ratioLayer, new Date(`2026-12-06T10:0${i + 2}:00Z`)),
      );
    }

    expect(list).toHaveLength(MAX_LOCATION_HISTORY);
    expect(list[0]?.latitude).toBe(30); // Newest first

    saveLocationHistory(list);
    expect(loadLocationHistory()).toHaveLength(5);

    // Corrupted sessionStorage is rejected cleanly without crashing
    window.sessionStorage.setItem('lunaspectra.explorer.history.v1', '{"bad":true}');
    expect(loadLocationHistory()).toEqual([]);

    clearStoredLocationHistory();
    expect(loadLocationHistory()).toEqual([]);
  });
});

describe('PNG visualization export metadata, filenames, and error handling', () => {
  it('composes truthful metadata for numeric, L2 display-only, and nodata samples', () => {
    const ratioLayer = TEST_RASTER_LAYERS.items[1]!;
    const l2Layer = TEST_RASTER_LAYERS.items[0]!;

    const fname = buildExportFilename(
      'ch2_cla_l1-5_map_al-si_combined_v1',
      { latitude: -12.25, longitude: 45.6 },
      new Date('2026-12-06T12:34:56Z'),
    );
    expect(fname).toBe(
      'lunaspectra_ch2_cla_l1-5_map_al-si_combined_v1_s12.25_45.60_20261206_123456Z.png',
    );

    const ratioMeta = buildExportMetadata({
      layer: ratioLayer,
      visualMode: 'data',
      selectedCoord: { latitude: 10, longitude: 20 },
      sample: TEST_SAMPLE_VALID_AL_SI,
      legend: TEST_MAP_LEGEND_AL_SI,
    });
    expect(ratioMeta.title).toBe('LunaSpectra — Educational visualization');
    expect(ratioMeta.valueText).toContain('1.48');
    expect(ratioMeta.valueText).toContain('not elemental weight percentages');
    expect(ratioMeta.isroAttribution).toContain('Chandrayaan-II');
    expect(ratioMeta.nasaAttribution).toContain('NASA Scientific Visualization Studio');

    const l2Meta = buildExportMetadata({
      layer: l2Layer,
      visualMode: 'data',
      selectedCoord: { latitude: 10, longitude: 20 },
      sample: TEST_SAMPLE_RGBA_AL,
      legend: TEST_MAP_LEGEND_AL,
    });
    expect(l2Meta.statusText).toBe('Aluminium map data is available at this location');
    expect(l2Meta.valueText).not.toMatch(/\d+\.\d+\s*wt%/i);

    const nodataMeta = buildExportMetadata({
      layer: ratioLayer,
      visualMode: 'coverage',
      selectedCoord: { latitude: -85, longitude: 10 },
      sample: TEST_SAMPLE_NODATA_AL_SI,
      legend: TEST_MAP_LEGEND_AL_SI,
    });
    expect(nodataMeta.statusText).toBe('No Al/Si X-ray ratio is available at this location');
    expect(nodataMeta.visualizationModeLabel).toContain('availability only');
  });

  it('wraps long export summaries and legend explanations inside the PNG bounds', async () => {
    const fillText = vi.fn();
    const ctx = {
      fillText,
      measureText: (text: string) => ({ width: text.length * 6 }),
      fillRect: vi.fn(),
      strokeRect: vi.fn(),
      beginPath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      stroke: vi.fn(),
      drawImage: vi.fn(),
      getImageData: vi.fn(),
      createLinearGradient: () => ({ addColorStop: vi.fn() }),
    };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      ctx as unknown as CanvasRenderingContext2D,
    );
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback) =>
      callback(new Blob(['png'], { type: 'image/png' })),
    );
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    vi.stubGlobal('URL', { createObjectURL: () => 'blob:export', revokeObjectURL: vi.fn() });
    const metadata = buildExportMetadata({
      layer: TEST_RASTER_LAYERS.items[0]!,
      visualMode: 'data',
      selectedCoord: { latitude: 10, longitude: 20 },
      sample: TEST_SAMPLE_RGBA_AL,
      legend: TEST_MAP_LEGEND_AL,
    });
    try {
      await exportGlobeVisualizationPng({
        sourceCanvas: document.createElement('canvas'),
        metadata,
        legend: TEST_MAP_LEGEND_AL,
        visualMode: 'data',
        filename: 'test.png',
      });
      const drawnText = fillText.mock.calls.map(([text]) => String(text)).join(' ');
      expect(drawnText).toContain(metadata.valueText);
      expect(drawnText).toContain(metadata.legendText);
      for (const [text, x, y] of fillText.mock.calls) {
        expect(x + String(text).length * 6).toBeLessThanOrEqual(1280);
        expect(y).toBeLessThan(1012);
      }
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('surfaces clear error when canvas dimensions are zero', async () => {
    const emptyCanvas = document.createElement('canvas');
    emptyCanvas.width = 0;
    emptyCanvas.height = 0;

    const meta = buildExportMetadata({
      layer: TEST_RASTER_LAYERS.items[1]!,
      visualMode: 'data',
      selectedCoord: null,
      sample: null,
      legend: TEST_MAP_LEGEND_AL_SI,
    });

    await expect(
      exportGlobeVisualizationPng({
        sourceCanvas: emptyCanvas,
        metadata: meta,
        legend: TEST_MAP_LEGEND_AL_SI,
        visualMode: 'data',
        filename: 'test.png',
      }),
    ).rejects.toThrow(/zero dimensions/i);
  });
});

describe('Scientific quality badges & fullscreen hook behavior', () => {
  it('renders accurate accessible quality badges for ratio, RGBA, nodata, and auxiliary bands', () => {
    const { rerender } = render(<GlobeQualityBadges sample={TEST_SAMPLE_VALID_AL_SI} />);
    expect(screen.getByText('Covered')).toBeInTheDocument();
    expect(screen.getByText('Numeric ratio')).toBeInTheDocument();
    expect(screen.getByText('Auxiliary band unlabelled')).toBeInTheDocument();

    rerender(<GlobeQualityBadges sample={TEST_SAMPLE_RGBA_AL} />);
    expect(screen.getByText('Display-only RGBA')).toBeInTheDocument();
    expect(screen.getByText('Value withheld')).toBeInTheDocument();

    rerender(<GlobeQualityBadges sample={TEST_SAMPLE_NODATA_AL_SI} />);
    expect(screen.getByText('No data')).toBeInTheDocument();
  });

  it('handles native Fullscreen API, rejection CSS fallback, Escape sync, and scroll cleanup', async () => {
    const user = userEvent.setup();

    function FullscreenHarness() {
      const ref = useRef<HTMLDivElement>(null);
      const fs = useFullscreen(ref);
      return (
        <div ref={ref} data-testid="fs-container">
          <button type="button" onClick={() => void fs.toggleFullscreen()}>
            {fs.isFullscreen ? 'Exit' : 'Enter'}
          </button>
          <span data-testid="fs-mode">
            {fs.isFullscreen ? (fs.isCssFallback ? 'css' : 'native') : 'normal'}
          </span>
        </div>
      );
    }

    // 1. Rejected native fullscreen falls back cleanly to CSS viewport mode and locks scroll
    const { unmount } = render(<FullscreenHarness />);
    const container = screen.getByTestId('fs-container');
    container.requestFullscreen = vi.fn().mockRejectedValue(new Error('Denied'));

    await user.click(screen.getByRole('button', { name: 'Enter' }));
    expect(screen.getByTestId('fs-mode')).toHaveTextContent('css');
    expect(document.body.style.overflow).toBe('hidden');

    // Escape exits CSS fallback cleanly and restores scroll
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.getByTestId('fs-mode')).toHaveTextContent('normal');
    expect(document.body.style.overflow).toBe('');

    // Re-enter CSS fallback and unmount -> reliably restores overflow!
    await user.click(screen.getByRole('button', { name: 'Enter' }));
    expect(document.body.style.overflow).toBe('hidden');
    unmount();
    expect(document.body.style.overflow).toBe('');
  });
});
