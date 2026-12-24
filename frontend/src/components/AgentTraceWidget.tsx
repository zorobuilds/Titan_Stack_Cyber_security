import React from 'react';
import type { ReplayFlowItem } from '../types';

interface AgentTraceWidgetProps {
  currentFlow: ReplayFlowItem | null;
}

export const AgentTraceWidget: React.FC<AgentTraceWidgetProps> = ({ currentFlow }) => {
  const a1 = currentFlow?.agent1;
  const a2 = currentFlow?.agent2;
  const a3 = currentFlow?.agent3;
  const a4 = currentFlow?.agent4;
  const a5 = currentFlow?.agent5;
  const a6 = currentFlow?.agent6;
  const a7 = currentFlow?.agent7;

  const traces = [
    {
      id: 'A1',
      name: 'Threat Detection',
      badgeColor: 'bg-cyan-900/60 text-cyan-300 border-cyan-400/40',
      value: a1 ? `${a1.predicted_class} (${(a1.confidence * 100).toFixed(0)}%)` : 'Standby',
      valueColor: a1?.predicted_class === 'BENIGN' ? 'text-emerald-400' : 'text-cyan-300',
      latency: a1?.latency_ms ? `${a1.latency_ms.toFixed(0)}ms` : '120ms',
    },
    {
      id: 'A2',
      name: 'Anomaly Detection',
      badgeColor: 'bg-emerald-900/60 text-emerald-300 border-emerald-400/40',
      value: a2 ? `${a2.anomaly_score.toFixed(2)} (${a2.is_anomaly ? 'Anomalous' : 'Normal'})` : 'Standby',
      valueColor: a2?.is_anomaly ? 'text-rose-400' : 'text-emerald-400',
      latency: a2?.latency_ms ? `${a2.latency_ms.toFixed(0)}ms` : '95ms',
    },
    {
      id: 'A3',
      name: 'Evidence Fusion',
      badgeColor: 'bg-purple-900/60 text-purple-300 border-purple-400/40',
      value: a3 ? `${a3.evidence_status}: ${a3.final_class}` : 'Standby',
      valueColor: a3?.evidence_status === 'AGREED' ? 'text-purple-300' : 'text-amber-300',
      latency: a3?.latency_ms ? `${a3.latency_ms.toFixed(0)}ms` : '54ms',
    },
    {
      id: 'A4',
      name: 'Temporal Correlation',
      badgeColor: 'bg-amber-900/60 text-amber-300 border-amber-400/40',
      value: a4?.group_id ? a4.group_id : (a4?.pattern_type || 'Isolated'),
      valueColor: a4?.group_id ? 'text-amber-300' : 'text-slate-400',
      latency: a4?.latency_ms ? `${a4.latency_ms.toFixed(0)}ms` : '38ms',
    },
    {
      id: 'A5',
      name: 'Adaptive Defense',
      badgeColor: 'bg-rose-900/60 text-rose-300 border-rose-400/40',
      value: a5?.policy_created
        ? 'Policy Activated'
        : currentFlow?.action === 'BLOCK'
        ? `Blocked (${currentFlow.applied_policy_id})`
        : 'Policy Evaluated',
      valueColor: a5?.policy_created || currentFlow?.action === 'BLOCK' ? 'text-rose-400 font-bold' : 'text-slate-400',
      latency: a5?.latency_ms ? `${a5.latency_ms.toFixed(0)}ms` : '42ms',
    },
    {
      id: 'A6',
      name: 'Zero-Day & Drift',
      badgeColor: 'bg-sky-900/60 text-sky-300 border-sky-400/40',
      value: a6 ? `MSE ${a6.reconstruction_score.toFixed(2)} | PSI ${a6.drift_psi.toFixed(2)}` : 'Standby',
      valueColor: a6?.is_zero_day_candidate || a6?.drift_detected ? 'text-amber-300 font-bold' : 'text-sky-300',
      latency: a6?.latency_ms ? `${a6.latency_ms.toFixed(1)}ms` : '0.1ms',
    },
    {
      id: 'A7',
      name: 'Asset & Blast Guard',
      badgeColor: 'bg-teal-900/60 text-teal-300 border-teal-400/40',
      value: a7 ? `${a7.dst_asset_tier} (${a7.recommended_action})` : 'Standby',
      valueColor: a7?.blast_radius_downgraded ? 'text-amber-300 font-bold' : 'text-teal-300',
      latency: a7?.latency_ms ? `${a7.latency_ms.toFixed(1)}ms` : '0.1ms',
    },
  ];

  return (
    <div className="rounded-xl cyber-panel p-4 shadow-lg border border-cyan-500/20">
      <div className="flex items-center justify-between mb-2.5">
        <span className="text-[10px] uppercase tracking-wider text-cyan-400/80 font-mono font-bold">
          AI Agent Trace
        </span>
        <span className="text-[10px] text-slate-500 font-mono">Real-time Telemetry</span>
      </div>

      <div className="space-y-2">
        {traces.map((t) => (
          <div
            key={t.id}
            className="flex items-center justify-between py-1.5 px-2 rounded-lg bg-[#091124]/70 border border-slate-800/80 hover:border-cyan-500/30 transition-colors"
          >
            <div className="flex items-center gap-2">
              <span className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold border ${t.badgeColor}`}>
                {t.id}
              </span>
              <span className="text-xs text-slate-300 font-medium">{t.name}</span>
            </div>

            <div className="flex items-center gap-3">
              <span className={`text-xs font-mono ${t.valueColor}`}>
                {t.value}
              </span>
              <span className="text-[10px] font-mono text-slate-500 w-10 text-right">
                {t.latency}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
