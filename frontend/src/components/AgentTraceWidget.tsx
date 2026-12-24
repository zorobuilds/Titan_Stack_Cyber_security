import React from 'react';
import type { ReplayFlowItem } from '../types';
import { formatLatency, humanize, isThreat } from '../lib/format';

interface AgentTraceWidgetProps {
  currentFlow: ReplayFlowItem | null;
}

export const AgentTraceWidget: React.FC<AgentTraceWidgetProps> = ({ currentFlow }) => {
  const { agent1: a1, agent2: a2, agent3: a3, agent4: a4, agent5: a5, agent6: a6, agent7: a7 } = currentFlow ?? {};
  const blocked = currentFlow?.action === 'BLOCK';
  const skipped = blocked ? 'Skipped' : '---';

  const traces = [
    {
      id: 'A1',
      name: 'Threat',
      badge: 'bg-cyan-900/60 text-cyan-300 border-cyan-400/40',
      value: a1 ? `${a1.predicted_class} ${(a1.confidence * 100).toFixed(0)}%` : '---',
      color: a1?.predicted_class === 'BENIGN' ? 'text-emerald-400' : 'text-rose-300',
      latency: a1?.latency_ms,
    },
    {
      id: 'A2',
      name: 'Anomaly',
      badge: 'bg-emerald-900/60 text-emerald-300 border-emerald-400/40',
      value: a2 ? `${a2.anomaly_score.toFixed(2)} ${a2.is_anomaly ? 'anomalous' : 'normal'}` : '---',
      color: a2?.is_anomaly ? 'text-rose-300' : 'text-emerald-400',
      latency: a2?.latency_ms,
    },
    {
      id: 'A3',
      name: 'Fusion',
      badge: 'bg-purple-900/60 text-purple-300 border-purple-400/40',
      value: a3 ? `${a3.final_class} (${humanize(a3.evidence_status).toLowerCase()})` : '---',
      color: a3?.evidence_status === 'AGREED' ? 'text-purple-300' : 'text-amber-300',
      latency: a3?.latency_ms,
    },
    {
      id: 'A4',
      name: 'Correlation',
      badge: 'bg-amber-900/60 text-amber-300 border-amber-400/40',
      value: a4 && !blocked ? (a4.group_id ? `${a4.group_id}, ${a4.member_records.length} flows` : humanize(a4.pattern_type)) : skipped,
      color: a4?.group_id ? 'text-amber-300' : 'text-slate-300',
      latency: a4?.latency_ms,
    },
    {
      id: 'A5',
      name: 'Defense',
      badge: 'bg-rose-900/60 text-rose-300 border-rose-400/40',
      value: a5?.policy_created
        ? `Created ${a5.policy?.policy_id}`
        : currentFlow?.applied_policy_id
          ? `${blocked ? 'Blocked by' : 'Matched'} ${currentFlow.applied_policy_id}`
          : currentFlow
            ? 'No action needed'
            : '---',
      color: a5?.policy_created || blocked ? 'text-rose-300 font-bold' : 'text-slate-300',
      latency: a5?.latency_ms,
    },
    {
      id: 'A6',
      name: 'Drift',
      badge: 'bg-sky-900/60 text-sky-300 border-sky-400/40',
      value: a6 ? `Score ${a6.reconstruction_score.toFixed(2)}, PSI ${a6.drift_psi.toFixed(2)}` : '---',
      color: a6?.is_zero_day_candidate || a6?.drift_detected ? 'text-amber-300 font-bold' : 'text-sky-300',
      latency: a6?.latency_ms,
    },
    {
      id: 'A7',
      name: 'Asset guard',
      badge: 'bg-teal-900/60 text-teal-300 border-teal-400/40',
      // The proposed action only means something when the flow is a threat
      value: a7
        ? `${humanize(a7.dst_asset_tier)}${isThreat(currentFlow) ? ` → ${humanize(a7.recommended_action).toLowerCase()}` : ''}`
        : skipped,
      color: a7?.blast_radius_downgraded ? 'text-amber-300 font-bold' : 'text-teal-300',
      latency: a7?.latency_ms,
    },
  ];

  return (
    <div className="rounded-xl cyber-panel p-3 shadow-lg border border-cyan-500/20 font-mono">
      <div className="flex items-center justify-between mb-2 whitespace-nowrap">
        <span className="text-[10px] uppercase tracking-wider text-cyan-400 font-bold">Agent Trace</span>
        <span className="text-[10px] text-slate-400">Compute time per flow</span>
      </div>

      <ul className="space-y-1">
        {traces.map((t) => (
          <li
            key={t.id}
            className="flex items-center gap-2 py-0.5 px-2 rounded-lg bg-[#091124]/70 border border-slate-800/80 text-[11px] whitespace-nowrap"
          >
            <span className={`px-1.5 rounded text-[9px] leading-4 font-bold border ${t.badge}`}>{t.id}</span>
            <span className="text-slate-300 w-[4.9rem] shrink-0">{t.name}</span>
            <span className={`flex-1 min-w-0 truncate text-right ${t.color}`} title={t.value}>
              {t.value}
            </span>
            <span className="text-[10px] text-slate-400 w-[3.9rem] shrink-0 text-right tabular-nums">
              {formatLatency(t.latency)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
};
