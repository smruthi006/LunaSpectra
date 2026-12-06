import type { MapBounds } from '../../types/api';

export interface LunarCoordinate {
  latitude: number;
  longitude: number;
}

export interface CartesianPoint {
  x: number;
  y: number;
  z: number;
}

export const LUNAR_GLOBE_RADIUS = 1;
export const LUNAR_OVERLAY_RADIUS = 1.003;
export const LUNAR_GRATICULE_RADIUS = 1.006;
export const LUNAR_MARKER_RADIUS = 1.014;
export const DEFAULT_CAMERA_POSITION: readonly [number, number, number] = [2.65, 0.55, 0.35];
export const DEFAULT_CAMERA_DISTANCE = 2.75;

export type VisualizationMode = 'data' | 'coverage' | 'surface';
export type CameraPresetId = 'near' | 'far' | 'north' | 'south' | 'custom';

export interface CameraPresetDefinition {
  id: Exclude<CameraPresetId, 'custom'>;
  label: string;
  center: LunarCoordinate;
  distance: number;
  description: string;
}

/**
 * Deterministic planetocentric camera presets.
 * Polar presets target +-85 deg rather than +-90 deg to avoid OrbitControls polar gimbal lock
 * while framing the lunar polar region cleanly.
 */
export const CAMERA_PRESETS: readonly CameraPresetDefinition[] = [
  {
    id: 'near',
    label: 'Near side',
    center: { latitude: 0, longitude: 0 },
    distance: DEFAULT_CAMERA_DISTANCE,
    description: 'Centered at 0° N, 0° E (sub-Earth lunar near side)',
  },
  {
    id: 'far',
    label: 'Far side',
    center: { latitude: 0, longitude: 180 },
    distance: DEFAULT_CAMERA_DISTANCE,
    description: 'Centered at 0° N, 180° E (lunar far side antimeridian)',
  },
  {
    id: 'north',
    label: 'North pole',
    center: { latitude: 85, longitude: 0 },
    distance: DEFAULT_CAMERA_DISTANCE,
    description: 'Centered at 85° N, 0° E (north polar view)',
  },
  {
    id: 'south',
    label: 'South pole',
    center: { latitude: -85, longitude: 0 },
    distance: DEFAULT_CAMERA_DISTANCE,
    description: 'Centered at 85° S, 0° E (south polar / SPA view)',
  },
] as const;

export const VISUALIZATION_MODE_OPTIONS: ReadonlyArray<{
  id: VisualizationMode;
  label: string;
  description: string;
}> = [
  {
    id: 'data',
    label: 'Data overlay',
    description: 'NASA LROC lunar texture with selected PRADAN layer',
  },
  {
    id: 'coverage',
    label: 'Coverage mask',
    description: 'Binary availability footprint from alpha/nodata mask only (not concentration)',
  },
  {
    id: 'surface',
    label: 'Lunar surface',
    description: 'NASA LROC reference surface without scientific overlay',
  },
];

export type CoordinateParseResult =
  | {
      ok: true;
      coord: LunarCoordinate;
      longitudeWasNormalized: boolean;
      normalizedNotice: string | null;
    }
  | {
      ok: false;
      latError?: string;
      lonError?: string;
      message: string;
    };

const POLE_EPSILON = 1e-9;

function normalizeNegativeZero(value: number): number {
  return Object.is(value, -0) ? 0 : value;
}

function roundDegrees(value: number, decimals = 4): number {
  const factor = 10 ** decimals;
  return normalizeNegativeZero(Math.round(value * factor) / factor);
}

/** Clamp a finite planetocentric latitude into [-90, 90] degrees. */
export function clampLatitude(latitudeDeg: number): number {
  if (!Number.isFinite(latitudeDeg)) return 0;
  return normalizeNegativeZero(Math.max(-90, Math.min(90, latitudeDeg)));
}

/**
 * Wrap any finite longitude into East-positive [-180, 180] degrees.
 * Preserves exact -180 and +180 boundary values and converts -0 to 0.
 */
export function wrapLongitude(longitudeDeg: number): number {
  if (!Number.isFinite(longitudeDeg)) return 0;
  if (longitudeDeg === 180 || longitudeDeg === -180) {
    return longitudeDeg;
  }
  const wrapped = ((((longitudeDeg + 180) % 360) + 360) % 360) - 180;
  return normalizeNegativeZero(wrapped);
}

/**
 * Convert a local 3D point on Three.js default SphereGeometry into
 * planetocentric lunar latitude [-90, 90] and East-positive longitude [-180, 180].
 *
 * Three.js SphereGeometry(phiStart = 0, phiLength = 2*PI) maps equirectangular
 * image U in [0, 1] (lon in [-180, +180]) and V in [0, 1] (lat in [-90, +90]) as:
 *   x =  r * cos(lat) * cos(lon)
 *   y =  r * sin(lat)
 *   z = -r * cos(lat) * sin(lon)
 *
 * This preserves East-positive longitude counter-clockwise around the +Y North pole,
 * matching NASA SVS CGI Moon Kit lroc_color_2k.jpg and PRADAN GeoTIFF overlays.
 */
