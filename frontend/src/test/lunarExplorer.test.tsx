import type { ReactNode } from 'react';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MapAvailabilitySchema,
  PixelSampleSchema,
  RasterLayersResponseSchema,
} from '../api/schemas';
import { clearStoredLocationHistory } from '../components/globe/GlobeLocationHistory';
import { LunarGlobe } from '../components/globe/LunarGlobe';
import type { LunarGlobeSceneProps } from '../components/globe/LunarGlobeScene';
import * as globeCoordinates from '../components/globe/globeCoordinates';
import { DashboardPage } from '../pages/DashboardPage';
import { LunarExplorerPage } from '../pages/LunarExplorerPage';
import {
  installFetchMock,
  TEST_DATASETS,
  TEST_ELEMENTS,
  TEST_HEALTH,
  TEST_MAP_AVAILABLE_PRADAN,
  TEST_MAP_LEGEND_AL,
  TEST_MAP_LEGEND_AL_SI,
  TEST_MAPS_SUMMARY,
  TEST_OBSERVATIONS,
  TEST_RASTER_DETAIL_AL,
  TEST_RASTER_DETAIL_AL_SI,
  TEST_RASTER_LAYERS,
  TEST_SAMPLE_ALL,
  TEST_SAMPLE_NODATA_AL_SI,
  TEST_SAMPLE_RGBA_AL,
  TEST_SAMPLE_VALID_AL_SI,
  TEST_SUMMARY,
} from './fixtures';
import { renderWithProviders } from './renderWithProviders';
import { syntheticReport } from './reportFixtures';

const textureMockState = {
  baseLoading: false,
  baseError: null as string | null,
  overlayLoading: false,
  overlayError: null as string | null,
  lastOverlayUrl: null as string | null,
  retrySpy: vi.fn(),
};

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }: { children: ReactNode }) => (
    <div data-testid="mock-leaflet-map">{children}</div>
  ),
  SVGOverlay: ({ children }: { children: ReactNode }) => (
    <div data-testid="mock-svg-overlay">{children}</div>
  ),
  ImageOverlay: ({ url, opacity }: { url: string; opacity: number }) => (
    <img alt="PRADAN raster overlay" src={url} data-opacity={String(opacity)} />
  ),
  CircleMarker: ({ center }: { center: [number, number] }) => (
    <div data-testid="mock-circle-marker" data-center={center.join(',')} />
  ),
  useMap: () => ({ fitBounds: vi.fn(), setView: vi.fn(), getZoom: () => 1 }),
  useMapEvents: () => null,
}));

vi.mock('@react-three/fiber', () => ({
  Canvas: ({ children }: { children: ReactNode }) => (
    <div data-testid="mock-r3f-canvas">{children}</div>
  ),
}));

vi.mock('../components/globe/globeTextures', () => ({
  useLunarBaseTexture: () => ({
    texture: null,
    isLoading: textureMockState.baseLoading,
    error: textureMockState.baseError,
    retry: vi.fn(),
  }),
  usePradanOverlayTexture: (imageUrl: string | undefined) => {
    textureMockState.lastOverlayUrl = imageUrl ?? null;
    return {
      texture: null,
      isLoading: textureMockState.overlayLoading,
      error: textureMockState.overlayError,
      retry: textureMockState.retrySpy,
    };
  },
}));

vi.mock('../components/globe/LunarGlobeScene', () => ({
  LunarGlobeScene: ({
    opacity,
    visualMode,
    showGrid,
    selectedCoord,
    resetCounter,
    flyTarget,
    captureCanvasRef,
    onSelectCoord,
    onHoverCoord,
  }: LunarGlobeSceneProps) => {
    if (captureCanvasRef) {
      const dummy = document.createElement('canvas');
      dummy.width = 400;
      dummy.height = 300;
      captureCanvasRef.current = () => dummy;
    }
    return (
      <div
        data-testid="mock-globe-scene"
        data-opacity={String(opacity)}
        data-visual={visualMode}
        data-grid={String(showGrid)}
        data-reset-counter={String(resetCounter)}
        data-fly={flyTarget ? `${flyTarget.coord.latitude},${flyTarget.coord.longitude}` : 'none'}
        data-selected={
          selectedCoord ? `${selectedCoord.latitude},${selectedCoord.longitude}` : 'none'
        }
      >
        <button
          type="button"
          data-testid="mock-globe-click-covered"
          onClick={() => onSelectCoord({ latitude: 10, longitude: 20 })}
        >
          Simulate covered click (10, 20)
        </button>
        <button
          type="button"
          data-testid="mock-globe-click-nodata"
          onClick={() => onSelectCoord({ latitude: -85, longitude: 10 })}
        >
          Simulate nodata click (-85, 10)
        </button>
        <button
          type="button"
          data-testid="mock-globe-hover"
          onClick={() => onHoverCoord({ latitude: 12.421, longitude: 48.17 })}
        >
          Simulate hover
        </button>
        <button
          type="button"
          data-testid="mock-globe-hover-leave"
          onClick={() => onHoverCoord(null)}
        >
          Simulate hover leave
        </button>
      </div>
    );
  },
}));

