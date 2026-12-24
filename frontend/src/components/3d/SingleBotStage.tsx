import React, { Suspense, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, MeshReflectorMaterial, Html } from '@react-three/drei';
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';
import { Bot } from './Bot';
import type { ReplayFlowItem } from '../../types';
import { Camera, Activity, Power } from 'lucide-react';

interface SingleBotStageProps {
  currentFlow: ReplayFlowItem | null;
  isReplayRunning: boolean;
}

export const SingleBotStage: React.FC<SingleBotStageProps> = ({ currentFlow }) => {
  const [manualReady, setManualReady] = useState<boolean | null>(true);

  const a1 = currentFlow?.agent1;
  const isA1Attack = Boolean(a1?.predicted_class && a1.predicted_class !== 'BENIGN');
  const a1Label = a1 ? `${a1.predicted_class} ${(a1.confidence * 100).toFixed(0)}%` : 'DOS 92%';

  // If manualReady is set, use it; otherwise ready when currentFlow has an answer
  const isBotReady = manualReady !== null ? manualReady : Boolean(a1?.predicted_class);

  return (
    <div
      className="relative w-full rounded-2xl overflow-hidden select-none shadow-2xl border border-cyan-500/30 bg-[#040814]"
      style={{ height: 'clamp(520px, 62vh, 720px)' }}
    >
      {/* Top Left Title Bar */}
      <div className="absolute top-3.5 left-3.5 z-30 flex items-center gap-2 pointer-events-none">
        <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#071022]/90 border border-cyan-500/40 text-[11px] font-mono text-cyan-300 shadow-xl">
          <Activity className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
          <span>Part C Step 1: Chibi Bot A1 (Ring Lights: Inner Small, Outer Highest)</span>
        </div>
      </div>

      {/* Top Right Controls & Toggle for Answer Ready */}
      <div className="absolute top-3.5 right-3.5 z-30 flex items-center gap-2 font-mono text-xs">
        <button
          onClick={() => setManualReady((prev) => (prev === null ? !isBotReady : !prev))}
          className={`px-3 py-1 rounded-lg border flex items-center gap-1.5 transition-all cursor-pointer shadow-lg ${
            isBotReady
              ? 'bg-cyan-500/25 border-cyan-400 text-cyan-300 glow-cyan font-bold'
              : 'bg-slate-800/80 border-slate-700 text-slate-400'
          }`}
          title="Toggle Answer Ready State (Multi-Layer Hologram & Hover vs Sitting Down)"
        >
          <Power className={`w-3.5 h-3.5 ${isBotReady ? 'text-cyan-400' : 'text-slate-500'}`} />
          <span>{isBotReady ? 'Hover Active (Holo ON)' : 'Sitting Down (Power OFF)'}</span>
        </button>

        <div className="flex items-center gap-1.5 bg-[#071022]/90 border border-cyan-500/40 px-2.5 py-1 rounded-lg shadow-xl text-[10px] text-cyan-300 pointer-events-none">
          <Camera className="w-3 h-3 text-cyan-400" />
          <span>Orbit & Zoom</span>
        </div>
      </div>

      {/* React Three Fiber Canvas */}
      <Canvas
        camera={{ position: [0, 1.25, 3.3], fov: 38 }}
        dpr={[1, 2]}
        gl={{ antialias: true, toneMappingExposure: 1.15 }}
        className="w-full h-full"
      >
        <Suspense fallback={null}>
          {/* Ambient & Key Lighting */}
          <ambientLight intensity={isBotReady ? 1.4 : 0.8} color="#0e1a38" />
          <directionalLight
            position={[5, 8, 6]}
            intensity={isBotReady ? 2.8 : 1.5}
            color="#38bdf8"
            castShadow
            shadow-mapSize-width={1024}
            shadow-mapSize-height={1024}
          />
          <directionalLight position={[-4, 6, -3]} intensity={isBotReady ? 1.8 : 0.8} color="#a855f7" />
          <pointLight position={[0, 2.5, 2.2]} intensity={isBotReady ? 1.5 : 0.3} color="#00f0ff" />

          {/* =========================================================================
              THE COMPLETE CHIBI BOT WITH MOUTH, BLACK BUTTON & V-HOLOGRAM BEAM
             ========================================================================= */}
          <Bot
            color="#00f0ff"
            scale={1.05}
            variant="A1"
            badgeLabel="A1"
            isReady={isBotReady}
            isThreat={isA1Attack}
            position={[0, 0, 0]}
          />

          {/* Holographic Live Card beside Bot A1 (Only visible when ready) */}
          {isBotReady && (
            <Html position={[1.15, 1.45, 0]} center distanceFactor={4.5}>
              <div
                className={`px-3 py-2 rounded-xl backdrop-blur-md border shadow-2xl min-w-[155px] font-mono transition-all duration-200 select-none ${
                  isA1Attack
                    ? 'bg-[#06182e]/90 border-cyan-400 ring-1 ring-cyan-400 shadow-[0_0_20px_rgba(0,240,255,0.4)]'
                    : 'bg-[#050f24]/85 border-cyan-500/40 shadow-lg'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-bold text-cyan-300">
                  <span className="w-5 h-5 rounded-full bg-cyan-500/20 border border-cyan-400 flex items-center justify-center text-[10px] font-black text-cyan-300">
                    A1
                  </span>
                  <span>Threat Detection</span>
                </div>
                <div className="text-[10px] text-slate-400 pl-0.5 mt-0.5">5-Class Prediction</div>
                <div className="mt-1 flex items-center justify-between text-xs font-black text-cyan-300">
                  <span>{a1Label}</span>
                  <div className="flex items-end gap-0.5 h-3">
                    <span className="w-0.5 h-1.5 bg-cyan-400 animate-pulse" />
                    <span className="w-0.5 h-3 bg-cyan-400 animate-pulse" style={{ animationDelay: '150ms' }} />
                    <span className="w-0.5 h-2 bg-cyan-400 animate-pulse" style={{ animationDelay: '300ms' }} />
                  </div>
                </div>
              </div>
            </Html>
          )}

          {/* =========================================================================
              DARK GLOSSY REFLECTIVE FLOOR (MeshReflectorMaterial)
             ========================================================================= */}
          <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[18, 18]} />
            <MeshReflectorMaterial
              blur={[300, 100]}
              resolution={1024}
              mirror={0.65}
              mixBlur={1.0}
              mixStrength={1.5}
              roughness={0.2}
              depthScale={1.2}
              minDepthThreshold={0.4}
              maxDepthThreshold={1.4}
              color="#070f20"
              metalness={0.8}
            />
          </mesh>

          {/* Concentric Ground Energy Rings */}
          <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[2.2, 2.25, 64]} />
            <meshStandardMaterial
              color={isBotReady ? '#00f0ff' : '#081020'}
              emissive={isBotReady ? '#00f0ff' : '#000000'}
              emissiveIntensity={isBotReady ? 2.5 : 0}
              toneMapped={false}
            />
          </mesh>

          {/* Orbit Controls */}
          <OrbitControls
            enableDamping
            dampingFactor={0.06}
            minDistance={2.0}
            maxDistance={7.0}
            maxPolarAngle={Math.PI / 2.05}
            target={[0, 1.05, 0]}
          />

          {/* =========================================================================
              POSTPROCESSING BLOOM
             ========================================================================= */}
          <EffectComposer>
            <Bloom
              luminanceThreshold={0.25}
              luminanceSmoothing={0.9}
              intensity={isBotReady ? 1.3 : 0.2}
              radius={0.8}
            />
            <Vignette eskil={false} offset={0.1} darkness={0.7} />
          </EffectComposer>
        </Suspense>
      </Canvas>
    </div>
  );
};
