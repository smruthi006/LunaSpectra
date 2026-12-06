import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  cartesianToLunarLatLon,
  clampLatitude,
  isCoordinateWithinBounds,
  LUNAR_GLOBE_RADIUS,
  lunarLatLonToCartesian,
  wrapLongitude,
} from '../components/globe/globeCoordinates';

describe('lunar globe spherical coordinate conversion', () => {
  it('converts cardinal equator and pole coordinates accurately', () => {
    expect(cartesianToLunarLatLon({ x: 1, y: 0, z: 0 })).toEqual({ latitude: 0, longitude: 0 });
    expect(cartesianToLunarLatLon({ x: 0, y: 0, z: -1 })).toEqual({ latitude: 0, longitude: 90 });
    expect(cartesianToLunarLatLon({ x: 0, y: 0, z: 1 })).toEqual({ latitude: 0, longitude: -90 });
    expect(cartesianToLunarLatLon({ x: 0, y: 1, z: 0 })).toEqual({ latitude: 90, longitude: 0 });
    expect(cartesianToLunarLatLon({ x: 0, y: -1, z: 0 })).toEqual({ latitude: -90, longitude: 0 });

    const antiPositive = cartesianToLunarLatLon({ x: -1, y: 0, z: -0 });
    expect(antiPositive.latitude).toBe(0);
    expect(Math.abs(antiPositive.longitude)).toBe(180);
  });

  it('normalizes negative zero, pole tolerances, and floating-point overshoot', () => {
    expect(Object.is(cartesianToLunarLatLon({ x: 1, y: -0, z: -0 }).latitude, -0)).toBe(false);
    expect(Object.is(cartesianToLunarLatLon({ x: 1, y: 0, z: 0 }).longitude, -0)).toBe(false);

    // Slight floating-point overshoot above unit radius near poles
    const north = cartesianToLunarLatLon({ x: 1e-12, y: 1.0000001, z: -1e-12 });
    expect(north).toEqual({ latitude: 90, longitude: 0 });

    const south = cartesianToLunarLatLon({ x: -1e-12, y: -1.0000001, z: 1e-12 });
    expect(south).toEqual({ latitude: -90, longitude: 0 });

    expect(cartesianToLunarLatLon({ x: 0, y: 0, z: 0 })).toEqual({ latitude: 0, longitude: 0 });
  });

  it('clamps latitudes and wraps longitudes cleanly around +-180 degrees', () => {
    expect(clampLatitude(95)).toBe(90);
    expect(clampLatitude(-95)).toBe(-90);
    expect(clampLatitude(-0)).toBe(0);

    expect(wrapLongitude(180)).toBe(180);
    expect(wrapLongitude(-180)).toBe(-180);
    expect(wrapLongitude(181)).toBeCloseTo(-179);
    expect(wrapLongitude(-181)).toBeCloseTo(179);
    expect(wrapLongitude(360)).toBe(0);
    expect(wrapLongitude(-360)).toBe(0);
    expect(wrapLongitude(540)).toBe(-180);
  });

  it('round-trips arbitrary lunar coordinates across hemispheres and radii', () => {
    const samples: Array<[number, number]> = [
      [0, 0],
      [23.5, 45.25],
      [-42.125, -110.5],
      [67.8, 172.3],
      [-79.4, -168.75],
      [15.0, -0.5],
      [-15.0, 0.5],
    ];

    for (const radius of [LUNAR_GLOBE_RADIUS, 2.5, 1737.4]) {
      for (const [lat, lon] of samples) {
        const [x, y, z] = lunarLatLonToCartesian(lat, lon, radius);
        expect(Math.hypot(x, y, z)).toBeCloseTo(radius, 6);
        const restored = cartesianToLunarLatLon({ x, y, z });
        expect(restored.latitude).toBeCloseTo(lat, 3);
        expect(restored.longitude).toBeCloseTo(lon, 3);
      }
    }
  });

  it('matches Three.js SphereGeometry UV mapping across vertices', () => {
    const geometry = new THREE.SphereGeometry(LUNAR_GLOBE_RADIUS, 24, 12);
    const pos = geometry.getAttribute('position');
    const uv = geometry.getAttribute('uv');

    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const u = uv.getX(i);
      const v = uv.getY(i);

      const expectedLat = -90 + v * 180;
      const converted = cartesianToLunarLatLon({ x, y, z });
      expect(converted.latitude).toBeCloseTo(expectedLat, 2);

      // Skip poles where longitude is degenerate
      if (Math.abs(expectedLat) < 89) {
        const expectedLon = wrapLongitude(-180 + u * 360);
        if (Math.abs(Math.abs(expectedLon) - 180) < 1e-4) {
          expect(Math.abs(converted.longitude)).toBeCloseTo(180, 2);
        } else {
          expect(converted.longitude).toBeCloseTo(expectedLon, 2);
        }
      }
    }

    geometry.dispose();
  });

  it('evaluates bounding-box containment for global and sub-global layers', () => {
    const l2Bounds = { west: -179.674, south: -88.187, east: 179.852, north: 87.999 };
    expect(isCoordinateWithinBounds({ latitude: 0, longitude: 0 }, l2Bounds)).toBe(true);
    expect(isCoordinateWithinBounds({ latitude: 89.5, longitude: 0 }, l2Bounds)).toBe(false);
    expect(isCoordinateWithinBounds({ latitude: 0, longitude: 179.95 }, l2Bounds)).toBe(false);
  });
});
