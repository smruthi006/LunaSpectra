import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { DualGlobeComparison } from '../components/globe/DualGlobeComparison';
import { buildExportMetadata } from '../components/globe/GlobeExport';
import { MultiElementProfilePanel } from '../components/globe/MultiElementProfilePanel';
import { SelectedLocationInterpretation } from '../components/globe/SelectedLocationInterpretation';
import {
  buildMultiElementCsv,
  buildMultiElementHumanSummary,
  describeLegendHuman,
  interpretPixelSample,
} from '../components/globe/sampleInterpretation';
import { pickDefaultExplorerLayerId } from '../components/globe/useExplorerUrlState';
import { LunarExplorerPage } from '../pages/LunarExplorerPage';
import {
  installFetchMock,
  TEST_MAP_AVAILABLE_PRADAN,
  TEST_MAP_LEGEND_AL,
  TEST_MAP_LEGEND_AL_SI,
  TEST_MAP_LEGEND_AL_V1,
  TEST_MULTI_ELEMENT_MISSING_NA,
  TEST_MULTI_ELEMENT_SAMPLE,
  TEST_RASTER_DETAIL_AL,
  TEST_RASTER_DETAIL_AL_SI,
  TEST_RASTER_LAYERS_WITH_V1,
  TEST_RASTER_LAYER_AL_V1,
  TEST_SAMPLE_ALL,
  TEST_SAMPLE_NUMERIC_AL_CAP,
  TEST_SAMPLE_NUMERIC_AL_V1,
  TEST_SAMPLE_NUMERIC_NODATA,
  TEST_SAMPLE_RGBA_AL,
} from './fixtures';
import { renderWithProviders } from './renderWithProviders';

vi.mock('@react-three/fiber', () => ({
  Canvas: ({ children }: { children: ReactNode }) => (
    <div data-testid="mock-r3f-canvas">{children}</div>
  ),
}));

vi.mock('react-leaflet', () => ({
  MapContainer: ({ children }: { children: ReactNode }) => (
    <div data-testid="mock-leaflet-map">{children}</div>
  ),
  SVGOverlay: ({ children }: { children: ReactNode }) => (
    <div data-testid="mock-svg-overlay">{children}</div>
  ),
  ImageOverlay: ({ url }: { url: string }) => <img alt="PRADAN overlay" src={url} />,
  CircleMarker: () => <div data-testid="mock-circle-marker" />,
  useMap: () => ({ fitBounds: vi.fn(), setView: vi.fn(), getZoom: () => 1 }),
  useMapEvents: () => null,
}));

vi.mock('../components/globe/globeTextures', () => ({
  useLunarBaseTexture: () => ({ texture: null, isLoading: false, error: null, retry: vi.fn() }),
  usePradanOverlayTexture: () => ({
    texture: null,
    isLoading: false,
    error: null,
    retry: vi.fn(),
  }),
}));

vi.mock('../components/globe/LunarGlobeScene', () => ({
  LunarGlobeScene: ({
    onSelectCoord,
  }: {
    onSelectCoord: (coord: { latitude: number; longitude: number }) => void;
  }) => (
    <div data-testid="mock-globe-v1">
      <button
        type="button"
        data-testid="mock-v1-click"
        onClick={() => onSelectCoord({ latitude: 29.2085, longitude: -60.4867 })}
      >
        Sample (29.2085, -60.4867)
      </button>
    </div>
  ),
}));

vi.mock('../components/globe/globeCoordinates', async () => {
  const actual = await vi.importActual<typeof import('../components/globe/globeCoordinates')>(
    '../components/globe/globeCoordinates',
  );
  return {
    ...actual,
    detectWebGLSupport: () => true,
  };
});

