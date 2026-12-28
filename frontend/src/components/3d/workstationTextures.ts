import * as THREE from 'three';
import type { AgentDisplayState } from './agentStates';

const CANVAS_W = 512;
const CANVAS_H = 320;

export function getStatusAccent(state: AgentDisplayState): string {
  if (state.status === 'standby') return '#334155';
  if (state.status === 'skipped') return '#475569';
  // Keep every agent's own signature colour! Alerts add a separate red beacon/border instead of erasing identity.
  return state.color;
}

export function getAlertRingColor(state: AgentDisplayState): string | null {
  if (state.status !== 'alert') return null;
  return state.isProtected ? '#f59e0b' : '#dc2626';
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

function drawStatusGlyph(
  ctx: CanvasRenderingContext2D,
  icon: AgentDisplayState['icon'],
  cx: number,
  cy: number,
  r: number,
  color: string,
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (icon) {
    case 'off': {
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.72, -Math.PI * 0.3, Math.PI * 1.3);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.85);
      ctx.lineTo(cx, cy - r * 0.15);
      ctx.stroke();
      break;
    }
    case 'idle': {
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.55, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'work': {
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.68, -Math.PI * 0.5, Math.PI * 0.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.25, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'ok': {
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.6, cy + r * 0.05);
      ctx.lineTo(cx - r * 0.15, cy + r * 0.5);
      ctx.lineTo(cx + r * 0.65, cy - r * 0.45);
      ctx.stroke();
      break;
    }
    case 'alert': {
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.78);
      ctx.lineTo(cx + r * 0.78, cy + r * 0.64);
      ctx.lineTo(cx - r * 0.78, cy + r * 0.64);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.28);
      ctx.lineTo(cx, cy + r * 0.18);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy + r * 0.44, 2.6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'protected': {
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.78);
      ctx.lineTo(cx + r * 0.68, cy - r * 0.42);
      ctx.lineTo(cx + r * 0.58, cy + r * 0.25);
      ctx.lineTo(cx, cy + r * 0.78);
      ctx.lineTo(cx - r * 0.58, cy + r * 0.25);
      ctx.lineTo(cx - r * 0.68, cy - r * 0.42);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.28, cy + r * 0.02);
      ctx.lineTo(cx - r * 0.05, cy + r * 0.28);
      ctx.lineTo(cx + r * 0.34, cy - r * 0.22);
      ctx.stroke();
      break;
    }
    case 'skip': {
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.68, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.46, cy + r * 0.46);
      ctx.lineTo(cx + r * 0.46, cy - r * 0.46);
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

