import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { AgentDisplayState } from './agentStates';
import {
  createGlowDiscTexture,
  createLabelBadgeTexture,
  createMonitorTexture,
  createSoftShadowTexture,
  drawMonitorScreen,
  getAlertRingColor,
  getStatusAccent,
} from './workstationTextures';

export interface SeatedWorkstationProps {
  state: AgentDisplayState;
  position?: [number, number, number];
  rotation?: [number, number, number];
  phaseOffset?: number;
  reducedMotion?: boolean;
  scale?: number;
  showLabel?: boolean;
}

// =========================================================================
// Single source of truth workstation dimensions (Floor y = 0.0)
// Robot sits behind desk at z = -0.34 facing +Z (towards camera).
// Elbows strictly above DESK_TOP_Y = 0.68; hands rest squarely on keycaps.
// =========================================================================
const STOOL_SEAT_TOP = 0.46;
const DESK_TOP_Y = 0.68;
const DESK_THICKNESS = 0.048;
const DESK_CENTER_Z = 0.28;
const DESK_WIDTH = 1.58;
const DESK_DEPTH = 0.70;
const KEYBOARD_SURFACE_Y = DESK_TOP_Y + 0.022;
const KEYBOARD_Z = 0.12;
const ROBOT_Z = -0.34;
const HIP_Y = STOOL_SEAT_TOP + 0.08;

const KEY_COLS = 10;
const KEY_ROWS = 3;
const KEY_COUNT = KEY_COLS * KEY_ROWS;

// Pre-allocated scratch objects so useFrame performs zero allocations
const TEMP_COLOR = new THREE.Color();

// Module-level shared geometry pool — created ONCE across all 8 workstations!
// Low segment counts (2-3) look smooth with vertex normals while cutting ~78% of triangles.
interface WorkstationGeometries {
  deskTop: RoundedBoxGeometry;
  deskInset: RoundedBoxGeometry;
  deskSideLeg: RoundedBoxGeometry;
  deskFoot: RoundedBoxGeometry;
  deskMat: RoundedBoxGeometry;
  keyboardBase: RoundedBoxGeometry;
  wristRest: RoundedBoxGeometry;
  keycap: RoundedBoxGeometry;
  mouseBody: RoundedBoxGeometry;
  monitorHousing: RoundedBoxGeometry;
  torsoShell: RoundedBoxGeometry;
  chestPlate: RoundedBoxGeometry;
  pauldron: RoundedBoxGeometry;
  forearmCuff: RoundedBoxGeometry;
  handMitt: RoundedBoxGeometry;
  helmetShell: RoundedBoxGeometry;
  visorBezel: RoundedBoxGeometry;
  visorGlass: RoundedBoxGeometry;
  backpack: RoundedBoxGeometry;
  bootUpper: RoundedBoxGeometry;
  bootSole: RoundedBoxGeometry;
  seatCushion: RoundedBoxGeometry;
}

let sharedGeos: WorkstationGeometries | null = null;
let sharedShadowTex: THREE.CanvasTexture | null = null;
let sharedGlowTex: THREE.CanvasTexture | null = null;

function getSharedGeometries(): WorkstationGeometries {
  if (!sharedGeos) {
    sharedGeos = {
      deskTop: new RoundedBoxGeometry(DESK_WIDTH, DESK_THICKNESS, DESK_DEPTH, 2, 0.02),
      deskInset: new RoundedBoxGeometry(DESK_WIDTH - 0.14, 0.008, DESK_DEPTH - 0.16, 1, 0.004),
      deskSideLeg: new RoundedBoxGeometry(0.056, 0.64, 0.56, 2, 0.016),
      deskFoot: new RoundedBoxGeometry(0.088, 0.036, 0.62, 1, 0.01),
      deskMat: new RoundedBoxGeometry(0.88, 0.009, 0.42, 1, 0.004),
      keyboardBase: new RoundedBoxGeometry(0.44, 0.022, 0.165, 1, 0.006),
      wristRest: new RoundedBoxGeometry(0.44, 0.015, 0.048, 1, 0.006),
      keycap: new RoundedBoxGeometry(0.031, 0.011, 0.028, 1, 0.003),
      mouseBody: new RoundedBoxGeometry(0.072, 0.028, 0.118, 2, 0.012),
      monitorHousing: new RoundedBoxGeometry(0.58, 0.37, 0.036, 2, 0.014),
      torsoShell: new RoundedBoxGeometry(0.38, 0.34, 0.29, 2, 0.11),
      chestPlate: new RoundedBoxGeometry(0.24, 0.18, 0.065, 2, 0.028),
      pauldron: new RoundedBoxGeometry(0.11, 0.095, 0.13, 2, 0.036),
      forearmCuff: new RoundedBoxGeometry(0.088, 0.20, 0.092, 2, 0.032),
      handMitt: new RoundedBoxGeometry(0.072, 0.042, 0.084, 2, 0.018),
      helmetShell: new RoundedBoxGeometry(0.47, 0.38, 0.41, 3, 0.155),
      visorBezel: new RoundedBoxGeometry(0.415, 0.232, 0.068, 2, 0.042),
      visorGlass: new RoundedBoxGeometry(0.385, 0.202, 0.074, 2, 0.036),
      backpack: new RoundedBoxGeometry(0.26, 0.24, 0.105, 2, 0.03),
      bootUpper: new RoundedBoxGeometry(0.115, 0.062, 0.175, 2, 0.024),
      bootSole: new RoundedBoxGeometry(0.125, 0.022, 0.19, 1, 0.008),
      seatCushion: new RoundedBoxGeometry(0.40, 0.078, 0.40, 2, 0.034),
    };
  }
  return sharedGeos;
}

function getSharedShadowTexture(): THREE.CanvasTexture {
  if (!sharedShadowTex) {
    sharedShadowTex = createSoftShadowTexture();
  }
  return sharedShadowTex;
}

function getSharedGlowTexture(): THREE.CanvasTexture {
  if (!sharedGlowTex) {
    sharedGlowTex = createGlowDiscTexture();
  }
  return sharedGlowTex;
}

