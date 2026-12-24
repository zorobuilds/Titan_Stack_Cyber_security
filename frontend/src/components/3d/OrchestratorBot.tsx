import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Html } from '@react-three/drei';

export interface OrchestratorBotProps {
  statusText?: string;
  recordId?: string | number;
  isThreat?: boolean;
  isReady?: boolean;
  position?: [number, number, number];
  rotation?: [number, number, number];
}

export const OrchestratorBot: React.FC<OrchestratorBotProps> = ({
  statusText = 'Monitoring all agents • Coordinating decisions',
  recordId = 12849,
  isThreat = false,
  isReady = true,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const ring1Ref = useRef<THREE.Group>(null);
  const ring2Ref = useRef<THREE.Group>(null);
  const coneRef = useRef<THREE.Mesh>(null);
  const coreLightRef = useRef<THREE.PointLight>(null);

  const glowColor = isThreat ? '#f43f5e' : '#00f0ff';

  useFrame((state) => {
    const t = state.clock.getElapsedTime();

    // Floating levitation bobbing (larger commanding presence elevated above agents)
    if (groupRef.current) {
      groupRef.current.position.y = 2.15 + Math.sin(t * 1.8) * 0.04;
    }

    // Expressive head movement
    if (headRef.current) {
      headRef.current.rotation.y = Math.sin(t * 0.8) * 0.08;
      headRef.current.rotation.x = Math.sin(t * 1.2) * 0.03;
    }

    // Continuous 3D orbiting energy rings
    if (ring1Ref.current) {
      ring1Ref.current.rotation.x = t * 0.6;
      ring1Ref.current.rotation.y = t * 0.8;
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.y = -t * 0.7;
      ring2Ref.current.rotation.z = t * 0.5;
    }

    // Downward holographic projection cone pulse
    if (coneRef.current && isReady) {
      coneRef.current.rotation.y = t * 0.35;
      const mat = coneRef.current.material as THREE.MeshBasicMaterial;
      if (mat) {
        mat.opacity = 0.28 + Math.sin(t * 3.5) * 0.06;
      }
    }

    if (coreLightRef.current) {
      coreLightRef.current.intensity = isReady ? (isThreat ? 5.5 : 4.0 + Math.sin(t * 2.5) * 0.8) : 0.8;
    }
  });

  return (
    <group position={position} rotation={rotation}>
      {/* =========================================================================
          CENTRAL MULTI-TIERED CIRCULAR DAIS (RAISED PEDESTAL)
         ========================================================================= */}
      <group position={[0, 0, 0]}>
        {/* Tier 1: Wide Outer Circular Base */}
        <mesh position={[0, 0.12, 0]} receiveShadow>
          <cylinderGeometry args={[1.75, 1.85, 0.24, 64]} />
          <meshStandardMaterial color="#060d1c" metalness={0.92} roughness={0.25} />
        </mesh>

        {/* Tier 1 Glowing Outer Ring */}
        <mesh position={[0, 0.245, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.60, 1.68, 64]} />
          <meshStandardMaterial
            color={glowColor}
            emissive={glowColor}
            emissiveIntensity={3.5}
            toneMapped={false}
          />
        </mesh>

        {/* Tier 2: Raised Intermediate Circular Step */}
        <mesh position={[0, 0.32, 0]} receiveShadow>
          <cylinderGeometry args={[1.35, 1.42, 0.20, 64]} />
          <meshStandardMaterial color="#081428" metalness={0.9} roughness={0.25} />
        </mesh>

        {/* Tier 2 Concentric Neon Ring */}
        <mesh position={[0, 0.425, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.20, 1.26, 64]} />
          <meshStandardMaterial
            color={glowColor}
            emissive={glowColor}
            emissiveIntensity={4.0}
            toneMapped={false}
          />
        </mesh>

        {/* Tier 3: Core Emitter Dish */}
        <mesh position={[0, 0.50, 0]}>
          <cylinderGeometry args={[1.0, 1.06, 0.16, 48]} />
          <meshStandardMaterial color="#0a1a36" metalness={0.85} roughness={0.2} />
        </mesh>

        {/* Glowing Center Projection Well Aperture */}
        <mesh position={[0, 0.585, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.82, 48]} />
          <meshStandardMaterial
            color={glowColor}
            emissive={glowColor}
            emissiveIntensity={3.2}
            toneMapped={false}
          />
        </mesh>

        {/* Radiating Conduits / Tech Radial Lines on Dais */}
        {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
          <mesh
            key={deg}
            position={[0, 0.586, 0]}
            rotation={[-Math.PI / 2, 0, (deg * Math.PI) / 180]}
          >
            <planeGeometry args={[0.03, 1.3]} />
            <meshBasicMaterial color={glowColor} transparent opacity={0.6} />
          </mesh>
        ))}
      </group>

      {/* =========================================================================
          DOWNWARD HOLOGRAPHIC PROJECTION CONE / BLUE BEAM BENEATH ORCHESTRATOR
         ========================================================================= */}
      {isReady && (
        <group position={[0, 0.585, 0]}>
          {/* Main Translucent Additive Inverted Beam */}
          <mesh ref={coneRef} position={[0, 0.65, 0]}>
            <cylinderGeometry args={[0.34, 0.85, 1.30, 40, 1, true]} />
            <meshBasicMaterial
              color={glowColor}
              transparent
              opacity={0.32}
              side={THREE.DoubleSide}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>

          {/* Stepped Horizontal Hologram Scan Discs inside the beam */}
          <mesh position={[0, 0.35, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.60, 0.64, 36]} />
            <meshBasicMaterial
              color={glowColor}
              transparent
              opacity={0.45}
              blending={THREE.AdditiveBlending}
              side={THREE.DoubleSide}
            />
          </mesh>

          <mesh position={[0, 0.85, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.42, 0.46, 36]} />
            <meshBasicMaterial
              color={glowColor}
              transparent
              opacity={0.55}
              blending={THREE.AdditiveBlending}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      )}

      {/* =========================================================================
          THE ORCHESTRATOR CHIBI BOT: LARGER, WHITE GLOSS, FLOATING (NO LEGS)
         ========================================================================= */}
      <group ref={groupRef} position={[0, 1.35, 0]}>
        {/* Core Point Light Casting Radiance onto Surroundings */}
        <pointLight
          ref={coreLightRef}
          color={glowColor}
          intensity={4.0}
          distance={6.0}
          decay={2}
          position={[0, 0, 0]}
        />

        {/* --- ORBITING ENERGY RINGS AROUND THE ORCHESTRATOR --- */}
        <group ref={ring1Ref}>
          <mesh rotation={[Math.PI / 3, 0, 0]}>
            <torusGeometry args={[0.72, 0.016, 16, 64]} />
            <meshStandardMaterial
              color={glowColor}
              emissive={glowColor}
              emissiveIntensity={4.5}
              toneMapped={false}
            />
          </mesh>
        </group>

        <group ref={ring2Ref}>
          <mesh rotation={[-Math.PI / 4, Math.PI / 3, 0]}>
            <torusGeometry args={[0.66, 0.014, 16, 64]} />
            <meshStandardMaterial
              color={glowColor}
              emissive={glowColor}
              emissiveIntensity={4.0}
              toneMapped={false}
            />
          </mesh>
        </group>

        {/* --- STREAMLINE FLOATING LOWER CHASSIS / THRUSTER (NO LEGS) --- */}
        <mesh position={[0, -0.22, 0]} castShadow>
          <coneGeometry args={[0.26, 0.32, 32]} />
          <meshPhysicalMaterial
            color="#ffffff"
            roughness={0.10}
            metalness={0.15}
            clearcoat={1.0}
            clearcoatRoughness={0.06}
          />
        </mesh>

        {/* Glowing Bottom Thruster Nozzle */}
        <mesh position={[0, -0.34, 0]} rotation={[Math.PI, 0, 0]}>
          <cylinderGeometry args={[0.12, 0.06, 0.08, 24]} />
          <meshStandardMaterial
            color={glowColor}
            emissive={glowColor}
            emissiveIntensity={5.0}
            toneMapped={false}
          />
        </mesh>

        {/* --- TORSO / CHEST ARMOR --- */}
        <mesh position={[0, 0.02, 0]} castShadow>
          <sphereGeometry args={[0.34, 32, 32]} />
          <meshPhysicalMaterial
            color="#ffffff"
            roughness={0.10}
            metalness={0.15}
            clearcoat={1.0}
            clearcoatRoughness={0.06}
          />
        </mesh>

        {/* Central Luminous Energy Core in Torso */}
        <mesh position={[0, 0.02, 0.28]}>
          <circleGeometry args={[0.08, 32]} />
          <meshStandardMaterial
            color={glowColor}
            emissive={glowColor}
            emissiveIntensity={5.5}
            toneMapped={false}
          />
        </mesh>

        {/* Side Floating Drone Pods / Streamline Thruster Fins */}
        <mesh position={[-0.42, 0, 0]} rotation={[0, 0, 0.3]}>
          <capsuleGeometry args={[0.07, 0.22, 16, 16]} />
          <meshPhysicalMaterial color="#ffffff" roughness={0.12} metalness={0.2} clearcoat={1.0} />
        </mesh>
        <mesh position={[0.42, 0, 0]} rotation={[0, 0, -0.3]}>
          <capsuleGeometry args={[0.07, 0.22, 16, 16]} />
          <meshPhysicalMaterial color="#ffffff" roughness={0.12} metalness={0.2} clearcoat={1.0} />
        </mesh>

        {/* --- LARGE ROUNDED CHIBI HELMET HEAD & VISOR --- */}
        <group ref={headRef} position={[0, 0.44, 0]}>
          {/* Main Glossy White Helmet */}
          <mesh castShadow>
            <sphereGeometry args={[0.44, 36, 36]} />
            <meshPhysicalMaterial
              color="#ffffff"
              roughness={0.10}
              metalness={0.15}
              clearcoat={1.0}
              clearcoatRoughness={0.05}
            />
          </mesh>

          {/* Wide Inset Dark Glossy Visor Screen */}
          <mesh position={[0, 0.02, 0.16]}>
            <cylinderGeometry
              args={[0.36, 0.36, 0.26, 36, 1, false, -Math.PI / 2.7, (2 * Math.PI) / 2.7]}
            />
            <meshStandardMaterial color="#02050e" metalness={0.96} roughness={0.04} />
          </mesh>

          {/* Expressive Glowing Digital Cyan LED Eyes */}
          <mesh position={[-0.14, 0.05, 0.46]} rotation={[0, 0, Math.PI / 2]}>
            <capsuleGeometry args={[0.045, 0.10, 16, 16]} />
            <meshStandardMaterial
              color={glowColor}
              emissive={glowColor}
              emissiveIntensity={5.0}
              toneMapped={false}
            />
          </mesh>
          <mesh position={[0.14, 0.05, 0.46]} rotation={[0, 0, Math.PI / 2]}>
            <capsuleGeometry args={[0.045, 0.10, 16, 16]} />
            <meshStandardMaterial
              color={glowColor}
              emissive={glowColor}
              emissiveIntensity={5.0}
              toneMapped={false}
            />
          </mesh>

          {/* Digital Smile Mouth in Visor */}
          <group position={[0, -0.06, 0.45]}>
            <mesh rotation={[0, 0, Math.PI]}>
              <torusGeometry args={[0.065, 0.014, 12, 24, Math.PI]} />
              <meshStandardMaterial
                color={glowColor}
                emissive={glowColor}
                emissiveIntensity={5.0}
                toneMapped={false}
              />
            </mesh>
          </group>

          {/* Side Headphone Earpieces with Glowing Outer Rings */}
          <mesh position={[-0.46, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.11, 0.11, 0.08, 24]} />
            <meshStandardMaterial color="#09152b" metalness={0.9} roughness={0.2} />
          </mesh>
          <mesh position={[-0.505, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
            <ringGeometry args={[0.045, 0.095, 24]} />
            <meshStandardMaterial
              color={glowColor}
              emissive={glowColor}
              emissiveIntensity={4.0}
              toneMapped={false}
            />
          </mesh>

          <mesh position={[0.46, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.11, 0.11, 0.08, 24]} />
            <meshStandardMaterial color="#09152b" metalness={0.9} roughness={0.2} />
          </mesh>
          <mesh position={[0.505, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
            <ringGeometry args={[0.045, 0.095, 24]} />
            <meshStandardMaterial
              color={glowColor}
              emissive={glowColor}
              emissiveIntensity={4.0}
              toneMapped={false}
            />
          </mesh>

          {/* Dual Top Tech Sensor Antenna Fins */}
          <mesh position={[-0.14, 0.50, -0.04]} rotation={[0, 0, -0.15]}>
            <cylinderGeometry args={[0.012, 0.02, 0.14, 16]} />
            <meshStandardMaterial color="#09152b" metalness={0.9} roughness={0.2} />
          </mesh>
          <mesh position={[0.14, 0.50, -0.04]} rotation={[0, 0, 0.15]}>
            <cylinderGeometry args={[0.012, 0.02, 0.14, 16]} />
            <meshStandardMaterial color="#09152b" metalness={0.9} roughness={0.2} />
          </mesh>
        </group>

        {/* =========================================================================
            HOLOGRAPHIC GLASS CARD ANCHORED ABOVE THE ORCHESTRATOR (Matches Image 1)
           ========================================================================= */}
        <Html position={[0, 0.92, 0]} center distanceFactor={7.2}>
          <div className="flex flex-col items-center select-none pointer-events-none">
            <div className="px-3 py-2 rounded-xl bg-[#040e20]/90 border border-cyan-400/80 shadow-[0_0_25px_rgba(0,240,255,0.4)] backdrop-blur-md font-mono text-center min-w-[175px]">
              <div className="flex items-center justify-center gap-1.5 text-[11px] font-black tracking-wider text-cyan-300">
                <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
                <span>ORCHESTRATOR</span>
              </div>
              <div className="text-[9px] text-cyan-200/90 mt-0.5 font-semibold leading-tight">
                {statusText}
              </div>
              <div className="text-[8px] text-slate-400 mt-0.5">
                Record #{recordId} • Multi-Agent Pipeline
              </div>
            </div>
          </div>
        </Html>
      </group>
    </group>
  );
};
