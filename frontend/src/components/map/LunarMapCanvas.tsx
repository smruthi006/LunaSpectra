import L from 'leaflet';
import { useEffect, useState } from 'react';
import {
  CircleMarker,
  ImageOverlay,
  MapContainer,
  SVGOverlay,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import type { RasterLayerSummary } from '../../types/api';
import { LunarMapResizeSync } from './LunarMapResizeSync';

const FULL_MOON_BOUNDS: L.LatLngBoundsExpression = [
  [-90, -180],
  [90, 180],
];

const MAX_PAN_BOUNDS: L.LatLngBoundsExpression = [
  [-98, -195],
  [98, 195],
];

interface MapControllerProps {
  resetCounter: number;
  flyTarget?: { seq: number; coord: { latitude: number; longitude: number } } | null;
  onSelectCoord: (coord: { latitude: number; longitude: number }) => void;
  onHoverCoord: (coord: { latitude: number; longitude: number } | null) => void;
}

function LunarMapEventsAndControls({
  resetCounter,
  flyTarget,
  onSelectCoord,
  onHoverCoord,
}: MapControllerProps) {
  const map = useMap();

  useEffect(() => {
    if (resetCounter > 0) {
      map.fitBounds(FULL_MOON_BOUNDS);
    }
  }, [map, resetCounter]);

  useEffect(() => {
    if (flyTarget && typeof map.setView === 'function') {
      map.setView(
        [flyTarget.coord.latitude, flyTarget.coord.longitude],
        Math.max(map.getZoom?.() ?? 2, 2),
      );
    }
  }, [map, flyTarget]);

  useMapEvents({
    click(e) {
      const lat = Math.max(-90, Math.min(90, Number(e.latlng.lat.toFixed(4))));
      const lon = Math.max(-180, Math.min(180, Number(e.latlng.lng.toFixed(4))));
      onSelectCoord({ latitude: lat, longitude: lon });
    },
    mousemove(e) {
      const lat = e.latlng.lat;
      const lon = e.latlng.lng;
      if (lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180) {
        onHoverCoord({ latitude: Number(lat.toFixed(3)), longitude: Number(lon.toFixed(3)) });
      } else {
        onHoverCoord(null);
      }
    },
    mouseout() {
      onHoverCoord(null);
    },
  });

  return null;
}

export interface LunarMapCanvasProps {
  layer: RasterLayerSummary;
  imageUrl: string;
  overlayLabel?: string;
  opacity: number;
  selectedCoord: { latitude: number; longitude: number } | null;
  resetCounter: number;
  flyTarget?: { seq: number; coord: { latitude: number; longitude: number } } | null;
  onSelectCoord: (coord: { latitude: number; longitude: number }) => void;
  onHoverCoord: (coord: { latitude: number; longitude: number } | null) => void;
}

export function LunarMapCanvas({
  layer,
  imageUrl,
  overlayLabel,
  opacity,
  selectedCoord,
  resetCounter,
  flyTarget,
  onSelectCoord,
  onHoverCoord,
}: LunarMapCanvasProps) {
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    setImageError(false);
  }, [imageUrl]);

  const layerBounds: L.LatLngBoundsExpression = [
    [layer.bounds.south, layer.bounds.west],
    [layer.bounds.north, layer.bounds.east],
  ];

  // Grid intervals mapped to SVG viewBox "0 0 360 180" over [[-90,-180],[90,180]]
  const lonLines = [-180, -120, -60, 0, 60, 120, 180];
  const latLines = [-90, -60, -30, 0, 30, 60, 90];

  return (
    <div
      className="relative h-[460px] w-full overflow-hidden rounded-lg border border-lunar-border bg-lunar-bg"
      role="region"
      aria-label="Interactive lunar planetocentric raster map"
    >
      <MapContainer
        crs={L.CRS.Simple}
        center={[0, 0]}
        zoom={1}
        minZoom={0}
        maxZoom={6}
        bounds={FULL_MOON_BOUNDS}
        maxBounds={MAX_PAN_BOUNDS}
        maxBoundsViscosity={0.9}
        attributionControl={true}
        className="lunar-leaflet-container h-full w-full"
      >
        {/* Local planetocentric lunar graticule SVG overlay (no terrestrial web tiles) */}
        <SVGOverlay bounds={FULL_MOON_BOUNDS}>
          <svg viewBox="0 0 360 180" xmlns="http://www.w3.org/2000/svg">
            <rect
              x="0"
              y="0"
              width="360"
              height="180"
              fill="none"
              stroke="#334155"
              strokeWidth="0.6"
            />
            {lonLines.map((lon) => {
              const x = lon + 180;
              const isPrime = lon === 0;
              return (
                <g key={`lon-${lon}`}>
                  <line
                    x1={x}
                    y1={0}
                    x2={x}
                    y2={180}
                    stroke={isPrime ? '#38bdf8' : '#1e293b'}
                    strokeOpacity={isPrime ? 0.45 : 0.8}
                    strokeWidth={isPrime ? 0.5 : 0.35}
                    strokeDasharray={isPrime ? undefined : '2 2'}
                  />
                  <text
                    x={Math.min(352, Math.max(4, x + 1.5))}
                    y={176}
                    fill="#64748b"
                    fontSize="4.5"
                    fontFamily="monospace"
                  >
                    {lon}°
                  </text>
                </g>
              );
            })}
            {latLines.map((lat) => {
              const y = 90 - lat;
              const isEq = lat === 0;
              return (
                <g key={`lat-${lat}`}>
                  <line
                    x1={0}
                    y1={y}
                    x2={360}
                    y2={y}
                    stroke={isEq ? '#38bdf8' : '#1e293b'}
                    strokeOpacity={isEq ? 0.45 : 0.8}
                    strokeWidth={isEq ? 0.5 : 0.35}
                    strokeDasharray={isEq ? undefined : '2 2'}
                  />
                  <text
                    x={3}
                    y={Math.max(6, y - 1.5)}
                    fill="#64748b"
                    fontSize="4.5"
                    fontFamily="monospace"
                  >
                    {lat}°
                  </text>
                </g>
              );
            })}
          </svg>
        </SVGOverlay>

        <ImageOverlay
          key={imageUrl}
          url={imageUrl}
          bounds={layerBounds}
          opacity={opacity}
          attribution="Chandrayaan-2 CLASS / ISRO-ISSDC PRADAN | Planetocentric [-180°, 180°] x [-90°, 90°]"
          eventHandlers={{
            error: () => setImageError(true),
          }}
        />

        {selectedCoord ? (
          <CircleMarker
            center={[selectedCoord.latitude, selectedCoord.longitude]}
            radius={6}
            pathOptions={{
              color: '#38bdf8',
              weight: 2,
              fillColor: '#f59e0b',
              fillOpacity: 0.9,
            }}
          />
        ) : null}

        <LunarMapResizeSync />
        <LunarMapEventsAndControls
          resetCounter={resetCounter}
          flyTarget={flyTarget}
          onSelectCoord={onSelectCoord}
          onHoverCoord={onHoverCoord}
        />
      </MapContainer>

      {imageError ? (
        <div
          role="alert"
          className="pointer-events-none absolute inset-x-4 top-4 z-[500] rounded-md border border-lunar-red/50 bg-lunar-bg/95 px-3 py-2 text-xs text-red-200"
        >
          {overlayLabel ? (
            `${overlayLabel} image artifact is unavailable. Turn off the analysis overlay to continue with source layers.`
          ) : (
            <>
              Processed raster image artifact failed to load from backend endpoint. Verify{' '}
              <code>process_pradan_maps.py</code> has been run.
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}