export function cartesianToLunarLatLon(point: CartesianPoint): LunarCoordinate {
  const { x, y, z } = point;
  const radius = Math.hypot(x, y, z);
  if (!Number.isFinite(radius) || radius < 1e-12) {
    return { latitude: 0, longitude: 0 };
  }

  const sinLat = Math.max(-1, Math.min(1, y / radius));
  const latitudeDeg = clampLatitude((Math.asin(sinLat) * 180) / Math.PI);

  const equatorialRadius = Math.hypot(x, z);
  if (equatorialRadius < POLE_EPSILON * radius) {
    return {
      latitude: roundDegrees(latitudeDeg),
      longitude: 0,
    };
  }

  const longitudeDeg = wrapLongitude((Math.atan2(-z, x) * 180) / Math.PI);
  return {
    latitude: roundDegrees(latitudeDeg),
    longitude: roundDegrees(longitudeDeg),
  };
}

/**
 * Convert planetocentric latitude [-90, 90] and East-positive longitude [-180, 180]
 * into local 3D Cartesian coordinates on Three.js default SphereGeometry.
 */
export function lunarLatLonToCartesian(
  latitudeDeg: number,
  longitudeDeg: number,
  radius = LUNAR_GLOBE_RADIUS,
): [number, number, number] {
  const clampedLat = clampLatitude(latitudeDeg);
  const wrappedLon = wrapLongitude(longitudeDeg);
  const latRad = (clampedLat * Math.PI) / 180;
  const lonRad = (wrappedLon * Math.PI) / 180;
  const cosLat = Math.cos(latRad);

  const x = normalizeNegativeZero(radius * cosLat * Math.cos(lonRad));
  const y = normalizeNegativeZero(radius * Math.sin(latRad));
  const z = normalizeNegativeZero(-radius * cosLat * Math.sin(lonRad));
  return [x, y, z];
}

/** Validate and normalize user-entered coordinate strings to planetocentric degrees. */
export function parseCoordinateInputs(latRaw: string, lonRaw: string): CoordinateParseResult {
  const latTrimmed = latRaw.trim();
  const lonTrimmed = lonRaw.trim();

  if (latTrimmed.length === 0) {
    return { ok: false, latError: 'Latitude is required.', message: 'Enter a valid latitude.' };
  }
  if (lonTrimmed.length === 0) {
    return {
      ok: false,
      lonError: 'Longitude is required.',
      message: 'Enter a valid longitude.',
    };
  }

  const parsedLat = Number(latTrimmed);
  const parsedLon = Number(lonTrimmed);

  if (!Number.isFinite(parsedLat)) {
    return {
      ok: false,
      latError: 'Latitude must be a finite number.',
      message: 'Latitude must be a finite number between -90° and 90°.',
    };
  }
  if (parsedLat < -90 || parsedLat > 90) {
    return {
      ok: false,
      latError: 'Latitude must be within [-90°, 90°].',
      message: 'Latitude must be between -90° and 90°.',
    };
  }
  if (!Number.isFinite(parsedLon)) {
    return {
      ok: false,
      lonError: 'Longitude must be a finite number.',
      message: 'Longitude must be a finite number.',
    };
  }

  const normalizedLat = roundDegrees(parsedLat, 4);
  const wrappedLon = roundDegrees(wrapLongitude(parsedLon), 4);
  const longitudeWasNormalized = Math.abs(wrappedLon - parsedLon) > 1e-4;

  return {
    ok: true,
    coord: {
      latitude: normalizedLat,
      longitude: wrappedLon,
    },
    longitudeWasNormalized,
    normalizedNotice: longitudeWasNormalized
      ? `Normalized longitude ${parsedLon}° to East-positive ${wrappedLon.toFixed(2)}°.`
      : null,
  };
}

/** Format latitude as e.g. `12.421° N` or `45.000° S`. */
export function formatLunarLatitude(latitudeDeg: number, decimals = 3): string {
  const clamped = clampLatitude(latitudeDeg);
  const hemi = clamped >= 0 ? 'N' : 'S';
  return `${Math.abs(clamped).toFixed(decimals)}° ${hemi}`;
}

/** Format East-positive longitude consistently as e.g. `48.170° E` or `120.000° W (E-pos)`. */
export function formatEastLongitude(longitudeDeg: number, decimals = 3): string {
  const wrapped = wrapLongitude(longitudeDeg);
  return `${wrapped.toFixed(decimals)}° E`;
}

/** Check whether a lunar coordinate falls within a layer's geographic bounding box. */
export function isCoordinateWithinBounds(coord: LunarCoordinate, bounds: MapBounds): boolean {
  return (
    coord.latitude >= bounds.south &&
    coord.latitude <= bounds.north &&
    coord.longitude >= bounds.west &&
    coord.longitude <= bounds.east
  );
}

export interface SphericalVector3 {
  x: number;
  y: number;
  z: number;
}

/**
 * Compute shortest spherical interpolation between two 3D vectors around `(0, 0, 0)`,
 * guaranteeing shortest-path angular motion across +-180 deg boundaries.
 */
