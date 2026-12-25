import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';

interface BadgeSpriteProps {
  label: string;
  color: string;
  position: [number, number, number];
}

/** Agent ID badge drawn inside the scene, so it can never cover the DOM controls around the canvas. */
export const BadgeSprite: React.FC<BadgeSpriteProps> = ({ label, color, position }) => {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.beginPath();
    ctx.arc(64, 64, 56, 0, Math.PI * 2);
    ctx.fillStyle = '#050d1cee';
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.fillStyle = '#dbeafe';
    ctx.font = '700 54px ui-monospace, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 64, 68);
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [label, color]);

  useEffect(() => () => texture.dispose(), [texture]);

  return (
    <sprite position={position} scale={[0.34, 0.34, 1]}>
      <spriteMaterial map={texture} transparent depthTest={false} toneMapped={false} />
    </sprite>
  );
};
