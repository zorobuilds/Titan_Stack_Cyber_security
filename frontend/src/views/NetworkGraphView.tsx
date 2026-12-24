import React, { useMemo, useState } from 'react';
import type { ReplayFlowItem } from '../types';
import { Network, Box } from 'lucide-react';

interface NetworkGraphViewProps {
  currentFlow: ReplayFlowItem | null;
  records: ReplayFlowItem[];
}

interface GraphNode {
  id: string;
  label: string;
  x: number;
  y: number;
  color: string;
  type: 'target' | 'blocked' | 'correlated' | 'benign';
  totalFlows: number;
  blockedFlows: number;
  policies: string[];
  desc: string;
}

export const NetworkGraphView: React.FC<NetworkGraphViewProps> = ({ currentFlow, records }) => {
  const [is3D, setIs3D] = useState(true);
  const [selectedNode, setSelectedNode] = useState<string | null>(null);

  const { nodes, links } = useMemo(() => {
    if (records.length === 0) {
      return { nodes: [] as GraphNode[], links: [] as Array<{ from: string; to: string; active: boolean; color: string }> };
    }

    const ipStats = new Map<
      string,
      { flows: number; blocked: number; attacks: number; correlated: boolean; isTarget: boolean; policies: Set<string> }
    >();
    const edgeMap = new Map<string, { from: string; to: string; active: boolean; color: string }>();

    const touch = (ip: string) => {
      let entry = ipStats.get(ip);
      if (!entry) {
        entry = { flows: 0, blocked: 0, attacks: 0, correlated: false, isTarget: false, policies: new Set() };
        ipStats.set(ip, entry);
      }
      return entry;
    };

    for (const r of records) {
      const src = touch(r.source_ip);
      const dst = touch(r.destination_ip);
      src.flows += 1;
      dst.flows += 1;
      dst.isTarget = true;

      if (r.action === 'BLOCK') {
        src.blocked += 1;
        if (r.applied_policy_id) src.policies.add(r.applied_policy_id);
      }
      if (r.agent3 && r.agent3.final_class !== 'BENIGN') {
        src.attacks += 1;
      }
      if (r.agent4?.group_id) {
        src.correlated = true;
      }
      if (r.agent5?.policy?.policy_id) {
        src.policies.add(r.agent5.policy.policy_id);
      }

      const key = `${r.source_ip}->${r.destination_ip}`;
      const isCurEdge =
        currentFlow?.source_ip === r.source_ip && currentFlow?.destination_ip === r.destination_ip;
      const isDanger = r.action === 'BLOCK' || (r.agent3?.final_class !== 'BENIGN');
      const existing = edgeMap.get(key);
      edgeMap.set(key, {
        from: r.source_ip,
        to: r.destination_ip,
        active: isCurEdge || Boolean(existing?.active) || isDanger,
        color: r.action === 'BLOCK' ? '#f43f5e' : isDanger ? '#38bdf8' : '#10b981',
      });
    }

    // Cap rendered nodes to top 14 busiest endpoints so SVG remains readable
    const rankedIps = Array.from(ipStats.entries())
      .sort((a, b) => (b[1].blocked + b[1].attacks) - (a[1].blocked + a[1].attacks) || b[1].flows - a[1].flows)
      .slice(0, 14);

    const centerIp = currentFlow?.destination_ip || rankedIps.find(([, s]) => s.isTarget)?.[0] || rankedIps[0][0];
    const outerIps = rankedIps.filter(([ip]) => ip !== centerIp);

    const computedNodes: GraphNode[] = rankedIps.map(([ip, s]) => {
      let x = 420;
      let y = 220;
      if (ip !== centerIp) {
        const idx = outerIps.findIndex(([oIp]) => oIp === ip);
        const angle = (2 * Math.PI * idx) / Math.max(outerIps.length, 1);
        const radiusX = idx % 2 === 0 ? 250 : 175;
        const radiusY = idx % 2 === 0 ? 155 : 115;
        x = Math.round(420 + radiusX * Math.cos(angle));
        y = Math.round(220 + radiusY * Math.sin(angle));
      }

      const type: GraphNode['type'] =
        ip === centerIp
          ? 'target'
          : s.blocked > 0
          ? 'blocked'
          : s.correlated || s.attacks > 0
          ? 'correlated'
          : 'benign';

      const color =
        type === 'blocked'
          ? '#f43f5e'
          : type === 'target'
          ? '#f59e0b'
          : type === 'correlated'
          ? '#38bdf8'
          : '#10b981';

      const desc =
        type === 'target'
          ? `Destination Endpoint (${s.flows} flows)`
          : type === 'blocked'
          ? `Blocked Source (${s.blocked} blocked / ${s.flows} total)`
          : type === 'correlated'
          ? `Correlated Source (${s.attacks} flagged / ${s.flows} total)`
          : `Benign Endpoint (${s.flows} flows)`;

      return {
        id: ip,
        label: ip,
        x,
        y,
        color,
        type,
        totalFlows: s.flows,
        blockedFlows: s.blocked,
        policies: Array.from(s.policies),
        desc,
      };
    });

    const nodeSet = new Set(computedNodes.map((n) => n.id));
    const computedLinks = Array.from(edgeMap.values()).filter(
      (l) => nodeSet.has(l.from) && nodeSet.has(l.to),
    );

    return { nodes: computedNodes, links: computedLinks };
  }, [records, currentFlow]);

  const activeNodeData =
    nodes.find((n) => n.label === selectedNode) ||
    nodes.find((n) => n.label === currentFlow?.source_ip) ||
    nodes[0] ||
    null;

  return (
    <div className="space-y-4 font-mono">
      {/* Top Bar */}
      <div className="p-4 rounded-xl cyber-panel border border-cyan-500/20 flex items-center justify-between shadow-lg">
        <div>
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Network className="w-4 h-4 text-cyan-400" />
            Threat Intelligence Topology Graph
          </h2>
          <p className="text-xs text-slate-400 font-sans mt-0.5">
            Live record-derived endpoint graph across {records.length} scanned flows ({nodes.length} active IPs)
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-400">Perspective:</span>
          <button
            onClick={() => setIs3D(!is3D)}
            className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
              is3D
                ? 'bg-cyan-500/30 border-cyan-400 text-cyan-300 glow-cyan'
                : 'bg-slate-800 border-slate-700 text-slate-400'
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            <span>{is3D ? '3D View Enabled' : '2D Plane View'}</span>
          </button>
        </div>
      </div>

      {/* Main Canvas & Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-9 p-4 rounded-xl cyber-panel border border-cyan-500/20 shadow-lg h-[520px] flex flex-col justify-between overflow-hidden">
          <div className={`relative flex-1 flex items-center justify-center transition-transform duration-700 ${
            is3D ? '[transform:perspective(800px)_rotateX(20deg)_scale(1.05)]' : ''
          }`}>
            <svg className="w-full h-full max-h-[440px]" viewBox="0 0 840 440">
              {/* Outer Grid Lines */}
              <circle cx="420" cy="220" r="160" fill="none" stroke="#0ea5e9" strokeWidth="1" strokeDasharray="4 6" opacity="0.3" />
              <circle cx="420" cy="220" r="260" fill="none" stroke="#06b6d4" strokeWidth="1" strokeDasharray="8 8" opacity="0.15" />

              {/* Links */}
              {links.map((link, idx) => {
                const fNode = nodes.find((n) => n.id === link.from);
                const tNode = nodes.find((n) => n.id === link.to);
                if (!fNode || !tNode) return null;
                return (
                  <line
                    key={idx}
                    x1={fNode.x}
                    y1={fNode.y}
                    x2={tNode.x}
                    y2={tNode.y}
                    stroke={link.color}
                    strokeWidth={link.active ? 2.5 : 1.2}
                    strokeDasharray={link.active ? '6 4' : 'none'}
                    opacity={link.active ? 0.9 : 0.35}
                  />
                );
              })}

              {/* Target Pulse */}
              <circle cx="420" cy="220" r="30" fill="none" stroke="#f59e0b" strokeWidth="2" strokeDasharray="6 6" opacity="0.7" className="animate-spin" style={{ animationDuration: '10s' }} />

              {/* Nodes */}
              {nodes.map((node) => {
                const isSelected = activeNodeData?.label === node.label;
                return (
                  <g
                    key={node.id}
                    onClick={() => setSelectedNode(node.label)}
                    className="cursor-pointer transition-transform hover:scale-110"
                  >
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={node.type === 'target' ? 18 : 12}
                      fill={node.color}
                      stroke={isSelected ? '#ffffff' : '#38bdf8'}
                      strokeWidth={isSelected ? 3 : 1.5}
                      opacity={0.95}
                    />
                    <text
                      x={node.x}
                      y={node.y + 24}
                      textAnchor="middle"
                      fill="#e2e8f0"
                      fontSize="11px"
                      fontWeight="bold"
                      fontFamily="monospace"
                    >
                      {node.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Legend */}
          <div className="flex items-center justify-between text-xs pt-3 border-t border-cyan-500/20 text-slate-400">
            <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emerald-400" /><span>Benign</span></div>
            <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-amber-400" /><span>Primary Target</span></div>
            <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-rose-500" /><span>Blocked Source</span></div>
            <div className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-sky-400" /><span>Correlated Endpoint</span></div>
          </div>
        </div>

        {/* Node Inspector (3 cols) */}
        <div className="lg:col-span-3 p-4 rounded-xl cyber-panel border border-cyan-500/20 shadow-lg h-[520px] flex flex-col justify-between">
          <div>
            <div className="text-xs font-bold text-white uppercase tracking-wider mb-3 pb-2 border-b border-cyan-500/20">
              Endpoint Intelligence
            </div>

            {activeNodeData ? (
              <div className="space-y-3 text-xs">
                <div className="p-3 rounded-lg bg-[#091124] border border-cyan-500/20">
                  <span className="text-slate-400 text-[10px] uppercase">Selected IP:</span>
                  <div className="text-base font-bold text-cyan-300 mt-0.5">{activeNodeData.label}</div>
                </div>

                <div className="p-3 rounded-lg bg-[#091124] border border-cyan-500/20">
                  <span className="text-slate-400 text-[10px] uppercase">Node Role:</span>
                  <div className="text-slate-200 mt-0.5">{activeNodeData.desc}</div>
                </div>

                <div className="p-3 rounded-lg bg-[#091124] border border-cyan-500/20">
                  <span className="text-slate-400 text-[10px] uppercase">Firewall State:</span>
                  <div className={`font-bold mt-0.5 ${activeNodeData.blockedFlows > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                    {activeNodeData.blockedFlows > 0
                      ? `BLOCKED (${activeNodeData.policies.join(', ') || 'Active Policy'})`
                      : 'ALLOWED (Monitoring)'}
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-xs text-slate-500">No scanned flows available yet.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
