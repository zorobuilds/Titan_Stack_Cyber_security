import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  Activity,
  AlertTriangle,
  Camera,
  CheckCircle2,
  Circle,
  Compass,
  Loader2,
  PowerOff,
  RotateCcw,
  ShieldCheck,
  SkipForward,
  Zap,
} from 'lucide-react';
import type { ReplayFlowItem } from '../../types';
import {
  deriveAgentStates,
  deriveOrchestratorStatus,
  type AgentDisplayState,
  type AgentId,
  type CopilotState,
} from './agentStates';
import { OrchestratorBot } from './OrchestratorBot';
import { CameraRig } from './CameraRig';
import { SeatedWorkstation } from './SeatedWorkstation';
import { CommandRoomBackdrop } from './CommandRoomBackdrop';
import { createFloorTexture, createGlowDiscTexture, getAlertRingColor, getStatusAccent } from './workstationTextures';

export interface MultiBotDeckProps {
  currentFlow: ReplayFlowItem | null;
  copilotState?: CopilotState | null;
}

interface DeskSlot {
  id: AgentId;
  pos: [number, number, number];
  rotY: number;
  scale: number;
  phaseOffset: number;
  conduitAngle: number;
  conduitLen: number;
}

// True circular ring of radius R = 4.35 inside a glowing outer perimeter ring at R_OUTER = 5.85.
// Offset by 22.5 deg so NO desk sits dead-center in front of or behind the central Orchestrator.
// Middle track ring removed per feedback; workstations enlarged to scale 0.84.
const RING_RADIUS = 4.35;
const OUTER_RING_RADIUS = 6.05;
const INNER_RING_RADIUS = 2.02;

const ORDERED_IDS: readonly AgentId[] = ['A1', 'A2', 'A4', 'A5', 'A7', 'A8', 'A6', 'A3'];
const RING_ANGLES_DEG: readonly number[] = [-157.5, -112.5, -67.5, -22.5, 22.5, 67.5, 112.5, 157.5];

const RING_SLOTS: readonly DeskSlot[] = ORDERED_IDS.map((id, idx) => {
  const rad = (RING_ANGLES_DEG[idx] * Math.PI) / 180;
  const x = Math.sin(rad) * RING_RADIUS;
  const z = Math.cos(rad) * RING_RADIUS;
  // Softly angle each workstation toward the front viewer while preserving the circular silhouette
  const rotY = Math.atan2(-x * 0.42, 11.5 - z);
  return {
    id,
    pos: [x, 0, z],
    rotY,
    scale: 0.84,
    phaseOffset: idx * 0.78,
    conduitAngle: rad,
    conduitLen: RING_RADIUS - 0.84,
  };
});

const SLOT_BY_ID = new Map<AgentId, DeskSlot>(RING_SLOTS.map((s) => [s.id, s]));

// Short crisp display names matching the original deck's wording
const SHORT_LABEL: Record<AgentId, string> = {
  A1: 'Threat',
  A2: 'Anomaly',
  A3: 'Fusion',
  A4: 'Correlation',
  A5: 'Defense',
  A6: 'Drift',
  A7: 'Guard',
  A8: 'Copilot',
};

function renderStatusIcon(icon: AgentDisplayState['icon'], color: string) {
  const cls = 'w-3.5 h-3.5 shrink-0';
  switch (icon) {
    case 'alert':
      return <AlertTriangle className={cls} style={{ color }} />;
    case 'protected':
      return <ShieldCheck className={cls} style={{ color }} />;
    case 'skip':
      return <SkipForward className={cls} style={{ color }} />;
    case 'work':
      return <Loader2 className={`${cls} animate-spin`} style={{ color }} />;
    case 'ok':
      return <CheckCircle2 className={cls} style={{ color }} />;
    case 'off':
      return <PowerOff className={cls} style={{ color }} />;
    default:
      return <Circle className={cls} style={{ color }} />;
  }
}

/** Animated glowing data pulse travelling from the central dais out along an active agent's conduit */
const ConduitPulse: React.FC<{
  slot: DeskSlot;
  color: string;
  active: boolean;
  alert: boolean;
  reducedMotion: boolean;
}> = ({ slot, color, active, alert, reducedMotion }) => {
  const dotRef = useRef<THREE.Mesh>(null);
  useFrame((clock) => {
    if (!dotRef.current || !active || reducedMotion) return;
    const speed = alert ? 0.95 : 0.45;
    const u = (clock.clock.getElapsedTime() * speed + slot.phaseOffset * 0.2) % 1.0;
    const r = INNER_RING_RADIUS * 0.72 + u * (RING_RADIUS - INNER_RING_RADIUS * 0.72 - 0.68);
    dotRef.current.position.set(
      Math.sin(slot.conduitAngle) * r,
      0.025,
      Math.cos(slot.conduitAngle) * r,
    );
  });

  if (!active || reducedMotion) return null;
  return (
    <mesh ref={dotRef} position={[0, 0.025, 0]}>
      <sphereGeometry args={[alert ? 0.075 : 0.055, 10, 10]} />
      <meshBasicMaterial color={color} toneMapped={false} />
    </mesh>
  );
};

