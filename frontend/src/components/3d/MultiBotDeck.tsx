import React, { Suspense, useState, useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, MeshReflectorMaterial, Html } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';
import { Bot } from './Bot';
import { OrchestratorBot } from './OrchestratorBot';
import { CommandDeckEnvironment } from './CommandDeckEnvironment';
import type { ReplayFlowItem } from '../../types';
import { Activity, Camera, Zap, RotateCcw, Compass } from 'lucide-react';

interface MultiBotDeckProps {
  currentFlow: ReplayFlowItem | null;
  isReplayRunning: boolean;
}

export const MultiBotDeck: React.FC<MultiBotDeckProps> = ({
  currentFlow,
  isReplayRunning,
}) => {
  const [controlsEnabled, setControlsEnabled] = useState(true);
  const [autoRotate, setAutoRotate] = useState(true);
  const [allReady, setAllReady] = useState<boolean | null>(null);
  const controlsRef = useRef<OrbitControlsImpl | null>(null);

  const handleResetCamera = () => {
    if (controlsRef.current) {
      controlsRef.current.reset();
      controlsRef.current.target.set(0, 1.40, 0.1);
      controlsRef.current.object.position.set(0, 2.75, 6.4);
      controlsRef.current.update();
    }
  };

  // Extract agent results from currentFlow (Single source of truth)
  const a1 = currentFlow?.agent1;
  const a2 = currentFlow?.agent2;
  const a3 = currentFlow?.agent3;
  const a4 = currentFlow?.agent4;
  const a5 = currentFlow?.agent5;

  // Active power states: true when stream is flowing or manual override
  const isA1Ready = allReady !== null ? allReady : Boolean(a1?.predicted_class || isReplayRunning);
  const isA2Ready = allReady !== null ? allReady : Boolean(a2 || isReplayRunning);
  const isA3Ready = allReady !== null ? allReady : Boolean(a3 || isReplayRunning);
  const isA4Ready = allReady !== null ? allReady : Boolean(a4 || isReplayRunning);
  const isA5Ready = allReady !== null ? allReady : Boolean(a5 || isReplayRunning);
  const isOrchReady = allReady !== null ? allReady : Boolean(currentFlow || isReplayRunning);

  // Threat triggers for red alert reaction
  const isA1Threat = Boolean(a1?.predicted_class && a1.predicted_class !== 'BENIGN');
  const isA2Threat = Boolean(a2?.is_anomaly);
  const isA3Threat = Boolean(a3?.final_class && a3.final_class !== 'BENIGN');
  const isA4Threat = Boolean(a4?.group_id && (a4.member_records?.length ?? 0) > 2);
  const isA5Threat = Boolean(a5?.policy_created || currentFlow?.action === 'BLOCK');
  const isOverallThreat = isA1Threat || isA3Threat || isA5Threat;

  // Live Telemetry labels
  const a1Label = a1 ? `${a1.predicted_class} ${(a1.confidence * 100).toFixed(0)}%` : 'DOS 92%';
  const a2Label = a2
    ? `Anomaly ${a2.anomaly_score.toFixed(2)} (${a2.is_anomaly ? 'Anomalous' : 'Normal'})`
    : 'Anomaly 0.87';
  const a3Label = a3 ? `Agreed: ${a3.final_class}` : (a1 ? `Agreed: ${a1.predicted_class}` : 'Agreed: DOS');
  const a4Label = a4?.group_id
    ? `Group #${a4.group_id} • ${a4.member_records?.length ?? 0} flows`
    : 'Group #12 • 4 records';
  const a5Label = a5?.policy
    ? `Policy Active: ${a5.policy.scope_type} ${a5.policy.policy_action}`
    : (currentFlow?.action === 'BLOCK' ? 'Policy Active: SRC_IP Block' : 'Policy Active: Monitored');

  const orchStatus = isOverallThreat
    ? 'THREAT DETECTED • Enacting Adaptive Defense Policy'
    : isReplayRunning
    ? 'Monitoring all agents • Coordinating decisions • Streaming'
    : 'Standing by • Ready for live causal traffic replay';

  return (
    <div
      className="relative w-full rounded-2xl overflow-hidden select-none shadow-2xl border border-cyan-500/30 bg-[#020612]"
      style={{ height: 'clamp(520px, 62vh, 720px)' }}
    >
      {/* Top Bar: Title + Controls (non-overlapping flex layout) */}
      <div className="absolute top-3 left-3 right-3 z-30 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#051124]/90 border border-cyan-500/40 text-xs font-mono text-cyan-300 shadow-xl backdrop-blur-md">
          <Activity className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
          <span className="font-bold tracking-wide">3D Multi-Agent Command Deck</span>
          <span className="text-[10px] text-slate-400 px-1 border-l border-cyan-500/30 hidden xl:inline">
            5 Chibi Bots + Orchestrator
          </span>
        </div>

        <div className="flex items-center gap-1.5 font-mono text-xs pointer-events-auto">
        <button
          onClick={() => setAllReady((prev) => (prev === null ? false : !prev))}
          className={`px-3 py-1.5 rounded-lg border flex items-center gap-1.5 transition-all cursor-pointer shadow-lg backdrop-blur-md ${
            isOrchReady
              ? 'bg-cyan-500/25 border-cyan-400 text-cyan-300 glow-cyan font-bold'
              : 'bg-slate-800/80 border-slate-700 text-slate-400'
          }`}
          title="Toggle All Agents Power / Hover States"
        >
          <Zap className={`w-3.5 h-3.5 ${isOrchReady ? 'text-cyan-400' : 'text-slate-500'}`} />
          <span>{isOrchReady ? 'All Bots Active (Hover)' : 'Standby (Sitting Down)'}</span>
        </button>

        <button
          onClick={() => setAutoRotate((prev) => !prev)}
          className={`px-2.5 py-1.5 rounded-lg border flex items-center gap-1.5 transition-all cursor-pointer shadow-lg backdrop-blur-md ${
            autoRotate
              ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-300'
              : 'bg-slate-800/80 border-slate-700 text-slate-400'
          }`}
          title="Toggle Smooth Auto-Orbit Drift"
        >
          <Compass className={`w-3.5 h-3.5 ${autoRotate ? 'text-cyan-400 animate-spin-slow' : 'text-slate-500'}`} />
          <span>{autoRotate ? 'Drift ON' : 'Drift OFF'}</span>
        </button>

        <button
          onClick={handleResetCamera}
          className="px-2.5 py-1.5 rounded-lg border border-slate-700 hover:border-cyan-400/60 bg-[#071329]/90 hover:bg-cyan-500/20 text-slate-300 hover:text-cyan-300 flex items-center gap-1.5 transition-all cursor-pointer shadow-lg backdrop-blur-md"
          title="Reset Camera View to Default Overview"
        >
          <RotateCcw className="w-3.5 h-3.5 text-cyan-400" />
          <span>Reset View</span>
        </button>

        <button
          onClick={() => setControlsEnabled((prev) => !prev)}
          className={`px-3 py-1.5 rounded-lg border flex items-center gap-1.5 transition-all cursor-pointer shadow-lg backdrop-blur-md ${
            controlsEnabled
              ? 'bg-[#071329]/90 border-cyan-500/40 text-cyan-300'
              : 'bg-slate-800/80 border-slate-700 text-slate-400'
          }`}
          title="Toggle 3D Orbit Controls"
        >
          <Camera className="w-3.5 h-3.5 text-cyan-400" />
          <span>{controlsEnabled ? 'Orbit & Zoom' : 'Camera Locked'}</span>
        </button>
        </div>
      </div>

      {/* React Three Fiber Canvas */}
      <Canvas
        camera={{ position: [0, 2.75, 6.4], fov: 43 }}
        dpr={[1, 2]}
        gl={{ antialias: true, toneMappingExposure: 1.22 }}
        className="w-full h-full"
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
              recordId={currentFlow?.record_id ?? 12849}
              statusText={orchStatus}
              isThreat={isOverallThreat}
              isReady={isOrchReady}
            />
            {/* Orchestrator Floating Card centered above Orchestrator head */}
            {isOrchReady && (
              <Html position={[0, 3.20, 0]} center distanceFactor={7.5}>
                <div className="flex flex-col items-center select-none pointer-events-none scale-[0.72] origin-center">
                  <div className="px-3.5 py-2 rounded-xl bg-[#040e20]/95 border border-cyan-400/90 shadow-[0_0_25px_rgba(0,240,255,0.45)] backdrop-blur-md font-mono text-center min-w-[190px]">
                    <div className="flex items-center justify-center gap-1.5 text-xs font-black tracking-wider text-cyan-300">
                      <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
                      <span>ORCHESTRATOR</span>
                    </div>
                    <div className="text-[10px] text-cyan-200/90 mt-0.5 font-semibold leading-tight">
                      {orchStatus}
                    </div>
                    <div className="text-[8px] text-slate-400 mt-0.5">
                      Record #{currentFlow?.record_id ?? 12849} • Multi-Agent Pipeline
                    </div>
                  </div>
                </div>
              </Html>
            )}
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
              isReady={isA1Ready}
              isThreat={isA1Threat}
            />
            {/* Live Holographic Telemetry Card for A1 */}
            {isA1Ready && (
              <Html position={[0.85, 1.35, 0]} center distanceFactor={7.5}>
                <div className="scale-[0.68] origin-center pointer-events-none">
                  <div
                    className={`px-3 py-2 rounded-xl backdrop-blur-md border shadow-xl w-[155px] font-mono select-none transition-all duration-300 ${
                      isA1Threat
                        ? 'bg-[#1e0a14]/95 border-rose-500 shadow-[0_0_20px_rgba(244,63,94,0.4)] text-rose-300'
                        : 'bg-[#051124]/95 border-cyan-400/70 shadow-[0_0_20px_rgba(0,240,255,0.3)] text-cyan-300'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold">
                      <span className="w-4 h-4 rounded-full bg-cyan-500/20 border border-cyan-400 flex items-center justify-center text-[9px] font-black text-cyan-300">
                        A1
                      </span>
                      <span>Threat Detection</span>
                    </div>
                    <div className="text-[9px] text-slate-400 pl-0.5 mt-0.5">Classifying flow...</div>
                    <div className="mt-1 flex items-center justify-between text-xs font-black">
                      <span>{a1Label}</span>
                      <div className="flex items-end gap-0.5 h-3">
                        <span className="w-0.5 h-1.5 bg-cyan-400 animate-pulse" />
                        <span className="w-0.5 h-3 bg-cyan-400 animate-pulse" style={{ animationDelay: '150ms' }} />
                      </div>
                    </div>
                  </div>
                </div>
              </Html>
            )}
          </group>

          {/* 2. AGENT 2: ANOMALY DETECTION (Teal/Green, Back-Right Wing) */}
          <group position={[1.85, 0, -0.2]} rotation={[0, -0.40, 0]}>
            <Bot
              color="#10b981"
              scale={0.78}
              variant="A2"
              badgeLabel="A2"
              isReady={isA2Ready}
              isThreat={isA2Threat}
            />
            {/* Live Holographic Telemetry Card for A2 */}
            {isA2Ready && (
              <Html position={[-0.85, 1.35, 0]} center distanceFactor={7.5}>
                <div className="scale-[0.68] origin-center pointer-events-none">
                  <div
                    className={`px-3 py-2 rounded-xl backdrop-blur-md border shadow-xl w-[155px] font-mono select-none transition-all duration-300 ${
                      isA2Threat
                        ? 'bg-[#1e0a14]/95 border-rose-500 shadow-[0_0_20px_rgba(244,63,94,0.4)] text-rose-300'
                        : 'bg-[#031818]/95 border-emerald-400/70 shadow-[0_0_20px_rgba(16,185,129,0.3)] text-emerald-300'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold">
                      <span className="w-4 h-4 rounded-full bg-emerald-500/20 border border-emerald-400 flex items-center justify-center text-[9px] font-black text-emerald-300">
                        A2
                      </span>
                      <span>Anomaly Detection</span>
                    </div>
                    <div className="text-[9px] text-slate-400 pl-0.5 mt-0.5">Analyzing behavior...</div>
                    <div className="mt-1 flex items-center justify-between text-xs font-black">
                      <span>{a2Label}</span>
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    </div>
                  </div>
                </div>
              </Html>
            )}
          </group>

          {/* 3. AGENT 3: EVIDENCE FUSION (Purple, Mid-Left Wing) */}
          <group position={[-2.35, 0, 1.05]} rotation={[0, 0.35, 0]}>
            <Bot
              color="#a855f7"
              scale={0.78}
              variant="A3"
              badgeLabel="A3"
              isReady={isA3Ready}
              isThreat={isA3Threat}
            />
            {/* Live Holographic Telemetry Card for A3 */}
            {isA3Ready && (
              <Html position={[0.95, 0.85, 0]} center distanceFactor={7.5}>
                <div className="scale-[0.68] origin-center pointer-events-none">
                  <div
                    className={`px-3 py-2 rounded-xl backdrop-blur-md border shadow-xl w-[155px] font-mono select-none transition-all duration-300 ${
                      isA3Threat
                        ? 'bg-[#1e0a14]/95 border-rose-500 shadow-[0_0_20px_rgba(244,63,94,0.4)] text-rose-300'
                        : 'bg-[#130722]/95 border-purple-400/70 shadow-[0_0_20px_rgba(168,85,247,0.3)] text-purple-300'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold">
                      <span className="w-4 h-4 rounded-full bg-purple-500/20 border border-purple-400 flex items-center justify-center text-[9px] font-black text-purple-300">
                        A3
                      </span>
                      <span>Evidence Fusion</span>
                    </div>
                    <div className="text-[9px] text-slate-400 pl-0.5 mt-0.5">Combining results...</div>
                    <div className="mt-1 flex items-center justify-between text-xs font-black">
                      <span>{a3Label}</span>
                      <span className="text-[9px] text-purple-400 font-normal">Arbitrated</span>
                    </div>
                  </div>
                </div>
              </Html>
            )}
          </group>

          {/* 4. AGENT 4: TEMPORAL CORRELATION (Amber/Gold, Center-Front) */}
          <group position={[0, 0, 1.85]} rotation={[0, 0, 0]}>
            <Bot
              color="#f59e0b"
              scale={0.78}
              variant="A4"
              badgeLabel="A4"
              isReady={isA4Ready}
              isThreat={isA4Threat}
            />
            {/* Live Holographic Telemetry Card for A4 */}
            {isA4Ready && (
              <Html position={[0.95, 0.70, 0]} center distanceFactor={7.5}>
                <div className="scale-[0.68] origin-center pointer-events-none">
                  <div
                    className={`px-3 py-2 rounded-xl backdrop-blur-md border shadow-xl w-[155px] font-mono select-none transition-all duration-300 ${
                      isA4Threat
                        ? 'bg-[#1e0a14]/95 border-rose-500 shadow-[0_0_20px_rgba(244,63,94,0.4)] text-rose-300'
                        : 'bg-[#1c1204]/95 border-amber-400/70 shadow-[0_0_20px_rgba(245,158,11,0.3)] text-amber-300'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold">
                      <span className="w-4 h-4 rounded-full bg-amber-500/20 border border-amber-400 flex items-center justify-center text-[9px] font-black text-amber-300">
                        A4
                      </span>
                      <span>Temporal Correlation</span>
                    </div>
                    <div className="text-[9px] text-slate-400 pl-0.5 mt-0.5">Grouping flows...</div>
                    <div className="mt-1 flex items-center justify-between text-xs font-black">
                      <span>{a4Label}</span>
                      <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                    </div>
                  </div>
                </div>
              </Html>
            )}
          </group>

          {/* 5. AGENT 5: ADAPTIVE DEFENSE (Red, Mid-Right Wing) */}
          <group position={[2.15, 0, 1.05]} rotation={[0, -0.35, 0]}>
            <Bot
              color="#f43f5e"
              scale={0.78}
              variant="A5"
              badgeLabel="A5"
              isReady={isA5Ready}
              isThreat={isA5Threat}
            />
            {/* Live Holographic Telemetry Card for A5 */}
            {isA5Ready && (
              <Html position={[0.10, 1.30, 0]} center distanceFactor={7.5}>
                <div className="scale-[0.68] origin-center pointer-events-none">
                  <div
                    className={`px-3 py-2 rounded-xl backdrop-blur-md border shadow-xl w-[155px] font-mono select-none transition-all duration-300 ${
                      isA5Threat
                        ? 'bg-[#240810]/95 border-rose-400 shadow-[0_0_25px_rgba(244,63,94,0.5)] text-rose-300 font-bold'
                        : 'bg-[#14060b]/95 border-rose-500/60 shadow-[0_0_20px_rgba(244,63,94,0.3)] text-rose-300'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold">
                      <span className="w-4 h-4 rounded-full bg-rose-500/20 border border-rose-400 flex items-center justify-center text-[9px] font-black text-rose-300">
                        A5
                      </span>
                      <span>Adaptive Defense</span>
                    </div>
                    <div className="text-[9px] text-slate-400 pl-0.5 mt-0.5">Evaluating policy...</div>
                    <div className="mt-1 flex items-center justify-between text-xs font-black">
                      <span>{a5Label}</span>
                      <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping" />
                    </div>
                  </div>
                </div>
              </Html>
            )}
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

          {/* Smooth Multi-Agent Orbit & Zoom Controls with Wide Zoom Limits */}
          {controlsEnabled && (
            <OrbitControls
              ref={controlsRef}
              enableDamping
              dampingFactor={0.06}
              minDistance={2.0}
              maxDistance={14.0}
              enableZoom={true}
              zoomSpeed={0.9}
              autoRotate={autoRotate}
              autoRotateSpeed={0.4}
              minPolarAngle={Math.PI / 6}
              maxPolarAngle={Math.PI / 2.05}
              minAzimuthAngle={-Math.PI / 2}
              maxAzimuthAngle={Math.PI / 2}
              target={[0, 1.40, 0.1]}
            />
          )}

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
  );
};