function installDefaultPradanMocks() {
  installFetchMock({
    '/map/availability': TEST_MAP_AVAILABLE_PRADAN,
    '/maps': TEST_RASTER_LAYERS,
    '/maps/ch2_cla_l2_map_al_v2': TEST_RASTER_DETAIL_AL,
    '/maps/ch2_cla_l2_map_al_v2/legend': TEST_MAP_LEGEND_AL,
    '/maps/ch2_cla_l1-5_map_al-si_combined_v1': TEST_RASTER_DETAIL_AL_SI,
    '/maps/ch2_cla_l1-5_map_al-si_combined_v1/legend': TEST_MAP_LEGEND_AL_SI,
    '/maps/ch2_cla_l2_map_al_v2/sample?latitude=10&longitude=20': TEST_SAMPLE_RGBA_AL,
    '/maps/ch2_cla_l2_map_al_v2/sample?latitude=0&longitude=-90': {
      ...TEST_SAMPLE_RGBA_AL,
      requested_coordinate: {
        ...TEST_SAMPLE_RGBA_AL.requested_coordinate,
        latitude: 0,
        longitude: -90,
      },
    },
    '/maps/ch2_cla_l1-5_map_al-si_combined_v1/sample?latitude=10&longitude=20':
      TEST_SAMPLE_VALID_AL_SI,
    '/maps/ch2_cla_l1-5_map_al-si_combined_v1/sample?latitude=0&longitude=-90': {
      ...TEST_SAMPLE_VALID_AL_SI,
      requested_coordinate: {
        ...TEST_SAMPLE_VALID_AL_SI.requested_coordinate,
        latitude: 0,
        longitude: -90,
      },
    },
    '/maps/ch2_cla_l1-5_map_al-si_combined_v1/sample?latitude=-85&longitude=10':
      TEST_SAMPLE_NODATA_AL_SI,
    '/maps/sample-all?latitude=10&longitude=20': TEST_SAMPLE_ALL,
    '/maps/sample-all?latitude=0&longitude=-90': TEST_SAMPLE_ALL,
    '/maps/sample-all?latitude=-85&longitude=10': {
      ...TEST_SAMPLE_ALL,
      samples: [TEST_SAMPLE_NODATA_AL_SI],
    },
  });
  return vi.spyOn(globalThis, 'fetch');
}

function countSampleRequests(fetchSpy: {
  mock: { calls: ReadonlyArray<ReadonlyArray<unknown>> };
}): number {
  return fetchSpy.mock.calls.filter(([input]) => {
    const url =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.toString()
          : input instanceof Request
            ? input.url
            : '';
    return url.includes('/sample');
  }).length;
}

