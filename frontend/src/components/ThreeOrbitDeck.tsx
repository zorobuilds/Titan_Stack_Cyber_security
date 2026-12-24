import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { ReplayFlowItem } from '../types';
import { Zap, Camera, RotateCcw, ShieldAlert, Radio, Activity } from 'lucide-react';

interface ThreeOrbitDeckProps {
  currentFlow: ReplayFlowItem | null;
  isReplayRunning: boolean;
}

export const ThreeOrbitDeck: React.FC<ThreeOrbitDeckProps> = ({ currentFlow, isReplayRunning: _isReplayRunning }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);

  // Screen HUD badge positions (in percentage of container)
  const [hudPositions, setHudPositions] = useState<{
    orch: { x: number; y: number };
    a1: { x: number; y: number };
    a2: { x: number; y: number };
    a3: { x: number; y: number };
    a4: { x: number; y: number };
    a5: { x: number; y: number };
  }>({
    orch: { x: 50, y: 35 },
    a1: { x: 26, y: 28 },
    a2: { x: 74, y: 28 },
    a3: { x: 22, y: 65 },
    a4: { x: 50, y: 75 },
    a5: { x: 78, y: 65 },
  });

  const [activeCameraView, setActiveCameraView] = useState<'overview' | 'orch' | 'a1' | 'a2' | 'a3' | 'a4' | 'a5'>('overview');

  const a1 = currentFlow?.agent1;
  const a2 = currentFlow?.agent2;
  const a3 = currentFlow?.agent3;
  const a4 = currentFlow?.agent4;
  const a5 = currentFlow?.agent5;

  const a1Label = a1 ? `${a1.predicted_class} ${(a1.confidence * 100).toFixed(0)}%` : 'DOS 92%';
  const a2Label = a2 ? `Anomaly ${a2.anomaly_score.toFixed(2)}` : 'Anomaly 0.87';
  const a3Label = a3 ? `${a3.evidence_status}: ${a3.final_class}` : 'Agreed: DOS';
  const a4Label = a4?.group_id ? `${a4.group_id}` : 'Group #12';
  const a5Label = a5?.policy_created
    ? `Policy: ${a5.policy?.scope_value}`
    : currentFlow?.action === 'BLOCK'
    ? `SRC_IP Blocked`
    : 'Policy Ready';

  const isA1Attack = a1?.predicted_class && a1.predicted_class !== 'BENIGN';
  const isA2Anomaly = a2 && a2.anomaly_score >= 0.65;
  const isBlocked = currentFlow?.action === 'BLOCK' || (a5?.policy_created ?? false);

  // Camera presets
  const focusCameraOn = useCallback((target: 'overview' | 'orch' | 'a1' | 'a2' | 'a3' | 'a4' | 'a5') => {
    setActiveCameraView(target);
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;

    let targetCamPos = new THREE.Vector3(0, 3.8, 6.2);
    let targetLookAt = new THREE.Vector3(0, 0.6, 0);

    if (target === 'orch') {
      targetCamPos = new THREE.Vector3(0, 2.0, 3.2);
      targetLookAt = new THREE.Vector3(0, 1.4, 0);
    } else if (target === 'a1') {
      targetCamPos = new THREE.Vector3(-2.2, 1.2, 0.8);
      targetLookAt = new THREE.Vector3(-2.2, 0.8, -1.0);
    } else if (target === 'a2') {
      targetCamPos = new THREE.Vector3(2.2, 1.2, 0.8);
      targetLookAt = new THREE.Vector3(2.2, 0.8, -1.0);
    } else if (target === 'a3') {
      targetCamPos = new THREE.Vector3(-2.3, 1.2, 2.8);
      targetLookAt = new THREE.Vector3(-2.3, 0.8, 1.2);
    } else if (target === 'a4') {
      targetCamPos = new THREE.Vector3(0, 1.2, 3.8);
      targetLookAt = new THREE.Vector3(0, 0.8, 2.0);
    } else if (target === 'a5') {
      targetCamPos = new THREE.Vector3(2.3, 1.2, 2.8);
      targetLookAt = new THREE.Vector3(2.3, 0.8, 1.2);
    }

    // Animate camera smoothly
    const startCamPos = camera.position.clone();
    const startLookAt = controls.target.clone();
    const startTime = performance.now();
    const duration = 800;

    const animateTransition = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      const ease = 0.5 - Math.cos(progress * Math.PI) / 2;

      camera.position.lerpVectors(startCamPos, targetCamPos, ease);
      controls.target.lerpVectors(startLookAt, targetLookAt, ease);
      controls.update();

      if (progress < 1) {
        requestAnimationFrame(animateTransition);
      }
    };
    requestAnimationFrame(animateTransition);
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth;
    const height = container.clientHeight;

    // 1. SCENE SETUP
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x040814, 0.035);

    // 2. CAMERA
    const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 100);
    camera.position.set(0, 3.8, 6.2);
    cameraRef.current = camera;

    // 3. RENDERER
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // 4. ORBIT CONTROLS
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2.05; // Prevent flipping beneath floor
    controls.minDistance = 2.5;
    controls.maxDistance = 11.0;
    controls.target.set(0, 0.6, 0);
    controlsRef.current = controls;

    // 5. LIGHTING
    const ambientLight = new THREE.AmbientLight(0x0a1630, 1.6);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0x38bdf8, 2.8);
    keyLight.position.set(6, 12, 8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xa855f7, 2.0);
    rimLight.position.set(-6, 8, -6);
    scene.add(rimLight);

    // 6. PROCEDURAL PROCEDURAL TEXTURES FOR SCI-FI HOLO-DISPLAYS
    const createThreatMapCanvas = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 256;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#050c1e';
      ctx.fillRect(0, 0, 512, 256);

      // Grid
      ctx.strokeStyle = '#0e2548';
      ctx.lineWidth = 1;
      for (let x = 0; x < 512; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 256);
        ctx.stroke();
      }
      for (let y = 0; y < 256; y += 32) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(512, y);
        ctx.stroke();
      }

      // Title & Telemetry text
      ctx.font = 'bold 16px monospace';
      ctx.fillStyle = '#00f0ff';
      ctx.fillText('GLOBAL INTRUSION THREAT MATRIX', 20, 30);
      ctx.font = '11px monospace';
      ctx.fillStyle = '#64748b';
      ctx.fillText('ACTIVE SENSORS: 5 | INGESTION: 100% | POLICIES: 7', 20, 50);

      // Threat nodes & connecting cyber arcs
      const nodes = [
        { x: 100, y: 120, r: 6, col: '#00f0ff' },
        { x: 220, y: 160, r: 8, col: '#f43f5e' },
        { x: 340, y: 110, r: 5, col: '#f59e0b' },
        { x: 420, y: 180, r: 7, col: '#10b981' },
        { x: 260, y: 90, r: 5, col: '#a855f7' },
      ];

      ctx.lineWidth = 1.5;
      nodes.forEach((n, i) => {
        nodes.forEach((m, j) => {
          if (i < j) {
            ctx.strokeStyle = n.col + '44';
            ctx.beginPath();
            ctx.moveTo(n.x, n.y);
            ctx.lineTo(m.x, m.y);
            ctx.stroke();
          }
        });
      });

      nodes.forEach((n) => {
        ctx.fillStyle = n.col;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.stroke();
      });

      return canvas;
    };

    // 7. BACKGROUND SCI-FI HOLO-WALLS (In 3D Space)
    const mapTexture = new THREE.CanvasTexture(createThreatMapCanvas());
    const holoScreenGeo = new THREE.CylinderGeometry(6.2, 6.2, 2.6, 48, 1, true, Math.PI * 0.72, Math.PI * 0.56);
    const holoScreenMat = new THREE.MeshBasicMaterial({
      map: mapTexture,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });
    const holoScreen = new THREE.Mesh(holoScreenGeo, holoScreenMat);
    holoScreen.position.set(0, 2.2, 0);
    scene.add(holoScreen);

    // 3D Rotating Wireframe Cyber Globe on the Right
    const globeGroup = new THREE.Group();
    const globeGeo = new THREE.IcosahedronGeometry(0.85, 2);
    const globeMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      wireframe: true,
      transparent: true,
      opacity: 0.45,
    });
    const globeMesh = new THREE.Mesh(globeGeo, globeMat);
    globeGroup.add(globeMesh);

    const globeCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.65, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0x06142e, transparent: true, opacity: 0.85 })
    );
    globeGroup.add(globeCore);
    globeGroup.position.set(3.8, 2.8, -3.2);
    scene.add(globeGroup);

    // 8. CENTRAL COMMAND PLATFORM (Detailed Multi-Tiered Metallic Dais)
    const mainStageGeo = new THREE.CylinderGeometry(4.3, 4.5, 0.4, 64);
    const mainStageMat = new THREE.MeshStandardMaterial({
      color: 0x070e1c,
      roughness: 0.2,
      metalness: 0.85,
    });
    const mainStage = new THREE.Mesh(mainStageGeo, mainStageMat);
    mainStage.position.y = -0.2;
    mainStage.receiveShadow = true;
    scene.add(mainStage);

    // Concentric Glowing Neon Rings on Platform Floor
    const ringMat1 = new THREE.MeshBasicMaterial({ color: 0x00f0ff, side: THREE.DoubleSide });
    const ringMat2 = new THREE.MeshBasicMaterial({ color: 0x0284c7, side: THREE.DoubleSide });
    const ringMat3 = new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide });

    const ring1 = new THREE.Mesh(new THREE.RingGeometry(4.0, 4.06, 64), ringMat1);
    ring1.rotation.x = -Math.PI / 2;
    ring1.position.y = 0.01;
    scene.add(ring1);

    const ring2 = new THREE.Mesh(new THREE.RingGeometry(2.9, 2.95, 64), ringMat2);
    ring2.rotation.x = -Math.PI / 2;
    ring2.position.y = 0.01;
    scene.add(ring2);

    const ring3 = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.44, 64), ringMat3);
    ring3.rotation.x = -Math.PI / 2;
    ring3.position.y = 0.01;
    scene.add(ring3);

    // Ambient Cyber Data Particles (Floating motes in 3D air)
    const particleCount = 200;
    const particleGeo = new THREE.BufferGeometry();
    const particlePositions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount * 3; i += 3) {
      particlePositions[i] = (Math.random() - 0.5) * 10;
      particlePositions[i + 1] = Math.random() * 4.5 + 0.2;
      particlePositions[i + 2] = (Math.random() - 0.5) * 10;
    }
    particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
    const particleMat = new THREE.PointsMaterial({
      color: 0x38bdf8,
      size: 0.04,
      transparent: true,
      opacity: 0.65,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    // 9. HIGH-FIDELITY PROCEDURAL ROBOT CREATOR
    const createDetailedRobot = (themeColorHex: number, scale = 1.0) => {
      const robotGroup = new THREE.Group();

      // Materials
      const whiteArmorMat = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        roughness: 0.15,
        metalness: 0.85,
      });

      const darkJointMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.4,
        metalness: 0.9,
      });

      const visorGlassMat = new THREE.MeshStandardMaterial({
        color: 0x030712,
        roughness: 0.1,
        metalness: 0.95,
      });

      const emissiveGlowMat = new THREE.MeshStandardMaterial({
        color: themeColorHex,
        emissive: themeColorHex,
        emissiveIntensity: 2.2,
      });

      // A. Torso / Body (Sculpted tapered capsule)
      const torsoGeo = new THREE.CylinderGeometry(0.32 * scale, 0.24 * scale, 0.48 * scale, 32);
      const torso = new THREE.Mesh(torsoGeo, whiteArmorMat);
      torso.position.y = 0.42 * scale;
      torso.castShadow = true;
      robotGroup.add(torso);

      // Chest Reactor Core (Glowing circular emblem)
      const coreGeo = new THREE.CylinderGeometry(0.1 * scale, 0.1 * scale, 0.05 * scale, 24);
      const core = new THREE.Mesh(coreGeo, emissiveGlowMat);
      core.rotation.x = Math.PI / 2;
      core.position.set(0, 0.46 * scale, 0.28 * scale);
      robotGroup.add(core);

      // B. Head (High-Poly Glossy White Sphere)
      const headGeo = new THREE.SphereGeometry(0.38 * scale, 32, 32);
      const head = new THREE.Mesh(headGeo, whiteArmorMat);
      head.position.y = 0.88 * scale;
      head.castShadow = true;
      robotGroup.add(head);

      // Inset Dark Curved Visor
      const visorGeo = new THREE.CylinderGeometry(
        0.31 * scale,
        0.31 * scale,
        0.24 * scale,
        32,
        1,
        false,
        -Math.PI / 2.8,
        (2 * Math.PI) / 2.8
      );
      const visor = new THREE.Mesh(visorGeo, visorGlassMat);
      visor.position.set(0, 0.9 * scale, 0.14 * scale);
      robotGroup.add(visor);

      // Glowing LED Eyes inside Visor
      const eyeGeo = new THREE.CapsuleGeometry(0.04 * scale, 0.08 * scale, 16, 16);
      const leftEye = new THREE.Mesh(eyeGeo, emissiveGlowMat);
      leftEye.position.set(-0.11 * scale, 0.92 * scale, 0.43 * scale);
      leftEye.rotation.z = Math.PI / 2;
      robotGroup.add(leftEye);

      const rightEye = new THREE.Mesh(eyeGeo, emissiveGlowMat);
      rightEye.position.set(0.11 * scale, 0.92 * scale, 0.43 * scale);
      rightEye.rotation.z = Math.PI / 2;
      robotGroup.add(rightEye);

      // Side Audio Communicator Ears
      const earGeo = new THREE.CylinderGeometry(0.09 * scale, 0.09 * scale, 0.08 * scale, 24);
      const leftEar = new THREE.Mesh(earGeo, darkJointMat);
      leftEar.rotation.z = Math.PI / 2;
      leftEar.position.set(-0.41 * scale, 0.88 * scale, 0);
      robotGroup.add(leftEar);

      const leftEarGlow = new THREE.Mesh(new THREE.RingGeometry(0.04 * scale, 0.07 * scale, 24), emissiveGlowMat);
      leftEarGlow.rotation.y = -Math.PI / 2;
      leftEarGlow.position.set(-0.455 * scale, 0.88 * scale, 0);
      robotGroup.add(leftEarGlow);

      const rightEar = new THREE.Mesh(earGeo, darkJointMat);
      rightEar.rotation.z = Math.PI / 2;
      rightEar.position.set(0.41 * scale, 0.88 * scale, 0);
      robotGroup.add(rightEar);

      const rightEarGlow = new THREE.Mesh(new THREE.RingGeometry(0.04 * scale, 0.07 * scale, 24), emissiveGlowMat);
      rightEarGlow.rotation.y = Math.PI / 2;
      rightEarGlow.position.set(0.455 * scale, 0.88 * scale, 0);
      robotGroup.add(rightEarGlow);

      // Top Sensor Fin / Antenna
      const finGeo = new THREE.ConeGeometry(0.04 * scale, 0.16 * scale, 16);
      const fin = new THREE.Mesh(finGeo, emissiveGlowMat);
      fin.position.set(0, 1.32 * scale, 0);
      robotGroup.add(fin);

      // C. Shoulder Joints & Cybernetic Arms
      const shoulderGeo = new THREE.SphereGeometry(0.11 * scale, 16, 16);
      const leftShoulder = new THREE.Mesh(shoulderGeo, darkJointMat);
      leftShoulder.position.set(-0.38 * scale, 0.5 * scale, 0);
      robotGroup.add(leftShoulder);

      const rightShoulder = new THREE.Mesh(shoulderGeo, darkJointMat);
      rightShoulder.position.set(0.38 * scale, 0.5 * scale, 0);
      robotGroup.add(rightShoulder);

      // Forearms angled forward
      const armGeo = new THREE.CylinderGeometry(0.07 * scale, 0.06 * scale, 0.28 * scale, 16);
      const leftArm = new THREE.Mesh(armGeo, whiteArmorMat);
      leftArm.position.set(-0.4 * scale, 0.32 * scale, 0.1 * scale);
      leftArm.rotation.x = 0.4;
      robotGroup.add(leftArm);

      const rightArm = new THREE.Mesh(armGeo, whiteArmorMat);
      rightArm.position.set(0.4 * scale, 0.32 * scale, 0.1 * scale);
      rightArm.rotation.x = 0.4;
      robotGroup.add(rightArm);

      // D. Lower Cybernetic Legs / Thruster Pad
      const legGeo = new THREE.CylinderGeometry(0.08 * scale, 0.1 * scale, 0.28 * scale, 16);
      const leftLeg = new THREE.Mesh(legGeo, darkJointMat);
      leftLeg.position.set(-0.16 * scale, 0.12 * scale, 0);
      robotGroup.add(leftLeg);

      const rightLeg = new THREE.Mesh(legGeo, darkJointMat);
      rightLeg.position.set(0.16 * scale, 0.12 * scale, 0);
      robotGroup.add(rightLeg);

      return {
        group: robotGroup,
        glowMat: emissiveGlowMat,
        core,
      };
    };

    // 10. ELEVATED CYBER PEDESTAL CREATOR
    const createPedestal = (x: number, z: number, colorHex: number) => {
      const pGeo = new THREE.CylinderGeometry(0.72, 0.85, 0.45, 32);
      const pMat = new THREE.MeshStandardMaterial({
        color: 0x091428,
        metalness: 0.85,
        roughness: 0.25,
      });
      const ped = new THREE.Mesh(pGeo, pMat);
      ped.position.set(x, 0.22, z);
      ped.receiveShadow = true;
      scene.add(ped);

      // Glowing Pedestal Rim
      const rim = new THREE.Mesh(
        new THREE.RingGeometry(0.68, 0.74, 32),
        new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide })
      );
      rim.rotation.x = -Math.PI / 2;
      rim.position.set(x, 0.45, z);
      scene.add(rim);

      // Colored Uplight for the Agent
      const pointLight = new THREE.PointLight(colorHex, 2.0, 3.5);
      pointLight.position.set(x, 0.75, z);
      scene.add(pointLight);

      return { ped, pointLight };
    };

    // --- INSTANTIATE 5 AGENT STATIONS ---
    // A1 (Threat Detection): Top-Left (Cyan)
    const pedA1 = createPedestal(-2.3, -1.1, 0x00f0ff);
    const robotA1 = createDetailedRobot(0x00f0ff, 0.95);
    robotA1.group.position.set(-2.3, 0.45, -1.1);
    robotA1.group.rotation.y = 0.55;
    scene.add(robotA1.group);

    // A2 (Anomaly Detection): Top-Right (Emerald)
    const pedA2 = createPedestal(2.3, -1.1, 0x10b981);
    const robotA2 = createDetailedRobot(0x10b981, 0.95);
    robotA2.group.position.set(2.3, 0.45, -1.1);
    robotA2.group.rotation.y = -0.55;
    scene.add(robotA2.group);

    // A3 (Evidence Fusion): Mid-Left (Purple)
    createPedestal(-2.4, 1.3, 0xa855f7);
    const robotA3 = createDetailedRobot(0xa855f7, 0.95);
    robotA3.group.position.set(-2.4, 0.45, 1.3);
    robotA3.group.rotation.y = 0.32;
    scene.add(robotA3.group);

    // A4 (Temporal Correlation): Bottom-Center (Amber/Gold)
    createPedestal(0.0, 2.2, 0xf59e0b);
    const robotA4 = createDetailedRobot(0xf59e0b, 0.95);
    robotA4.group.position.set(0.0, 0.45, 2.2);
    robotA4.group.rotation.y = 0.0;
    scene.add(robotA4.group);

    // A5 (Adaptive Defense): Mid-Right (Crimson/Rose)
    const pedA5 = createPedestal(2.4, 1.3, 0xf43f5e);
    const robotA5 = createDetailedRobot(0xf43f5e, 0.95);
    robotA5.group.position.set(2.4, 0.45, 1.3);
    robotA5.group.rotation.y = -0.32;
    scene.add(robotA5.group);

    // --- CENTRAL ORCHESTRATOR ROBOT (Floating Sphere with High-Tech Visor & Digital Smile) ---
    const orchGroup = new THREE.Group();

    // Glossy White Sphere
    const orchHeadGeo = new THREE.SphereGeometry(0.72, 36, 36);
    const orchHeadMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.12,
      metalness: 0.9,
    });
    const orchHead = new THREE.Mesh(orchHeadGeo, orchHeadMat);
    orchHead.position.y = 1.45;
    orchHead.castShadow = true;
    orchGroup.add(orchHead);

    // Curved Glossy Dark Visor
    const orchVisor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.58, 0.58, 0.42, 36, 1, false, -Math.PI / 2.7, (2 * Math.PI) / 2.7),
      new THREE.MeshStandardMaterial({ color: 0x030712, metalness: 0.95, roughness: 0.08 })
    );
    orchVisor.position.set(0, 1.45, 0.3);
    orchGroup.add(orchVisor);

    // Glowing Cyan Digital Face (Eyes & Mouth Waveform)
    const orchEyeMat = new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      emissive: 0x00f0ff,
      emissiveIntensity: 2.8,
    });

    const orchEyeL = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.14, 16, 16), orchEyeMat);
    orchEyeL.position.set(-0.18, 1.52, 0.82);
    orchEyeL.rotation.z = Math.PI / 2;
    orchGroup.add(orchEyeL);

    const orchEyeR = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.14, 16, 16), orchEyeMat);
    orchEyeR.position.set(0.18, 1.52, 0.82);
    orchEyeR.rotation.z = Math.PI / 2;
    orchGroup.add(orchEyeR);

    // Digital Smile Waveform
    const smileGeo = new THREE.TorusGeometry(0.12, 0.02, 16, 32, Math.PI);
    const orchSmile = new THREE.Mesh(smileGeo, orchEyeMat);
    orchSmile.position.set(0, 1.34, 0.83);
    orchSmile.rotation.z = Math.PI;
    orchGroup.add(orchSmile);

    // Side Ear Communicator Pods
    const orchEarL = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.1, 24),
      new THREE.MeshStandardMaterial({ color: 0x00f0ff, metalness: 0.9, roughness: 0.2 })
    );
    orchEarL.rotation.z = Math.PI / 2;
    orchEarL.position.set(-0.76, 1.45, 0);
    orchGroup.add(orchEarL);

    const orchEarR = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.1, 24),
      new THREE.MeshStandardMaterial({ color: 0x00f0ff, metalness: 0.9, roughness: 0.2 })
    );
    orchEarR.rotation.z = Math.PI / 2;
    orchEarR.position.set(0.76, 1.45, 0);
    orchGroup.add(orchEarR);

    // Floating Cyan Levitation Ring Underneath
    const levRingGeo = new THREE.TorusGeometry(0.65, 0.05, 16, 64);
    const levRingMat = new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      emissive: 0x00f0ff,
      emissiveIntensity: 2.5,
    });
    const levRing = new THREE.Mesh(levRingGeo, levRingMat);
    levRing.rotation.x = Math.PI / 2;
    levRing.position.y = 0.58;
    orchGroup.add(levRing);

    // Central Upward Holographic Light Projection Cone
    const holoConeGeo = new THREE.ConeGeometry(0.85, 1.1, 32, 1, true);
    const holoConeMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.15,
      side: THREE.DoubleSide,
    });
    const holoCone = new THREE.Mesh(holoConeGeo, holoConeMat);
    holoCone.position.set(0, 0.55, 0);
    scene.add(holoCone);

    // Central Orchestrator Core Point Light
    const orchLight = new THREE.PointLight(0x00f0ff, 2.8, 5.0);
    orchLight.position.set(0, 1.4, 0);
    orchGroup.add(orchLight);

    scene.add(orchGroup);

    // 11. GLOWING ENERGY CONDUIT LASER BEAMS (Orchestrator to 5 Agents)
    const createLaserConduit = (targetPos: THREE.Vector3, colorHex: number) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.6, 0),
        new THREE.Vector3(targetPos.x * 0.45, 0.48, targetPos.z * 0.45),
        new THREE.Vector3(targetPos.x, 0.42, targetPos.z),
      ]);
      const tubeGeo = new THREE.TubeGeometry(curve, 24, 0.025, 8, false);
      const tubeMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.65,
      });
      const tube = new THREE.Mesh(tubeGeo, tubeMat);
      scene.add(tube);

      // Moving laser pulse sphere along conduit
      const pulseGeo = new THREE.SphereGeometry(0.06, 16, 16);
      const pulseMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const pulse = new THREE.Mesh(pulseGeo, pulseMat);
      scene.add(pulse);

      return { tube, pulse, curve };
    };

    const conduitA1 = createLaserConduit(new THREE.Vector3(-2.3, 0.4, -1.1), 0x00f0ff);
    const conduitA2 = createLaserConduit(new THREE.Vector3(2.3, 0.4, -1.1), 0x10b981);
    const conduitA3 = createLaserConduit(new THREE.Vector3(-2.4, 0.4, 1.3), 0xa855f7);
    const conduitA4 = createLaserConduit(new THREE.Vector3(0.0, 0.4, 2.2), 0xf59e0b);
    const conduitA5 = createLaserConduit(new THREE.Vector3(2.4, 0.4, 1.3), 0xf43f5e);

    // 12. PROJECT 3D WORLD COORDINATES TO SCREEN SPACE FOR HUD TAGS
    const projectToScreen = (pos: THREE.Vector3) => {
      const p = pos.clone().project(camera);
      return {
        x: ((p.x + 1) / 2) * 100,
        y: ((-p.y + 1) / 2) * 100,
      };
    };

    // 13. ANIMATION LOOP
    let animId: number;
    const clock = new THREE.Clock();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      // Controls update
      controls.update();

      // Orchestrator gentle floating hover & levitation ring spin
      orchGroup.position.y = Math.sin(t * 1.8) * 0.09;
      levRing.rotation.z = t * 1.6;

      // Globe rotation
      globeGroup.rotation.y = t * 0.3;

      // Particles drift upward
      const posAttr = particleGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 1; i < particleCount * 3; i += 3) {
        let y = posAttr.getY(i / 3);
        y += 0.005;
        if (y > 4.5) y = 0.2;
        posAttr.setY(i / 3, y);
      }
      posAttr.needsUpdate = true;

      // Subtle breathing on agent robots
      robotA1.group.position.y = 0.45 + Math.sin(t * 2.2) * 0.015;
      robotA2.group.position.y = 0.45 + Math.sin(t * 2.2 + 1) * 0.015;
      robotA3.group.position.y = 0.45 + Math.sin(t * 2.2 + 2) * 0.015;
      robotA4.group.position.y = 0.45 + Math.sin(t * 2.2 + 3) * 0.015;
      robotA5.group.position.y = 0.45 + Math.sin(t * 2.2 + 4) * 0.015;

      // Conduit pulse traveling animation
      const pulseT1 = (t * 0.8) % 1.0;
      const pulseT2 = ((t + 0.2) * 0.8) % 1.0;
      const pulseT3 = ((t + 0.4) * 0.8) % 1.0;
      const pulseT4 = ((t + 0.6) * 0.8) % 1.0;
      const pulseT5 = ((t + 0.8) * 0.8) % 1.0;

      conduitA1.pulse.position.copy(conduitA1.curve.getPointAt(pulseT1));
      conduitA2.pulse.position.copy(conduitA2.curve.getPointAt(pulseT2));
      conduitA3.pulse.position.copy(conduitA3.curve.getPointAt(pulseT3));
      conduitA4.pulse.position.copy(conduitA4.curve.getPointAt(pulseT4));
      conduitA5.pulse.position.copy(conduitA5.curve.getPointAt(pulseT5));

      // Dynamic light intensity pulse for active agents
      pedA1.pointLight.intensity = isA1Attack ? 3.5 + Math.sin(t * 8) * 1.5 : 2.0;
      pedA2.pointLight.intensity = isA2Anomaly ? 3.5 + Math.sin(t * 8) * 1.5 : 2.0;
      pedA5.pointLight.intensity = isBlocked ? 4.0 + Math.sin(t * 10) * 2.0 : 2.0;

      // Update screen coordinates for HUD overlay
      setHudPositions({
        orch: projectToScreen(new THREE.Vector3(0, 2.45 + orchGroup.position.y, 0)),
        a1: projectToScreen(new THREE.Vector3(-2.3, 1.5, -1.1)),
        a2: projectToScreen(new THREE.Vector3(2.3, 1.5, -1.1)),
        a3: projectToScreen(new THREE.Vector3(-2.4, 1.5, 1.3)),
        a4: projectToScreen(new THREE.Vector3(0.0, 1.5, 2.2)),
        a5: projectToScreen(new THREE.Vector3(2.4, 1.5, 1.3)),
      });

      renderer.render(scene, camera);
    };

    animate();

    // 14. RESIZE HANDLER
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      controls.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode) {
        renderer.domElement.parentNode.removeChild(renderer.domElement);
      }
    };
  }, [isA1Attack, isA2Anomaly, isBlocked]);

  return (
    <div className="relative w-full h-[475px] rounded-2xl overflow-hidden select-none shadow-2xl border border-cyan-500/30 bg-[#040814] group">
      {/* Three.js WebGL 3D Canvas Mount Point */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Cyberpunk Vignette & Holographic Scanline Grid */}
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_center,transparent_30%,#040814_90%)]" />

      {/* Top Left Title Bar & Interactive Orbit Badge */}
      <div className="absolute top-3 left-3 z-30 flex items-center gap-2">
        <div className="flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#091124]/90 border border-cyan-500/40 text-[10px] font-mono text-cyan-300 shadow-lg">
          <Activity className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />
          <span>Interactive 3D WebGL Multi-Agent Bridge</span>
        </div>
        <span className="text-[9px] font-mono text-slate-400 bg-slate-900/80 px-2 py-1 rounded border border-slate-700/60 hidden sm:inline-block">
          Left Drag to Orbit • Scroll to Zoom
        </span>
      </div>

      {/* Top Right Camera Preset View Switcher */}
      <div className="absolute top-3 right-3 z-30 flex items-center gap-1 bg-[#091124]/90 border border-cyan-500/40 p-1 rounded-lg shadow-xl font-mono text-[10px]">
        <button
          onClick={() => focusCameraOn('overview')}
          className={`px-2 py-0.5 rounded transition-colors flex items-center gap-1 ${
            activeCameraView === 'overview'
              ? 'bg-cyan-500/30 text-cyan-300 font-bold border border-cyan-400/50'
              : 'text-slate-400 hover:text-slate-200'
          }`}
          title="Master Command Deck View"
        >
          <Camera className="w-3 h-3 text-cyan-400" />
          <span>Overview</span>
        </button>
        <button
          onClick={() => focusCameraOn('orch')}
          className={`px-1.5 py-0.5 rounded transition-colors ${
            activeCameraView === 'orch' ? 'bg-cyan-500/30 text-cyan-300 font-bold' : 'text-slate-400 hover:text-slate-200'
          }`}
          title="Focus Orchestrator Robot"
        >
          Orch
        </button>
        <button
          onClick={() => focusCameraOn('a1')}
          className={`px-1.5 py-0.5 rounded transition-colors ${
            activeCameraView === 'a1' ? 'bg-cyan-500/30 text-cyan-300 font-bold' : 'text-slate-400 hover:text-slate-200'
          }`}
          title="Focus Agent 1 (Threat)"
        >
          A1
        </button>
        <button
          onClick={() => focusCameraOn('a2')}
          className={`px-1.5 py-0.5 rounded transition-colors ${
            activeCameraView === 'a2' ? 'bg-emerald-500/30 text-emerald-300 font-bold' : 'text-slate-400 hover:text-slate-200'
          }`}
          title="Focus Agent 2 (Anomaly)"
        >
          A2
        </button>
        <button
          onClick={() => focusCameraOn('a3')}
          className={`px-1.5 py-0.5 rounded transition-colors ${
            activeCameraView === 'a3' ? 'bg-purple-500/30 text-purple-300 font-bold' : 'text-slate-400 hover:text-slate-200'
          }`}
          title="Focus Agent 3 (Fusion)"
        >
          A3
        </button>
        <button
          onClick={() => focusCameraOn('a4')}
          className={`px-1.5 py-0.5 rounded transition-colors ${
            activeCameraView === 'a4' ? 'bg-amber-500/30 text-amber-300 font-bold' : 'text-slate-400 hover:text-slate-200'
          }`}
          title="Focus Agent 4 (Correlation)"
        >
          A4
        </button>
        <button
          onClick={() => focusCameraOn('a5')}
          className={`px-1.5 py-0.5 rounded transition-colors ${
            activeCameraView === 'a5' ? 'bg-rose-500/30 text-rose-300 font-bold' : 'text-slate-400 hover:text-slate-200'
          }`}
          title="Focus Agent 5 (Defense)"
        >
          A5
        </button>
        <button
          onClick={() => focusCameraOn('overview')}
          className="p-1 rounded text-slate-400 hover:text-white"
          title="Reset Camera"
        >
          <RotateCcw className="w-3 h-3" />
        </button>
      </div>

      {/* =========================================================================
          DYNAMIC 3D PROJECTED SCREEN HUD TELEMETRY BADGES
         ========================================================================= */}
      {/* ORCHESTRATOR HUD */}
      <div
        className="absolute z-20 pointer-events-none -translate-x-1/2 -translate-y-full transition-all duration-75"
        style={{ left: `${hudPositions.orch.x}%`, top: `${hudPositions.orch.y}%` }}
      >
        <div className="px-3.5 py-1.5 rounded-xl bg-[#081226]/85 border border-cyan-400/60 backdrop-blur-md shadow-2xl text-center glow-cyan min-w-[190px]">
          <div className="text-xs font-black tracking-widest text-cyan-300 font-mono flex items-center justify-center gap-1.5">
            <Zap className="w-3.5 h-3.5 text-cyan-400 fill-cyan-400" />
            ORCHESTRATOR
          </div>
          <div className="text-[10px] text-slate-300 font-sans mt-0.5 leading-tight">
            Coordinating Decisions • Multi-Agent Causal Replay
          </div>
        </div>
      </div>

      {/* A1 THREAT DETECTION HUD */}
      <div
        className="absolute z-20 pointer-events-none -translate-x-1/2 -translate-y-full transition-all duration-75"
        style={{ left: `${hudPositions.a1.x}%`, top: `${hudPositions.a1.y}%` }}
      >
        <div
          className={`px-2.5 py-1 rounded-xl bg-[#06142a]/85 border backdrop-blur-md shadow-xl text-left min-w-[130px] transition-all ${
            isA1Attack ? 'border-cyan-400 glow-cyan ring-1 ring-cyan-400/60' : 'border-cyan-500/40'
          }`}
        >
          <div className="flex items-center gap-1 text-[10px] font-bold text-cyan-300 font-mono">
            <span className="w-4 h-4 rounded-full bg-cyan-500/20 border border-cyan-400 flex items-center justify-center text-[8px] font-bold text-cyan-300">
              A1
            </span>
            <span>Threat Detection</span>
          </div>
          <div className="text-[8px] text-slate-400 pl-0.5 mt-0.5">5-Class Prediction</div>
          <div className="mt-0.5 flex items-center justify-between text-[11px] font-mono font-black text-cyan-300">
            <span>{a1Label}</span>
            <div className="flex items-end gap-0.5 h-2.5">
              <span className="w-0.5 h-1 bg-cyan-400 animate-pulse" />
              <span className="w-0.5 h-2.5 bg-cyan-400 animate-pulse" style={{ animationDelay: '150ms' }} />
              <span className="w-0.5 h-1.5 bg-cyan-400 animate-pulse" style={{ animationDelay: '300ms' }} />
            </div>
          </div>
        </div>
      </div>

      {/* A2 ANOMALY DETECTION HUD */}
      <div
        className="absolute z-20 pointer-events-none -translate-x-1/2 -translate-y-full transition-all duration-75"
        style={{ left: `${hudPositions.a2.x}%`, top: `${hudPositions.a2.y}%` }}
      >
        <div
          className={`px-2.5 py-1 rounded-xl bg-[#06201a]/85 border backdrop-blur-md shadow-xl text-left min-w-[130px] transition-all ${
            isA2Anomaly ? 'border-emerald-400 glow-emerald ring-1 ring-emerald-400/60' : 'border-emerald-500/40'
          }`}
        >
          <div className="flex items-center gap-1 text-[10px] font-bold text-emerald-300 font-mono">
            <span className="w-4 h-4 rounded-full bg-emerald-500/20 border border-emerald-400 flex items-center justify-center text-[8px] font-bold text-emerald-300">
              A2
            </span>
            <span>Anomaly Score</span>
          </div>
          <div className="text-[8px] text-slate-400 pl-0.5 mt-0.5">Unsupervised Z-Score</div>
          <div className="mt-0.5 flex items-center justify-between text-[11px] font-mono font-black text-emerald-300">
            <span>{a2Label}</span>
            <span className="text-[9px] px-1 py-0.2 rounded bg-emerald-950 text-emerald-300 border border-emerald-500/30">
              {a2 && a2.anomaly_score >= 0.65 ? 'FLAGGED' : 'NORMAL'}
            </span>
          </div>
        </div>
      </div>

      {/* A3 EVIDENCE FUSION HUD */}
      <div
        className="absolute z-20 pointer-events-none -translate-x-1/2 -translate-y-full transition-all duration-75"
        style={{ left: `${hudPositions.a3.x}%`, top: `${hudPositions.a3.y}%` }}
      >
        <div className="px-2.5 py-1 rounded-xl bg-[#180d28]/85 border border-purple-500/40 backdrop-blur-md shadow-xl text-left min-w-[130px]">
          <div className="flex items-center gap-1 text-[10px] font-bold text-purple-300 font-mono">
            <span className="w-4 h-4 rounded-full bg-purple-500/20 border border-purple-400 flex items-center justify-center text-[8px] font-bold text-purple-300">
              A3
            </span>
            <span>Evidence Fusion</span>
          </div>
          <div className="text-[8px] text-slate-400 pl-0.5 mt-0.5">Arbitration Engine</div>
          <div className="mt-0.5 text-[11px] font-mono font-black text-purple-300 truncate max-w-[140px]">
            {a3Label}
          </div>
        </div>
      </div>

      {/* A4 TEMPORAL CORRELATION HUD */}
      <div
        className="absolute z-20 pointer-events-none -translate-x-1/2 -translate-y-full transition-all duration-75"
        style={{ left: `${hudPositions.a4.x}%`, top: `${hudPositions.a4.y}%` }}
      >
        <div className="px-2.5 py-1 rounded-xl bg-[#241708]/85 border border-amber-500/40 backdrop-blur-md shadow-xl text-left min-w-[130px]">
          <div className="flex items-center gap-1 text-[10px] font-bold text-amber-300 font-mono">
            <span className="w-4 h-4 rounded-full bg-amber-500/20 border border-amber-400 flex items-center justify-center text-[8px] font-bold text-amber-300">
              A4
            </span>
            <span>Temporal Correlation</span>
          </div>
          <div className="text-[8px] text-slate-400 pl-0.5 mt-0.5">Sliding Endpoint Window</div>
          <div className="mt-0.5 flex items-center justify-between text-[11px] font-mono font-black text-amber-300">
            <span>{a4Label}</span>
            <Radio className="w-3 h-3 text-amber-400 animate-pulse" />
          </div>
        </div>
      </div>

      {/* A5 ADAPTIVE DEFENSE HUD */}
      <div
        className="absolute z-20 pointer-events-none -translate-x-1/2 -translate-y-full transition-all duration-75"
        style={{ left: `${hudPositions.a5.x}%`, top: `${hudPositions.a5.y}%` }}
      >
        <div
          className={`px-2.5 py-1 rounded-xl bg-[#280a14]/85 border backdrop-blur-md shadow-xl text-left min-w-[130px] transition-all ${
            isBlocked ? 'border-rose-400 glow-rose ring-1 ring-rose-400/60' : 'border-rose-500/40'
          }`}
        >
          <div className="flex items-center gap-1 text-[10px] font-bold text-rose-300 font-mono">
            <span className="w-4 h-4 rounded-full bg-rose-500/20 border border-rose-400 flex items-center justify-center text-[8px] font-bold text-rose-300">
              A5
            </span>
            <span>Adaptive Defense</span>
          </div>
          <div className="text-[8px] text-slate-400 pl-0.5 mt-0.5">Dynamic Firewall Rule</div>
          <div className="mt-0.5 flex items-center justify-between text-[11px] font-mono font-black text-rose-300">
            <span className="truncate max-w-[110px]">{a5Label}</span>
            <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
          </div>
        </div>
      </div>
    </div>
  );
};
