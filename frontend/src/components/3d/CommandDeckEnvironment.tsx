import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Sparkles } from '@react-three/drei';

export const CommandDeckEnvironment: React.FC = () => {
  const globeRef = useRef<THREE.Group>(null);
  const pulseRingsRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    if (globeRef.current) {
      globeRef.current.rotation.y = t * 0.25;
      globeRef.current.rotation.x = Math.sin(t * 0.15) * 0.1;
    }
    if (pulseRingsRef.current) {
      const pulse = Math.sin(t * 2.0) * 0.05 + 1.0;
      pulseRingsRef.current.scale.set(pulse, pulse, 1);
    }
  });

  return (
    <group>
      {/* Ambient Sci-Fi Cyber Dust Sparkles */}
      <Sparkles
        count={50}
        scale={[14, 6, 12]}
        size={1.6}
        speed={0.3}
        opacity={0.35}
        color="#38bdf8"
        position={[0, 2.5, 0]}
      />

      {/* =========================================================================
          BACKGROUND CURVED SCI-FI WALL & COLUMNS
         ========================================================================= */}
      <group position={[0, 0, -4.5]}>
        {/* Curved Back Wall Arc */}
        <mesh position={[0, 2.8, 0]}>
          <cylinderGeometry args={[8.5, 8.5, 6.0, 36, 1, true, -Math.PI / 2.2, Math.PI * 0.9]} />
          <meshStandardMaterial
            color="#030814"
            metalness={0.92}
            roughness={0.35}
            side={THREE.BackSide}
          />
        </mesh>

        {/* Horizontal Neon Ceiling Light Strip */}
        <mesh position={[0, 5.2, 0]}>
          <cylinderGeometry args={[8.46, 8.46, 0.08, 36, 1, true, -Math.PI / 2.2, Math.PI * 0.9]} />
          <meshBasicMaterial color="#00f0ff" side={THREE.BackSide} />
        </mesh>

        {/* Horizontal Neon Floor Base Light Strip */}
        <mesh position={[0, 0.04, 0]}>
          <cylinderGeometry args={[8.46, 8.46, 0.06, 36, 1, true, -Math.PI / 2.2, Math.PI * 0.9]} />
          <meshBasicMaterial color="#00f0ff" side={THREE.BackSide} />
        </mesh>

        {/* Architectural Pillars with Emissive Neon Light Channels */}
        {[-3.8, -1.9, 0, 1.9, 3.8].map((x, i) => (
          <group key={i} position={[x, 2.8, -0.2]}>
            {/* Pillar Frame */}
            <mesh>
              <boxGeometry args={[0.28, 5.8, 0.35]} />
              <meshStandardMaterial color="#061224" metalness={0.9} roughness={0.3} />
            </mesh>
            {/* Embedded Cyan Neon Strip */}
            <mesh position={[0, 0, 0.18]}>
              <boxGeometry args={[0.04, 5.6, 0.02]} />
              <meshStandardMaterial
                color="#00f0ff"
                emissive="#00f0ff"
                emissiveIntensity={3.5}
                toneMapped={false}
              />
            </mesh>
          </group>
        ))}
      </group>

      {/* =========================================================================
          HOLOGRAPHIC COMMAND SCREENS (Matches Image 1 backdrop)
         ========================================================================= */}
      {/* 1. LEFT SCREEN: World Cyber Attack Map & Network Arcs */}
      <group position={[-4.2, 2.7, -3.2]} rotation={[0, 0.52, 0]}>
        {/* Screen Bezel Frame */}
        <mesh>
          <boxGeometry args={[3.2, 2.0, 0.08]} />
          <meshStandardMaterial color="#051020" metalness={0.92} roughness={0.2} />
        </mesh>
        {/* Holographic Display Panel */}
        <mesh position={[0, 0, 0.045]}>
          <planeGeometry args={[3.08, 1.88]} />
          <meshBasicMaterial color="#041226" />
        </mesh>
        {/* Screen Neon Border Accent */}
        <mesh position={[0, 0, 0.046]}>
          <ringGeometry args={[1.5, 1.52, 4]} />
          <meshBasicMaterial color="#00f0ff" transparent opacity={0.6} />
        </mesh>
        {/* World Map Geometric Grid Lines & Arcs */}
        <group position={[0, 0, 0.05]}>
          {/* Simulated World Continent Node Clusters */}
          {/* North America */}
          <mesh position={[-0.8, 0.3, 0]}>
            <circleGeometry args={[0.07, 16]} />
            <meshBasicMaterial color="#00f0ff" />
          </mesh>
          {/* Europe */}
          <mesh position={[0.1, 0.38, 0]}>
            <circleGeometry args={[0.06, 16]} />
            <meshBasicMaterial color="#10b981" />
          </mesh>
          {/* Asia */}
          <mesh position={[0.7, 0.28, 0]}>
            <circleGeometry args={[0.08, 16]} />
            <meshBasicMaterial color="#f43f5e" />
          </mesh>
          {/* Threat Attack Arc from Asia to NA */}
          <mesh position={[-0.05, 0.55, 0]}>
            <ringGeometry args={[0.88, 0.90, 32, 1, 0, Math.PI * 0.65]} />
            <meshBasicMaterial color="#f43f5e" transparent opacity={0.8} />
          </mesh>
          {/* Defended Arc NA to Europe */}
          <mesh position={[-0.35, 0.52, 0]}>
            <ringGeometry args={[0.55, 0.57, 32, 1, 0, Math.PI * 0.55]} />
            <meshBasicMaterial color="#00f0ff" transparent opacity={0.7} />
          </mesh>
          {/* Grid Latitude/Longitude Lines */}
          {[-0.6, -0.2, 0.2, 0.6].map((y, idx) => (
            <mesh key={idx} position={[0, y, 0]}>
              <planeGeometry args={[2.8, 0.01]} />
              <meshBasicMaterial color="#00f0ff" transparent opacity={0.18} />
            </mesh>
          ))}
          {[-1.0, -0.5, 0, 0.5, 1.0].map((x, idx) => (
            <mesh key={idx} position={[x, 0, 0]}>
              <planeGeometry args={[0.01, 1.6]} />
              <meshBasicMaterial color="#00f0ff" transparent opacity={0.18} />
            </mesh>
          ))}
        </group>
      </group>

      {/* 2. CENTER-BACK SCREEN: Telemetry Stream & Neural Matrix */}
      <group position={[0, 3.2, -4.2]}>
        <mesh>
          <boxGeometry args={[3.6, 1.8, 0.08]} />
          <meshStandardMaterial color="#051020" metalness={0.92} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0, 0.045]}>
          <planeGeometry args={[3.48, 1.68]} />
          <meshBasicMaterial color="#030d1c" />
        </mesh>
        {/* Animated Cyber Code / Telemetry Bars */}
        <group position={[0, 0, 0.05]}>
          {[-0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6].map((y, idx) => (
            <group key={idx} position={[0, y, 0]}>
              <mesh position={[-0.8, 0, 0]}>
                <planeGeometry args={[1.4, 0.06]} />
                <meshBasicMaterial
                  color={idx % 2 === 0 ? '#00f0ff' : '#10b981'}
                  transparent
                  opacity={0.35 + (idx % 3) * 0.2}
                />
              </mesh>
              <mesh position={[0.8, 0, 0]}>
                <planeGeometry args={[1.2, 0.06]} />
                <meshBasicMaterial
                  color={idx % 3 === 0 ? '#f43f5e' : '#38bdf8'}
                  transparent
                  opacity={0.4 + (idx % 2) * 0.25}
                />
              </mesh>
            </group>
          ))}
        </group>
      </group>

      {/* 3. RIGHT SCREEN: 3D Holographic Wireframe Globe with Attack Rings */}
      <group position={[4.2, 2.7, -3.2]} rotation={[0, -0.52, 0]}>
        {/* Screen Bezel Frame */}
        <mesh>
          <boxGeometry args={[3.2, 2.0, 0.08]} />
          <meshStandardMaterial color="#051020" metalness={0.92} roughness={0.2} />
        </mesh>
        <mesh position={[0, 0, 0.045]}>
          <planeGeometry args={[3.08, 1.88]} />
          <meshBasicMaterial color="#041226" />
        </mesh>

        {/* 3D Rotating Cyber Globe Floating inside / in front of screen */}
        <group ref={globeRef} position={[0, 0, 0.35]}>
          {/* Wireframe Sphere */}
          <mesh>
            <sphereGeometry args={[0.55, 18, 18]} />
            <meshBasicMaterial color="#00f0ff" wireframe transparent opacity={0.35} />
          </mesh>
          {/* Inner Glow Sphere */}
          <mesh>
            <sphereGeometry args={[0.48, 16, 16]} />
            <meshBasicMaterial color="#041c38" />
          </mesh>
          {/* Orbiting Threat Ring around Globe */}
          <mesh rotation={[Math.PI / 3, 0, 0]}>
            <torusGeometry args={[0.72, 0.012, 16, 48]} />
            <meshBasicMaterial color="#10b981" transparent opacity={0.75} />
          </mesh>
          <mesh rotation={[-Math.PI / 4, Math.PI / 4, 0]}>
            <torusGeometry args={[0.76, 0.012, 16, 48]} />
            <meshBasicMaterial color="#00f0ff" transparent opacity={0.7} />
          </mesh>
        </group>
      </group>

      {/* =========================================================================
          FLOOR ENERGY CONDUITS CONNECTING CENTRAL DAIS TO AGENT PEDESTALS
         ========================================================================= */}
      <group position={[0, 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        {/* Large Concentric Deck Rings around Dais */}
        <mesh position={[0, 0.75, 0]}>
          <ringGeometry args={[2.5, 2.54, 64]} />
          <meshBasicMaterial color="#00f0ff" transparent opacity={0.5} />
        </mesh>
        <mesh position={[0, 0.75, 0]}>
          <ringGeometry args={[3.8, 3.83, 64]} />
          <meshBasicMaterial color="#00f0ff" transparent opacity={0.3} />
        </mesh>

        {/* Glowing Conduit Lines linking Center Dais to Agent Pedestal Coordinates */}
        {/* Path to A1 ([-1.85, 0, -0.2]) */}
        <mesh position={[-0.925, 0.60, 0]} rotation={[0, 0, Math.atan2(0.2, -1.85)]}>
          <planeGeometry args={[2.0, 0.03]} />
          <meshBasicMaterial color="#00f0ff" transparent opacity={0.7} />
        </mesh>

        {/* Path to A2 ([1.85, 0, -0.2]) */}
        <mesh position={[0.925, 0.60, 0]} rotation={[0, 0, Math.atan2(0.2, 1.85)]}>
          <planeGeometry args={[2.0, 0.03]} />
          <meshBasicMaterial color="#10b981" transparent opacity={0.7} />
        </mesh>

        {/* Path to A3 ([-2.35, 0, 1.05]) */}
        <mesh position={[-1.175, -0.15, 0]} rotation={[0, 0, Math.atan2(-1.45, -2.35)]}>
          <planeGeometry args={[2.7, 0.03]} />
          <meshBasicMaterial color="#a855f7" transparent opacity={0.7} />
        </mesh>

        {/* Path to A4 ([0, 0, 1.85]) */}
        <mesh position={[0, -0.55, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <planeGeometry args={[2.3, 0.03]} />
          <meshBasicMaterial color="#f59e0b" transparent opacity={0.7} />
        </mesh>

        {/* Path to A5 ([2.35, 0, 1.05]) */}
        <mesh position={[1.175, -0.15, 0]} rotation={[0, 0, Math.atan2(-1.45, 2.35)]}>
          <planeGeometry args={[2.7, 0.03]} />
          <meshBasicMaterial color="#f43f5e" transparent opacity={0.7} />
        </mesh>
      </group>
    </group>
  );
};
