import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { Crosshair, Info, Layers, MapPin, RotateCcw, ShieldCheck } from 'lucide-react';
import { API_ENDPOINTS } from '../api/endpoints';
import {
  useMapAvailabilityQuery,
  useMapDetailQuery,
  useMapLegendQuery,
  useMapsQuery,
  useSampleAllMapsQuery,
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
import { LunarMapCanvas } from '../components/map/LunarMapCanvas';
import type { PixelSample, RasterLayerSummary } from '../types/api';

function statusBadgeTone(status: string): 'emerald' | 'amber' | 'red' | 'cyan' {
  if (status === 'valid') return 'emerald';
  if (status === 'display_only_rgba' || status === 'valid_with_warnings') return 'amber';
  if (status === 'nodata' || status === 'outside_coverage') return 'cyan';
  return 'red';
}

function formatSampleStatusLabel(sample: PixelSample): string {
  switch (sample.status) {
    case 'valid':
      return 'Valid Quantitative Measurement';
    case 'display_only_rgba':
      return 'Valid Coverage (Display RGBA — scalar wt% LUT absent)';
    case 'nodata':
      return 'No Data / Unavailable Pixel';
    case 'outside_coverage':
      return 'Outside Layer Bounds';
    default:
      return sample.status;
  }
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
                <Badge tone={layer.map_kind === 'elemental_ratio' ? 'cyan' : 'emerald'}>
                  {layer.version}
                </Badge>
              </div>
              <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-lunar-subtle">
                <span>{layer.coverage_percentage.toFixed(2)}% coverage</span>
                <span>{layer.numeric_values_available ? 'Float32 numeric' : 'RGBA overlay'}</span>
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
  const abundanceLayers = useMemo(
    () => layers.filter((l) => l.map_kind === 'elemental_abundance'),
    [layers],
  );
  const ratioLayers = useMemo(
    () => layers.filter((l) => l.map_kind === 'elemental_ratio'),
    [layers],
  );

  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const activeLayer = useMemo(
    () => layers.find((l) => l.product_id === selectedLayerId) ?? layers[0] ?? null,
    [layers, selectedLayerId],
  );
  const effectiveLayerId = activeLayer?.product_id;

  const [opacity, setOpacity] = useState(0.85);
  const [resetCounter, setResetCounter] = useState(0);
  const [hoverCoord, setHoverCoord] = useState<{ latitude: number; longitude: number } | null>(
    null,
  );
  const [selectedCoord, setSelectedCoord] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [latInput, setLatInput] = useState('0');
  const [lonInput, setLonInput] = useState('0');
  const [coordError, setCoordError] = useState<string | null>(null);
  const [sampleAllEnabled, setSampleAllEnabled] = useState(false);

  useEffect(() => {
    if (selectedCoord) {
      setLatInput(String(selectedCoord.latitude));
      setLonInput(String(selectedCoord.longitude));
    }
  }, [selectedCoord]);

  const detailQuery = useMapDetailQuery(effectiveLayerId);
  const legendQuery = useMapLegendQuery(effectiveLayerId);
  const sampleQuery = useSampleMapQuery(effectiveLayerId, selectedCoord);
  const sampleAllQuery = useSampleAllMapsQuery(selectedCoord, sampleAllEnabled);

  function handleCoordSubmit(e: FormEvent) {
    e.preventDefault();
    const parsedLat = Number(latInput);
    const parsedLon = Number(lonInput);
    if (
      !Number.isFinite(parsedLat) ||
      !Number.isFinite(parsedLon) ||
      parsedLat < -90 ||
      parsedLat > 90 ||
      parsedLon < -180 ||
      parsedLon > 180
    ) {
      setCoordError(
        'Enter valid lunar latitude [-90, 90] and East-positive longitude [-180, 180].',
      );
      return;
    }
    setCoordError(null);
    setSelectedCoord({ latitude: parsedLat, longitude: parsedLon });
    setSampleAllEnabled(true);
  }

  function handleSelectOnMap(coord: { latitude: number; longitude: number }) {
    setCoordError(null);
    setSelectedCoord(coord);
    setSampleAllEnabled(true);
  }

  const isLoading = availability.isLoading || mapsQuery.isLoading;
  const topError = availability.error ?? mapsQuery.error;

  return (
    <div className="space-y-6">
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
          {/* Persistent Scientific Visual Honesty Notice (Phase 3B-L) */}
          <Alert tone="warning" title="Scientific Interpretation & Coverage Notice">
            <p className="font-medium text-lunar-text">
              These layers are genuine derived Chandrayaan-2 CLASS map products from ISRO/ISSDC
              PRADAN. Transparent or empty regions represent unavailable or invalid data and are not
              zero abundance.
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-xs">
              <li>
                Map pixels are derived orbital products; spatial coverage does not imply direct
                independent sampling at every displayed screen pixel.
              </li>
              <li>
                Visual color normalization (2nd–98th percentile stretch on ratio maps or
                pre-rendered RGBA colors on L2 abundance maps) is for display only; scientific
                values come strictly from source rasters.
              </li>
              <li>
                <strong>Ratio layers (Al/Si, Mg/Al)</strong> represent line intensity ratios, not
                weight-percent abundance. <strong>No calcium (Ca) derived map</strong> was
                downloaded in this PRADAN bundle.
              </li>
              <li>
                The two non-geolocated <strong>Mendeley CLASS_CHANDRAYAAN2</strong> observations
                remain a separate dataset.
              </li>
            </ul>
          </Alert>

          <div className="grid gap-6 xl:grid-cols-12">
            {/* Left Sidebar: Categorized Layers, Opacity & Coordinates */}
            <aside className="space-y-4 xl:col-span-4">
              <Card className="space-y-4">
                <SectionHeader
                  title="PRADAN Map Layers"
                  subtitle="Grouped strictly by verified map kind & unit"
                  actions={<Layers className="h-4 w-4 text-lunar-accent" aria-hidden="true" />}
                />

                <LayerGroupList
                  title="Elemental Abundance (L2 v2 Display Overlays)"
                  subtitle="Al, Fe, Mg, Na, Si · 3000×3000 RGBA (2021-04 to 2023-05)"
                  layers={abundanceLayers}
                  selectedId={effectiveLayerId ?? null}
                  onSelect={setSelectedLayerId}
                />

                <LayerGroupList
                  title="Elemental Line-Intensity Ratios (L1.5 Float32)"
                  subtitle="Al/Si & Mg/Al · 1024×2048 Float32 (2019-11 to 2024-07)"
                  layers={ratioLayers}
                  selectedId={effectiveLayerId ?? null}
                  onSelect={setSelectedLayerId}
                />
              </Card>

              <Card className="space-y-3">
                <SectionHeader title="Layer Display Controls" subtitle="Opacity & lunar bounds" />
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="raster-opacity" className="text-lunar-muted">
                      Overlay Opacity
                    </label>
                    <span className="font-mono text-lunar-text">{Math.round(opacity * 100)}%</span>
                  </div>
                  <input
                    id="raster-opacity"
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={opacity}
                    onChange={(e) => setOpacity(Number(e.target.value))}
                    className="w-full accent-lunar-accent"
                  />
                </div>

                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setResetCounter((c) => c + 1)}
                  className="w-full justify-center"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reset Lunar View [-180°, 180°]
                </Button>

                <form
                  onSubmit={handleCoordSubmit}
                  className="space-y-2 border-t border-lunar-border pt-3"
                >
                  <p className="text-xs font-medium text-lunar-text">
                    Keyboard Coordinate Sampling (Planetocentric)
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="sample-lat" className="block text-[11px] text-lunar-muted">
                        Latitude (-90..90°)
                      </label>
                      <input
                        id="sample-lat"
                        type="number"
                        step="0.01"
                        min={-90}
                        max={90}
                        value={latInput}
                        onChange={(e) => setLatInput(e.target.value)}
                        className="mt-1 w-full rounded border border-lunar-border bg-lunar-panel px-2 py-1 text-xs font-mono text-lunar-text"
                      />
                    </div>
                    <div>
                      <label htmlFor="sample-lon" className="block text-[11px] text-lunar-muted">
                        Longitude (-180..180°)
                      </label>
                      <input
                        id="sample-lon"
                        type="number"
                        step="0.01"
                        min={-180}
                        max={180}
                        value={lonInput}
                        onChange={(e) => setLonInput(e.target.value)}
                        className="mt-1 w-full rounded border border-lunar-border bg-lunar-panel px-2 py-1 text-xs font-mono text-lunar-text"
                      />
                    </div>
                  </div>
                  {coordError ? <p className="text-[11px] text-red-300">{coordError}</p> : null}
                  <Button type="submit" size="sm" className="w-full justify-center">
                    <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
                    Sample Coordinate
                  </Button>
                </form>
              </Card>
            </aside>

            {/* Right Workspace: Leaflet Map, Legend, Sample & Metadata */}
            <div className="space-y-4 xl:col-span-8">
              <Card className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-lunar-text">
                      {activeLayer.display_name}
                    </h2>
                    <p className="text-xs text-lunar-muted">
                      CRS: Planetocentric Lunar Simple Cylindrical (<code>CRS.Simple</code>, East
                      positive [-180°, 180°]) · Click any pixel to inspect source data
                    </p>
                  </div>
                  <div className="rounded border border-lunar-border bg-lunar-panel px-2.5 py-1 text-xs font-mono text-lunar-cyan">
                    {hoverCoord
                      ? `Cursor: ${hoverCoord.latitude.toFixed(2)}°N, ${hoverCoord.longitude.toFixed(2)}°E`
                      : 'Hover map for lunar lat/lon'}
                  </div>
                </div>

                <LunarMapCanvas
                  layer={activeLayer}
                  imageUrl={API_ENDPOINTS.mapImageUrl(activeLayer.product_id, 'overlay')}
                  opacity={opacity}
                  selectedCoord={selectedCoord}
                  resetCounter={resetCounter}
                  onSelectCoord={handleSelectOnMap}
                  onHoverCoord={setHoverCoord}
                />

                {/* Scientific Legend Bar */}
                <div className="rounded-md border border-lunar-border bg-lunar-panel/50 p-3 text-xs">
                  {legendQuery.isLoading ? (
                    <p className="text-lunar-muted">Loading scientific legend...</p>
                  ) : legendQuery.data ? (
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-lunar-text">
                          Legend — {legendQuery.data.unit}
                        </span>
                        <Badge tone={legendQuery.data.is_ratio ? 'cyan' : 'emerald'}>
                          {legendQuery.data.is_ratio
                            ? 'Derived Line Ratio'
                            : 'L2 Elemental Overlay'}
                        </Badge>
                      </div>
                      <div
                        className="h-3 w-full rounded border border-lunar-border"
                        style={{
                          background: legendQuery.data.is_ratio
                            ? 'linear-gradient(90deg, #0d0887 0%, #7e03a8 35%, #cc4778 65%, #f89540 85%, #f0f921 100%)'
                            : 'linear-gradient(90deg, #440154 0%, #3b528b 33%, #21918c 66%, #fde725 100%)',
                        }}
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-lunar-muted">
                        {legendQuery.data.ticks.length > 0 ? (
                          legendQuery.data.ticks.map((t, i, arr) => (
                            <span key={`${t}-${i}`}>
                              {t}
                              {i === 0 ? ' (p2)' : i === arr.length - 1 ? ' (p98)' : ''}
                            </span>
                          ))
                        ) : (
                          <span>
                            Viridis-style display colors (scalar wt% LUT not in source file)
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-lunar-subtle">
                        <span>Nodata: {legendQuery.data.nodata_label}</span>
                        {legendQuery.data.valid_min !== null &&
                        legendQuery.data.valid_max !== null ? (
                          <span className="font-mono">
                            Source min/max: {legendQuery.data.valid_min.toFixed(4)} –{' '}
                            {legendQuery.data.valid_max.toFixed(4)}
                          </span>
                        ) : null}
                      </div>
                      <p className="text-[11px] text-lunar-muted">{legendQuery.data.disclaimer}</p>
                    </div>
                  ) : null}
                </div>
              </Card>

              {/* Coordinate Sample Panel */}
              <Card className="space-y-4">
                <SectionHeader
                  title="Coordinate Inspection & Pixel Sampling"
                  subtitle="Windowed single-pixel read from genuine source GeoTIFFs"
                  actions={<MapPin className="h-4 w-4 text-lunar-cyan" aria-hidden="true" />}
                />

                {!selectedCoord ? (
                  <p className="text-xs text-lunar-muted">
                    Click anywhere on the lunar map above or enter coordinates in the sidebar to
                    sample the active layer and inspect all compatible layers at that point.
                  </p>
                ) : sampleQuery.isLoading ? (
                  <LoadingSkeleton rows={3} label="Sampling GeoTIFF pixel at selected coordinate" />
                ) : sampleQuery.error ? (
                  <ErrorState
                    error={sampleQuery.error}
                    onRetry={() => void sampleQuery.refetch()}
                  />
                ) : sampleQuery.data ? (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs text-lunar-text">
                        ({sampleQuery.data.requested_coordinate.latitude.toFixed(4)}°,{' '}
                        {sampleQuery.data.requested_coordinate.longitude.toFixed(4)}°)
                        {sampleQuery.data.pixel
                          ? ` · Pixel [col=${sampleQuery.data.pixel.col}, row=${sampleQuery.data.pixel.row}]`
                          : ''}
                      </span>
                      <Badge tone={statusBadgeTone(sampleQuery.data.status)}>
                        {formatSampleStatusLabel(sampleQuery.data)}
                      </Badge>
                    </div>

                    <dl className="grid gap-3 rounded-md border border-lunar-border bg-lunar-panel/40 p-3 text-xs sm:grid-cols-3">
                      <div>
                        <dt className="text-lunar-muted">Element / Ratio</dt>
                        <dd className="mt-0.5 font-semibold text-lunar-text">
                          {sampleQuery.data.element ?? sampleQuery.data.display_name}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-lunar-muted">Measured Value</dt>
                        <dd className="mt-0.5 font-mono text-lunar-text">
                          {sampleQuery.data.valid && sampleQuery.data.value !== null
                            ? `${sampleQuery.data.value.toFixed(5)}`
                            : sampleQuery.data.status === 'display_only_rgba'
                              ? `Withheld (RGBA: ${sampleQuery.data.raw_rgba?.slice(0, 3).join(', ')})`
                              : 'Unavailable / Nodata'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-lunar-muted">Unit</dt>
                        <dd className="mt-0.5 text-lunar-text">{sampleQuery.data.unit}</dd>
                      </div>
                      <div>
                        <dt className="text-lunar-muted">Product ID</dt>
                        <dd className="mt-0.5 font-mono text-lunar-subtle">
                          {sampleQuery.data.product_id}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-lunar-muted">Pixel Resolution</dt>
                        <dd className="mt-0.5 font-mono text-lunar-subtle">
                          {sampleQuery.data.resolution.pixel_size_x.toFixed(4)}° ×{' '}
                          {sampleQuery.data.resolution.pixel_size_y.toFixed(4)}°
                        </dd>
                      </div>
                      <div>
                        <dt className="text-lunar-muted">Source File</dt>
                        <dd className="mt-0.5 truncate font-mono text-lunar-subtle">
                          {sampleQuery.data.source_filename}
                        </dd>
                      </div>
                    </dl>

                    {sampleQuery.data.auxiliary_band_value !== null ? (
                      <p className="text-[11px] text-lunar-muted">
                        <strong>Auxiliary Band 2:</strong>{' '}
                        <code>{sampleQuery.data.auxiliary_band_value.toFixed(5)}</code> —{' '}
                        {sampleQuery.data.auxiliary_band_note}
                      </p>
                    ) : null}

                    {sampleQuery.data.warning ? (
                      <Alert tone="info">{sampleQuery.data.warning}</Alert>
                    ) : null}
                  </div>
                ) : null}

                {/* Sample-All Compatible Layers Table */}
                {selectedCoord && sampleAllQuery.data ? (
                  <div className="space-y-2 border-t border-lunar-border pt-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-semibold text-lunar-text">
                        Sample Across All Active PRADAN Layers (
                        {sampleAllQuery.data.active_layer_count})
                      </h3>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-lunar-border text-[11px] uppercase text-lunar-subtle">
                          <tr>
                            <th className="py-2 pr-3">Layer</th>
                            <th className="py-2 pr-3">Status</th>
                            <th className="py-2 pr-3">Value / Pixel</th>
                            <th className="py-2">Unit</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-lunar-border/60">
                          {sampleAllQuery.data.samples.map((s) => (
                            <tr key={s.product_id}>
                              <td className="py-2 pr-3 font-medium text-lunar-text">
                                {s.element ?? s.product_id}
                              </td>
                              <td className="py-2 pr-3">
                                <Badge tone={statusBadgeTone(s.status)}>{s.status}</Badge>
                              </td>
                              <td className="py-2 pr-3 font-mono text-lunar-text">
                                {s.valid && s.value !== null
                                  ? s.value.toFixed(4)
                                  : s.status === 'display_only_rgba'
                                    ? `RGBA(${s.raw_rgba?.slice(0, 3).join(',')})`
                                    : '—'}
                              </td>
                              <td className="py-2 text-lunar-muted">{s.unit}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : null}
              </Card>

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
                      <dt className="text-lunar-muted">Grid Dimensions & Type</dt>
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
                      <dd className="mt-0.5 text-lunar-text">{detailQuery.data.projection_name}</dd>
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
        </>
      )}
    </div>
  );
}
