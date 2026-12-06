import { Html } from '@react-three/drei';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import {
  buildGraticuleGeometryBuffers,
  LUNAR_GRATICULE_RADIUS,
  lunarLatLonToCartesian,
  SPARSE_GRATICULE_LABELS,
} from './globeCoordinates';

const NO_OP_RAYCAST = () => null;

function createLineGeometry(positions: Float32Array): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  return geometry;
}

export interface LunarGraticuleProps {
  visible: boolean;
  showLabels?: boolean;
}

export function LunarGraticule({ visible, showLabels = true }: LunarGraticuleProps) {
  const geometries = useMemo(() => {
    const buffers = buildGraticuleGeometryBuffers(LUNAR_GRATICULE_RADIUS);
    return {
      primary: createLineGeometry(buffers.primaryPositions),
      major: createLineGeometry(buffers.majorPositions),
      minor: createLineGeometry(buffers.minorPositions),
    };
  }, []);

  const labelCoords = useMemo(
    () =>
      SPARSE_GRATICULE_LABELS.map((item) => ({
        ...item,
        position: lunarLatLonToCartesian(
          item.coord.latitude,
          item.coord.longitude,
          LUNAR_GRATICULE_RADIUS + 0.012,
        ),
      })),
    [],
  );

  useEffect(() => {
    return () => {
      geometries.primary.dispose();
      geometries.major.dispose();
      geometries.minor.dispose();
    };
  }, [geometries]);

  if (!visible) {
    return null;
  }

  return (
    <group name="lunar-graticule">
      <lineSegments geometry={geometries.minor} raycast={NO_OP_RAYCAST}>
        <lineBasicMaterial color="#64748b" transparent opacity={0.22} depthWrite={false} />
      </lineSegments>
      <lineSegments geometry={geometries.major} raycast={NO_OP_RAYCAST}>
        <lineBasicMaterial color="#94a3b8" transparent opacity={0.42} depthWrite={false} />
      </lineSegments>
      <lineSegments geometry={geometries.primary} raycast={NO_OP_RAYCAST}>
        <lineBasicMaterial color="#38bdf8" transparent opacity={0.58} depthWrite={false} />
      </lineSegments>

      {showLabels
        ? labelCoords.map((label) => (
            <Html
              key={label.id}
              position={label.position}
              center
              zIndexRange={[1, 0]}
              style={{ pointerEvents: 'none', userSelect: 'none' }}
            >
              <span
                className={`whitespace-nowrap rounded px-1 py-0.5 font-mono text-[10px] leading-none shadow-sm ${
                  label.isPrimary
                    ? 'border border-sky-400/50 bg-slate-950/80 text-sky-300'
                    : 'bg-slate-950/65 text-slate-300'
                }`}
              >
                {label.text}
              </span>
            </Html>
          ))
        : null}
    </group>
  );
}
