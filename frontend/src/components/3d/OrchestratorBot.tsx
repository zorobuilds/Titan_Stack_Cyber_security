import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export interface OrchestratorBotProps {
  isThreat?: boolean;
  isReady?: boolean;
  /** Optional target yaw angle (radians) so the orchestrator turns toward the busy/alert agent */
  focusYaw?: number;
  reducedMotion?: boolean;
  position?: [number, number, number];
  rotation?: [number, number, number];
}

export const OrchestratorBot: React.FC<OrchestratorBotProps> = ({
  isThreat = false,
  isReady = true,
  focusYaw = 0,
  reducedMotion = false,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const ring1Ref = useRef<THREE.Group>(null);
  const ring2Ref = useRef<THREE.Group>(null);
  const coneRef = useRef<THREE.Mesh>(null);

  // Calm sapphire-azure (#0ea5e9) hero glow when normal (distinct from all 8 agents:
  // A1 lime, A2 emerald, A3 violet, A4 gold, A5 pink, A6 indigo, A7 orange, A8 orchid);
  // deep crimson (#dc2626) on threat.
  const glowColor = isThreat ? '#dc2626' : '#0ea5e9';

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.getElapsedTime();
    const motion = reducedMotion ? 0 : 1;

    // Floating levitation bobbing (larger commanding presence elevated above agents)
    if (groupRef.current) {
      groupRef.current.position.y = 2.08 + Math.sin(t * 1.8) * 0.04 * motion;
      groupRef.current.rotation.y = THREE.MathUtils.lerp(
        groupRef.current.rotation.y,
        focusYaw * 0.45,
        reducedMotion ? 1 : Math.min(1, dt * 4.0),
      );
    }

    // Expressive head movement turning toward active/alert agent
    if (headRef.current) {
      const targetYaw = focusYaw + Math.sin(t * 0.8) * 0.06 * motion;
      headRef.current.rotation.y = THREE.MathUtils.lerp(
        headRef.current.rotation.y,
        targetYaw,
        reducedMotion ? 1 : Math.min(1, dt * 5.0),
      );
      headRef.current.rotation.x = Math.sin(t * 1.2) * 0.03 * motion;
    }

    // Continuous 3D orbiting energy rings
    if (ring1Ref.current && motion) {
      ring1Ref.current.rotation.x = t * 0.6;
      ring1Ref.current.rotation.y = t * 0.8;
    }
    if (ring2Ref.current && motion) {
      ring2Ref.current.rotation.y = -t * 0.7;
      ring2Ref.current.rotation.z = t * 0.5;
    }

    // Downward holographic projection cone pulse
    if (coneRef.current && isReady) {
      if (motion) coneRef.current.rotation.y = t * 0.35;
      const mat = coneRef.current.material as THREE.MeshBasicMaterial;
      if (mat) {
        mat.opacity = 0.22 + Math.sin(t * 3.5) * 0.05 * motion;
      }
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
          <ringGeometry args={[1.60, 1.66, 64]} />
          <meshStandardMaterial
            color={glowColor}
            emissive={glowColor}
            emissiveIntensity={1.65}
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
          <ringGeometry args={[1.20, 1.25, 64]} />
          <meshStandardMaterial
            color={glowColor}
            emissive={glowColor}
            emissiveIntensity={1.85}
            toneMapped={false}
          />
        </mesh>

        {/* Tier 3: Core Emitter Dish */}
        <mesh position={[0, 0.50, 0]}>
          <cylinderGeometry args={[1.0, 1.06, 0.16, 48]} />
          <meshStandardMaterial color="#0a1a36" metalness={0.85} roughness={0.2} />
        </mesh>

        {/* Glowing Center Projection Well Aperture (restrained so it never blows out white) */}
        <mesh position={[0, 0.585, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.82, 48]} />
          <meshStandardMaterial
            color={glowColor}
            emissive={glowColor}
            emissiveIntensity={1.35}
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
        {/* Orbiting energy rings (zero per-bot pointLight for 60fps on weak GPUs) */}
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
      </group>
    </group>
  );
};
