import type { ReactNode } from 'react';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  MapAvailabilitySchema,
  PixelSampleSchema,
  RasterLayersResponseSchema,
} from '../api/schemas';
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
  useMap: () => ({ fitBounds: vi.fn() }),
  useMapEvents: () => null,
}));

describe('Leaflet Lunar Explorer & PRADAN map integration', () => {
  it('validates extended PRADAN Zod schemas', () => {
    expect(MapAvailabilitySchema.parse(TEST_MAP_AVAILABLE_PRADAN).raster_maps_available).toBe(true);
    expect(RasterLayersResponseSchema.parse(TEST_RASTER_LAYERS).total_items).toBe(2);
    expect(PixelSampleSchema.parse(TEST_SAMPLE_VALID_AL_SI).value).toBeCloseTo(1.48);
  });

  it('renders categorized layers, switches layers, adjusts opacity, and samples coordinates', async () => {
    const user = userEvent.setup();
    installFetchMock({
      '/map/availability': TEST_MAP_AVAILABLE_PRADAN,
      '/maps': TEST_RASTER_LAYERS,
      '/maps/ch2_cla_l2_map_al_v2': TEST_RASTER_DETAIL_AL,
      '/maps/ch2_cla_l2_map_al_v2/legend': TEST_MAP_LEGEND_AL,
      '/maps/ch2_cla_l1-5_map_al-si_combined_v1': TEST_RASTER_DETAIL_AL_SI,
      '/maps/ch2_cla_l1-5_map_al-si_combined_v1/legend': TEST_MAP_LEGEND_AL_SI,
      '/maps/ch2_cla_l2_map_al_v2/sample?latitude=10&longitude=20': TEST_SAMPLE_RGBA_AL,
      '/maps/ch2_cla_l1-5_map_al-si_combined_v1/sample?latitude=10&longitude=20':
        TEST_SAMPLE_VALID_AL_SI,
      '/maps/ch2_cla_l1-5_map_al-si_combined_v1/sample?latitude=-85&longitude=10':
        TEST_SAMPLE_NODATA_AL_SI,
      '/maps/sample-all?latitude=10&longitude=20': TEST_SAMPLE_ALL,
      '/maps/sample-all?latitude=-85&longitude=10': {
        ...TEST_SAMPLE_ALL,
        samples: [TEST_SAMPLE_NODATA_AL_SI],
      },
    });

    renderWithProviders(<LunarExplorerPage />);

    // 1. Loads real PRADAN layers & visual honesty notice
    await waitFor(() => {
      expect(
        screen.getByText(/Transparent or empty regions represent unavailable or invalid data/i),
      ).toBeInTheDocument();
    });
    expect(
      screen.getByRole('region', { name: /Interactive lunar planetocentric raster map/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /Aluminium \(Al\) Abundance Map/i })).toBeChecked();

    // 2. Raster overlay renders and opacity slider works
    const overlay = screen.getByAltText('PRADAN raster overlay');
    expect(overlay).toHaveAttribute('data-opacity', '0.85');
    const slider = screen.getByLabelText(/Overlay Opacity/i);
    expect(slider).toHaveValue('0.85');

    // 3. Keyboard-accessible coordinate sampling on Al (RGBA display-only)
    const latInput = screen.getByLabelText(/Latitude/i);
    const lonInput = screen.getByLabelText(/Longitude/i);
    await user.clear(latInput);
    await user.type(latInput, '10');
    await user.clear(lonInput);
    await user.type(lonInput, '20');
    await user.click(screen.getByRole('button', { name: /Sample Coordinate/i }));

    await waitFor(() => {
      expect(screen.getByText(/Withheld \(RGBA: 68, 1, 84\)/i)).toBeInTheDocument();
    });

    // 4. Switch to Al/Si ratio layer and observe quantitative float32 value
    await user.click(screen.getByRole('radio', { name: /Al\/Si Line Intensity Ratio Map/i }));
    await waitFor(() => {
      expect(screen.getByText('1.48000')).toBeInTheDocument();
    });
    expect(screen.getByText(/Legend — line intensity ratio/i)).toBeInTheDocument();

    // 5. Nodata pixel response omits fabricated numbers
    await user.clear(latInput);
    await user.type(latInput, '-85');
    await user.clear(lonInput);
    await user.type(lonInput, '10');
    await user.click(screen.getByRole('button', { name: /Sample Coordinate/i }));
    await waitFor(() => {
      expect(screen.getByText(/No Data \/ Unavailable Pixel/i)).toBeInTheDocument();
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