export function interpolateSphericalDirection(
  start: SphericalVector3,
  end: SphericalVector3,
  alpha: number,
): SphericalVector3 {
  const startLen = Math.max(0.1, Math.hypot(start.x, start.y, start.z));
  const endLen = Math.max(0.1, Math.hypot(end.x, end.y, end.z));

  const sx = start.x / startLen;
  const sy = start.y / startLen;
  const sz = start.z / startLen;

  const ex = end.x / endLen;
  const ey = end.y / endLen;
  const ez = end.z / endLen;

  const dot = Math.max(-1, Math.min(1, sx * ex + sy * ey + sz * ez));
  const dist = startLen + (endLen - startLen) * alpha;

  if (dot > 0.999999) {
    return { x: ex * dist, y: ey * dist, z: ez * dist };
  }

  let rx: number;
  let ry: number;
  let rz: number;
  let angle: number;

  if (dot < -0.999999) {
    // 180-degree opposite hemispheres: rotate around lunar +Y North axis
    rx = 0;
    ry = 1;
    rz = 0;
    angle = Math.PI * alpha;
  } else {
    // Cross product axis = start x end
    const cx = sy * ez - sz * ey;
    const cy = sz * ex - sx * ez;
    const cz = sx * ey - sy * ex;
    const cLen = Math.hypot(cx, cy, cz) || 1;
    rx = cx / cLen;
    ry = cy / cLen;
    rz = cz / cLen;
    angle = Math.acos(dot) * alpha;
  }

  // Rodrigues' rotation formula on unit start vector
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  const kDotS = rx * sx + ry * sy + rz * sz;
  const ux = ry * sz - rz * sy;
  const uy = rz * sx - rx * sz;
  const uz = rx * sy - ry * sx;

  const nx = sx * cosA + ux * sinA + rx * kDotS * (1 - cosA);
  const ny = sy * cosA + uy * sinA + ry * kDotS * (1 - cosA);
  const nz = sz * cosA + uz * sinA + rz * kDotS * (1 - cosA);

  return { x: nx * dist, y: ny * dist, z: nz * dist };
}

export interface GraticuleLabelSpec {
  id: string;
  text: string;
  coord: LunarCoordinate;
  isPrimary: boolean;
}

export const SPARSE_GRATICULE_LABELS: readonly GraticuleLabelSpec[] = [
  { id: 'eq-0', text: '0° N, 0° E', coord: { latitude: 0, longitude: 0 }, isPrimary: true },
  { id: 'eq-90e', text: '90° E', coord: { latitude: 0, longitude: 90 }, isPrimary: false },
  { id: 'eq-90w', text: '-90° E', coord: { latitude: 0, longitude: -90 }, isPrimary: false },
  { id: 'eq-180', text: '±180° E', coord: { latitude: 0, longitude: 180 }, isPrimary: false },
  { id: 'lat-30n', text: '30° N', coord: { latitude: 30, longitude: 0 }, isPrimary: false },
  { id: 'lat-30s', text: '30° S', coord: { latitude: -30, longitude: 0 }, isPrimary: false },
  { id: 'lat-60n', text: '60° N', coord: { latitude: 60, longitude: 0 }, isPrimary: false },
  { id: 'lat-60s', text: '60° S', coord: { latitude: -60, longitude: 0 }, isPrimary: false },
] as const;

export interface GraticuleGeometryBuffers {
  primaryPositions: Float32Array;
  majorPositions: Float32Array;
  minorPositions: Float32Array;
}

/**
 * Generate pure line-segment vertex buffers for lunar meridians and parallels
 * directly via `lunarLatLonToCartesian` so the graticule aligns identically with
 * coordinate conversion and Three.js SphereGeometry UVs.
 */
export function buildGraticuleGeometryBuffers(
  radius = LUNAR_GRATICULE_RADIUS,
): GraticuleGeometryBuffers {
  const primary: number[] = [];
  const major: number[] = [];
  const minor: number[] = [];

  const latStep = 4;
  const lonStep = 4;

  for (let lat = -75; lat <= 75; lat += 15) {
    const target = lat === 0 ? primary : lat % 30 === 0 ? major : minor;
    for (let lon = -180; lon < 180; lon += lonStep) {
      const a = lunarLatLonToCartesian(lat, lon, radius);
      const b = lunarLatLonToCartesian(lat, lon + lonStep, radius);
      target.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    }
  }

  for (let lon = -180; lon < 180; lon += 15) {
    const target = lon === 0 ? primary : lon % 30 === 0 ? major : minor;
    for (let lat = -88; lat < 88; lat += latStep) {
      const nextLat = Math.min(88, lat + latStep);
      const a = lunarLatLonToCartesian(lat, lon, radius);
      const b = lunarLatLonToCartesian(nextLat, lon, radius);
      target.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    }
  }

  return {
    primaryPositions: new Float32Array(primary),
    majorPositions: new Float32Array(major),
    minorPositions: new Float32Array(minor),
  };
}

/** Safely detect browser WebGL support without throwing in restricted/JSDOM contexts. */
export function detectWebGLSupport(): boolean {
  if (typeof document === 'undefined') {
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    return gl !== null;
  } catch {
    return false;
  }
}
