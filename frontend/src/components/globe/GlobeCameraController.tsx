import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { type ComponentRef, type MutableRefObject, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  DEFAULT_CAMERA_DISTANCE,
  DEFAULT_CAMERA_POSITION,
  interpolateSphericalDirection,
  type LunarCoordinate,
  lunarLatLonToCartesian,
} from './globeCoordinates';

export interface CameraFlyTarget {
  seq: number;
  coord: LunarCoordinate;
  distance?: number;
}

export interface SharedCameraPose {
  position: [number, number, number];
  target: [number, number, number];
}

export interface GlobeCameraControllerProps {
  resetCounter: number;
  flyTarget: CameraFlyTarget | null;
  captureCanvasRef?: MutableRefObject<(() => HTMLCanvasElement) | null>;
  externalPose?: SharedCameraPose | null;
  onCameraPoseChange?: (pose: SharedCameraPose) => void;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

export function GlobeCameraController({
  resetCounter,
  flyTarget,
  captureCanvasRef,
  externalPose,
  onCameraPoseChange,
}: GlobeCameraControllerProps) {
  const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
  const { camera, gl, scene } = useThree();
  const [reducedMotion, setReducedMotion] = useState(false);

  const animationRef = useRef<{
    active: boolean;
    startPos: THREE.Vector3;
    endPos: THREE.Vector3;
    elapsed: number;
    duration: number;
  }>({
    active: false,
    startPos: new THREE.Vector3(),
    endPos: new THREE.Vector3(),
    elapsed: 0,
    duration: 0.65,
  });

  const isApplyingExternalPoseRef = useRef(false);
  const lastFlySeqRef = useRef<number>(0);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (event: MediaQueryListEvent) => setReducedMotion(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (!captureCanvasRef) return;
    captureCanvasRef.current = () => {
      gl.render(scene, camera);
      return gl.domElement;
    };
    return () => {
      captureCanvasRef.current = null;
    };
  }, [captureCanvasRef, gl, scene, camera]);

  function startTransitionTo(dest: THREE.Vector3) {
    if (reducedMotion) {
      animationRef.current.active = false;
      camera.position.copy(dest);
      camera.lookAt(0, 0, 0);
      if (controlsRef.current) {
        controlsRef.current.target.set(0, 0, 0);
        controlsRef.current.update();
      }
      return;
    }
    animationRef.current.active = true;
    animationRef.current.startPos.copy(camera.position);
    animationRef.current.endPos.copy(dest);
    animationRef.current.elapsed = 0;
    animationRef.current.duration = 0.6;
  }

  useEffect(() => {
    if (resetCounter === 0) return;
    startTransitionTo(
      new THREE.Vector3(
        DEFAULT_CAMERA_POSITION[0],
        DEFAULT_CAMERA_POSITION[1],
        DEFAULT_CAMERA_POSITION[2],
      ),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetCounter]);

  useEffect(() => {
    if (!flyTarget || flyTarget.seq === lastFlySeqRef.current) {
      return;
    }
    lastFlySeqRef.current = flyTarget.seq;
    const safeLat = Math.max(-88, Math.min(88, flyTarget.coord.latitude));
    const currentDist = Math.max(1.35, Math.min(5.5, camera.position.length()));
    const destDist = flyTarget.distance ?? (currentDist || DEFAULT_CAMERA_DISTANCE);
    const [dx, dy, dz] = lunarLatLonToCartesian(safeLat, flyTarget.coord.longitude, destDist);
    startTransitionTo(new THREE.Vector3(dx, dy, dz));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flyTarget]);

  useEffect(() => {
    if (!externalPose) return;
    const dx = camera.position.x - externalPose.position[0];
    const dy = camera.position.y - externalPose.position[1];
    const dz = camera.position.z - externalPose.position[2];
    if (dx * dx + dy * dy + dz * dz < 1e-6) {
      return;
    }
    isApplyingExternalPoseRef.current = true;
    animationRef.current.active = false;
    camera.position.set(
      externalPose.position[0],
      externalPose.position[1],
      externalPose.position[2],
    );
    if (controlsRef.current) {
      controlsRef.current.target.set(
        externalPose.target[0],
        externalPose.target[1],
        externalPose.target[2],
      );
      controlsRef.current.update();
    } else {
      camera.lookAt(externalPose.target[0], externalPose.target[1], externalPose.target[2]);
    }
    isApplyingExternalPoseRef.current = false;
  }, [camera, externalPose]);

  useFrame((_, delta) => {
    const anim = animationRef.current;
    if (!anim.active) return;

    anim.elapsed += Math.min(delta, 0.1);
    const rawT = Math.min(1, anim.elapsed / anim.duration);
    const eased = easeOutCubic(rawT);

    const next = interpolateSphericalDirection(anim.startPos, anim.endPos, eased);
    camera.position.set(next.x, next.y, next.z);
    camera.lookAt(0, 0, 0);
    if (controlsRef.current) {
      controlsRef.current.target.set(0, 0, 0);
      controlsRef.current.update();
    }

    if (rawT >= 1) {
      anim.active = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping={!reducedMotion}
      dampingFactor={0.08}
      enableRotate={true}
      enableZoom={true}
      enablePan={false}
      minDistance={1.35}
      maxDistance={5.5}
      minPolarAngle={0.05}
      maxPolarAngle={Math.PI - 0.05}
      rotateSpeed={0.65}
      zoomSpeed={0.8}
      autoRotate={false}
      onStart={() => {
        animationRef.current.active = false;
      }}
      onChange={() => {
        if (isApplyingExternalPoseRef.current || !onCameraPoseChange) {
          return;
        }
        const t = controlsRef.current?.target;
        onCameraPoseChange({
          position: [camera.position.x, camera.position.y, camera.position.z],
          target: t ? [t.x, t.y, t.z] : [0, 0, 0],
        });
      }}
    />
  );
}