export const SeatedWorkstation: React.FC<SeatedWorkstationProps> = ({
  state,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  phaseOffset = 0,
  reducedMotion = false,
  scale = 1,
  showLabel = true,
}) => {
  const torsoPivotRef = useRef<THREE.Group>(null);
  const headPivotRef = useRef<THREE.Group>(null);
  const leftShoulderRef = useRef<THREE.Group>(null);
  const rightShoulderRef = useRef<THREE.Group>(null);
  const leftElbowRef = useRef<THREE.Group>(null);
  const rightElbowRef = useRef<THREE.Group>(null);
  const leftWristRef = useRef<THREE.Group>(null);
  const rightWristRef = useRef<THREE.Group>(null);
  const leftEyeRef = useRef<THREE.Mesh>(null);
  const rightEyeRef = useRef<THREE.Mesh>(null);
  const mouthRef = useRef<THREE.Mesh>(null);
  const chestCoreMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const deskStripMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const floorRingMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const alertBeaconMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const alertHaloMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const screenGlowMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const antennaMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const propGroupRef = useRef<THREE.Group>(null);
  const keycapsRef = useRef<THREE.InstancedMesh>(null);

  const animRef = useRef({
    torsoPitch: 0.04,
    headPitch: 0.04,
    headYaw: 0,
    leftShoulderX: -0.96,
    rightShoulderX: -0.96,
    leftElbowX: -0.46,
    rightElbowX: -0.46,
    leftWristX: -0.10,
    rightWristX: -0.10,
    lightIntensity: 0.8,
    emissive: 1.2,
  });

  // Reuse shared geometry pool & soft baked contact shadow + additive glow textures
  const geometries = useMemo(() => getSharedGeometries(), []);
  const shadowTex = useMemo(() => getSharedShadowTexture(), []);
  const glowTex = useMemo(() => getSharedGlowTexture(), []);

  // Populate 30 instanced keycaps in a single draw call
  useEffect(() => {
    const mesh = keycapsRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    let idx = 0;
    for (let r = 0; r < KEY_ROWS; r++) {
      for (let c = 0; c < KEY_COLS; c++) {
        const x = (c - (KEY_COLS - 1) / 2) * 0.039;
        const z = (r - (KEY_ROWS - 1) / 2) * 0.037 - 0.008;
        dummy.position.set(x, 0.015, z);
        dummy.rotation.set(0.05, 0, 0);
        dummy.scale.set(r === KEY_ROWS - 1 && c === 4 ? 1.15 : 1, 1, 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(idx++, dummy.matrix);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, []);

  // Monitor CanvasTexture — redrawn ONLY when display key changes
  const monitor = useMemo(() => createMonitorTexture(), []);
  const displayKey = `${state.id}|${state.role}|${state.status}|${state.icon}|${state.line1}|${state.line2}|${state.isProtected ? 1 : 0}|${state.color}`;

  useEffect(() => {
    drawMonitorScreen(monitor.canvas, state);
    monitor.texture.needsUpdate = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed intentionally on serialized displayKey
  }, [displayKey, monitor]);

  useEffect(() => () => monitor.texture.dispose(), [monitor]);

  const accentHex = getStatusAccent(state);
  const alertColor = getAlertRingColor(state);
  const labelTexture = useMemo(
    () => createLabelBadgeTexture(state.id, state.role, alertColor ?? accentHex),
    [state.id, state.role, alertColor, accentHex],
  );
  useEffect(() => () => labelTexture.dispose(), [labelTexture]);
  const isStandby = state.status === 'standby';
  const isSkipped = state.status === 'skipped';
  const isWorking = state.status === 'working';
  const isAlert = state.status === 'alert';
  const isDone = state.status === 'done';

  const earScaleY = state.id === 'A2' || state.id === 'A6' ? 1.24 : 1.0;
  const hasDualAntenna = state.id === 'A3' || state.id === 'A5' || state.id === 'A8';

  useFrame((clockState, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = clockState.clock.getElapsedTime() + phaseOffset;
    const motion = reducedMotion ? 0 : 1;
    const a = animRef.current;

    let targetTorsoPitch = 0.04;
    let targetHeadPitch = 0.04;
    let targetHeadYaw = 0;
    let targetShoulderX = -0.96;
    let targetElbowX = -0.46;
    let targetWristX = -0.10;
    let targetLight = 0.9;
    let targetEmissive = 1.2;

    if (isStandby) {
      targetTorsoPitch = 0.18;
      targetHeadPitch = 0.28;
      targetShoulderX = -0.82;
      targetElbowX = -0.58;
      targetWristX = -0.05;
      targetLight = 0.0;
      targetEmissive = 0.0;
    } else if (isSkipped) {
      targetTorsoPitch = 0.08;
      targetHeadPitch = 0.14;
      targetShoulderX = -0.92;
      targetElbowX = -0.50;
      targetWristX = -0.08;
      targetLight = 0.22;
      targetEmissive = 0.35;
    } else if (isWorking) {
      const leanExtra = state.id === 'A2' ? 0.08 : 0.03;
      targetTorsoPitch = 0.04 + leanExtra + Math.sin(t * 2.2) * 0.015 * motion;
      targetHeadPitch = 0.08 + Math.sin(t * 3.1) * 0.025 * motion;
      targetHeadYaw = Math.sin(t * 1.4) * 0.10 * motion;
      targetShoulderX = -0.98;
      targetElbowX = -0.44;
      targetWristX = -0.12;
      targetLight = 1.85 + Math.sin(t * 6.0) * 0.25 * motion;
      targetEmissive = 2.4 + Math.sin(t * 6.0) * 0.35 * motion;
    } else if (isAlert) {
      targetTorsoPitch = 0.01;
      targetHeadPitch = -0.04;
      targetHeadYaw = Math.sin(t * 2.8) * 0.05 * motion;
      targetShoulderX = -0.95;
      targetElbowX = -0.48;
      targetWristX = -0.10;
      targetLight = 2.3 + Math.sin(t * 7.5) * 0.55 * motion;
      targetEmissive = 2.7 + Math.sin(t * 7.5) * 0.65 * motion;
    } else if (isDone) {
      targetTorsoPitch = 0.04 + Math.sin(t * 1.8) * 0.012 * motion;
      targetHeadPitch = 0.03 + Math.sin(t * 1.3) * 0.018 * motion;
      targetHeadYaw = Math.sin(t * 0.7) * 0.05 * motion;
      targetShoulderX = -0.96;
      targetElbowX = -0.46;
      targetWristX = -0.10;
      targetLight = 1.05;
      targetEmissive = 1.5;
    } else {
      targetTorsoPitch = 0.06 + Math.sin(t * 1.2) * 0.01 * motion;
      targetHeadPitch = 0.06;
      targetHeadYaw = Math.sin(t * 0.5) * 0.04 * motion;
      targetShoulderX = -0.94;
      targetElbowX = -0.48;
      targetWristX = -0.10;
      targetLight = 0.45;
      targetEmissive = 0.7;
    }

    const lerpAmt = reducedMotion ? 1 : Math.min(1, dt * 7.0);
    a.torsoPitch = THREE.MathUtils.lerp(a.torsoPitch, targetTorsoPitch, lerpAmt);
    a.headPitch = THREE.MathUtils.lerp(a.headPitch, targetHeadPitch, lerpAmt);
    a.headYaw = THREE.MathUtils.lerp(a.headYaw, targetHeadYaw, lerpAmt);
    a.leftShoulderX = THREE.MathUtils.lerp(a.leftShoulderX, targetShoulderX, lerpAmt);
    a.rightShoulderX = THREE.MathUtils.lerp(a.rightShoulderX, targetShoulderX, lerpAmt);
    a.leftElbowX = THREE.MathUtils.lerp(a.leftElbowX, targetElbowX, lerpAmt);
    a.rightElbowX = THREE.MathUtils.lerp(a.rightElbowX, targetElbowX, lerpAmt);
    a.leftWristX = THREE.MathUtils.lerp(a.leftWristX, targetWristX, lerpAmt);
    a.rightWristX = THREE.MathUtils.lerp(a.rightWristX, targetWristX, lerpAmt);
    a.lightIntensity = THREE.MathUtils.lerp(a.lightIntensity, targetLight, lerpAmt);
    a.emissive = THREE.MathUtils.lerp(a.emissive, targetEmissive, lerpAmt);

    if (torsoPivotRef.current) torsoPivotRef.current.rotation.x = a.torsoPitch;
    if (headPivotRef.current) {
      headPivotRef.current.rotation.x = a.headPitch;
      headPivotRef.current.rotation.y = a.headYaw;
    }

    const typeSpeed = state.id === 'A1' ? 16 : state.id === 'A5' ? 13 : 11;
    const typeL = isWorking && motion ? Math.sin(t * typeSpeed) * 0.14 : 0;
    const typeR = isWorking && motion ? Math.sin(t * typeSpeed + Math.PI) * 0.14 : 0;

    if (leftShoulderRef.current) leftShoulderRef.current.rotation.x = a.leftShoulderX + typeL * 0.25;
    if (rightShoulderRef.current) rightShoulderRef.current.rotation.x = a.rightShoulderX + typeR * 0.25;
    if (leftElbowRef.current) leftElbowRef.current.rotation.x = a.leftElbowX - typeL * 0.45;
    if (rightElbowRef.current) rightElbowRef.current.rotation.x = a.rightElbowX - typeR * 0.45;
    if (leftWristRef.current) leftWristRef.current.rotation.x = a.leftWristX + typeL * 0.65;
    if (rightWristRef.current) rightWristRef.current.rotation.x = a.rightWristX + typeR * 0.65;

    // Subtle organic blink every ~4.5s when awake
    const blinkCycle = (t * 0.22) % 1.0;
    const isBlinking = motion && !isStandby && !isAlert && blinkCycle > 0.965;
    const eyeScaleY = isStandby
      ? 0.16
      : isBlinking
        ? 0.14
        : isSkipped
          ? 0.42
          : isAlert
            ? 1.18
            : 1.0;
    const eyeTilt = isAlert ? 0.24 : 0;

    if (leftEyeRef.current && rightEyeRef.current) {
      leftEyeRef.current.scale.set(1, eyeScaleY, 1);
      rightEyeRef.current.scale.set(1, eyeScaleY, 1);
      leftEyeRef.current.rotation.z = Math.PI / 2 - eyeTilt;
      rightEyeRef.current.rotation.z = Math.PI / 2 + eyeTilt;
    }
    if (mouthRef.current) {
      mouthRef.current.visible = !isStandby;
      mouthRef.current.rotation.z = isAlert ? 0 : Math.PI;
    }

    // Dynamic color & emissive updates (zero allocations, zero per-desk pointLight)
    TEMP_COLOR.set(accentHex);
    if (chestCoreMatRef.current) {
      chestCoreMatRef.current.emissive.copy(TEMP_COLOR);
      chestCoreMatRef.current.emissiveIntensity = a.emissive;
    }
    if (deskStripMatRef.current) {
      deskStripMatRef.current.emissive.copy(TEMP_COLOR);
      deskStripMatRef.current.emissiveIntensity = isStandby ? 0 : a.emissive * 0.85;
    }
    if (floorRingMatRef.current) {
      floorRingMatRef.current.emissive.copy(TEMP_COLOR);
      floorRingMatRef.current.emissiveIntensity = isStandby
        ? 0
        : isAlert
          ? 1.85 + Math.sin(t * 7.5) * 0.45 * motion
          : isWorking
            ? 1.4 + Math.sin(t * 5.0) * 0.25 * motion
            : isSkipped
              ? 0.25
              : 0.9;
    }
    if (screenGlowMatRef.current) {
      screenGlowMatRef.current.emissiveIntensity = isStandby
        ? 0.08
        : isSkipped
          ? 0.44
          : isWorking
            ? 1.02
            : isAlert
              ? 1.12
              : 0.88;
    }
    if (antennaMatRef.current) {
      antennaMatRef.current.emissive.copy(TEMP_COLOR);
      antennaMatRef.current.emissiveIntensity = isStandby ? 0 : a.emissive * 0.95;
    }
    if (propGroupRef.current && motion) {
      propGroupRef.current.rotation.y = t * 0.75;
    }
    if (alertBeaconMatRef.current) {
      alertBeaconMatRef.current.emissiveIntensity = alertColor
        ? 1.9 + Math.sin(t * 7.5) * 0.8 * motion
        : 0;
    }
    if (alertHaloMatRef.current) {
      alertHaloMatRef.current.opacity = alertColor
        ? 0.55 + Math.sin(t * 7.5) * 0.25 * motion
        : 0;
    }
  });

  // Premium PBR Material Palettes (machined gunmetal + satin ceramic + dark glass)
  const ceramicProps = {
    color: '#e6ecf5',
    roughness: 0.29,
    metalness: 0.06,
    clearcoat: 0.55,
    clearcoatRoughness: 0.24,
  };

  const darkMetalProps = {
    color: '#1e293b',
    roughness: 0.34,
    metalness: 0.78,
  };

  const brushedFrameProps = {
    color: '#2b394e',
    roughness: 0.28,
    metalness: 0.86,
  };

  const deskSurfaceProps = {
    color: '#162033',
    roughness: 0.42,
    metalness: 0.48,
  };

  return (
    <group position={position} rotation={rotation} scale={scale}>
      {/* =====================================================================
          0. SIGNATURE FLOOR ZONE RING (Echoes the old glowing rings, refined!)
         ===================================================================== */}
      <group position={[0, 0.005, 0.02]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.92, 0.97, 64]} />
          <meshStandardMaterial
            ref={floorRingMatRef}
            color={isStandby ? '#1e293b' : accentHex}
            emissive={accentHex}
            emissiveIntensity={isStandby ? 0 : 1.0}
            toneMapped={false}
          />
        </mesh>
        {/* Separate pulsing red/amber outer halo ring when in alert (keeps agent's own color ring intact!) */}
        {alertColor && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
            <ringGeometry args={[1.01, 1.07, 64]} />
            <meshBasicMaterial
              ref={alertHaloMatRef}
              color={alertColor}
              transparent
              opacity={0.7}
            />
          </mesh>
        )}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.001, 0]}>
          <circleGeometry args={[0.92, 36]} />
          <meshBasicMaterial map={shadowTex} transparent depthWrite={false} />
        </mesh>
        {/* Zero-cost additive neon pool glow replacing expensive postprocessing Bloom! */}
        {!isStandby && (
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]}>
            <circleGeometry args={[1.48, 32]} />
            <meshBasicMaterial
              map={glowTex}
              color={alertColor ?? accentHex}
              transparent
              opacity={isSkipped ? 0.14 : isAlert ? 0.62 : isWorking ? 0.48 : 0.34}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
        )}
      </group>

      {/* =====================================================================
          1. DESK (beveled console with machined side panels & trim)
         ===================================================================== */}
      <group position={[0, 0, DESK_CENTER_Z]}>
        {/* Main Beveled Desk Top (surface at y = DESK_TOP_Y = 0.68) */}
        <mesh
          geometry={geometries.deskTop}
          position={[0, DESK_TOP_Y - DESK_THICKNESS / 2, 0]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial {...deskSurfaceProps} />
        </mesh>

        {/* Recessed Satin Inset Surface */}
        <mesh
          geometry={geometries.deskInset}
          position={[0, DESK_TOP_Y + 0.002, 0.02]}
          receiveShadow
        >
          <meshStandardMaterial color="#0f172a" roughness={0.58} metalness={0.28} />
        </mesh>

        {/* Desk Pad Mat under keyboard & mouse */}
        <mesh
          geometry={geometries.deskMat}
          position={[0, DESK_TOP_Y + 0.005, -0.10]}
          receiveShadow
        >
          <meshStandardMaterial color="#0b1322" roughness={0.86} metalness={0.05} />
        </mesh>

        {/* Front Recessed Signature Accent Light Strip */}
        <mesh position={[0, DESK_TOP_Y - DESK_THICKNESS / 2, DESK_DEPTH / 2 + 0.003]}>
          <boxGeometry args={[DESK_WIDTH - 0.18, 0.014, 0.008]} />
          <meshStandardMaterial
            ref={deskStripMatRef}
            color={accentHex}
            emissive={accentHex}
            emissiveIntensity={1.2}
            toneMapped={false}
          />
        </mesh>
        {/* Desk Front Corner Status LEDs */}
        {[-0.64, 0.64].map((dx) => (
          <mesh key={dx} position={[dx, DESK_TOP_Y - DESK_THICKNESS / 2, DESK_DEPTH / 2 + 0.005]}>
            <sphereGeometry args={[0.012, 10, 10]} />
            <meshStandardMaterial
              color={isStandby ? '#1e293b' : accentHex}
              emissive={accentHex}
              emissiveIntensity={isStandby ? 0 : isAlert ? 2.2 : 1.1}
              toneMapped={false}
            />
          </mesh>
        ))}

        {/* Sculpted Side Console Panels with Brushed Edge Trim */}
        {[-0.68, 0.68].map((lx) => (
          <group key={lx} position={[lx, 0, 0]}>
            <mesh geometry={geometries.deskSideLeg} position={[0, 0.34, 0]} castShadow receiveShadow>
              <meshStandardMaterial {...darkMetalProps} />
            </mesh>
            {/* Floor leveling foot */}
            <mesh geometry={geometries.deskFoot} position={[0, 0.018, 0]} castShadow receiveShadow>
              <meshStandardMaterial {...brushedFrameProps} />
            </mesh>
            {/* Vertical glowing front accent seam */}
            <mesh position={[0, 0.34, 0.283]}>
              <boxGeometry args={[0.012, 0.44, 0.008]} />
              <meshStandardMaterial
                color={isStandby ? '#1e293b' : accentHex}
                emissive={accentHex}
                emissiveIntensity={isStandby ? 0 : isAlert ? 1.8 : 0.85}
                toneMapped={false}
              />
            </mesh>
          </group>
        ))}

        {/* Under-desk structural crossbar / cable tray */}
        <mesh position={[0, 0.50, 0.20]} castShadow>
          <boxGeometry args={[1.32, 0.12, 0.04]} />
          <meshStandardMaterial color="#182338" metalness={0.76} roughness={0.34} />
        </mesh>

        {/* Mechanical Keyboard with 30 Instanced Sculpted Keycaps (1 draw call!) */}
        <group position={[0, DESK_TOP_Y + 0.016, KEYBOARD_Z - DESK_CENTER_Z]}>
          <mesh geometry={geometries.keyboardBase} castShadow receiveShadow>
            <meshStandardMaterial {...brushedFrameProps} />
          </mesh>
          {/* Cushioned wrist rest */}
          <mesh geometry={geometries.wristRest} position={[0, -0.003, -0.105]} receiveShadow>
            <meshStandardMaterial color="#111a2e" roughness={0.78} metalness={0.12} />
          </mesh>
          {/* Subtle glowing under-keycap diffuser plate */}
          <mesh position={[0, 0.011, -0.008]}>
            <boxGeometry args={[0.40, 0.003, 0.115]} />
            <meshStandardMaterial
              color={isStandby ? '#0f172a' : accentHex}
              emissive={accentHex}
              emissiveIntensity={isStandby ? 0 : isWorking ? 1.25 : 0.55}
              toneMapped={false}
            />
          </mesh>
          <instancedMesh
            ref={keycapsRef}
            args={[geometries.keycap, undefined, KEY_COUNT]}
            castShadow
          >
            <meshStandardMaterial
              color={isStandby ? '#1e293b' : '#334155'}
              roughness={0.46}
              metalness={0.32}
            />
          </instancedMesh>
          {/* Subtle RGB/accent underglow bar along top edge */}
          <mesh position={[0, 0.011, -0.072]}>
            <boxGeometry args={[0.40, 0.005, 0.008]} />
            <meshStandardMaterial
              color={accentHex}
              emissive={accentHex}
              emissiveIntensity={isStandby ? 0 : isWorking ? 1.7 : 0.85}
              toneMapped={false}
            />
          </mesh>
        </group>

        {/* Ergonomic sculpted mouse */}
        <group position={[0.31, DESK_TOP_Y + 0.016, -0.14]}>
          <mesh geometry={geometries.mouseBody} castShadow>
            <meshStandardMaterial {...brushedFrameProps} />
          </mesh>
          <mesh position={[0, 0.013, 0.03]}>
            <boxGeometry args={[0.010, 0.004, 0.024]} />
            <meshStandardMaterial
              color={accentHex}
              emissive={accentHex}
              emissiveIntensity={isStandby ? 0 : 1.0}
              toneMapped={false}
            />
          </mesh>
        </group>

        {/* =================================================================
            OFFSET MONITOR (Clear of robot face, sleek dual-bezel light bars)
           ================================================================= */}
        <group position={[0.57, DESK_TOP_Y, 0.08]} rotation={[0, -0.32, 0]}>
          {/* Machined desk clamp */}
          <mesh position={[0, 0.018, -0.08]} castShadow>
            <cylinderGeometry args={[0.06, 0.068, 0.036, 22]} />
            <meshStandardMaterial {...brushedFrameProps} />
          </mesh>
          {/* Articulated vertical mast */}
          <mesh position={[0, 0.16, -0.08]} castShadow>
            <cylinderGeometry args={[0.018, 0.020, 0.30, 16]} />
            <meshStandardMaterial {...brushedFrameProps} />
          </mesh>
          {/* Machined collar ring */}
          <mesh position={[0, 0.08, -0.08]}>
            <cylinderGeometry args={[0.026, 0.026, 0.022, 16]} />
            <meshStandardMaterial
              color={accentHex}
              emissive={accentHex}
              emissiveIntensity={isStandby ? 0 : 0.7}
              toneMapped={false}
            />
          </mesh>
          {/* Pivot bracket */}
          <mesh position={[0, 0.28, -0.03]} rotation={[0.18, 0, 0]}>
            <boxGeometry args={[0.08, 0.08, 0.065]} />
            <meshStandardMaterial {...darkMetalProps} />
          </mesh>

          {/* Tilted Monitor Panel */}
          <group position={[0, 0.28, 0.0]} rotation={[-0.08, 0, 0]}>
            <mesh geometry={geometries.monitorHousing} castShadow>
              <meshStandardMaterial {...darkMetalProps} />
            </mesh>
            {/* Front Screen */}
            <mesh position={[0, 0, 0.0195]}>
              <planeGeometry args={[0.54, 0.338]} />
              <meshStandardMaterial
                ref={screenGlowMatRef}
                map={monitor.texture}
                emissiveMap={monitor.texture}
                emissive="#ffffff"
                emissiveIntensity={0.9}
                roughness={0.16}
                metalness={0.05}
              />
            </mesh>
            {/* Side ambient light bars */}
            {[-0.285, 0.285].map((sx) => (
              <mesh key={sx} position={[sx, 0, 0.008]}>
                <boxGeometry args={[0.012, 0.28, 0.016]} />
                <meshStandardMaterial
                  color={isStandby ? '#1e293b' : accentHex}
                  emissive={accentHex}
                  emissiveIntensity={isStandby ? 0 : isAlert ? 1.8 : 0.9}
                  toneMapped={false}
                />
              </mesh>
            ))}
            {/* Rear bezel accent bar */}
            <mesh position={[0, 0.12, -0.02]}>
              <boxGeometry args={[0.32, 0.016, 0.006]} />
              <meshStandardMaterial
                color={isStandby ? '#1e293b' : accentHex}
                emissive={accentHex}
                emissiveIntensity={isStandby ? 0 : 1.1}
                toneMapped={false}
              />
            </mesh>
          </group>
        </group>

        {/* Compact alert beacon on top-left corner of desk when in alert/protected */}
        {alertColor && (
          <mesh position={[-0.64, DESK_TOP_Y + 0.03, 0.24]}>
            <sphereGeometry args={[0.042, 14, 14]} />
            <meshStandardMaterial
              ref={alertBeaconMatRef}
              color={alertColor}
              emissive={alertColor}
              emissiveIntensity={2.2}
              toneMapped={false}
            />
          </mesh>
        )}

        {/* Zero per-desk pointLight for max FPS on weak GPUs */}

        {/* Anchored Holo-Projector Pad + Role Emblem */}
        <group position={[-0.57, DESK_TOP_Y, 0.05]}>
          <mesh position={[0, 0.014, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.10, 0.118, 0.028, 28]} />
            <meshStandardMaterial {...brushedFrameProps} />
          </mesh>
          <mesh position={[0, 0.029, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.058, 0.080, 28]} />
            <meshStandardMaterial
              color={isStandby ? '#1e293b' : accentHex}
              emissive={accentHex}
              emissiveIntensity={isStandby ? 0 : isAlert ? 1.8 : 1.0}
              toneMapped={false}
            />
          </mesh>
          {!isStandby && (
            <mesh position={[0, 0.075, 0]}>
              <cylinderGeometry args={[0.068, 0.062, 0.095, 24, 1, true]} />
              <meshBasicMaterial
                color={accentHex}
                transparent
                opacity={0.16}
                side={THREE.DoubleSide}
                blending={THREE.AdditiveBlending}
                depthWrite={false}
              />
            </mesh>
          )}
          <group ref={propGroupRef} position={[0, 0.15, 0]}>
            {state.id === 'A7' ? (
              <mesh>
                <octahedronGeometry args={[0.072, 0]} />
                <meshStandardMaterial
                  color={accentHex}
                  emissive={accentHex}
                  emissiveIntensity={isStandby ? 0 : isAlert ? 1.7 : 0.85}
                  transparent
                  opacity={isStandby ? 0.18 : 0.85}
                  wireframe
                />
              </mesh>
            ) : (
              <mesh rotation={[Math.PI / 3, 0, 0]}>
                <torusGeometry args={[0.064, 0.009, 14, 28]} />
                <meshStandardMaterial
                  color={accentHex}
                  emissive={accentHex}
                  emissiveIntensity={isStandby ? 0 : isWorking ? 1.6 : 0.8}
                  transparent
                  opacity={isStandby ? 0.15 : 0.85}
                />
              </mesh>
            )}
          </group>
        </group>
      </group>

      {/* =====================================================================
          2. SCULPTED STOOL (centered under robot at z = ROBOT_Z = -0.34)
         ===================================================================== */}
      <group position={[0, 0, ROBOT_Z]}>
        <mesh
          geometry={geometries.seatCushion}
          position={[0, STOOL_SEAT_TOP - 0.04, 0]}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial color="#1f2d42" roughness={0.55} metalness={0.22} />
        </mesh>
        <mesh position={[0, STOOL_SEAT_TOP - 0.065, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.20, 0.009, 12, 36]} />
          <meshStandardMaterial
            color={accentHex}
            emissive={accentHex}
            emissiveIntensity={isStandby ? 0 : 0.65}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0, 0.23, 0]} castShadow>
          <cylinderGeometry args={[0.036, 0.044, 0.36, 18]} />
          <meshStandardMaterial {...brushedFrameProps} />
        </mesh>
        <mesh position={[0, 0.16, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.165, 0.012, 12, 32]} />
          <meshStandardMaterial {...brushedFrameProps} />
        </mesh>
        {[0, 1, 2, 3, 4].map((i) => {
          const ang = (i * Math.PI * 2) / 5;
          return (
            <group key={i} rotation={[0, ang, 0]}>
              <mesh position={[0, 0.036, 0.13]} rotation={[0.12, 0, 0]} castShadow>
                <boxGeometry args={[0.034, 0.024, 0.26]} />
                <meshStandardMaterial {...brushedFrameProps} />
              </mesh>
              <mesh position={[0, 0.018, 0.25]} rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.019, 0.019, 0.022, 14]} />
                <meshStandardMaterial color="#0f172a" roughness={0.65} metalness={0.35} />
              </mesh>
            </group>
          );
        })}
      </group>

      {/* =====================================================================
          3. REFINED SEATED CHIBI ROBOT (signature colored trim + layered visor)
         ===================================================================== */}
      <group position={[0, HIP_Y, ROBOT_Z]}>
        {/* Pelvis + colored waist ring */}
        <mesh position={[0, -0.02, 0]} castShadow>
          <cylinderGeometry args={[0.155, 0.165, 0.095, 28]} />
          <meshStandardMaterial {...darkMetalProps} />
        </mesh>
        <mesh position={[0, 0.022, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.162, 0.010, 10, 32]} />
          <meshStandardMaterial
            color={isStandby ? '#1e293b' : accentHex}
            emissive={accentHex}
            emissiveIntensity={isStandby ? 0 : 0.9}
            toneMapped={false}
          />
        </mesh>

        {/* Seated Legs + Engineered Boots flush on floor y=0 */}
        {[-0.105, 0.105].map((lx) => (
          <group key={lx} position={[lx, -0.01, 0.04]}>
            <mesh position={[0, 0, 0.12]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.058, 0.064, 0.22, 18]} />
              <meshStandardMaterial {...darkMetalProps} />
            </mesh>
            {/* Knee armor cap with subtle accent dot */}
            <mesh position={[0, 0, 0.23]} castShadow>
              <sphereGeometry args={[0.06, 18, 18]} />
              <meshPhysicalMaterial {...ceramicProps} />
            </mesh>
            <mesh position={[0, -0.24, 0.24]} castShadow>
              <cylinderGeometry args={[0.054, 0.058, 0.44, 18]} />
              <meshStandardMaterial {...darkMetalProps} />
            </mesh>
            {/* Ankle collar */}
            <mesh position={[0, -0.455, 0.24]}>
              <cylinderGeometry args={[0.062, 0.062, 0.025, 16]} />
              <meshStandardMaterial {...brushedFrameProps} />
            </mesh>
            {/* Boot upper + dark tread sole flush at y=0 */}
            <mesh geometry={geometries.bootUpper} position={[0, -0.48, 0.28]} castShadow receiveShadow>
              <meshPhysicalMaterial {...ceramicProps} />
            </mesh>
            <mesh geometry={geometries.bootSole} position={[0, -0.519, 0.28]} castShadow receiveShadow>
              <meshStandardMaterial {...darkMetalProps} />
            </mesh>
          </group>
        ))}

        {/* Articulated Upper Body */}
        <group ref={torsoPivotRef} position={[0, 0.03, 0]}>
          {/* Solid waist joint column joining pelvis to torso (eliminates gap from side/rear) */}
          <mesh position={[0, 0.035, 0]} castShadow>
            <cylinderGeometry args={[0.12, 0.135, 0.09, 24]} />
            <meshStandardMaterial {...darkMetalProps} />
          </mesh>
          <mesh geometry={geometries.torsoShell} position={[0, 0.20, 0]} castShadow receiveShadow>
            <meshPhysicalMaterial {...ceramicProps} />
          </mesh>

          {/* Front Chest Armor Plate */}
          <mesh geometry={geometries.chestPlate} position={[0, 0.21, 0.13]} castShadow>
            <meshPhysicalMaterial {...ceramicProps} />
          </mesh>

          {/* Machined Core Housing + Signature Glowing Core */}
          <mesh position={[0, 0.22, 0.16]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.064, 0.064, 0.018, 28]} />
            <meshStandardMaterial {...darkMetalProps} />
          </mesh>
          <mesh position={[0, 0.22, 0.168]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.046, 0.046, 0.014, 28]} />
            <meshStandardMaterial
              ref={chestCoreMatRef}
              color={isStandby ? '#0f172a' : accentHex}
              emissive={accentHex}
              emissiveIntensity={isStandby ? 0 : 1.5}
              toneMapped={false}
            />
          </mesh>

          {/* Rear Tech Backpack with Glowing Status Bar */}
          <mesh geometry={geometries.backpack} position={[0, 0.21, -0.155]} castShadow>
            <meshStandardMaterial {...darkMetalProps} />
          </mesh>
          <mesh position={[0, 0.27, -0.21]}>
            <boxGeometry args={[0.16, 0.018, 0.008]} />
            <meshStandardMaterial
              color={isStandby ? '#1e293b' : accentHex}
              emissive={accentHex}
              emissiveIntensity={isStandby ? 0 : isAlert ? 1.8 : isWorking ? 1.4 : 0.75}
              toneMapped={false}
            />
          </mesh>

          {/* --- LEFT ARM (Pauldron -> Upper -> Elbow -> Gauntlet Cuff -> Mitt) --- */}
          <group ref={leftShoulderRef} position={[-0.22, 0.33, 0.03]}>
            <mesh geometry={geometries.pauldron} castShadow>
              <meshPhysicalMaterial {...ceramicProps} />
            </mesh>
            <mesh position={[-0.056, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
              <ringGeometry args={[0.022, 0.035, 20]} />
              <meshStandardMaterial
                color={isStandby ? '#1e293b' : accentHex}
                emissive={accentHex}
                emissiveIntensity={isStandby ? 0 : 1.1}
                toneMapped={false}
              />
            </mesh>
            <mesh position={[0.015, -0.105, 0]} rotation={[0, 0, 0.12]} castShadow>
              <cylinderGeometry args={[0.044, 0.040, 0.21, 16]} />
              <meshStandardMaterial {...darkMetalProps} />
            </mesh>
            <group ref={leftElbowRef} position={[0.03, -0.21, 0]}>
              <mesh castShadow>
                <sphereGeometry args={[0.048, 16, 16]} />
                <meshStandardMaterial {...brushedFrameProps} />
              </mesh>
              <mesh
                geometry={geometries.forearmCuff}
                position={[0.025, -0.13, 0]}
                rotation={[0, 0, 0.16]}
                castShadow
              >
                <meshPhysicalMaterial {...ceramicProps} />
              </mesh>
              <group ref={leftWristRef} position={[0.05, -0.255, 0]}>
                <mesh geometry={geometries.handMitt} castShadow>
                  <meshStandardMaterial {...darkMetalProps} />
                </mesh>
              </group>
            </group>
          </group>

          {/* --- RIGHT ARM (Pauldron -> Upper -> Elbow -> Gauntlet Cuff -> Mitt) --- */}
          <group ref={rightShoulderRef} position={[0.22, 0.33, 0.03]}>
            <mesh geometry={geometries.pauldron} castShadow>
              <meshPhysicalMaterial {...ceramicProps} />
            </mesh>
            <mesh position={[0.056, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
              <ringGeometry args={[0.022, 0.035, 20]} />
              <meshStandardMaterial
                color={isStandby ? '#1e293b' : accentHex}
                emissive={accentHex}
                emissiveIntensity={isStandby ? 0 : 1.1}
                toneMapped={false}
              />
            </mesh>
            <mesh position={[-0.015, -0.105, 0]} rotation={[0, 0, -0.12]} castShadow>
              <cylinderGeometry args={[0.044, 0.040, 0.21, 16]} />
              <meshStandardMaterial {...darkMetalProps} />
            </mesh>
            <group ref={rightElbowRef} position={[-0.03, -0.21, 0]}>
              <mesh castShadow>
                <sphereGeometry args={[0.048, 16, 16]} />
                <meshStandardMaterial {...brushedFrameProps} />
              </mesh>
              <mesh
                geometry={geometries.forearmCuff}
                position={[-0.025, -0.13, 0]}
                rotation={[0, 0, -0.16]}
                castShadow
              >
                <meshPhysicalMaterial {...ceramicProps} />
              </mesh>
              <group ref={rightWristRef} position={[-0.05, -0.255, 0]}>
                <mesh geometry={geometries.handMitt} castShadow>
                  <meshStandardMaterial {...darkMetalProps} />
                </mesh>
              </group>
            </group>
          </group>

          {/* Neck Collar with colored glow ring */}
          <mesh position={[0, 0.39, 0]} castShadow>
            <cylinderGeometry args={[0.095, 0.112, 0.058, 24]} />
            <meshStandardMaterial {...darkMetalProps} />
          </mesh>
          <mesh position={[0, 0.378, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.108, 0.008, 10, 28]} />
            <meshStandardMaterial
              color={isStandby ? '#1e293b' : accentHex}
              emissive={accentHex}
              emissiveIntensity={isStandby ? 0 : 1.0}
              toneMapped={false}
            />
          </mesh>

          {/* Articulated Chibi Helmet Head */}
          <group ref={headPivotRef} position={[0, 0.59, 0]}>
            <mesh geometry={geometries.helmetShell} castShadow>
              <meshPhysicalMaterial {...ceramicProps} />
            </mesh>

            {/* Layered Dark Anodized Visor Bezel + Curved Glass Screen */}
            <mesh geometry={geometries.visorBezel} position={[0, 0.0, 0.178]}>
              <meshStandardMaterial {...brushedFrameProps} />
            </mesh>
            <mesh geometry={geometries.visorGlass} position={[0, 0.0, 0.184]}>
              <meshPhysicalMaterial
                color="#030712"
                roughness={0.07}
                metalness={0.92}
                clearcoat={1.0}
              />
            </mesh>

            {/* Emissive LED Eyes */}
            <mesh ref={leftEyeRef} position={[-0.09, 0.022, 0.224]} rotation={[0, 0, Math.PI / 2]}>
              <capsuleGeometry args={[0.025, 0.048, 10, 12]} />
              <meshStandardMaterial
                color={isStandby ? '#1e293b' : accentHex}
                emissive={accentHex}
                emissiveIntensity={isStandby ? 0 : isAlert ? 2.4 : isWorking ? 2.0 : 1.5}
                toneMapped={false}
              />
            </mesh>
            <mesh ref={rightEyeRef} position={[0.09, 0.022, 0.224]} rotation={[0, 0, Math.PI / 2]}>
              <capsuleGeometry args={[0.025, 0.048, 10, 12]} />
              <meshStandardMaterial
                color={isStandby ? '#1e293b' : accentHex}
                emissive={accentHex}
                emissiveIntensity={isStandby ? 0 : isAlert ? 2.4 : isWorking ? 2.0 : 1.5}
                toneMapped={false}
              />
            </mesh>

            {/* Expressive LED Mouth */}
            <mesh ref={mouthRef} position={[0, -0.05, 0.222]} rotation={[0, 0, Math.PI]}>
              <torusGeometry args={[0.038, 0.007, 8, 18, Math.PI]} />
              <meshStandardMaterial
                color={accentHex}
                emissive={accentHex}
                emissiveIntensity={isStandby ? 0 : 1.5}
                toneMapped={false}
              />
            </mesh>

            {/* Side Ear Pucks with Bright Signature Accent Ring */}
            {[-0.252, 0.252].map((ex) => (
              <group key={ex} position={[ex, 0, 0]} scale={[1, earScaleY, 1]}>
                <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
                  <cylinderGeometry args={[0.072, 0.072, 0.052, 24]} />
                  <meshStandardMaterial {...darkMetalProps} />
                </mesh>
                <mesh
                  position={[ex < 0 ? -0.028 : 0.028, 0, 0]}
                  rotation={[0, ex < 0 ? -Math.PI / 2 : Math.PI / 2, 0]}
                >
                  <ringGeometry args={[0.030, 0.054, 24]} />
                  <meshStandardMaterial
                    color={isStandby ? '#0f172a' : accentHex}
                    emissive={accentHex}
                    emissiveIntensity={isStandby ? 0 : 1.5}
                    toneMapped={false}
                  />
                </mesh>
              </group>
            ))}

            {/* Antenna(s) */}
            {hasDualAntenna ? (
              <>
                {[-0.095, 0.095].map((ax) => (
                  <group key={ax} position={[ax, 0.22, -0.025]} rotation={[0, 0, ax < 0 ? 0.18 : -0.18]}>
                    <mesh>
                      <cylinderGeometry args={[0.010, 0.015, 0.095, 12]} />
                      <meshStandardMaterial {...brushedFrameProps} />
                    </mesh>
                    <mesh position={[0, 0.056, 0]}>
                      <sphereGeometry args={[0.022, 14, 14]} />
                      <meshStandardMaterial
                        ref={ax > 0 ? antennaMatRef : undefined}
                        color={isStandby ? '#1e293b' : accentHex}
                        emissive={accentHex}
                        emissiveIntensity={isStandby ? 0 : 1.6}
                        toneMapped={false}
                      />
                    </mesh>
                  </group>
                ))}
              </>
            ) : (
              <group position={[0, 0.22, -0.02]}>
                <mesh>
                  <cylinderGeometry args={[0.011, 0.016, 0.095, 12]} />
                  <meshStandardMaterial {...brushedFrameProps} />
                </mesh>
                <mesh position={[0, 0.056, 0]}>
                  <sphereGeometry args={[0.025, 14, 14]} />
                  <meshStandardMaterial
                    ref={antennaMatRef}
                    color={isStandby ? '#1e293b' : accentHex}
                    emissive={accentHex}
                    emissiveIntensity={isStandby ? 0 : 1.6}
                    toneMapped={false}
                  />
                </mesh>
              </group>
            )}
          </group>
        </group>
      </group>
      {/* Larger, high-contrast Agent ID + Role badge easily legible at 1366x768 */}
      {showLabel && (
        <sprite position={[0, 1.88, -0.18]} scale={[1.56, 0.415, 1]}>
          <spriteMaterial map={labelTexture} transparent depthTest={false} toneMapped={false} />
        </sprite>
      )}
    </group>
  );
};

export { KEYBOARD_SURFACE_Y };