describe('Phase 3D V1 numeric abundance integration', () => {
  it('defaults to V1 numeric Aluminium layer and groups V1, V2, and L1.5 cleanly', async () => {
    expect(pickDefaultExplorerLayerId(TEST_RASTER_LAYERS_WITH_V1.items)).toBe(
      'ch2_cla_l2_map_al_v1',
    );

    const user = userEvent.setup();
    installFetchMock({
      '/map/availability': {
        ...TEST_MAP_AVAILABLE_PRADAN,
        active_raster_layer_count: 3,
        numeric_abundance_layers_available: true,
        numeric_elements: ['Al'],
        numeric_v1_layer_count: 1,
      },
      '/maps': TEST_RASTER_LAYERS_WITH_V1,
      '/maps/ch2_cla_l2_map_al_v1': {
        ...TEST_RASTER_DETAIL_AL,
        ...TEST_RASTER_LAYER_AL_V1,
        source_filename: 'ch2_cla_l2_map_al_v1.tif',
        xml_filename: 'ch2_cla_l2_map_al_v1.xml',
        checksum_sha256: 'sha1',
        xml_checksum_sha256: 'xmlsha',
        md5_checksum: 'md5',
        description: 'Aluminium wt% V1',
        width: 1000,
        height: 2000,
        band_count: 1,
        data_type: 'float32',
        nodata_value: 0.0,
        scale: 1.0,
        offset: 0.0,
        longitude_convention: 'planetocentric_east_positive_-180_to_180_deg',
        latitude_convention: 'planetocentric_-90_to_90_deg',
        projection_name: 'Simple Cylindrical',
        valid_pixel_count: 441039,
        nodata_pixel_count: 1558961,
        valid_mean: 13.5276,
        valid_median: 14.0716,
        valid_stddev: 3.29,
        validation_warnings: [],
        source_path_reference: 'data/raw/pradan_class/derived_maps_v1_numeric_candidate/al.tif',
        processed_path_reference: 'data/processed/pradan_class/maps/al_v1_overlay.png',
        raster_available: true,
        artifacts: [],
      },
      '/maps/ch2_cla_l2_map_al_v1/legend': TEST_MAP_LEGEND_AL_V1,
      '/maps/ch2_cla_l2_map_al_v1/sample': TEST_SAMPLE_NUMERIC_AL_V1,
      '/maps/ch2_cla_l2_map_al_v2': TEST_RASTER_DETAIL_AL,
      '/maps/ch2_cla_l2_map_al_v2/legend': TEST_MAP_LEGEND_AL,
      '/maps/ch2_cla_l2_map_al_v2/sample': TEST_SAMPLE_RGBA_AL,
      '/maps/ch2_cla_l1-5_map_al-si_combined_v1': TEST_RASTER_DETAIL_AL_SI,
      '/maps/ch2_cla_l1-5_map_al-si_combined_v1/legend': TEST_MAP_LEGEND_AL_SI,
      '/maps/sample-all': TEST_SAMPLE_ALL,
      '/maps/sample-elements': TEST_MULTI_ELEMENT_SAMPLE,
    });

    renderWithProviders(<LunarExplorerPage />, ['/explorer']);

    await waitFor(() => {
      expect(screen.getByText('Numeric elemental abundance — V1')).toBeInTheDocument();
    });
    expect(screen.getByText('Latest elemental visualization — V2')).toBeInTheDocument();
    expect(screen.getByText('Numeric X-ray line-intensity ratios')).toBeInTheDocument();

    // Numeric V1 legend renders numeric wt% ticks & observed range
    const legend = screen.getByLabelText('Active layer colour scale');
    expect(
      within(legend).getByText(/Aluminium abundance scale — Numeric V1 \(wt%\)/i),
    ).toBeVisible();
    expect(within(legend).getByText('7.07 wt% (p2)')).toBeVisible();
    expect(within(legend).getByText('19.24 wt% (p98)')).toBeVisible();

    // Wait for lazy LunarGlobe chunk to mount before clicking
    await waitFor(() => {
      expect(screen.getByTestId('mock-v1-click')).toBeInTheDocument();
    });
    // Click coordinate -> exact V1 wt% result + multi-element profile
    await user.click(screen.getByTestId('mock-v1-click'));

    await waitFor(() => {
      expect(screen.getByText('Aluminium abundance estimate available')).toBeInTheDocument();
    });
    expect(screen.getAllByText('14.07 wt%').length).toBeGreaterThanOrEqual(1);
    await user.click(screen.getByRole('button', { name: 'Coverage mask' }));
    expect(screen.getByLabelText('Active layer colour scale')).not.toHaveTextContent('wt%');
    expect(
      within(screen.getByLabelText('Active layer colour scale')).getByText(/Availability Only/),
    ).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Data overlay' }));
    await user.click(
      screen
        .getAllByRole('button', { name: 'Scientific details' })
        .find((button) => button.closest('[role="tabpanel"]'))!,
    );
    expect(screen.getByText(/Weight percent describes mass fraction/i)).toBeInTheDocument();
    expect(screen.getByText(/No per-pixel uncertainty raster is supplied/i)).toBeInTheDocument();

    // Multi-element profile renders all 5 elements + deterministic summary + non-100% disclosure
    await user.click(screen.getByRole('tab', { name: 'Composition' }));
    await user.click(screen.getByText('How to read this', { selector: 'summary' }));
    await waitFor(() => {
      expect(
        screen.getByText(/Multi-Element V1 Composition Profile \(Al, Fe, Mg, Na, Si\)/i),
      ).toBeInTheDocument();
    });
    expect(screen.getByText(/Why these five elements do not sum to 100%:/i)).toBeInTheDocument();
    expect(screen.getByText(/Na V1 occupies a shifted 1000x2000 affine grid/i)).toBeInTheDocument();

    // Switch to 2D Map preserves active V1 layer & selected coordinate cleanly
    await user.click(screen.getByRole('button', { name: /2D Map/i }));
    await waitFor(() => {
      expect(screen.getByTestId('mock-leaflet-map')).toBeInTheDocument();
    });
    expect(screen.getByRole('tab', { name: 'Composition' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await user.click(screen.getByRole('tab', { name: 'Overview' }));
    expect(screen.getByText('Aluminium abundance estimate available')).toBeInTheDocument();
  });

  it('restores V1 layer from URL params cleanly', async () => {
    installFetchMock({
      '/map/availability': {
        ...TEST_MAP_AVAILABLE_PRADAN,
        numeric_abundance_layers_available: true,
        numeric_v1_layer_count: 1,
      },
      '/maps': TEST_RASTER_LAYERS_WITH_V1,
      '/maps/ch2_cla_l2_map_al_v1': {
        ...TEST_RASTER_DETAIL_AL,
        ...TEST_RASTER_LAYER_AL_V1,
      },
      '/maps/ch2_cla_l2_map_al_v1/legend': TEST_MAP_LEGEND_AL_V1,
      '/maps/ch2_cla_l2_map_al_v1/sample': TEST_SAMPLE_NUMERIC_AL_V1,
      '/maps/sample-all': TEST_SAMPLE_ALL,
      '/maps/sample-elements': TEST_MULTI_ELEMENT_SAMPLE,
    });

    renderWithProviders(<LunarExplorerPage />, [
      '/explorer?view=3d&layer=ch2_cla_l2_map_al_v1&lat=29.2085&lon=-60.4867',
    ]);

    await waitFor(() => {
      expect(screen.getByText('Aluminium abundance estimate available')).toBeInTheDocument();
    });
  });

  it('renders Al saturation warning, nodata explanation, and technical uncertainty flags honestly', async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <SelectedLocationInterpretation
        sample={TEST_SAMPLE_NUMERIC_AL_CAP}
        layer={TEST_RASTER_LAYER_AL_V1}
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(/20\.0 wt%.*upper ceiling/i);
    expect(screen.getAllByText(/not a mineral identification/i).length).toBeGreaterThanOrEqual(1);

    const techToggle = screen.getByRole('button', { name: /Technical details/i });
    await user.click(techToggle);
    expect(
      screen.getByText(/uncertainty_available=false · quality_flags_available=false/i),
    ).toBeInTheDocument();

    const nodataInterp = interpretPixelSample(TEST_SAMPLE_NUMERIC_NODATA, TEST_RASTER_LAYER_AL_V1);
    expect(nodataInterp.heading).toBe('No aluminium abundance value is available at this location');
    expect(nodataInterp.explanation).toMatch(/never|does not mean/i);

    // Ensure V2 RGBA legend never invents wt% numbers or hides why-no-exact-number help
    const v2Legend = describeLegendHuman(TEST_MAP_LEGEND_AL, TEST_RASTER_LAYERS_WITH_V1.items[1]!);
    expect(v2Legend.isNumericAbundance).toBe(false);
    expect(v2Legend.showWhyNoExactNumber).toBe(true);
  });

  it('generates deterministic multi-element summaries, CSV export, and missing Na panel state', () => {
    const fullSummary = buildMultiElementHumanSummary(TEST_MULTI_ELEMENT_SAMPLE);
    expect(fullSummary).toMatch(
      /Al 8\.77 wt%, Fe 19\.94 wt%, Mg 6\.51 wt%, Na 0\.35 wt% and Si 17\.29 wt%/,
    );
    expect(fullSummary).toMatch(/not a complete 100% compositional analysis/i);

    const missingNaSummary = buildMultiElementHumanSummary(TEST_MULTI_ELEMENT_MISSING_NA);
    expect(missingNaSummary).toMatch(
      /while the Na product has no valid coverage at this coordinate/i,
    );

    const csv = buildMultiElementCsv(TEST_MULTI_ELEMENT_SAMPLE);
    expect(csv).toContain('product_id,version,status,value_wt_pct');
    expect(csv).toContain('ch2_cla_l2_map_na_v1,v1,valid,0.34550');
    expect(csv).toContain('Educational visualization, not an official mission report');
    expect(csv).toContain(TEST_MULTI_ELEMENT_SAMPLE.acknowledgement);
    expect(csv).toContain(TEST_MULTI_ELEMENT_SAMPLE.na_grid_epoch_warning);

    renderWithProviders(
      <MultiElementProfilePanel
        data={TEST_MULTI_ELEMENT_MISSING_NA}
        isLoading={false}
        error={null}
        onRetry={vi.fn()}
      />,
    );
    expect(screen.getByText('No valid coverage')).toBeInTheDocument();
  });

  it('displays V1 numeric vs V2 visual comparison compatibility notice and enriched export metadata', () => {
    installFetchMock({
      '/maps/ch2_cla_l2_map_al_v1/legend': TEST_MAP_LEGEND_AL_V1,
      '/maps/ch2_cla_l2_map_al_v2/legend': TEST_MAP_LEGEND_AL,
      '/maps/ch2_cla_l2_map_al_v1/sample': TEST_SAMPLE_NUMERIC_AL_V1,
      '/maps/ch2_cla_l2_map_al_v2/sample': TEST_SAMPLE_RGBA_AL,
    });

    renderWithProviders(
      <DualGlobeComparison
        layers={TEST_RASTER_LAYERS_WITH_V1.items}
        initialLeftLayerId="ch2_cla_l2_map_al_v1"
        opacity={0.85}
        visualMode="data"
        showGrid={false}
        selectedCoord={{ latitude: 29.2085, longitude: -60.4867 }}
        resetCounter={0}
        flyTarget={null}
        onSelectCoord={vi.fn()}
        onHoverCoord={vi.fn()}
        onExitComparison={vi.fn()}
        onFallbackTo2D={vi.fn()}
      />,
    );

    expect(
      screen.getByText(/V1 numeric vs V2 visual comparison for Al:.*Values are never subtracted/i),
    ).toBeInTheDocument();

    const exportMeta = buildExportMetadata({
      layer: TEST_RASTER_LAYER_AL_V1,
      visualMode: 'data',
      selectedCoord: { latitude: 29.2085, longitude: -60.4867 },
      sample: TEST_SAMPLE_NUMERIC_AL_CAP,
      legend: TEST_MAP_LEGEND_AL_V1,
    });
    expect(exportMeta.valueText).toContain('20.00 wt%');
    expect(exportMeta.observationPeriod).toBe('2021-04-01 to 2022-08-31');
    expect(exportMeta.uncertaintyQualityNotice).toMatch(/unavailable/i);
    expect(exportMeta.rangeWarningNotice).toMatch(/20\.0 wt%/);
    const ordinaryExport = buildExportMetadata({
      layer: TEST_RASTER_LAYER_AL_V1,
      visualMode: 'data',
      selectedCoord: { latitude: 29.2085, longitude: -60.4867 },
      sample: TEST_SAMPLE_NUMERIC_AL_V1,
      legend: TEST_MAP_LEGEND_AL_V1,
    });
    expect(ordinaryExport.rangeWarningNotice).toBeNull();
    expect(
      interpretPixelSample(
        TEST_SAMPLE_NUMERIC_AL_V1,
        TEST_RASTER_LAYER_AL_V1,
      ).scientificLimitationsList.join(' '),
    ).not.toContain('upper ceiling');
  });

  it('describes V2 on the left and V1 on the right with the correct product roles', () => {
    installFetchMock({
      '/maps/ch2_cla_l2_map_al_v1/legend': TEST_MAP_LEGEND_AL_V1,
      '/maps/ch2_cla_l2_map_al_v2/legend': TEST_MAP_LEGEND_AL,
    });
    renderWithProviders(
      <DualGlobeComparison
        layers={TEST_RASTER_LAYERS_WITH_V1.items}
        initialLeftLayerId="ch2_cla_l2_map_al_v2"
        opacity={0.85}
        visualMode="data"
        showGrid={false}
        selectedCoord={null}
        resetCounter={0}
        flyTarget={null}
        onSelectCoord={vi.fn()}
        onHoverCoord={vi.fn()}
        onExitComparison={vi.fn()}
        onFallbackTo2D={vi.fn()}
      />,
    );
    expect(screen.getByText(/V1 numeric vs V2 visual comparison for Al:/)).toHaveTextContent(
      'Aluminium abundance — Numeric V1 supplies derived Float32 wt% values',
    );
  });
});