export const MultiBotDeck: React.FC<MultiBotDeckProps> = ({
  currentFlow,
  copilotState = null,
}) => {
  const [controlsEnabled, setControlsEnabled] = useState(true);
  const [autoRotate, setAutoRotate] = useState(true);
  const [powered, setPowered] = useState(true);
  const [resetKey, setResetKey] = useState(0);
  const [webglLost, setWebglLost] = useState(false);
  const [activeWorkingIds, setActiveWorkingIds] = useState<ReadonlySet<AgentId> | undefined>(undefined);
  const prevRecordIdRef = useRef<string | null>(null);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  );

  // Brief pipeline choreography (<=1.6s) when a new record_id arrives while not reduced-motion.
  // Cancels all pending timers immediately on rapid flow change / reset / seek / unmount.
  useEffect(() => {
    const cancelTimers = () => {
      timersRef.current.forEach((id) => clearTimeout(id));
      timersRef.current = [];
    };
    const recId = currentFlow?.record_id ?? null;
    if (recId === prevRecordIdRef.current) return;
    prevRecordIdRef.current = recId;
    cancelTimers();

    if (!powered || !recId || reducedMotion) {
      return;
    }

    const stages: Array<[number, AgentId[]]> = [
      [0, ['A1', 'A2', 'A6']],
      [320, ['A3']],
      [640, ['A4']],
      [960, ['A7']],
      [1200, ['A5']],
      [1520, []],
    ];
    stages.forEach(([delay, ids]) => {
      const t = setTimeout(() => {
        setActiveWorkingIds(ids.length > 0 ? new Set<AgentId>(ids) : undefined);
      }, delay);
      timersRef.current.push(t);
    });
    return cancelTimers;
  }, [currentFlow?.record_id, powered, reducedMotion]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const effectiveWorkingIds =
    !powered || !currentFlow || reducedMotion ? undefined : activeWorkingIds;

  const agentStates = useMemo(
    () => deriveAgentStates(currentFlow, powered, copilotState, effectiveWorkingIds),
    [currentFlow, powered, copilotState, effectiveWorkingIds],
  );

  const orch = useMemo(
    () => deriveOrchestratorStatus(currentFlow, powered),
    [currentFlow, powered],
  );

  const focusYaw = useMemo(() => {
    const target =
      agentStates.find((s) => s.status === 'alert') ??
      agentStates.find((s) => s.status === 'working');
    if (!target) return 0;
    const slot = SLOT_BY_ID.get(target.id);
    if (!slot) return 0;
    return Math.atan2(slot.pos[0], slot.pos[2]) * 0.55;
  }, [agentStates]);

  const floorTex = useMemo(() => createFloorTexture(), []);
  const glowTex = useMemo(() => createGlowDiscTexture(), []);
  useEffect(() => () => {
    floorTex.dispose();
    glowTex.dispose();
  }, [floorTex, glowTex]);

  const isReady = powered && Boolean(currentFlow);

  const controlClass =
    'px-2.5 py-1.5 rounded-lg border flex items-center gap-1.5 text-[11px] whitespace-nowrap transition-colors cursor-pointer';
  const on = 'bg-[#062033]/95 border-cyan-400/50 text-cyan-300';
  const off = 'bg-slate-900/95 border-slate-700 text-slate-300';

  return (
    <div className="h-full min-h-[480px] flex flex-col rounded-2xl overflow-hidden select-none shadow-2xl border border-cyan-500/30 bg-[#020612] font-mono">
      {/* Title and scene controls (kept matching the original deck) */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-cyan-500/20 bg-[#051124]">
        <div className="flex items-center gap-2 text-xs text-cyan-300 whitespace-nowrap min-w-0">
          <Activity className="w-3.5 h-3.5 shrink-0" />
          <span className="font-bold tracking-wide truncate">3D Command Deck</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setPowered((p) => !p)}
            aria-pressed={powered}
            className={`${controlClass} ${powered ? on : off}`}
            title="Wake or rest all bots"
          >
            <Zap className="w-3.5 h-3.5" /> {powered ? 'Active' : 'Standby'}
          </button>
          <button
            onClick={() => setAutoRotate((p) => !p)}
            aria-pressed={autoRotate}
            className={`${controlClass} ${autoRotate ? on : off}`}
            title="Slow camera sway"
          >
            <Compass className="w-3.5 h-3.5" /> Drift
          </button>
          <button
            onClick={() => setControlsEnabled((p) => !p)}
            aria-pressed={controlsEnabled}
            className={`${controlClass} ${controlsEnabled ? on : off}`}
            title="Drag to orbit, scroll to zoom"
          >
            <Camera className="w-3.5 h-3.5" /> Orbit
          </button>
          <button
            onClick={() => {
              setResetKey((k) => k + 1);
              setAutoRotate(true);
            }}
            className={`${controlClass} ${off}`}
            title="Return to the default view"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
        </div>
      </div>

      {/* Scene area */}
      <div className="relative flex-1 min-h-[300px]">
        <div
          className={`absolute top-2.5 left-1/2 -translate-x-1/2 z-10 max-w-[92%] px-3 py-1 rounded-full border text-[11px] whitespace-nowrap truncate pointer-events-none ${
            orch.isThreat
              ? 'bg-[#240810]/95 border-rose-500/60 text-rose-200'
              : 'bg-[#040e20]/95 border-cyan-400/50 text-cyan-200'
          }`}
        >
          <span className="font-bold">Orchestrator</span>
          <span className="text-slate-300"> {currentFlow?.record_id ?? ''}: </span>
          {orch.text}
        </div>

        {webglLost ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#040a16] text-slate-300 gap-2">
            <AlertTriangle className="w-7 h-7 text-amber-400" />
            <div className="text-sm font-bold text-white">3D view unavailable</div>
            <div className="text-xs text-slate-400 max-w-sm">
              WebGL is disabled or lost context. All 8 live agent results remain available in the grid below.
            </div>
          </div>
        ) : (
          <Canvas
            camera={{ position: [0, 5.2, 13.8], fov: 42 }}
            dpr={[1, 1.25]}
            gl={{ antialias: true, powerPreference: 'high-performance', stencil: false, toneMappingExposure: 1.08 }}
            onCreated={({ gl }) => {
              const canvas = gl.domElement;
              const onLost = (e: Event) => {
                e.preventDefault();
                setWebglLost(true);
              };
              const onRestored = () => setWebglLost(false);
              canvas.addEventListener('webglcontextlost', onLost, false);
              canvas.addEventListener('webglcontextrestored', onRestored, false);
            }}
            className="!absolute inset-0"
          >
            <color attach="background" args={['#050b16']} />
            <fog attach="fog" args={['#050b16', 18, 34]} />
            <Suspense fallback={null}>
              {/* Clean 3-light rig (4x cheaper per pixel than 12 dynamic lights) */}
              <hemisphereLight args={['#b8d4ff', '#111d32', 0.95]} />
              <directionalLight position={[6, 10, 7]} intensity={2.0} color="#fff6eb" />
              <directionalLight position={[-6, 7, -6]} intensity={1.35} color="#60a5fa" />

              {/* Curved CyberSentinel X Command Room Backdrop (walls, pillars, 3 displays) */}
              <CommandRoomBackdrop isThreat={orch.isThreat} reducedMotion={reducedMotion} />

              {/* True Circular Operations Arena enclosing ALL 8 enlarged agents comfortably */}
              <group position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                {/* Inner ring around central Orchestrator dais */}
                <mesh>
                  <ringGeometry args={[INNER_RING_RADIUS - 0.03, INNER_RING_RADIUS + 0.03, 72]} />
                  <meshBasicMaterial color={orch.isThreat ? '#dc2626' : '#0ea5e9'} transparent opacity={0.52} />
                </mesh>
                {/* Huge glowing outer perimeter ring framing the entire circle */}
                <mesh>
                  <ringGeometry args={[OUTER_RING_RADIUS - 0.045, OUTER_RING_RADIUS + 0.045, 112]} />
                  <meshBasicMaterial color={orch.isThreat ? '#ef4444' : '#38bdf8'} toneMapped={false} />
                </mesh>
                {/* Soft zero-cost additive bloom ribbon under outer perimeter ring */}
                <mesh position={[0, -0.002, 0]}>
                  <ringGeometry args={[OUTER_RING_RADIUS - 0.34, OUTER_RING_RADIUS + 0.34, 96]} />
                  <meshBasicMaterial
                    color={orch.isThreat ? '#dc2626' : '#0ea5e9'}
                    transparent
                    opacity={0.22}
                    blending={THREE.AdditiveBlending}
                    depthWrite={false}
                  />
                </mesh>
                {/* Soft additive hero glow under central Orchestrator dais */}
                <mesh position={[0, 0.002, 0]}>
                  <circleGeometry args={[3.4, 48]} />
                  <meshBasicMaterial
                    map={glowTex}
                    color={orch.isThreat ? '#dc2626' : '#0ea5e9'}
                    transparent
                    opacity={0.48}
                    blending={THREE.AdditiveBlending}
                    depthWrite={false}
                  />
                </mesh>
              </group>

              {/* Radial glowing conduits + live travelling data pulses in each agent's OWN color */}
              {agentStates.map((st) => {
                const slot = SLOT_BY_ID.get(st.id);
                if (!slot) return null;
                const [sx, , sz] = slot.pos;
                const accent = getStatusAccent(st);
                const alertColor = getAlertRingColor(st);
                const active = st.status !== 'standby' && st.status !== 'skipped';
                return (
                  <React.Fragment key={`link-${st.id}`}>
                    <mesh
                      position={[sx * 0.44, 0.006, sz * 0.44]}
                      rotation={[-Math.PI / 2, 0, slot.conduitAngle]}
                    >
                      <planeGeometry args={[0.05, slot.conduitLen]} />
                      <meshBasicMaterial
                        color={accent}
                        transparent
                        opacity={active ? 0.72 : 0.16}
                      />
                    </mesh>
                    <ConduitPulse
                      slot={slot}
                      color={alertColor ?? accent}
                      active={active}
                      alert={Boolean(alertColor)}
                      reducedMotion={reducedMotion}
                    />
                  </React.Fragment>
                );
              })}

              {/* Central Floating Orchestrator Bot */}
              <group position={[0, 0, 0]} scale={0.92}>
                <OrchestratorBot
                  isThreat={orch.isThreat}
                  isReady={isReady}
                  focusYaw={focusYaw}
                  reducedMotion={reducedMotion}
                />
              </group>

              {/* All 8 Seated Workstations INSIDE the circle, each keeping its OWN unique colour */}
              {agentStates.map((st) => {
                const slot = SLOT_BY_ID.get(st.id);
                if (!slot) return null;
                return (
                  <SeatedWorkstation
                    key={st.id}
                    state={st}
                    position={slot.pos}
                    rotation={[0, slot.rotY, 0]}
                    scale={slot.scale}
                    phaseOffset={slot.phaseOffset}
                    reducedMotion={reducedMotion}
                    showLabel
                  />
                );
              })}

              {/* Fast single-pass radial floor (0 extra reflector scene renders!) */}
              <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <circleGeometry args={[12.5, 64]} />
                <meshStandardMaterial
                  map={floorTex}
                  roughness={0.42}
                  metalness={0.58}
                />
              </mesh>

              <CameraRig
                enabled={controlsEnabled}
                drift={autoRotate && !reducedMotion}
                resetKey={resetKey}
                onUserMove={() => setAutoRotate(false)}
              />
            </Suspense>
          </Canvas>
        )}
        {/* Zero-GPU-cost soft CSS vignette overlay replacing EffectComposer */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ background: 'radial-gradient(ellipse at center, transparent 58%, rgba(2,6,18,0.52) 100%)' }}
        />
      </div>

      {/* 8 Agent result cards (clean original wording & tone, 4x2 grid) */}
      <ul className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-cyan-500/20 border-t border-cyan-500/20">
        {agentStates.map((c) => {
          const alertColor = getAlertRingColor(c);
          const isRedAlert = c.status === 'alert' && !c.isProtected;
          const isAmber = Boolean(c.isProtected);
          const isSkipped = c.status === 'skipped';
          return (
            <li
              key={c.id}
              className={`px-2.5 py-2 min-w-0 ${
                isRedAlert
                  ? 'bg-[#1c0912]'
                  : isAmber
                    ? 'bg-[#1d1406]'
                    : isSkipped
                      ? 'bg-[#09111f]'
                      : 'bg-[#051124]'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-[11px] whitespace-nowrap">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-black" style={{ color: c.color }}>
                    {c.id}
                  </span>
                  <span className="text-slate-300 truncate">{SHORT_LABEL[c.id]}</span>
                </div>
                {renderStatusIcon(c.icon, alertColor ?? getStatusAccent(c))}
              </div>
              <div
                className={`mt-0.5 text-[13px] font-bold truncate ${
                  isRedAlert
                    ? 'text-rose-300'
                    : isAmber
                      ? 'text-amber-300'
                      : isSkipped
                        ? 'text-slate-400'
                        : 'text-white'
                }`}
                title={c.line1}
              >
                {c.status === 'skipped' ? 'Skipped' : c.line1}
              </div>
              <div className="text-[10px] text-slate-400 truncate" title={c.line2}>
                {c.status === 'skipped' ? `Blocked · ${c.line2}` : c.line2}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
