import React, { Suspense, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { MeshReflectorMaterial } from '@react-three/drei';
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';
import { Bot } from './Bot';
import { OrchestratorBot } from './OrchestratorBot';
import { CameraRig } from './CameraRig';
import { CommandDeckEnvironment } from './CommandDeckEnvironment';
import type { ReplayFlowItem } from '../../types';
import { humanize } from '../../lib/format';
import { Activity, Camera, Zap, RotateCcw, Compass } from 'lucide-react';

interface MultiBotDeckProps {
  currentFlow: ReplayFlowItem | null;
}

export const MultiBotDeck: React.FC<MultiBotDeckProps> = ({
  currentFlow,
}) => {
  const [controlsEnabled, setControlsEnabled] = useState(true);
  const [autoRotate, setAutoRotate] = useState(true);
  const [powered, setPowered] = useState(true);
  const [resetKey, setResetKey] = useState(0);

  // Extract agent results from currentFlow (Single source of truth)
  const a1 = currentFlow?.agent1;
  const a2 = currentFlow?.agent2;
  const a3 = currentFlow?.agent3;
  const a4 = currentFlow?.agent4;
  const a5 = currentFlow?.agent5;

  // Bots stand by until a flow is loaded, or when switched off by the user
  const isReady = powered && Boolean(currentFlow);

  // Threat triggers for red alert reaction
  const isA1Threat = Boolean(a1?.predicted_class && a1.predicted_class !== 'BENIGN');
  const isA2Threat = Boolean(a2?.is_anomaly);
  const isA3Threat = Boolean(a3?.final_class && a3.final_class !== 'BENIGN');
  const isA4Threat = Boolean(a4?.group_id && (a4.member_records?.length ?? 0) > 2);
  const isA5Threat = Boolean(a5?.policy_created || currentFlow?.action === 'BLOCK');
  const isOverallThreat = isA1Threat || isA3Threat || isA5Threat;

  const blocked = currentFlow?.action === 'BLOCK';
  const cards = [
    {
      id: 'A1',
      name: 'Threat',
      color: '#22d3ee',
      alert: isA1Threat,
      value: a1 ? a1.predicted_class : '---',
      detail: a1 ? `${(a1.confidence * 100).toFixed(1)}% sure` : 'Waiting for a flow',
    },
    {
      id: 'A2',
      name: 'Anomaly',
      color: '#34d399',
      alert: isA2Threat,
      value: a2 ? a2.anomaly_score.toFixed(2) : '---',
      detail: a2 ? (a2.is_anomaly ? 'Above threshold' : 'Normal') : 'Waiting for a flow',
    },
    {
      id: 'A3',
      name: 'Fusion',
      color: '#c084fc',
      alert: isA3Threat,
      value: a3 ? a3.final_class : '---',
      detail: a3 ? humanize(a3.evidence_status) : 'Waiting for a flow',
    },
    {
      id: 'A4',
      name: 'Correlation',
      color: '#fbbf24',
      alert: isA4Threat,
      value: blocked ? 'Skipped' : a4 ? (a4.group_id ?? humanize(a4.pattern_type)) : '---',
      detail: blocked ? 'Flow already blocked' : a4 ? `${a4.member_records.length} related flow${a4.member_records.length === 1 ? '' : 's'}` : 'Waiting for a flow',
    },
    {
      id: 'A5',
      name: 'Defense',
      color: '#fb7185',
      alert: isA5Threat,
      value: currentFlow ? (a5?.policy_created ? 'NEW RULE' : currentFlow.action) : '---',
      detail: a5?.policy?.policy_id ?? (currentFlow?.applied_policy_id || (currentFlow ? 'No rule applied' : 'Waiting for a flow')),
    },
  ];

  const orchStatus = !currentFlow
    ? 'Waiting for a flow'
    : blocked
      ? `Blocked by ${currentFlow.applied_policy_id}`
      : a5?.policy_created
        ? `${a3?.final_class ?? 'Threat'} detected, rule ${a5.policy?.policy_id} created`
        : isOverallThreat
          ? `${a3?.final_class ?? 'Threat'} detected`
          : 'Flow allowed';

  const controlClass =
    'px-2.5 py-1.5 rounded-lg border flex items-center gap-1.5 text-[11px] whitespace-nowrap transition-colors cursor-pointer';
  const on = 'bg-[#062033]/95 border-cyan-400/50 text-cyan-300';
  const off = 'bg-slate-900/95 border-slate-700 text-slate-300';

  return (
    <div className="h-full min-h-[440px] flex flex-col rounded-2xl overflow-hidden select-none shadow-2xl border border-cyan-500/30 bg-[#020612] font-mono">
      {/* Title and scene controls */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-cyan-500/20 bg-[#051124]">
        <div className="flex items-center gap-2 text-xs text-cyan-300 whitespace-nowrap min-w-0">
          <Activity className="w-3.5 h-3.5 shrink-0" />
          <span className="font-bold tracking-wide truncate">3D Command Deck</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button onClick={() => setPowered((p) => !p)} aria-pressed={powered} className={`${controlClass} ${powered ? on : off}`} title="Wake or rest all bots">
            <Zap className="w-3.5 h-3.5" /> {powered ? 'Active' : 'Standby'}
          </button>
          <button onClick={() => setAutoRotate((p) => !p)} aria-pressed={autoRotate} className={`${controlClass} ${autoRotate ? on : off}`} title="Slow camera sway">
            <Compass className="w-3.5 h-3.5" /> Drift
          </button>
          <button onClick={() => setControlsEnabled((p) => !p)} aria-pressed={controlsEnabled} className={`${controlClass} ${controlsEnabled ? on : off}`} title="Drag to orbit, scroll to zoom">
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

      {/* Scene: text lives outside the canvas so nothing can overlap it */}
      <div className="relative flex-1 min-h-0">
        <div
          className={`absolute top-2.5 left-1/2 -translate-x-1/2 z-10 max-w-[92%] px-3 py-1 rounded-full border text-[11px] whitespace-nowrap truncate pointer-events-none ${
            isOverallThreat ? 'bg-[#240810]/95 border-rose-500/60 text-rose-200' : 'bg-[#040e20]/95 border-cyan-400/50 text-cyan-200'
          }`}
        >
          <span className="font-bold">Orchestrator</span>
          <span className="text-slate-300"> {currentFlow?.record_id ?? ''}: </span>
          {orchStatus}
        </div>
      <Canvas
        camera={{ position: [0, 2.9, 7], fov: 43 }}
        dpr={[1, 2]}
        gl={{ antialias: true, toneMappingExposure: 1.22 }}
        className="!absolute inset-0"
      >
        <Suspense fallback={null}>

          {/* Sci-Fi Lighting Setup */}
          <ambientLight intensity={1.2} color="#0a1936" />
          <directionalLight
            position={[6, 9, 7]}
            intensity={2.6}
            color="#38bdf8"
            castShadow
            shadow-mapSize-width={1024}
            shadow-mapSize-height={1024}
          />
          <directionalLight position={[-6, 7, -4]} intensity={1.8} color="#a855f7" />
          <pointLight position={[0, 4.0, 3.0]} intensity={2.0} color="#00f0ff" />

          {/* =========================================================================
              SCI-FI COMMAND ROOM ENVIRONMENT: SCREENS, WALLS, GLOBE, SPARKLES
             ========================================================================= */}
          <CommandDeckEnvironment />

          {/* =========================================================================
              CENTRAL ORCHESTRATOR BOT (LARGER, WHITE GLOSS, FLOATING, ORBITING RINGS)
             ========================================================================= */}
          <group position={[0, 0, -0.4]}>
            <OrchestratorBot
              isThreat={isOverallThreat}
              isReady={isReady}
            />
          </group>

          {/* =========================================================================
              FIVE AGENT CHIBI BOTS IN A SEMI-CIRCULAR ARC (Matches Image 1)
             ========================================================================= */}

          {/* 1. AGENT 1: THREAT DETECTION (Blue/Cyan, Back-Left Wing) */}
          <group position={[-1.85, 0, -0.2]} rotation={[0, 0.40, 0]}>
            <Bot
              color="#00f0ff"
              scale={0.78}
              variant="A1"
              badgeLabel="A1"
              isReady={isReady}
              isThreat={isA1Threat}
            />
          </group>

          {/* 2. AGENT 2: ANOMALY DETECTION (Teal/Green, Back-Right Wing) */}
          <group position={[1.85, 0, -0.2]} rotation={[0, -0.40, 0]}>
            <Bot
              color="#10b981"
              scale={0.78}
              variant="A2"
              badgeLabel="A2"
              isReady={isReady}
              isThreat={isA2Threat}
            />
          </group>

          {/* 3. AGENT 3: EVIDENCE FUSION (Purple, Mid-Left Wing) */}
          <group position={[-2.6, 0, 1.05]} rotation={[0, 0.35, 0]}>
            <Bot
              color="#a855f7"
              scale={0.78}
              variant="A3"
              badgeLabel="A3"
              isReady={isReady}
              isThreat={isA3Threat}
            />
          </group>

          {/* 4. AGENT 4: TEMPORAL CORRELATION (Amber/Gold, Center-Front) */}
          <group position={[0, 0, 1.85]} rotation={[0, 0, 0]}>
            <Bot
              color="#f59e0b"
              scale={0.78}
              variant="A4"
              badgeLabel="A4"
              isReady={isReady}
              isThreat={isA4Threat}
            />
          </group>

          {/* 5. AGENT 5: ADAPTIVE DEFENSE (Red, Mid-Right Wing) */}
          <group position={[2.6, 0, 1.05]} rotation={[0, -0.35, 0]}>
            <Bot
              color="#f43f5e"
              scale={0.78}
              variant="A5"
              badgeLabel="A5"
              isReady={isReady}
              isThreat={isA5Threat}
            />
          </group>

          {/* =========================================================================
              DARK GLOSSY REFLECTIVE FLOOR (MeshReflectorMaterial)
             ========================================================================= */}
          <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[22, 22]} />
            <MeshReflectorMaterial
              blur={[300, 100]}
              resolution={1024}
              mirror={0.65}
              mixBlur={1.0}
              mixStrength={1.6}
              roughness={0.22}
              depthScale={1.2}
              minDepthThreshold={0.4}
              maxDepthThreshold={1.4}
              color="#050c18"
              metalness={0.85}
            />
          </mesh>

          <CameraRig
            enabled={controlsEnabled}
            drift={autoRotate}
            resetKey={resetKey}
            onUserMove={() => setAutoRotate(false)}
          />

          {/* =========================================================================
              POSTPROCESSING: BLOOM & SUBTLE VIGNETTE
             ========================================================================= */}
          <EffectComposer>
            <Bloom
              luminanceThreshold={0.35}
              luminanceSmoothing={0.85}
              intensity={1.2}
              mipmapBlur
            />
            <Vignette eskil={false} offset={0.12} darkness={0.65} />
          </EffectComposer>
        </Suspense>
      </Canvas>
      </div>

      {/* Agent results for the current flow */}
      <ul className="grid grid-cols-5 gap-px bg-cyan-500/20 border-t border-cyan-500/20">
        {cards.map((c) => (
          <li key={c.id} className={`px-2.5 py-2 min-w-0 ${c.alert ? 'bg-[#1c0912]' : 'bg-[#051124]'}`}>
            <div className="flex items-center gap-1.5 text-[11px] whitespace-nowrap">
              <span className="font-black" style={{ color: c.color }}>
                {c.id}
              </span>
              <span className="text-slate-300 truncate">{c.name}</span>
            </div>
            <div className={`mt-0.5 text-[13px] font-bold truncate ${c.alert ? 'text-rose-300' : 'text-white'}`} title={c.value}>
              {c.value}
            </div>
            <div className="text-[10px] text-slate-400 truncate" title={c.detail}>
              {c.detail}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
};
