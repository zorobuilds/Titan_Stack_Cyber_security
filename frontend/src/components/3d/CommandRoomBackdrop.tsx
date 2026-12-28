import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface CommandRoomBackdropProps {
  isThreat: boolean;
  reducedMotion: boolean;
}

function makeWallDisplayTexture(
  kind: 'radar' | 'matrix' | 'globe',
  accent: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 380;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Deep glass panel backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, 380);
    bg.addColorStop(0, '#091529');
    bg.addColorStop(1, '#040a16');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 640, 380);

    // Subtle grid
    ctx.strokeStyle = 'rgba(148,163,184,0.09)';
    ctx.lineWidth = 1;
    for (let x = 32; x < 640; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 380);
      ctx.stroke();
    }
    for (let y = 32; y < 380; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(640, y);
      ctx.stroke();
    }

    // Top panel header
    ctx.fillStyle = 'rgba(2,6,23,0.65)';
    ctx.fillRect(0, 0, 640, 44);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 42, 640, 2);
    ctx.font = '700 18px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(
      kind === 'radar'
        ? 'INGRESS TOPOLOGY'
        : kind === 'matrix'
          ? 'AGENT PIPELINE TELEMETRY'
          : 'GLOBAL FLOW RADAR',
      20,
      28,
    );

    if (kind === 'radar') {
      // Polar radar rings + blips
      const cx = 320;
      const cy = 212;
      ctx.strokeStyle = `${accent}44`;
      ctx.lineWidth = 1.5;
      [48, 92, 134].forEach((r) => {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      });
      ctx.beginPath();
      ctx.moveTo(cx - 148, cy);
      ctx.lineTo(cx + 148, cy);
      ctx.moveTo(cx, cy - 148);
      ctx.lineTo(cx, cy + 148);
      ctx.stroke();

      // Sweep wedge
      ctx.fillStyle = `${accent}20`;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, 134, -Math.PI * 0.65, -Math.PI * 0.2);
      ctx.closePath();
      ctx.fill();

      // Colored network nodes
      const nodes: [number, number, string][] = [
        [cx - 72, cy - 38, '#84cc16'],
        [cx + 68, cy - 52, '#059669'],
        [cx + 38, cy + 68, '#9333ea'],
        [cx - 48, cy + 74, '#eab308'],
        [cx - 110, cy + 18, '#f97316'],
        [cx + 104, cy + 20, '#4f46e5'],
      ];
      nodes.forEach(([nx, ny, c]) => {
        ctx.strokeStyle = `${c}88`;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(nx, ny);
        ctx.stroke();
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.arc(nx, ny, 7, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (kind === 'matrix') {
      // 8 distinct agent status rows matching our real 8-agent palette
      const rows: [string, string, number][] = [
        ['A1', '#84cc16', 0.78],
        ['A2', '#059669', 0.42],
        ['A3', '#9333ea', 0.68],
        ['A4', '#eab308', 0.34],
        ['A5', '#ec4899', 0.56],
        ['A6', '#4f46e5', 0.61],
        ['A7', '#f97316', 0.48],
        ['A8', '#c026d3', 0.25],
      ];
      rows.forEach(([id, col, pct], i) => {
        const y = 76 + i * 34;
        ctx.fillStyle = col;
        ctx.font = '800 17px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText(id, 28, y + 14);
        ctx.fillStyle = 'rgba(30,41,59,0.75)';
        ctx.fillRect(68, y, 520, 18);
        ctx.fillStyle = `${col}cc`;
        ctx.fillRect(68, y, 520 * pct, 18);
      });
    } else {
      // Right panel subtle framing brackets & telemetry footer
      ctx.strokeStyle = `${accent}66`;
      ctx.lineWidth = 2;
      ctx.strokeRect(24, 68, 592, 240);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 15px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText('LOCAL LOOPBACK · 127.0.0.1:8000', 26, 344);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Complete curved CyberSentinel X operations war-room backdrop:
 * ribbed architectural walls, server rack bays, overhead halo truss ring,
 * and 3 crisp CanvasTexture wall displays + rotating 3D holographic globe.
 */
export const CommandRoomBackdrop: React.FC<CommandRoomBackdropProps> = ({
  isThreat,
  reducedMotion,
}) => {
  const globeRef = useRef<THREE.Group>(null);
  const moodColor = isThreat ? '#dc2626' : '#0ea5e9';

  const textures = useMemo(
    () => ({
      radar: makeWallDisplayTexture('radar', moodColor),
      matrix: makeWallDisplayTexture('matrix', moodColor),
      globe: makeWallDisplayTexture('globe', moodColor),
    }),
    [moodColor],
  );

  useEffect(() => {
    return () => {
      textures.radar.dispose();
      textures.matrix.dispose();
      textures.globe.dispose();
    };
  }, [textures]);

  useFrame((state, rawDelta) => {
    if (reducedMotion || !globeRef.current) return;
    const dt = Math.min(rawDelta, 0.05);
    globeRef.current.rotation.y += dt * 0.28;
    globeRef.current.rotation.x = Math.sin(state.clock.getElapsedTime() * 0.16) * 0.1;
  });

  return (
    <group>
      {/* Full 360° enclosed architectural operations dome wall (zero cutoffs from any angle) */}
      <mesh position={[0, 4.1, 0]}>
        <cylinderGeometry args={[12.4, 12.4, 8.6, 64, 1, true]} />
        <meshStandardMaterial
          color="#0a1628"
          metalness={0.55}
          roughness={0.62}
          side={THREE.BackSide}
        />
      </mesh>

      {/* Architectural horizontal wall trim bands wrapping the entire room */}
      {[1.8, 5.6, 7.6].map((by) => (
        <mesh key={`band-${by}`} position={[0, by, 0]}>
          <cylinderGeometry args={[12.3, 12.3, 0.08, 64, 1, true]} />
          <meshStandardMaterial
            color={by === 7.6 ? moodColor : '#1e2f4a'}
            emissive={by === 7.6 ? moodColor : '#000000'}
            emissiveIntensity={by === 7.6 ? 0.45 : 0}
            metalness={0.78}
            roughness={0.35}
            side={THREE.BackSide}
          />
        </mesh>
      ))}

      {/* Baseboard perimeter light cove */}
      <mesh position={[0, 0.08, 0]}>
        <cylinderGeometry args={[12.25, 12.25, 0.08, 64, 1, true]} />
        <meshBasicMaterial color={moodColor} transparent opacity={0.36} side={THREE.BackSide} />
      </mesh>

      {/* Overhead architectural lighting truss ring framing the entire 8-agent circle */}
      <group position={[0, 6.2, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <mesh>
          <torusGeometry args={[6.15, 0.09, 12, 96]} />
          <meshStandardMaterial color="#16243d" metalness={0.82} roughness={0.32} />
        </mesh>
        <mesh position={[0, 0, -0.09]}>
          <torusGeometry args={[6.08, 0.028, 10, 96]} />
          <meshStandardMaterial
            color={moodColor}
            emissive={moodColor}
            emissiveIntensity={0.85}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* 8 Radial ceiling structural arches connecting overhead truss ring to perimeter wall */}
      {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
        const rad = (deg * Math.PI) / 180;
        const midR = 9.2;
        return (
          <group key={`arch-${deg}`} rotation={[0, rad, 0]}>
            <mesh position={[0, 6.95, -midR]} rotation={[0.23, 0, 0]}>
              <boxGeometry args={[0.16, 0.14, 6.4]} />
              <meshStandardMaterial color="#16243d" metalness={0.8} roughness={0.36} />
            </mesh>
            <mesh position={[0, 6.86, -midR]} rotation={[0.23, 0, 0]}>
              <boxGeometry args={[0.04, 0.025, 6.0]} />
              <meshBasicMaterial color={moodColor} transparent opacity={0.42} />
            </mesh>
          </group>
        );
      })}

      {/* Outer floor expansion rings & plate seams so floor never reads as empty void */}
      <group position={[0, 0.003, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        {[7.6, 9.5, 11.4].map((fr) => (
          <mesh key={`fr-${fr}`}>
            <ringGeometry args={[fr - 0.02, fr + 0.02, 96]} />
            <meshBasicMaterial color="#1e3a5f" transparent opacity={0.42} />
          </mesh>
        ))}
      </group>

      {/* 12 Structural wall pillars wrapping ALL 360° + 8 server rack bays */}
      {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => {
        const rad = (deg * Math.PI) / 180;
        const r = 11.95;
        const px = Math.sin(rad) * r;
        const pz = -Math.cos(rad) * r;
        const isRackBay = deg === 60 || deg === 120 || deg === 240 || deg === 300 || deg === 90 || deg === 270;
        return (
          <group key={deg} position={[px, 0, pz]} rotation={[0, -rad, 0]}>
            <mesh position={[0, 4.0, 0]}>
              <boxGeometry args={[0.52, 8.2, 0.56]} />
              <meshStandardMaterial color="#13223b" metalness={0.78} roughness={0.36} />
            </mesh>
            <mesh position={[0, 3.9, 0.29]}>
              <boxGeometry args={[0.05, 7.2, 0.02]} />
              <meshBasicMaterial color={moodColor} transparent opacity={0.5} />
            </mesh>
            {isRackBay && (
              <group position={[1.18, 1.5, -0.18]}>
                <mesh>
                  <boxGeometry args={[0.98, 3.0, 0.68]} />
                  <meshStandardMaterial color="#0d1a30" metalness={0.78} roughness={0.36} />
                </mesh>
                {[0.95, 0.55, 0.15, -0.25, -0.65, -1.05].map((ry, bi) => (
                  <mesh key={ry} position={[-0.24, ry, 0.35]}>
                    <boxGeometry args={[0.28, 0.04, 0.02]} />
                    <meshBasicMaterial
                      color={bi % 3 === 0 ? moodColor : bi % 3 === 1 ? '#059669' : '#4f46e5'}
                      transparent
                      opacity={0.72}
                    />
                  </mesh>
                ))}
              </group>
            )}
          </group>
        );
      })}

      {/* Opposite (+Z) Wall Centerpiece: Operations Airlock & Dual Telemetry Bays
          mounted flush at z=12.05 so orbiting 360° never clips behind any box! */}
      <group position={[0, 0, 12.05]} rotation={[0, Math.PI, 0]}>
        {/* Framed glass airlock bulkhead */}
        <mesh position={[0, 2.1, 0]}>
          <boxGeometry args={[4.4, 4.2, 0.22]} />
          <meshStandardMaterial color="#111e35" metalness={0.8} roughness={0.34} />
        </mesh>
        {/* Recessed dual door leaves */}
        <mesh position={[-0.85, 1.7, 0.12]}>
          <boxGeometry args={[1.55, 3.3, 0.05]} />
          <meshStandardMaterial color="#0b1528" metalness={0.85} roughness={0.28} />
        </mesh>
        <mesh position={[0.85, 1.7, 0.12]}>
          <boxGeometry args={[1.55, 3.3, 0.05]} />
          <meshStandardMaterial color="#0b1528" metalness={0.85} roughness={0.28} />
        </mesh>
        {/* Glowing vertical seam between airlock doors */}
        <mesh position={[0, 1.7, 0.16]}>
          <boxGeometry args={[0.05, 3.25, 0.02]} />
          <meshBasicMaterial color={moodColor} transparent opacity={0.75} />
        </mesh>
        {/* Glowing lintel bar */}
        <mesh position={[0, 3.65, 0.14]}>
          <boxGeometry args={[3.9, 0.08, 0.04]} />
          <meshBasicMaterial color={moodColor} transparent opacity={0.7} />
        </mesh>
        {/* Upper observation window display */}
        <mesh position={[0, 5.2, -0.02]}>
          <boxGeometry args={[6.4, 1.8, 0.12]} />
          <meshStandardMaterial color="#111d32" metalness={0.82} roughness={0.32} />
        </mesh>
        <mesh position={[0, 5.2, 0.05]}>
          <planeGeometry args={[6.1, 1.55]} />
          <meshBasicMaterial map={textures.matrix} />
        </mesh>
      </group>

      {/* Left-Rear (+Z/+X & +Z/-X) angled secondary status displays mounted flush near wall */}
      <group position={[-7.2, 3.85, 9.55]} rotation={[0, Math.PI - 0.62, 0]}>
        <mesh>
          <boxGeometry args={[4.4, 2.55, 0.12]} />
          <meshStandardMaterial color="#111d32" metalness={0.84} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0, 0.07]}>
          <planeGeometry args={[4.15, 2.35]} />
          <meshBasicMaterial map={textures.radar} />
        </mesh>
      </group>
      <group position={[7.2, 3.85, 9.55]} rotation={[0, Math.PI + 0.62, 0]}>
        <mesh>
          <boxGeometry args={[4.4, 2.55, 0.12]} />
          <meshStandardMaterial color="#111d32" metalness={0.84} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0, 0.07]}>
          <planeGeometry args={[4.15, 2.35]} />
          <meshBasicMaterial map={textures.globe} />
        </mesh>
      </group>

      {/* Panoramic Wall Display 1 (Left): Ingress Topology Radar (mounted with steel struts) */}
      <group position={[-6.4, 3.85, -8.8]} rotation={[0, 0.42, 0]}>
        <mesh position={[-1.4, 0, -0.9]}>
          <boxGeometry args={[0.16, 0.18, 1.8]} />
          <meshStandardMaterial color="#1a2a45" metalness={0.82} roughness={0.34} />
        </mesh>
        <mesh position={[1.4, 0, -0.9]}>
          <boxGeometry args={[0.16, 0.18, 1.8]} />
          <meshStandardMaterial color="#1a2a45" metalness={0.82} roughness={0.34} />
        </mesh>
        <mesh>
          <boxGeometry args={[4.6, 2.75, 0.14]} />
          <meshStandardMaterial color="#111d32" metalness={0.84} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0, 0.075]}>
          <planeGeometry args={[4.4, 2.6]} />
          <meshBasicMaterial map={textures.radar} />
        </mesh>
      </group>

      {/* Panoramic Wall Display 2 (Center): Live 8-Agent Telemetry Bars */}
      <group position={[0, 4.15, -10.3]}>
        <mesh position={[-1.8, 0, -0.8]}>
          <boxGeometry args={[0.16, 0.18, 1.6]} />
          <meshStandardMaterial color="#1a2a45" metalness={0.82} roughness={0.34} />
        </mesh>
        <mesh position={[1.8, 0, -0.8]}>
          <boxGeometry args={[0.16, 0.18, 1.6]} />
          <meshStandardMaterial color="#1a2a45" metalness={0.82} roughness={0.34} />
        </mesh>
        <mesh>
          <boxGeometry args={[5.4, 2.6, 0.14]} />
          <meshStandardMaterial color="#111d32" metalness={0.84} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0, 0.075]}>
          <planeGeometry args={[5.15, 2.4]} />
          <meshBasicMaterial map={textures.matrix} />
        </mesh>
      </group>

      {/* Panoramic Wall Display 3 (Right): Global Radar + Rotating 3D Wireframe Globe */}
      <group position={[6.4, 3.85, -8.8]} rotation={[0, -0.42, 0]}>
        <mesh position={[-1.4, 0, -0.9]}>
          <boxGeometry args={[0.16, 0.18, 1.8]} />
          <meshStandardMaterial color="#1a2a45" metalness={0.82} roughness={0.34} />
        </mesh>
        <mesh position={[1.4, 0, -0.9]}>
          <boxGeometry args={[0.16, 0.18, 1.8]} />
          <meshStandardMaterial color="#1a2a45" metalness={0.82} roughness={0.34} />
        </mesh>
        <mesh>
          <boxGeometry args={[4.6, 2.75, 0.14]} />
          <meshStandardMaterial color="#111d32" metalness={0.84} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0, 0.075]}>
          <planeGeometry args={[4.4, 2.6]} />
          <meshBasicMaterial map={textures.globe} />
        </mesh>
        <group ref={globeRef} position={[0, 0.05, 0.5]}>
          <mesh>
            <sphereGeometry args={[0.72, 20, 20]} />
            <meshBasicMaterial color={moodColor} wireframe transparent opacity={0.34} />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.62, 16, 16]} />
            <meshBasicMaterial color="#071933" />
          </mesh>
          <mesh rotation={[Math.PI / 3, 0, 0]}>
            <torusGeometry args={[0.96, 0.016, 14, 52]} />
            <meshBasicMaterial color="#059669" transparent opacity={0.62} />
          </mesh>
          <mesh rotation={[-Math.PI / 4, Math.PI / 4, 0]}>
            <torusGeometry args={[1.02, 0.016, 14, 52]} />
            <meshBasicMaterial color="#c026d3" transparent opacity={0.55} />
          </mesh>
        </group>
      </group>
    </group>
  );
};
