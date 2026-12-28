import React, { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';

interface CameraRigProps {
  enabled: boolean;
  drift: boolean;
  /** Increment to return to the default view */
  resetKey: number;
  onUserMove: () => void;
}

const TARGET: [number, number, number] = [0, 1.05, -0.25];
const HEIGHT = 5.45;
/** Half-width of the huge glowing outer perimeter ring (R=5.85) with margin */
const HALF_WIDTH = 6.55;
const DRIFT_RADIANS = 0.14;

/** Keeps all 8 workstations + central orchestrator framed cleanly at any aspect ratio. */
export const CameraRig: React.FC<CameraRigProps> = ({ enabled, drift, resetKey, onUserMove }) => {
  const controls = useRef<OrbitControlsImpl | null>(null);
  const phase = useRef(0);
  const { camera, size } = useThree();
  const aspect = size.width / Math.max(1, size.height);

  useEffect(() => {
    const vFov = (42 * Math.PI) / 180;
    const forWidth = HALF_WIDTH / (Math.tan(vFov / 2) * aspect);
    // Keep camera strictly inside the R=12.4 enclosed 360° room wall on any orbit angle
    // (nearest wall-mounted display/airlock sits at r ~11.8).
    const distance = Math.min(10.0, Math.max(8.6, forWidth));
    camera.position.set(0, HEIGHT, distance);
    phase.current = 0;
    controls.current?.target.set(...TARGET);
    controls.current?.update();
  }, [aspect, camera, resetKey]);

  useFrame((_, delta) => {
    if (!drift || !controls.current) return;
    phase.current += Math.min(delta, 0.1) * 0.2;
    controls.current.setAzimuthalAngle(DRIFT_RADIANS * Math.sin(phase.current));
  });

  return (
    <OrbitControls
      ref={controls}
      enabled={enabled}
      enableDamping
      dampingFactor={0.06}
      enablePan={false}
      minDistance={5}
      maxDistance={10.2}
      zoomSpeed={0.9}
      minPolarAngle={Math.PI / 8}
      maxPolarAngle={Math.PI / 2.08}
      minAzimuthAngle={-Math.PI}
      maxAzimuthAngle={Math.PI}
      target={TARGET}
      onStart={onUserMove}
    />
  );
};
