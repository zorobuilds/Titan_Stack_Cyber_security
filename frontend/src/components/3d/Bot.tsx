import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Html } from '@react-three/drei';

export interface BotProps {
  color?: string;
  scale?: number;
  variant?: string;
  badgeLabel?: string;
  isThreat?: boolean;
  isReady?: boolean;
  active?: boolean;
  position?: [number, number, number];
  rotation?: [number, number, number];
}

export const Bot: React.FC<BotProps> = ({
  color = '#00f0ff',
  scale = 1.0,
  variant: _variant = 'A1',
  badgeLabel = 'A1',
  isThreat = false,
  isReady = true,
  active = true,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const lightRef = useRef<THREE.PointLight>(null);

  // Hologram layered rings refs
  const holoLayer1Ref = useRef<THREE.Mesh>(null);
  const holoLayer2Ref = useRef<THREE.Mesh>(null);
  const holoLayer3Ref = useRef<THREE.Mesh>(null);
  const holoLayer4Ref = useRef<THREE.Mesh>(null);
  const holoColumnRef = useRef<THREE.Mesh>(null);
  const scanRing1Ref = useRef<THREE.Mesh>(null);
  const scanRing2Ref = useRef<THREE.Mesh>(null);

  // Lights coming out of rings refs (inner small, outer highest)
  const innerRingLightBeamRef = useRef<THREE.Mesh>(null);
  const midRingLightBeamRef = useRef<THREE.Mesh>(null);
  const outerRingLightBeamRef = useRef<THREE.Mesh>(null);
  const outerRimRef = useRef<THREE.Mesh>(null);
  const outerLightRef = useRef<THREE.PointLight>(null);

  // Smooth interpolation tracking refs
  const currentY = useRef(isReady ? 0.55 : 0.18);
  const currentLegRot = useRef(isReady ? 0.0 : -1.35);
  const currentArmRot = useRef(isReady ? 0.2 : 0.45);
  const currentHeadRotX = useRef(isReady ? 0.0 : 0.28);
  const currentHoloScale = useRef(isReady ? 1.0 : 0.0);

  // Dynamic animation loop
  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();

    // 1. Smoothly interpolate between Hover (isReady) and Sitting Down (Power OFF)
    // When ON: Hover elevated at y ~ 0.55 (0.15 units above pedestal) with gentle bobbing
    // When OFF: Sits down directly on the pedestal surface at y = 0.18
    const targetY = isReady ? 0.55 + Math.sin(t * 2.4) * 0.025 : 0.18;
    currentY.current = THREE.MathUtils.lerp(currentY.current, targetY, delta * 3.5);

    if (groupRef.current) {
      groupRef.current.position.y = currentY.current;
    }

    // 2. Leg Pose: Hovering = straight down (0.0); Sitting down = folded forward (-1.35)
    const targetLegRot = isReady ? 0.05 : -1.35;
    currentLegRot.current = THREE.MathUtils.lerp(currentLegRot.current, targetLegRot, delta * 3.5);

    if (leftLegRef.current && rightLegRef.current) {
      leftLegRef.current.rotation.x = currentLegRot.current;
      rightLegRef.current.rotation.x = currentLegRot.current;
      // Slight outward leg splay when sitting for cute chibi pose
      leftLegRef.current.rotation.z = isReady ? 0.0 : -0.12;
      rightLegRef.current.rotation.z = isReady ? 0.0 : 0.12;
    }

    // 3. Arm Pose: Dynamic floating arms when hovering; resting down beside body when sitting
    const targetArmRot = isReady ? 0.2 + Math.sin(t * 2.0) * 0.04 : 0.45;
    currentArmRot.current = THREE.MathUtils.lerp(currentArmRot.current, targetArmRot, delta * 3.5);

    if (leftArmRef.current && rightArmRef.current) {
      leftArmRef.current.rotation.x = currentArmRot.current;
      rightArmRef.current.rotation.x = currentArmRot.current;
    }

    // 4. Head Pose: Alert & looking forward when ON; drooping forward in sleep/standby when OFF
    const targetHeadRotX = isReady ? Math.sin(t * 1.8) * 0.02 : 0.28;
    currentHeadRotX.current = THREE.MathUtils.lerp(currentHeadRotX.current, targetHeadRotX, delta * 3.5);

    if (headRef.current) {
      headRef.current.rotation.x = currentHeadRotX.current;
      headRef.current.rotation.y = isReady ? Math.sin(t * 0.9) * 0.05 : 0;
      headRef.current.rotation.z = isReady ? Math.sin(t * 1.4) * 0.03 : 0;
    }

    // 5. Multi-Layer Hologram Animations (Strictly under the bot's feet, never above head!)
    const targetHoloScale = isReady ? 1.0 : 0.0;
    currentHoloScale.current = THREE.MathUtils.lerp(currentHoloScale.current, targetHoloScale, delta * 4.0);

    if (holoLayer1Ref.current) {
      holoLayer1Ref.current.rotation.z = -t * 0.4;
      holoLayer1Ref.current.scale.setScalar(currentHoloScale.current);
    }
    if (holoLayer2Ref.current) {
      holoLayer2Ref.current.rotation.z = t * 0.55;
      holoLayer2Ref.current.scale.setScalar(currentHoloScale.current * (1.0 + Math.sin(t * 3.0) * 0.05));
    }
    if (holoLayer3Ref.current) {
      holoLayer3Ref.current.rotation.z = -t * 0.7;
      holoLayer3Ref.current.scale.setScalar(currentHoloScale.current);
    }
    if (holoLayer4Ref.current) {
      holoLayer4Ref.current.rotation.z = t * 0.9;
      holoLayer4Ref.current.scale.setScalar(currentHoloScale.current * (1.0 + Math.cos(t * 4.0) * 0.08));
    }
    if (holoColumnRef.current) {
      holoColumnRef.current.rotation.y = t * 0.3;
      holoColumnRef.current.scale.set(currentHoloScale.current, currentHoloScale.current, currentHoloScale.current);
      const colMat = holoColumnRef.current.material as THREE.MeshBasicMaterial;
      if (colMat) {
        colMat.opacity = isReady ? 0.25 + Math.sin(t * 4.0) * 0.05 : 0.0;
      }
    }

    // Lights coming out of rings: inner is small, middle medium, outer highest
    if (innerRingLightBeamRef.current) {
      innerRingLightBeamRef.current.scale.set(currentHoloScale.current, currentHoloScale.current, currentHoloScale.current);
      const mat = innerRingLightBeamRef.current.material as THREE.MeshBasicMaterial;
      if (mat) {
        mat.opacity = isReady ? 0.18 + Math.sin(t * 2.5) * 0.03 : 0.0;
      }
    }
    if (midRingLightBeamRef.current) {
      midRingLightBeamRef.current.scale.set(currentHoloScale.current, currentHoloScale.current, currentHoloScale.current);
      const mat = midRingLightBeamRef.current.material as THREE.MeshBasicMaterial;
      if (mat) {
        mat.opacity = isReady ? 0.32 + Math.sin(t * 3.2) * 0.05 : 0.0;
      }
    }
    if (outerRingLightBeamRef.current) {
      outerRingLightBeamRef.current.scale.set(currentHoloScale.current, currentHoloScale.current, currentHoloScale.current);
      const mat = outerRingLightBeamRef.current.material as THREE.MeshBasicMaterial;
      if (mat) {
        mat.opacity = isReady ? 0.48 + Math.sin(t * 4.0) * 0.08 : 0.0;
      }
    }
    if (outerRimRef.current) {
      outerRimRef.current.scale.setScalar(currentHoloScale.current * (1.0 + Math.sin(t * 4.0) * 0.03));
    }

    // Rising energy scanlines between pedestal surface and boots
    if (scanRing1Ref.current && isReady) {
      const cycle1 = (t * 0.9) % 1.0;
      scanRing1Ref.current.position.y = 0.41 + cycle1 * 0.13;
      const scanMat1 = scanRing1Ref.current.material as THREE.MeshBasicMaterial;
      if (scanMat1) scanMat1.opacity = Math.sin(cycle1 * Math.PI) * 0.35;
    }
    if (scanRing2Ref.current && isReady) {
      const cycle2 = (t * 0.9 + 0.5) % 1.0;
      scanRing2Ref.current.position.y = 0.41 + cycle2 * 0.13;
      const scanMat2 = scanRing2Ref.current.material as THREE.MeshBasicMaterial;
      if (scanMat2) scanMat2.opacity = Math.sin(cycle2 * Math.PI) * 0.35;
    }

    // Dynamic Point Light: Inner uplight & Outer radiant light
    if (lightRef.current) {
      if (!isReady) {
        lightRef.current.intensity = 0.0;
      } else if (isThreat) {
        lightRef.current.intensity = 4.0 + Math.sin(t * 8.0) * 1.5;
      } else {
        lightRef.current.intensity = active ? 2.0 + Math.sin(t * 2.2) * 0.4 : 1.0;
      }
    }
    if (outerLightRef.current) {
      if (!isReady) {
        outerLightRef.current.intensity = 0.0;
      } else if (isThreat) {
        outerLightRef.current.intensity = 5.0 + Math.sin(t * 8.0) * 1.5;
      } else {
        outerLightRef.current.intensity = active ? 3.8 + Math.sin(t * 3.0) * 0.6 : 2.2;
      }
    }
  });

  const activeColor = isThreat ? '#f43f5e' : color;
  const offColor = '#0b1324';

  return (
    <group position={position} rotation={rotation} scale={scale}>
      {/* =========================================================================
          SQUARE TECH PEDESTAL BASE WITH INTEGRATED EMITTER APERTURE
         ========================================================================= */}
      <group position={[0, 0.2, 0]}>
        {/* Main Dark Metallic Pedestal Block */}
        <mesh position={[0, 0, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.5, 0.4, 1.5]} />
          <meshStandardMaterial
            color="#081020"
            metalness={0.9}
            roughness={0.25}
          />
        </mesh>

        {/* Inset Tech Surface Plate */}
        <mesh position={[0, 0.205, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1.35, 1.35]} />
          <meshStandardMaterial color="#0c1832" metalness={0.85} roughness={0.3} />
        </mesh>

        {/* Outer Tech Ring on Pedestal Surface - HIGHEST LIGHT EMITTER */}
        <mesh position={[0, 0.21, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.55, 0.60, 64]} />
          <meshStandardMaterial
            color={isReady ? activeColor : offColor}
            emissive={isReady ? activeColor : '#000000'}
            emissiveIntensity={isReady ? 6.0 : 0}
            toneMapped={false}
          />
        </mesh>

        {/* Middle Emitter Ring - MEDIUM LIGHT EMITTER */}
        <mesh position={[0, 0.21, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.38, 0.42, 64]} />
          <meshStandardMaterial
            color={isReady ? activeColor : offColor}
            emissive={isReady ? activeColor : '#000000'}
            emissiveIntensity={isReady ? 3.5 : 0}
            toneMapped={false}
          />
        </mesh>

        {/* Inner Emitter Lens Disc - SMALL LIGHT EMITTER */}
        <mesh position={[0, 0.21, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.26, 32]} />
          <meshStandardMaterial
            color={isReady ? activeColor : '#060d1a'}
            emissive={isReady ? activeColor : '#000000'}
            emissiveIntensity={isReady ? 2.0 : 0}
            toneMapped={false}
          />
        </mesh>

        {/* Inner Uplight Point Source (Small) */}
        <pointLight
          ref={lightRef}
          color={isReady ? activeColor : '#0a1a36'}
          intensity={isReady ? 2.5 : 0}
          distance={3.5}
          decay={2}
          position={[0, 0.45, 0]}
        />

        {/* Outer Perimeter Light Source (Producing Highest Light cast onto bot and stage) */}
        <pointLight
          ref={outerLightRef}
          color={isReady ? activeColor : '#0a1a36'}
          intensity={isReady ? 5.2 : 0}
          distance={5.0}
          decay={2}
          position={[0, 0.48, 0]}
        />
      </group>

      {/* =========================================================================
          LIGHTS COMING OUT OF THE RINGS (Inner small, outer producing highest light)
         ========================================================================= */}
      <group position={[0, 0, 0]}>
        {/* 1. Light Coming Out of Inner Ring: Smallest Light (Height 0.05, reaches y=0.46) */}
        <mesh ref={innerRingLightBeamRef} position={[0, 0.435, 0]}>
          <cylinderGeometry args={[0.26, 0.26, 0.05, 36, 1, true]} />
          <meshBasicMaterial
            color={activeColor}
            transparent
            opacity={isReady ? 0.18 : 0}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>

        {/* 2. Light Coming Out of Middle Ring: Medium Light (Height 0.09, reaches y=0.50) */}
        <mesh ref={midRingLightBeamRef} position={[0, 0.455, 0]}>
          <cylinderGeometry args={[0.40, 0.40, 0.09, 40, 1, true]} />
          <meshBasicMaterial
            color={activeColor}
            transparent
            opacity={isReady ? 0.32 : 0}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>

        {/* 3. Light Coming Out of Outer Ring: HIGHEST LIGHT (Height 0.15, reaches y=0.56, intense glow) */}
        <mesh ref={outerRingLightBeamRef} position={[0, 0.485, 0]}>
          <cylinderGeometry args={[0.575, 0.58, 0.15, 48, 1, true]} />
          <meshBasicMaterial
            color={activeColor}
            transparent
            opacity={isReady ? 0.48 : 0}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>

        {/* Radiant Crown Rim at Top of Outer Light Beam (y=0.56) */}
        <mesh ref={outerRimRef} position={[0, 0.56, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.56, 0.59, 48]} />
          <meshBasicMaterial
            color={activeColor}
            transparent
            opacity={isReady ? 0.70 : 0}
            blending={THREE.AdditiveBlending}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* =========================================================================
          MULTIPLE LAYERS OF HOLOGRAPHIC LIGHT COMING FROM THE BOTTOM OF THE BOT
          (Strictly positioned below the bot's boots; stops at y=0.55, NEVER above head)
         ========================================================================= */}
      <group position={[0, 0, 0]}>
        {/* Layer 1: Lowest Floating Hologram Ring (y = 0.435) */}
        <mesh ref={holoLayer1Ref} position={[0, 0.435, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.46, 0.51, 48]} />
          <meshBasicMaterial
            color={activeColor}
            transparent
            opacity={isReady ? 0.45 : 0}
            blending={THREE.AdditiveBlending}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>

        {/* Layer 2: Mid-Low Energy Ring (y = 0.47) */}
        <mesh ref={holoLayer2Ref} position={[0, 0.47, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.36, 0.41, 48]} />
          <meshBasicMaterial
            color={activeColor}
            transparent
            opacity={isReady ? 0.55 : 0}
            blending={THREE.AdditiveBlending}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>

        {/* Layer 3: Upper Energy Ring (y = 0.505) */}
        <mesh ref={holoLayer3Ref} position={[0, 0.505, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.26, 0.31, 48]} />
          <meshBasicMaterial
            color={activeColor}
            transparent
            opacity={isReady ? 0.65 : 0}
            blending={THREE.AdditiveBlending}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>

        {/* Layer 4: Boot Hover Halo (y = 0.535 - immediately under the hovering boots) */}
        <mesh ref={holoLayer4Ref} position={[0, 0.535, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.18, 0.23, 36]} />
          <meshBasicMaterial
            color="#ffffff"
            transparent
            opacity={isReady ? 0.80 : 0}
            blending={THREE.AdditiveBlending}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>

        {/* Short Holographic Uplift Light Column (Strictly from pedestal y=0.41 to boots y=0.54) */}
        <mesh ref={holoColumnRef} position={[0, 0.475, 0]}>
          <cylinderGeometry args={[0.24, 0.44, 0.13, 36, 1, true]} />
          <meshBasicMaterial
            color={activeColor}
            transparent
            opacity={isReady ? 0.24 : 0}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>

        {/* Animated Rising Energy Scanlines */}
        <mesh ref={scanRing1Ref} position={[0, 0.44, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.28, 0.31, 36]} />
          <meshBasicMaterial
            color={activeColor}
            transparent
            opacity={isReady ? 0.40 : 0}
            blending={THREE.AdditiveBlending}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>

        <mesh ref={scanRing2Ref} position={[0, 0.49, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.22, 0.25, 36]} />
          <meshBasicMaterial
            color={activeColor}
            transparent
            opacity={isReady ? 0.40 : 0}
            blending={THREE.AdditiveBlending}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* =========================================================================
          CHIBI AGENT ROBOT: HOVERS OVER LIGHT (ACTIVE) OR SITS DOWN ON PEDESTAL (OFF)
         ========================================================================= */}
      <group ref={groupRef} position={[0, 0.55, 0]}>
        {/* --- 1 & 2. ARTICULATED LEGS & BOOTS (Pivots from hip at y=0.36) --- */}
        {/* Left Leg Group */}
        <group ref={leftLegRef} position={[-0.18, 0.36, 0]}>
          {/* Thigh */}
          <mesh position={[0, -0.09, 0]} castShadow>
            <cylinderGeometry args={[0.075, 0.08, 0.16, 20]} />
            <meshStandardMaterial color="#091428" metalness={0.85} roughness={0.3} />
          </mesh>
          {/* Knee Cap */}
          <mesh position={[0, -0.17, 0.06]} castShadow>
            <sphereGeometry args={[0.048, 16, 16]} />
            <meshPhysicalMaterial color="#ffffff" roughness={0.15} metalness={0.2} clearcoat={1.0} />
          </mesh>
          {/* Shin */}
          <mesh position={[0, -0.24, 0]} castShadow>
            <cylinderGeometry args={[0.075, 0.085, 0.14, 20]} />
            <meshStandardMaterial color="#091428" metalness={0.85} roughness={0.3} />
          </mesh>
          {/* Cyber Boot */}
          <mesh position={[0, -0.31, 0.04]} castShadow>
            <boxGeometry args={[0.14, 0.09, 0.22]} />
            <meshPhysicalMaterial
              color="#ffffff"
              roughness={0.15}
              metalness={0.2}
              clearcoat={1.0}
            />
          </mesh>
        </group>

        {/* Right Leg Group */}
        <group ref={rightLegRef} position={[0.18, 0.36, 0]}>
          {/* Thigh */}
          <mesh position={[0, -0.09, 0]} castShadow>
            <cylinderGeometry args={[0.075, 0.08, 0.16, 20]} />
            <meshStandardMaterial color="#091428" metalness={0.85} roughness={0.3} />
          </mesh>
          {/* Knee Cap */}
          <mesh position={[0, -0.17, 0.06]} castShadow>
            <sphereGeometry args={[0.048, 16, 16]} />
            <meshPhysicalMaterial color="#ffffff" roughness={0.15} metalness={0.2} clearcoat={1.0} />
          </mesh>
          {/* Shin */}
          <mesh position={[0, -0.24, 0]} castShadow>
            <cylinderGeometry args={[0.075, 0.085, 0.14, 20]} />
            <meshStandardMaterial color="#091428" metalness={0.85} roughness={0.3} />
          </mesh>
          {/* Cyber Boot */}
          <mesh position={[0, -0.31, 0.04]} castShadow>
            <boxGeometry args={[0.14, 0.09, 0.22]} />
            <meshPhysicalMaterial
              color="#ffffff"
              roughness={0.15}
              metalness={0.2}
              clearcoat={1.0}
            />
          </mesh>
        </group>

        {/* --- 3. PELVIS / WAIST BELT --- */}
        <mesh position={[0, 0.38, 0]} castShadow>
          <cylinderGeometry args={[0.22, 0.20, 0.10, 24]} />
          <meshStandardMaterial color="#091428" metalness={0.9} roughness={0.25} />
        </mesh>

        {/* --- 4. TORSO / CHEST ARMOR --- */}
        <mesh position={[0, 0.58, 0]} castShadow>
          <cylinderGeometry args={[0.27, 0.23, 0.34, 32]} />
          <meshPhysicalMaterial
            color="#ffffff"
            roughness={0.12}
            metalness={0.15}
            clearcoat={1.0}
            clearcoatRoughness={0.08}
          />
        </mesh>

        {/* Inset Chest Armor Plate */}
        <mesh position={[0, 0.60, 0.14]} castShadow>
          <boxGeometry args={[0.24, 0.22, 0.14]} />
          <meshPhysicalMaterial
            color="#f8fafc"
            roughness={0.15}
            metalness={0.2}
            clearcoat={1.0}
          />
        </mesh>

        {/* =========================================================================
            BLACK BUTTON IN MIDDLE OF TORSO THAT LIGHTS UP ACCORDING TO BOT COLOR
           ========================================================================= */}
        <group position={[0, 0.62, 0.22]}>
          {/* Outer Black Beveled Button Housing */}
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.09, 0.09, 0.03, 32]} />
            <meshStandardMaterial
              color="#040711"
              metalness={0.95}
              roughness={0.1}
            />
          </mesh>

          {/* Inner Core Button: Lights up in bot's color when answer is ready */}
          <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.015]}>
            <cylinderGeometry args={[0.055, 0.055, 0.02, 32]} />
            <meshStandardMaterial
              color={isReady ? activeColor : '#090f1d'}
              emissive={isReady ? activeColor : '#000000'}
              emissiveIntensity={isReady ? 4.5 : 0}
              toneMapped={false}
            />
          </mesh>

          {/* Core Indicator Dot */}
          {isReady && (
            <mesh position={[0, 0, 0.03]}>
              <sphereGeometry args={[0.018, 16, 16]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
          )}
        </group>

        {/* Back Tech Backpack Module */}
        <mesh position={[0, 0.58, -0.16]} castShadow>
          <boxGeometry args={[0.24, 0.26, 0.12]} />
          <meshStandardMaterial color="#091428" metalness={0.9} roughness={0.3} />
        </mesh>

        {/* --- 5. SHOULDERS, ARMS & HANDS --- */}
        {/* Left Arm Group */}
        <group ref={leftArmRef} position={[-0.34, 0.66, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[0.095, 24, 24]} />
            <meshPhysicalMaterial color="#ffffff" roughness={0.12} metalness={0.15} clearcoat={1.0} />
          </mesh>
          <mesh position={[-0.04, -0.12, 0.02]} rotation={[0.2, 0, 0.15]} castShadow>
            <cylinderGeometry args={[0.055, 0.05, 0.16, 16]} />
            <meshStandardMaterial color="#091428" metalness={0.85} roughness={0.3} />
          </mesh>
          <mesh position={[-0.05, -0.25, 0.08]} rotation={[0.4, 0, 0]} castShadow>
            <capsuleGeometry args={[0.055, 0.14, 16, 16]} />
            <meshPhysicalMaterial color="#ffffff" roughness={0.12} metalness={0.15} clearcoat={1.0} />
          </mesh>
        </group>

        {/* Right Arm Group */}
        <group ref={rightArmRef} position={[0.34, 0.66, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[0.095, 24, 24]} />
            <meshPhysicalMaterial color="#ffffff" roughness={0.12} metalness={0.15} clearcoat={1.0} />
          </mesh>
          <mesh position={[0.04, -0.12, 0.02]} rotation={[0.2, 0, -0.15]} castShadow>
            <cylinderGeometry args={[0.055, 0.05, 0.16, 16]} />
            <meshStandardMaterial color="#091428" metalness={0.85} roughness={0.3} />
          </mesh>
          <mesh position={[0.05, -0.25, 0.08]} rotation={[0.4, 0, 0]} castShadow>
            <capsuleGeometry args={[0.055, 0.14, 16, 16]} />
            <meshPhysicalMaterial color="#ffffff" roughness={0.12} metalness={0.15} clearcoat={1.0} />
          </mesh>
        </group>

        {/* --- 6. NECK COLLAR --- */}
        <mesh position={[0, 0.77, 0]} castShadow>
          <cylinderGeometry args={[0.14, 0.16, 0.06, 24]} />
          <meshStandardMaterial color="#091428" metalness={0.9} roughness={0.3} />
        </mesh>

        {/* --- 7. CHIBI HELMET HEAD & VISOR --- */}
        <group ref={headRef} position={[0, 1.12, 0]}>
          {/* Main Glossy White Helmet */}
          <mesh castShadow>
            <sphereGeometry args={[0.38, 36, 36]} />
            <meshPhysicalMaterial
              color="#ffffff"
              roughness={0.10}
              metalness={0.15}
              clearcoat={1.0}
              clearcoatRoughness={0.06}
            />
          </mesh>

          {/* Inset Dark Glossy Visor Screen */}
          <mesh position={[0, 0.02, 0.14]}>
            <cylinderGeometry
              args={[0.31, 0.31, 0.23, 36, 1, false, -Math.PI / 2.7, (2 * Math.PI) / 2.7]}
            />
            <meshStandardMaterial
              color="#030712"
              metalness={0.95}
              roughness={0.06}
            />
          </mesh>

          {/* Glowing Digital LED Eyes (Pill / Capsule Shapes) */}
          <mesh position={[-0.11, 0.04, 0.40]} rotation={[0, 0, Math.PI / 2]}>
            <capsuleGeometry args={[0.038, 0.08, 16, 16]} />
            <meshStandardMaterial
              color={isReady ? activeColor : '#0a1020'}
              emissive={isReady ? activeColor : '#000000'}
              emissiveIntensity={isReady ? 4.5 : 0}
              toneMapped={false}
            />
          </mesh>
          <mesh position={[0.11, 0.04, 0.40]} rotation={[0, 0, Math.PI / 2]}>
            <capsuleGeometry args={[0.038, 0.08, 16, 16]} />
            <meshStandardMaterial
              color={isReady ? activeColor : '#0a1020'}
              emissive={isReady ? activeColor : '#000000'}
              emissiveIntensity={isReady ? 4.5 : 0}
              toneMapped={false}
            />
          </mesh>

          {/* Digital LED Mouth in Visor (Cute Smile Waveform) */}
          {isReady && (
            <group position={[0, -0.05, 0.39]}>
              <mesh rotation={[0, 0, Math.PI]}>
                <torusGeometry args={[0.055, 0.012, 12, 24, Math.PI]} />
                <meshStandardMaterial
                  color={activeColor}
                  emissive={activeColor}
                  emissiveIntensity={4.5}
                  toneMapped={false}
                />
              </mesh>
            </group>
          )}

          {/* Side Headphone Ear Pucks with Neon Accent Ring */}
          {/* Left Ear */}
          <mesh position={[-0.39, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.09, 0.09, 0.08, 24]} />
            <meshStandardMaterial color="#0b172c" metalness={0.9} roughness={0.2} />
          </mesh>
          <mesh position={[-0.435, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
            <ringGeometry args={[0.035, 0.075, 24]} />
            <meshStandardMaterial
              color={isReady ? activeColor : '#050b18'}
              emissive={isReady ? activeColor : '#000000'}
              emissiveIntensity={isReady ? 3.5 : 0}
              toneMapped={false}
            />
          </mesh>

          {/* Right Ear */}
          <mesh position={[0.39, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.09, 0.09, 0.08, 24]} />
            <meshStandardMaterial color="#0b172c" metalness={0.9} roughness={0.2} />
          </mesh>
          <mesh position={[0.435, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
            <ringGeometry args={[0.035, 0.075, 24]} />
            <meshStandardMaterial
              color={isReady ? activeColor : '#050b18'}
              emissive={isReady ? activeColor : '#000000'}
              emissiveIntensity={isReady ? 3.5 : 0}
              toneMapped={false}
            />
          </mesh>

          {/* Top Sensor Fin Antenna with Glowing Tip */}
          <mesh position={[0, 0.44, 0]}>
            <cylinderGeometry args={[0.015, 0.022, 0.11, 16]} />
            <meshStandardMaterial color="#0b172c" metalness={0.9} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.51, 0]}>
            <sphereGeometry args={[0.032, 16, 16]} />
            <meshStandardMaterial
              color={isReady ? activeColor : '#050b18'}
              emissive={isReady ? activeColor : '#000000'}
              emissiveIntensity={isReady ? 4.0 : 0}
              toneMapped={false}
            />
          </mesh>

          {/* Floating Badge Above Head - Compact & Sleek */}
          <Html position={[0, 0.58, 0]} center distanceFactor={8.0}>
            <div className="flex flex-col items-center select-none pointer-events-none scale-[0.6] origin-center">
              <div
                className="w-6 h-6 rounded-full flex items-center justify-center font-mono font-black text-[10px] border shadow-lg backdrop-blur-md transition-all duration-300"
                style={{
                  backgroundColor: isReady ? `${activeColor}22` : '#070e1c',
                  borderColor: isReady ? activeColor : '#1e293b',
                  color: isReady ? '#ffffff' : '#64748b',
                  boxShadow: isReady ? `0 0 12px ${activeColor}88` : 'none',
                }}
              >
                {badgeLabel}
              </div>
            </div>
          </Html>
        </group>
      </group>
    </group>
  );
};