describe('3D Globe & 2D Leaflet Lunar Explorer integration', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    clearStoredLocationHistory();
    textureMockState.baseLoading = false;
    textureMockState.baseError = null;
    textureMockState.overlayLoading = false;
    textureMockState.overlayError = null;
    textureMockState.lastOverlayUrl = null;
    textureMockState.retrySpy = vi.fn();
    vi.spyOn(globeCoordinates, 'detectWebGLSupport').mockReturnValue(true);
  });

  it('validates extended PRADAN Zod schemas', () => {
    expect(MapAvailabilitySchema.parse(TEST_MAP_AVAILABLE_PRADAN).raster_maps_available).toBe(true);
    expect(RasterLayersResponseSchema.parse(TEST_RASTER_LAYERS).total_items).toBe(2);
    expect(PixelSampleSchema.parse(TEST_SAMPLE_VALID_AL_SI).value).toBeCloseTo(1.48);
  });

  it('requires a coordinate and opens the report builder from the selected globe location', async () => {
    installDefaultPradanMocks();
    const original = globalThis.fetch;
    globalThis.fetch = (input, init) =>
      (typeof input === 'string' ? input : input instanceof URL ? input.href : input.url).includes(
        '/reports/location-data',
      )
        ? Promise.resolve(new Response(JSON.stringify(syntheticReport()), { status: 200 }))
        : original(input, init);
    renderWithProviders(<LunarExplorerPage />);
    await screen.findByTestId('mock-globe-scene');
    expect(screen.getByRole('button', { name: 'Generate Location Report' })).toBeDisabled();
    expect(
      screen.getByText(/Select a lunar location before generating a report\./),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByTestId('mock-globe-click-covered'));
    const action = screen.getByRole('button', { name: 'Generate Location Report' });
    expect(action).toBeEnabled();
    await userEvent.click(action);
    expect(
      await screen.findByRole('dialog', { name: 'Location report builder' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Return to explorer' })).toBeInTheDocument();
  });

  it('defaults to 3D Globe, handles hover, click sampling, layer switch, opacity, and 2D switch', async () => {
    const user = userEvent.setup();
    const fetchSpy = installDefaultPradanMocks();

    renderWithProviders(<LunarExplorerPage />);

    await waitFor(() => {
      expect(screen.getByTestId('mock-globe-scene')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('mock-leaflet-map')).not.toBeInTheDocument();

    const mode3dButton = screen.getByRole('button', { name: '3D Globe' });
    const mode2dButton = screen.getByRole('button', { name: '2D Map' });
    expect(mode3dButton).toHaveAttribute('aria-pressed', 'true');
    expect(mode2dButton).toHaveAttribute('aria-pressed', 'false');

    // Expandable scientific notice details
    const detailsBtn = screen.getByRole('button', { name: /Scientific details/i });
    expect(detailsBtn).toHaveAttribute('aria-expanded', 'false');
    await user.click(detailsBtn);
    expect(detailsBtn).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/No calcium \(Ca\) derived map/i)).toBeInTheDocument();

    // Hover updates local readout WITHOUT issuing backend /sample calls
    const callCountBeforeHover = fetchSpy.mock.calls.length;
    await user.click(screen.getByTestId('mock-globe-hover'));
    expect(screen.getAllByText(/12\.421° N, 48\.170° E/i).length).toBeGreaterThan(0);
    expect(fetchSpy.mock.calls.length).toBe(callCountBeforeHover);
    await user.click(screen.getByTestId('mock-globe-hover-leave'));
    expect(screen.getByText(/Hover globe for lat\/lon/i)).toBeInTheDocument();

    // Opacity slider updates 3D scene
    const slider = screen.getByLabelText(/Overlay Opacity/i);
    fireEvent.change(slider, { target: { value: '0.55' } });
    expect(screen.getByTestId('mock-globe-scene')).toHaveAttribute('data-opacity', '0.55');

    // Click on globe over Al (RGBA) shows plain-language explanation first & preserves technical details
    await user.click(screen.getByTestId('mock-globe-click-covered'));
    await waitFor(() => {
      expect(
        screen.getByText('Aluminium map data is available at this location'),
      ).toBeInTheDocument();
    });
    expect(screen.getAllByText('Map coverage available').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Exact percentage unavailable/i).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Withheld scalar wt%/i)).not.toBeInTheDocument();

    // Expanding Technical details reveals RGBA & technical badges
    await user.click(screen.getByRole('button', { name: /Technical details/i }));
    expect(screen.getByText(/Withheld scalar wt% · RGBA\(68, 1, 84, 255\)/i)).toBeInTheDocument();

    // Switch to Al/Si ratio layer and observe plain-language ratio value + auxiliary band under details
    await user.click(screen.getByRole('radio', { name: /Al\/Si Line Intensity Ratio Map/i }));
    await waitFor(() => {
      expect(screen.getByText('Aluminium-to-silicon X-ray ratio available')).toBeInTheDocument();
    });
    expect(screen.getAllByText('1.48').length).toBeGreaterThan(0);
    expect(screen.getByText(/Al\/Si X-ray intensity ratio scale/i)).toBeInTheDocument();
    const ratioTechBtn = screen.getByRole('button', { name: /Technical details/i });
    if (ratioTechBtn.getAttribute('aria-expanded') === 'false') {
      await user.click(ratioTechBtn);
    }
    expect(screen.getAllByText('Auxiliary band unlabelled').length).toBeGreaterThan(0);

    // Switch to 2D Map preserves active layer (Al/Si) and opacity
    await user.click(mode2dButton);
    await waitFor(() => {
      expect(screen.getByTestId('mock-leaflet-map')).toBeInTheDocument();
    });
    expect(screen.queryByTestId('mock-globe-scene')).not.toBeInTheDocument();
    expect(screen.getByAltText('PRADAN raster overlay')).toHaveAttribute(
      'src',
      expect.stringContaining('ch2_cla_l1-5_map_al-si_combined_v1'),
    );
    expect(screen.getByAltText('PRADAN raster overlay')).toHaveAttribute('data-opacity', '0.55');

    // Return to 3D Globe, inspect nodata, and clear selection
    await user.click(screen.getByRole('button', { name: '3D Globe' }));
    await waitFor(() => {
      expect(screen.getByTestId('mock-globe-scene')).toBeInTheDocument();
    });
    await user.click(screen.getByTestId('mock-globe-click-nodata'));
    await waitFor(() => {
      expect(
        screen.getByText('No Al/Si X-ray ratio is available at this location'),
      ).toBeInTheDocument();
    });
    await user.click(screen.getByRole('button', { name: /Clear selected lunar coordinate/i }));
    expect(screen.getByTestId('mock-globe-scene')).toHaveAttribute('data-selected', 'none');
  });

  it('handles coordinate search validation, longitude normalization, fly-to, presets, graticule, and visual modes', async () => {
    const user = userEvent.setup();
    const fetchSpy = installDefaultPradanMocks();

    renderWithProviders(<LunarExplorerPage />);
    await waitFor(() => {
      expect(screen.getByTestId('mock-globe-scene')).toBeInTheDocument();
    });

    // Camera presets move camera cleanly WITHOUT calling backend /sample
    const callsBeforePresets = countSampleRequests(fetchSpy);
    await user.click(screen.getByRole('button', { name: 'Far side' }));
    expect(screen.getByTestId('mock-globe-scene')).toHaveAttribute('data-fly', '0,180');
    await user.click(screen.getByRole('button', { name: 'North pole' }));
    expect(screen.getByTestId('mock-globe-scene')).toHaveAttribute('data-fly', '85,0');
    await user.click(screen.getByRole('button', { name: 'Reset' }));
    expect(screen.getByTestId('mock-globe-scene')).toHaveAttribute('data-reset-counter', '1');
    const callsAfterPresets = countSampleRequests(fetchSpy);
    expect(callsAfterPresets).toBe(callsBeforePresets);

    // Toggle Graticule
    const gridBtn = screen.getByRole('button', { name: /Graticule:/i });
    const initialGrid = gridBtn.getAttribute('aria-pressed') === 'true';
    await user.click(gridBtn);
    expect(screen.getByTestId('mock-globe-scene')).toHaveAttribute(
      'data-grid',
      String(!initialGrid),
    );

    // Coordinate Search validation rejects invalid latitude
    const latInput = screen.getByLabelText(/Latitude/i);
    const lonInput = screen.getByLabelText(/Longitude/i);
    await user.clear(latInput);
    await user.type(latInput, '95');
    await user.click(screen.getByRole('button', { name: /Fly to & Sample Coordinate/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/Latitude must be within \[-90°, 90°\]/i);

    // Coordinate Search accepts 270 -> normalizes to -90, flies camera, and samples backend
    await user.clear(latInput);
    await user.type(latInput, '0');
    await user.clear(lonInput);
    await user.type(lonInput, '270');
    await user.click(screen.getByRole('button', { name: /Fly to & Sample Coordinate/i }));

    expect(
      screen.getByText(/Normalized longitude 270° to East-positive -90\.00°/i),
    ).toBeInTheDocument();
    expect(screen.getByTestId('mock-globe-scene')).toHaveAttribute('data-fly', '0,-90');
    await waitFor(() => {
      expect(
        screen.getByText('Aluminium map data is available at this location'),
      ).toBeInTheDocument();
    });

    // Switch visualization modes: Coverage mask & Lunar surface
    await user.click(screen.getByRole('button', { name: 'Coverage mask' }));
    expect(screen.getByTestId('mock-globe-scene')).toHaveAttribute('data-visual', 'coverage');
    expect(screen.getByText(/Availability Only/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Lunar surface' }));
    expect(screen.getByTestId('mock-globe-scene')).toHaveAttribute('data-visual', 'surface');
    expect(screen.getByText(/while Lunar surface reference view is active/i)).toBeInTheDocument();

    // Clicking the globe in Surface mode must not call /sample
    const beforeSurfaceClick = countSampleRequests(fetchSpy);
    await user.click(screen.getByTestId('mock-globe-click-covered'));
    const afterSurfaceClick = countSampleRequests(fetchSpy);
    expect(afterSurfaceClick).toBe(beforeSurfaceClick);
  });

  it('restores a shared camera preset without replacing the selected sampling coordinate', async () => {
    installDefaultPradanMocks();
    renderWithProviders(<LunarExplorerPage />, ['/explorer?view=3d&lat=10&lon=20&preset=north']);
    await waitFor(() => {
      expect(screen.getByTestId('mock-globe-scene')).toHaveAttribute('data-fly', '85,0');
    });
    expect(screen.getByTestId('mock-globe-scene')).toHaveAttribute('data-selected', '10,20');
  });

  it('restores state from URL parameters, supports copy-link feedback, history replay, and dual comparison', async () => {
    const user = userEvent.setup();
    installDefaultPradanMocks();

    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true,
    });

    renderWithProviders(<LunarExplorerPage />, [
      '/explorer?view=3d&layer=ch2_cla_l1-5_map_al-si_combined_v1&lat=10&lon=20&opacity=0.7&visual=coverage&grid=0&preset=far',
    ]);

    // Restores layer (Al/Si), opacity (0.7), visual mode (coverage), grid (false), and auto-samples (10, 20)
    await waitFor(() => {
      expect(screen.getByText('Aluminium-to-silicon X-ray ratio available')).toBeInTheDocument();
    });
    expect(screen.getAllByText('1.48').length).toBeGreaterThan(0);
    const scene = screen.getByTestId('mock-globe-scene');
    expect(scene).toHaveAttribute('data-opacity', '0.7');
    expect(scene).toHaveAttribute('data-visual', 'coverage');
    expect(scene).toHaveAttribute('data-grid', 'false');

    // Copy link success feedback
    await user.click(screen.getByRole('button', { name: /Copy link/i }));
    await waitFor(() => {
      expect(screen.getByText(/Shareable explorer URL copied to clipboard/i)).toBeInTheDocument();
    });
    expect(writeTextMock).toHaveBeenCalledTimes(1);

    // Copy link failure feedback when clipboard rejects
    writeTextMock.mockRejectedValueOnce(new Error('Permission denied'));
    await user.click(screen.getByRole('button', { name: /Copy link/i }));
    await waitFor(() => {
      expect(screen.getByText(/Could not copy automatically/i)).toBeInTheDocument();
    });

    // Clear history button clears recent inspection list
    expect(screen.getByRole('button', { name: /Clear history/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Clear history/i }));
    expect(screen.getByText(/No inspected points yet this session/i)).toBeInTheDocument();

    // Export visualization triggers in JSDOM cleanly (mock 2D canvas context on export target or expect informative error if JSDOM canvas lacks 2D ctx)
    await user.click(screen.getByRole('button', { name: /Export visualization/i }));
    await waitFor(() => {
      expect(
        screen.getByText(
          /Unable to create 2D export canvas context|Exported educational visualization PNG/i,
        ),
      ).toBeInTheDocument();
    });

    // Optional Dual Globe Comparison mode
    await user.click(screen.getByRole('button', { name: /Compare globes/i }));
    await waitFor(() => {
      expect(screen.getByText(/Synchronized Dual-Globe Comparison/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Unit & semantic mismatch guard/i)).toBeInTheDocument();
    expect(screen.getAllByTestId('mock-globe-scene')).toHaveLength(2);

    await user.click(screen.getAllByRole('button', { name: /Return to single globe/i })[0]!);
    await waitFor(() => {
      expect(screen.queryByText(/Synchronized Dual-Globe Comparison/i)).not.toBeInTheDocument();
    });
  });

  it('shows texture loading and recoverable error states in 3D view', () => {
    const firstLayer = TEST_RASTER_LAYERS.items[0]!;
    textureMockState.overlayLoading = true;

    const { rerender } = renderWithProviders(
      <LunarGlobe
        layer={firstLayer}
        layers={TEST_RASTER_LAYERS.items}
        imageUrl="http://127.0.0.1:8000/api/v1/maps/ch2_cla_l2_map_al_v2/image?variant=overlay"
        opacity={0.85}
        visualMode="data"
        showGrid={true}
        hoverCoord={null}
        selectedCoord={null}
        sample={null}
        sampleLoading={false}
        legend={TEST_MAP_LEGEND_AL}
        resetCounter={0}
        flyTarget={null}
        onSelectCoord={vi.fn()}
        onHoverCoord={vi.fn()}
        onClearSelection={vi.fn()}
        onSelectLayer={vi.fn()}
        onChangeOpacity={vi.fn()}
        onChangeVisualMode={vi.fn()}
        onToggleGrid={vi.fn()}
        onResetView={vi.fn()}
        onSwitchTo2D={vi.fn()}
      />,
    );
    expect(screen.getByText(/Wrapping PRADAN layer overlay/i)).toBeInTheDocument();

    textureMockState.overlayLoading = false;
    textureMockState.overlayError = 'HTTP 503 while loading texture';
    rerender(
      <LunarGlobe
        layer={firstLayer}
        layers={TEST_RASTER_LAYERS.items}
        imageUrl="http://127.0.0.1:8000/api/v1/maps/ch2_cla_l2_map_al_v2/image?variant=overlay"
        opacity={0.85}
        visualMode="data"
        showGrid={true}
        hoverCoord={null}
        selectedCoord={null}
        sample={null}
        sampleLoading={false}
        legend={TEST_MAP_LEGEND_AL}
        resetCounter={0}
        flyTarget={null}
        onSelectCoord={vi.fn()}
        onHoverCoord={vi.fn()}
        onClearSelection={vi.fn()}
        onSelectLayer={vi.fn()}
        onChangeOpacity={vi.fn()}
        onChangeVisualMode={vi.fn()}
        onToggleGrid={vi.fn()}
        onResetView={vi.fn()}
        onSwitchTo2D={vi.fn()}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(/HTTP 503 while loading texture/i);
    expect(screen.getByRole('button', { name: /Retry Overlay/i })).toBeInTheDocument();
  });

  it('falls back gracefully to 2D Map when WebGL is unavailable', async () => {
    const user = userEvent.setup();
    vi.spyOn(globeCoordinates, 'detectWebGLSupport').mockReturnValue(false);
    installDefaultPradanMocks();

    renderWithProviders(<LunarExplorerPage />);
    await waitFor(() => {
      expect(screen.getByText(/WebGL Context Unavailable in This Browser/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Switch to Accessible 2D Map/i }));
    await waitFor(() => {
      expect(screen.getByTestId('mock-leaflet-map')).toBeInTheDocument();
    });
  });

  it('displays backend error state cleanly when PRADAN API fails', async () => {
    installFetchMock({
      '/map/availability': new TypeError('Failed to fetch'),
      '/maps': new TypeError('Failed to fetch'),
    });

    renderWithProviders(<LunarExplorerPage />);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Retry/i })).toBeInTheDocument();
    });
  });

  it('renders PRADAN summary counts and ML guard status on Dashboard', async () => {
    installFetchMock({
      '/health': TEST_HEALTH,
      '/dataset/summary': TEST_SUMMARY,
      '/datasets': TEST_DATASETS,
      '/elements': TEST_ELEMENTS,
      '/map/availability': TEST_MAP_AVAILABLE_PRADAN,
      '/maps/summary': TEST_MAPS_SUMMARY,
      '/observations': TEST_OBSERVATIONS,
    });

    renderWithProviders(<DashboardPage />);

    await waitFor(() => {
      expect(screen.getByText(/PRADAN Derived Lunar Maps \(2 active\)/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/ML Sample: Withheld/i)).toBeInTheDocument();
  });
});
