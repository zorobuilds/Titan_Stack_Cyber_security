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

const TARGET: [number, number, number] = [0, 1.12, 0.3];
const HEIGHT = 2.9;
/** Half-width of the bot line-up, with a little margin */
const HALF_WIDTH = 3.45;
const DRIFT_RADIANS = 0.2;

/** Keeps all six bots in frame at any aspect ratio, and sways gently around the front view. */
export const CameraRig: React.FC<CameraRigProps> = ({ enabled, drift, resetKey, onUserMove }) => {
  const controls = useRef<OrbitControlsImpl | null>(null);
  const phase = useRef(0);
  const { camera, size } = useThree();
  const aspect = size.width / Math.max(1, size.height);

  useEffect(() => {
    const vFov = (43 * Math.PI) / 180;
    const forWidth = HALF_WIDTH / (Math.tan(vFov / 2) * aspect);
    const distance = Math.min(13, Math.max(6.6, forWidth + 1.2));
    camera.position.set(0, HEIGHT, distance);
    phase.current = 0;
    controls.current?.target.set(...TARGET);
    controls.current?.update();
  }, [aspect, camera, resetKey]);

  useFrame((_, delta) => {
    if (!drift || !controls.current) return;
    phase.current += Math.min(delta, 0.1) * 0.25;
    controls.current.setAzimuthalAngle(DRIFT_RADIANS * Math.sin(phase.current));
  });

  return (
    <OrbitControls
      ref={controls}
      enabled={enabled}
      enableDamping
      dampingFactor={0.06}
      enablePan={false}
      minDistance={3}
      maxDistance={14}
      zoomSpeed={0.9}
      minPolarAngle={Math.PI / 6}
      maxPolarAngle={Math.PI / 2.05}
      minAzimuthAngle={-Math.PI / 2}
      maxAzimuthAngle={Math.PI / 2}
      target={TARGET}
      onStart={onUserMove}
    />
  );
};