export function drawMonitorScreen(
  canvas: HTMLCanvasElement,
  state: AgentDisplayState,
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const accent = getStatusAccent(state);
  const isDark = state.status === 'standby';

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  if (isDark) {
    bg.addColorStop(0, '#070b14');
    bg.addColorStop(1, '#04070e');
  } else if (state.status === 'alert' && !state.isProtected) {
    bg.addColorStop(0, '#2a0914');
    bg.addColorStop(1, '#12050b');
  } else if (state.isProtected) {
    bg.addColorStop(0, '#241706');
    bg.addColorStop(1, '#100b04');
  } else if (state.status === 'skipped') {
    bg.addColorStop(0, '#101827');
    bg.addColorStop(1, '#080d17');
  } else {
    bg.addColorStop(0, '#0a162a');
    bg.addColorStop(1, '#050c18');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Subtle scanlines
  ctx.fillStyle = 'rgba(255,255,255,0.025)';
  for (let y = 0; y < CANVAS_H; y += 6) {
    ctx.fillRect(0, y, CANVAS_W, 1);
  }

  // Outer bezel glow border
  ctx.strokeStyle = isDark ? 'rgba(71,85,105,0.35)' : `${accent}bb`;
  ctx.lineWidth = 6;
  drawRoundedRect(ctx, 10, 10, CANVAS_W - 20, CANVAS_H - 20, 18);
  ctx.stroke();

  // Header strip: Agent ID + Role + Status Icon
  ctx.fillStyle = isDark ? 'rgba(15,23,42,0.5)' : 'rgba(2,6,23,0.45)';
  drawRoundedRect(ctx, 22, 22, CANVAS_W - 44, 62, 12);
  ctx.fill();

  // Agent ID badge
  ctx.fillStyle = isDark ? '#1e293b' : accent;
  drawRoundedRect(ctx, 32, 32, 74, 42, 9);
  ctx.fill();
  ctx.fillStyle = isDark ? '#64748b' : '#020617';
  ctx.font = '900 28px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(state.id, 69, 54);

  // Role text
  ctx.fillStyle = isDark ? '#64748b' : '#cbd5e1';
  ctx.font = '700 22px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(truncateText(ctx, state.role, 260), 120, 54);

  // Status glyph
  drawStatusGlyph(ctx, state.icon, CANVAS_W - 58, 53, 18, isDark ? '#64748b' : accent);

  // Main metric / line1 (large & short — auto-fit font size so strings never awkwardly truncate)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const mainColor = isDark
    ? '#64748b'
    : state.status === 'alert'
      ? state.isProtected
        ? '#fde68a'
        : '#fecdd3'
      : state.status === 'skipped'
        ? '#cbd5e1'
        : '#f8fafc';

  ctx.fillStyle = mainColor;
  const maxMainW = CANVAS_W - 56;
  let mainFontPx = 50;
  ctx.font = `800 ${mainFontPx}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
  while (mainFontPx > 28 && ctx.measureText(state.line1).width > maxMainW) {
    mainFontPx -= 2;
    ctx.font = `800 ${mainFontPx}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
  }
  ctx.fillText(truncateText(ctx, state.line1, maxMainW), CANVAS_W / 2, 166);

  // Secondary detail / line2
  ctx.fillStyle = isDark ? '#475569' : state.status === 'skipped' ? '#94a3b8' : '#cbd5e1';
  ctx.font = '600 28px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.fillText(truncateText(ctx, state.line2, CANVAS_W - 64), CANVAS_W / 2, 232);

  // Bottom status bar pill
  const barY = 278;
  ctx.fillStyle = isDark ? 'rgba(51,65,85,0.28)' : `${accent}26`;
  drawRoundedRect(ctx, 26, barY, CANVAS_W - 52, 18, 9);
  ctx.fill();

  const statusLabel = state.isProtected
    ? 'PROTECTED'
    : state.status.toUpperCase();

  const fillRatio =
    state.status === 'standby'
      ? 0.08
      : state.status === 'idle'
        ? 0.25
        : state.status === 'skipped'
          ? 0.18
          : state.status === 'working'
            ? 0.68
            : 1.0;

  ctx.fillStyle = isDark ? '#334155' : accent;
  drawRoundedRect(ctx, 26, barY, (CANVAS_W - 52) * fillRatio, 18, 9);
  ctx.fill();

  ctx.fillStyle = isDark ? '#64748b' : '#020617';
  ctx.font = '800 13px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  if (fillRatio >= 0.25) {
    ctx.fillText(statusLabel, 26 + ((CANVAS_W - 52) * fillRatio) / 2, barY + 9.5);
  }
}

export function createMonitorTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return { canvas, texture };
}

export function createSoftShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 62);
    g.addColorStop(0, 'rgba(2,6,23,0.62)');
    g.addColorStop(0.55, 'rgba(2,6,23,0.28)');
    g.addColorStop(1, 'rgba(2,6,23,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

export function createGlowDiscTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0, 'rgba(255,255,255,0.68)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.28)');
    g.addColorStop(0.7, 'rgba(255,255,255,0.08)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  return new THREE.CanvasTexture(canvas);
}

export function createFloorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(256, 256, 12, 256, 256, 256);
    g.addColorStop(0, '#122645');
    g.addColorStop(0.32, '#0a1830');
    g.addColorStop(0.68, '#060f1f');
    g.addColorStop(1, '#030812');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);
    // Subtle precision radial & polar deck etching
    ctx.strokeStyle = 'rgba(56,189,248,0.09)';
    ctx.lineWidth = 1.2;
    [52, 98, 148, 198, 240].forEach((r) => {
      ctx.beginPath();
      ctx.arc(256, 256, r, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.strokeStyle = 'rgba(148,163,184,0.05)';
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8;
      ctx.beginPath();
      ctx.moveTo(256 + Math.cos(a) * 48, 256 + Math.sin(a) * 48);
      ctx.lineTo(256 + Math.cos(a) * 246, 256 + Math.sin(a) * 246);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const BADGE_ROLE: Record<string, string> = {
  A1: 'Threat',
  A2: 'Anomaly',
  A3: 'Fusion',
  A4: 'Correlation',
  A5: 'Defense',
  A6: 'Drift',
  A7: 'Guard',
  A8: 'Copilot',
};

export function createLabelBadgeTexture(id: string, role: string, color: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 136;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = 'rgba(3, 8, 18, 0.96)';
    drawRoundedRect(ctx, 6, 6, canvas.width - 12, canvas.height - 12, 30);
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = color;
    drawRoundedRect(ctx, 6, 6, canvas.width - 12, canvas.height - 12, 30);
    ctx.stroke();

    ctx.fillStyle = color;
    drawRoundedRect(ctx, 20, 20, 128, 96, 18);
    ctx.fill();
    ctx.fillStyle = '#020617';
    ctx.font = '900 66px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(id, 84, 70);

    const shortLabel = BADGE_ROLE[id] ?? role;
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 54px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(truncateText(ctx, shortLabel, 326), 170, 70);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
