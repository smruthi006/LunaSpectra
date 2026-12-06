import { type ThreeEvent } from '@react-three/fiber';
import { type MutableRefObject, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { MapBounds } from '../../types/api';
import {
  type CameraFlyTarget,
  GlobeCameraController,
  type SharedCameraPose,
} from './GlobeCameraController';
import {
  cartesianToLunarLatLon,
  LUNAR_GLOBE_RADIUS,
  LUNAR_MARKER_RADIUS,
  LUNAR_OVERLAY_RADIUS,
  lunarLatLonToCartesian,
  type LunarCoordinate,
  type VisualizationMode,
} from './globeCoordinates';
import { LunarGraticule } from './LunarGraticule';

const NO_OP_RAYCAST = () => null;
const HOVER_THROTTLE_MS = 45;

const OVERLAY_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const OVERLAY_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uOverlayMap;
  uniform float uOpacity;
  uniform float uHasOverlay;
  uniform float uVisualMode; // 0.0 = data overlay, 1.0 = coverage mask, 2.0 = lunar surface
  uniform vec4 uBounds; // x = west, y = south, z = east, w = north
  varying vec2 vUv;

  void main() {
    if (uHasOverlay < 0.5 || uVisualMode > 1.5) {
      discard;
    }

    // SphereGeometry standard UV: u in [0, 1] -> [-180, +180] E, v in [0, 1] -> [-90, +90] N
    float lon = mix(-180.0, 180.0, vUv.x);
    float lat = mix(-90.0, 90.0, vUv.y);

    float lonSpan = max(uBounds.z - uBounds.x, 1e-6);
    float latSpan = max(uBounds.w - uBounds.y, 1e-6);

    float uLayer = (lon - uBounds.x) / lonSpan;
    float vLayer = (lat - uBounds.y) / latSpan;

    if (uLayer < 0.0 || uLayer > 1.0 || vLayer < 0.0 || vLayer > 1.0) {
      discard;
    }

    vec4 texel = texture2D(uOverlayMap, vec2(uLayer, vLayer));
    // Coverage derives strictly from genuine overlay alpha / nodata mask (never RGB brightness).
    if (texel.a <= 0.004) {
      discard;
    }

    if (uVisualMode > 0.5) {
      // High-contrast uniform cyan coverage mask indicating spatial availability only.
      gl_FragColor = vec4(0.133, 0.827, 0.933, clamp(uOpacity * 0.78, 0.15, 0.85));
      return;
    }

    gl_FragColor = vec4(texel.rgb, texel.a * uOpacity);
  }
`;

function visualModeToShaderFloat(mode: VisualizationMode): number {
  if (mode === 'coverage') return 1.0;
  if (mode === 'surface') return 2.0;
  return 0.0;
}

interface SelectedMarkerProps {
  coord: LunarCoordinate;
}

function SelectedLocationMarker({ coord }: SelectedMarkerProps) {
  const position = useMemo(
    () => lunarLatLonToCartesian(coord.latitude, coord.longitude, LUNAR_MARKER_RADIUS),
    [coord.latitude, coord.longitude],
  );

  const ringQuaternion = useMemo(() => {
    const normal = new THREE.Vector3(position[0], position[1], position[2]).normalize();
    return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
  }, [position]);

  const pinGeometry = useMemo(() => new THREE.SphereGeometry(0.015, 16, 16), []);
  const ringGeometry = useMemo(() => new THREE.RingGeometry(0.022, 0.032, 32), []);

  useEffect(() => {
    return () => {
      pinGeometry.dispose();
      ringGeometry.dispose();
    };
  }, [pinGeometry, ringGeometry]);

  return (
    <group position={position}>
      <mesh geometry={pinGeometry} raycast={NO_OP_RAYCAST}>
        <meshBasicMaterial color="#f59e0b" />
      </mesh>
      <mesh geometry={ringGeometry} quaternion={ringQuaternion} raycast={NO_OP_RAYCAST}>
        <meshBasicMaterial color="#38bdf8" side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

export interface LunarGlobeSceneProps {
  baseTexture: THREE.Texture | null;
  overlayTexture: THREE.Texture | null;
  bounds: MapBounds;
  opacity: number;
  visualMode: VisualizationMode;
  showGrid: boolean;
  showGridLabels?: boolean;
  selectedCoord: LunarCoordinate | null;
  resetCounter: number;
  flyTarget: CameraFlyTarget | null;
  captureCanvasRef?: MutableRefObject<(() => HTMLCanvasElement) | null>;
  externalPose?: SharedCameraPose | null;
  onCameraPoseChange?: (pose: SharedCameraPose) => void;
  onSelectCoord: (coord: LunarCoordinate) => void;
  onHoverCoord: (coord: LunarCoordinate | null) => void;
}

export function LunarGlobeScene({
  baseTexture,
  overlayTexture,
  bounds,
  opacity,
  visualMode,
  showGrid,
  showGridLabels = true,
  selectedCoord,
  resetCounter,
  flyTarget,
  captureCanvasRef,
  externalPose,
  onCameraPoseChange,
  onSelectCoord,
  onHoverCoord,
}: LunarGlobeSceneProps) {
  const baseMeshRef = useRef<THREE.Mesh>(null);
  const pointerDownRef = useRef<{ x: number; y: number } | null>(null);
  const lastHoverEmitRef = useRef<number>(0);

  const baseGeometry = useMemo(() => new THREE.SphereGeometry(LUNAR_GLOBE_RADIUS, 96, 64), []);
  const overlayGeometry = useMemo(() => new THREE.SphereGeometry(LUNAR_OVERLAY_RADIUS, 96, 64), []);

  const placeholderTexture = useMemo<THREE.Texture>(() => {
    const tex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1, THREE.RGBAFormat);
    tex.needsUpdate = true;
    return tex;
  }, []);

  const overlayUniforms = useMemo(
    () => ({
      uOverlayMap: { value: placeholderTexture },
      uOpacity: { value: opacity },
      uHasOverlay: { value: 0 },
      uVisualMode: { value: visualModeToShaderFloat(visualMode) },
      uBounds: { value: new THREE.Vector4(-180, -90, 180, 90) },
    }),
    // Intentional single creation per mount; uniform values are synced in useEffect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [placeholderTexture],
  );

  const overlayMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: OVERLAY_VERTEX_SHADER,
        fragmentShader: OVERLAY_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        uniforms: overlayUniforms,
      }),
    [overlayUniforms],
  );

  useEffect(() => {
    overlayUniforms.uOverlayMap.value = overlayTexture ?? placeholderTexture;
    overlayUniforms.uHasOverlay.value = overlayTexture ? 1.0 : 0.0;
    overlayUniforms.uOpacity.value = opacity;
    overlayUniforms.uVisualMode.value = visualModeToShaderFloat(visualMode);
    overlayUniforms.uBounds.value.set(bounds.west, bounds.south, bounds.east, bounds.north);
  }, [
    overlayUniforms,
    overlayTexture,
    placeholderTexture,
    opacity,
    visualMode,
    bounds.west,
    bounds.south,
    bounds.east,
    bounds.north,
  ]);

  useEffect(() => {
    return () => {
      baseGeometry.dispose();
      overlayGeometry.dispose();
      overlayMaterial.dispose();
      placeholderTexture.dispose();
    };
  }, [baseGeometry, overlayGeometry, overlayMaterial, placeholderTexture]);

  function extractSurfaceCoordinate(event: ThreeEvent<PointerEvent | MouseEvent>): LunarCoordinate {
    const mesh = baseMeshRef.current;
    if (!mesh) {
      return cartesianToLunarLatLon(event.point);
    }
    const localPoint = mesh.worldToLocal(event.point.clone());
    return cartesianToLunarLatLon(localPoint);
  }

  function handlePointerDown(event: ThreeEvent<PointerEvent>) {
    pointerDownRef.current = { x: event.clientX, y: event.clientY };
  }

  function handlePointerMove(event: ThreeEvent<PointerEvent>) {
    if ((event.nativeEvent.buttons & 1) !== 0) {
      return;
    }
    if (event.nativeEvent.pointerType === 'touch') {
      return;
    }
    const now = performance.now();
    if (now - lastHoverEmitRef.current < HOVER_THROTTLE_MS) {
      return;
    }
    lastHoverEmitRef.current = now;
    onHoverCoord(extractSurfaceCoordinate(event));
  }

  function handlePointerOut() {
    onHoverCoord(null);
  }

  function handleClick(event: ThreeEvent<MouseEvent>) {
    event.stopPropagation();
    const down = pointerDownRef.current;
    pointerDownRef.current = null;
    if (down && Math.hypot(event.clientX - down.x, event.clientY - down.y) > 5) {
      return;
    }
    onSelectCoord(extractSurfaceCoordinate(event));
  }

  return (
    <>
      <color attach="background" args={['#050812']} />
      <ambientLight intensity={1.15} />
      <directionalLight position={[4, 2.5, 2]} intensity={1.35} />
      <hemisphereLight args={['#dbeafe', '#1e293b', 0.35]} />

      <GlobeCameraController
        resetCounter={resetCounter}
        flyTarget={flyTarget}
        captureCanvasRef={captureCanvasRef}
        externalPose={externalPose}
        onCameraPoseChange={onCameraPoseChange}
      />

      <mesh
        ref={baseMeshRef}
        geometry={baseGeometry}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerOut={handlePointerOut}
        onClick={handleClick}
      >
        <meshStandardMaterial
          key={baseTexture ? 'base-tex-ready' : 'base-tex-fallback'}
          map={baseTexture}
          color={baseTexture ? '#ffffff' : '#475569'}
          roughness={0.95}
          metalness={0.02}
        />
      </mesh>

      <mesh geometry={overlayGeometry} material={overlayMaterial} raycast={NO_OP_RAYCAST} />

      <LunarGraticule visible={showGrid} showLabels={showGridLabels} />

      {selectedCoord ? <SelectedLocationMarker coord={selectedCoord} /> : null}
    </>
  );
}
