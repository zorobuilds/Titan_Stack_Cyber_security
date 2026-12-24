import React, { useState } from 'react';
import { Network } from 'lucide-react';
import type { ReplayFlowItem } from '../types';

interface ThreatGraphProps {
  currentFlow: ReplayFlowItem | null;
}

export const ThreatIntelligenceGraph: React.FC<ThreatGraphProps> = ({ currentFlow: _currentFlow }) => {
  const [is3D, setIs3D] = useState(false);

  // Dynamic topology nodes
  const nodes = [
    { id: 'victim', label: '192.168.1.10', x: 180, y: 90, color: '#f43f5e', type: 'target' },
    { id: 'n1', label: '172.16.0.1', x: 70, y: 50, color: '#f43f5e', type: 'blocked' },
    { id: 'n2', label: '10.0.0.8', x: 280, y: 40, color: '#10b981', type: 'benign' },
    { id: 'n3', label: '192.168.2.5', x: 290, y: 130, color: '#38bdf8', type: 'correlated' },
    { id: 'n4', label: '122.0.0.5', x: 60, y: 130, color: '#06b6d4', type: 'correlated' },
    { id: 'n5', label: '8.8.0.6', x: 130, y: 155, color: '#06b6d4', type: 'correlated' },
    { id: 'n6', label: '10.0.0.5', x: 230, y: 160, color: '#10b981', type: 'benign' },
  ];

  const links = [
    { from: 'n1', to: 'victim', active: true, color: '#f43f5e' },
    { from: 'n2', to: 'victim', active: false, color: '#10b981' },
    { from: 'n3', to: 'victim', active: true, color: '#38bdf8' },
    { from: 'n4', to: 'victim', active: false, color: '#06b6d4' },
    { from: 'n5', to: 'victim', active: false, color: '#06b6d4' },
    { from: 'n6', to: 'victim', active: false, color: '#10b981' },
  ];

  return (
    <div className="rounded-xl cyber-panel p-3.5 shadow-lg border border-cyan-500/20 flex flex-col justify-between h-[210px]">
      {/* Header */}
      <div className="flex items-center justify-between mb-1.5 border-b border-cyan-500/10 pb-1.5">
        <div className="flex items-center gap-2">
          <Network className="w-4 h-4 text-cyan-400" />
          <span className="text-xs font-bold text-white uppercase tracking-wider font-mono">
            Threat Intelligence Graph
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[10px] font-mono text-slate-400">3D View</span>
          <button
            onClick={() => setIs3D(!is3D)}
            className={`w-9 h-4 rounded-full transition-colors relative ${
              is3D ? 'bg-cyan-500' : 'bg-slate-700'
            }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 w-3 h-3 rounded-full bg-white transition-transform ${
                is3D ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Topology Canvas */}
      <div className={`relative h-36 w-full flex items-center justify-center transition-transform duration-500 ${is3D ? '[transform:perspective(600px)_rotateX(25deg)]' : ''}`}>
        <svg className="w-full h-full" viewBox="0 0 360 180">
          {/* Links */}
          {links.map((link, idx) => {
            const fNode = nodes.find((n) => n.id === link.from)!;
            const tNode = nodes.find((n) => n.id === link.to)!;
            return (
              <line
                key={idx}
                x1={fNode.x}
                y1={fNode.y}
                x2={tNode.x}
                y2={tNode.y}
                stroke={link.color}
                strokeWidth={link.active ? 2 : 1}
                strokeDasharray={link.active ? '4 2' : 'none'}
                opacity={link.active ? 0.9 : 0.35}
              />
            );
          })}

          {/* Central Target Glowing Pulse Ring */}
          <circle cx="180" cy="90" r="18" fill="none" stroke="#f43f5e" strokeWidth="1" strokeDasharray="4 4" opacity="0.6" className="animate-spin" style={{ animationDuration: '8s' }} />

          {/* Nodes */}
          {nodes.map((node) => (
            <g key={node.id} className="cursor-pointer">
              <circle
                cx={node.x}
                cy={node.y}
                r={node.type === 'target' ? 10 : 6}
                fill={node.color}
                stroke="#ffffff"
                strokeWidth="1.5"
                opacity="0.9"
              />
              <text
                x={node.x}
                y={node.y + 14}
                textAnchor="middle"
                fill="#cbd5e1"
                fontSize="8px"
                fontFamily="monospace"
              >
                {node.label}
              </text>
            </g>
          ))}
        </svg>
      </div>

      {/* Legend */}
      <div className="flex items-center justify-between text-[9px] font-mono text-slate-400 pt-1 border-t border-cyan-500/10">
        <div className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-emerald-400" />
          <span>Benign</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-amber-400" />
          <span>Suspicious</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-rose-500" />
          <span>Blocked</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-cyan-400" />
          <span>Active Policy</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-blue-500" />
          <span>Correlated</span>
        </div>
      </div>
    </div>
  );
};
