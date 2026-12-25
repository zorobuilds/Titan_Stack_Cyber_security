import React from 'react';
import { Network } from 'lucide-react';
import type { ReplayFlowItem } from '../types';
import { isThreat } from '../lib/format';

interface ThreatGraphProps {
  currentFlow: ReplayFlowItem | null;
  /** Flows scanned so far, never future ones */
  records: ReplayFlowItem[];
}

type NodeState = 'benign' | 'suspicious' | 'blocked';
const COLORS: Record<NodeState, string> = { benign: '#34d399', suspicious: '#fbbf24', blocked: '#f43f5e' };
const RANK: Record<NodeState, number> = { benign: 0, suspicious: 1, blocked: 2 };
const MAX_SOURCES = 6;

export const ThreatIntelligenceGraph: React.FC<ThreatGraphProps> = ({ currentFlow, records }) => {
  const target = currentFlow?.destination_ip;

  // Sources seen talking to the current target, most recent first, coloured by the worst state seen
  const sources = new Map<string, { state: NodeState; flows: number }>();
  for (let i = records.length - 1; i >= 0; i--) {
    const r = records[i];
    if (r.destination_ip !== target) continue;
    const state: NodeState = r.action === 'BLOCK' ? 'blocked' : isThreat(r) ? 'suspicious' : 'benign';
    const seen = sources.get(r.source_ip);
    if (!seen) sources.set(r.source_ip, { state, flows: 1 });
    else {
      seen.flows += 1;
      if (RANK[state] > RANK[seen.state]) seen.state = state;
    }
  }
  const shown = [...sources.entries()].slice(0, MAX_SOURCES);
  const hidden = sources.size - shown.length;
  const nodes = shown.map(([ip, info], i) => {
    // Alternate left and right of the target so labels never collide with it
    const side = i % 2 === 0 ? -1 : 1;
    const perSide = Math.ceil((shown.length - (side === 1 ? 1 : 0)) / 2);
    const row = Math.floor(i / 2);
    return { ip, ...info, x: 180 + side * 112, y: ((row + 0.5) * 132) / Math.max(1, perSide) + 2, side };
  });

  return (
    <div className="rounded-xl cyber-panel p-3 shadow-lg border border-cyan-500/20 flex flex-col h-[184px] font-mono min-w-0">
      <div className="flex items-center justify-between gap-2 border-b border-cyan-500/10 pb-1.5 whitespace-nowrap">
        <div className="flex items-center gap-2 min-w-0">
          <Network className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
          <span className="text-[11px] font-bold text-white uppercase tracking-wider truncate">Threat Graph</span>
        </div>
        <span className="text-[10px] text-slate-400">
          {sources.size} source{sources.size === 1 ? '' : 's'} → target
        </span>
      </div>

      <svg className="flex-1 min-h-0 w-full" viewBox="0 0 360 140" role="img" aria-label={`Sources seen contacting ${target ?? 'no target'}`}>
        {nodes.map((n) => {
          const isCurrent = n.ip === currentFlow?.source_ip;
          return (
            <line
              key={n.ip}
              x1={n.x}
              y1={n.y}
              x2={180}
              y2={62}
              stroke={COLORS[n.state]}
              strokeWidth={isCurrent ? 2.2 : 1}
              strokeDasharray={isCurrent ? '5 3' : undefined}
              opacity={isCurrent ? 1 : 0.45}
            />
          );
        })}
        {nodes.map((n) => (
          <g key={n.ip}>
            <title>{`${n.ip}: ${n.flows} flow${n.flows === 1 ? '' : 's'}, ${n.state}`}</title>
            <circle cx={n.x} cy={n.y} r={6} fill={COLORS[n.state]} stroke="#e2e8f0" strokeWidth={n.ip === currentFlow?.source_ip ? 2 : 0.8} />
            <text x={n.x + n.side * 11} y={n.y + 0.5} textAnchor={n.side < 0 ? 'end' : 'start'} fill="#e2e8f0" fontSize="8">
              {n.ip}
            </text>
            <text x={n.x + n.side * 11} y={n.y + 9.5} textAnchor={n.side < 0 ? 'end' : 'start'} fill="#94a3b8" fontSize="7">
              {n.flows} flow{n.flows === 1 ? '' : 's'}
            </text>
          </g>
        ))}
        {target && (
          <g>
            <circle cx={180} cy={62} r={15} fill="none" stroke="#38bdf8" strokeWidth="1" strokeDasharray="4 4" opacity="0.7" />
            <circle cx={180} cy={62} r={9} fill="#0ea5e9" stroke="#e2e8f0" strokeWidth="1.5" />
            <text x={180} y={89} textAnchor="middle" fill="#e2e8f0" fontSize="8.5" fontWeight="bold">
              {target}
            </text>
          </g>
        )}
        {hidden > 0 && (
          <text x={180} y={136} textAnchor="middle" fill="#94a3b8" fontSize="7.5">
            +{hidden} earlier source{hidden === 1 ? '' : 's'}
          </text>
        )}
      </svg>

      <div className="flex items-center justify-between text-[10px] text-slate-300 pt-1.5 border-t border-cyan-500/10 whitespace-nowrap">
        {(['benign', 'suspicious', 'blocked'] as const).map((s) => (
          <span key={s} className="flex items-center gap-1 capitalize">
            <span className="w-2 h-2 rounded-full" style={{ background: COLORS[s] }} />
            {s}
          </span>
        ))}
        <span className="flex items-center gap-1">
          <span className="w-4 border-t-2 border-dashed border-slate-300" />
          Current flow
        </span>
      </div>
    </div>
  );
};
