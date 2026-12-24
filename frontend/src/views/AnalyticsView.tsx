import React, { useEffect, useState } from 'react';
import type { EvaluationSummary, PolicyModel, ReplayFlowItem } from '../types';
import { LineChart, BarChart3, Activity } from 'lucide-react';

interface AnalyticsViewProps {
  records: ReplayFlowItem[];
  policies: PolicyModel[];
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ records, policies }) => {
  const [evalSummary, setEvalSummary] = useState<EvaluationSummary | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/metrics')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) setEvalSummary(data as EvaluationSummary);
      })
      .catch((err) => console.error('Failed to fetch analytics metrics:', err));
    return () => {
      active = false;
    };
  }, []);

  const total = records.length;
  const safeDenom = total || 1;
  const blocked = records.filter((r) => r.action === 'BLOCK').length;
  const allowed = records.filter((r) => r.action === 'ALLOW').length;

  const maliciousTotal = records.filter(
    (r) => r.agent3 && r.agent3.final_class !== 'BENIGN',
  ).length;
  const containmentPct = maliciousTotal > 0 ? ((blocked / maliciousTotal) * 100).toFixed(1) : '100.0';

  const classCounts: Record<string, number> = {};
  records.forEach((r) => {
    const c = r.agent3?.final_class || 'BENIGN';
    classCounts[c] = (classCounts[c] || 0) + 1;
  });

  const avgLatency = (selector: (r: ReplayFlowItem) => number | undefined) => {
    if (total === 0) return 0;
    const sum = records.reduce((acc, r) => acc + (selector(r) || 0), 0);
    return sum / total;
  };

  const a1Lat = avgLatency((r) => r.agent1?.latency_ms);
  const a2Lat = avgLatency((r) => r.agent2?.latency_ms);
  const a3Lat = avgLatency((r) => r.agent3?.latency_ms);
  const a4Lat = avgLatency((r) => r.agent4?.latency_ms);
  const a5Lat = avgLatency((r) => r.agent5?.latency_ms);
  const totalLat = a1Lat + a2Lat + a3Lat + a4Lat + a5Lat;

  return (
    <div className="space-y-4 font-mono">
      {/* Top Banner */}
      <div className="p-4 rounded-xl cyber-panel border border-cyan-500/20 flex items-center justify-between shadow-lg">
        <div>
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <LineChart className="w-4 h-4 text-cyan-400" />
            CyberSentinel X Performance & Security Analytics
          </h2>
          <p className="text-xs text-slate-400 font-sans mt-0.5">
            Live traffic-replay telemetry, classification distributions, and containment statistics
          </p>
        </div>
        <div className="px-3 py-1 rounded-full bg-emerald-950/60 border border-emerald-500/40 text-emerald-400 text-xs font-bold">
          Block / Threat Ratio: {containmentPct}%
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl cyber-panel border border-cyan-500/20">
          <span className="text-[10px] text-slate-400 uppercase">Scanned Replay Flows</span>
          <div className="text-2xl font-bold text-white mt-1">{total}</div>
          <div className="text-[10px] text-cyan-400 mt-1">
            {total > 0 ? `Seq ${records[0].seq}–${records[total - 1].seq}` : 'Awaiting playback'}
          </div>
        </div>

        <div className="p-4 rounded-xl cyber-panel border border-rose-500/30 glow-rose">
          <span className="text-[10px] text-rose-300 uppercase">Malicious Traffic Blocked</span>
          <div className="text-2xl font-bold text-rose-400 mt-1">
            {blocked} ({((blocked / safeDenom) * 100).toFixed(1)}%)
          </div>
          <div className="text-[10px] text-rose-300 mt-1">
            Enforced by {policies.length} active/historical policies
          </div>
        </div>

        <div className="p-4 rounded-xl cyber-panel border border-emerald-500/30 glow-emerald">
          <span className="text-[10px] text-emerald-300 uppercase">Legitimate / Analyzed Allowed</span>
          <div className="text-2xl font-bold text-emerald-400 mt-1">
            {allowed} ({((allowed / safeDenom) * 100).toFixed(1)}%)
          </div>
          <div className="text-[10px] text-emerald-300 mt-1">Inspected through full agent chain</div>
        </div>

        <div className="p-4 rounded-xl cyber-panel border border-purple-500/30">
          <span className="text-[10px] text-purple-300 uppercase">Model Macro-F1 Score</span>
          <div className="text-2xl font-bold text-purple-300 mt-1">
            {evalSummary ? evalSummary.macro_f1.toFixed(4) : '---'}
          </div>
          <div className="text-[10px] text-purple-400 mt-1">
            Evaluated on {evalSummary?.eval_samples?.toLocaleString() || '---'} flows
          </div>
        </div>
      </div>

      {/* Attack Distribution & Agent Latencies */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Class Distribution Breakdown */}
        <div className="p-4 rounded-xl cyber-panel border border-cyan-500/20 shadow-lg">
          <div className="text-xs font-bold text-white uppercase tracking-wider mb-3 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <BarChart3 className="w-4 h-4 text-cyan-400" />
              Predicted Threat Category Distribution
            </span>
            <span className="text-slate-500 text-[10px]">{total} Records</span>
          </div>

          <div className="space-y-2.5">
            {Object.entries(classCounts).map(([cls, count]) => {
              const pct = ((count / safeDenom) * 100).toFixed(1);
              return (
                <div key={cls} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-bold text-slate-300">{cls}</span>
                    <span className="text-cyan-300">{count} flows ({pct}%)</span>
                  </div>
                  <div className="w-full bg-slate-800/80 rounded-full h-2 overflow-hidden border border-slate-700">
                    <div
                      className={`h-full rounded-full ${
                        cls === 'BENIGN' ? 'bg-emerald-400' : cls === 'DOS' ? 'bg-amber-400' : 'bg-cyan-400'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Latency Breakdown */}
        <div className="p-4 rounded-xl cyber-panel border border-cyan-500/20 shadow-lg flex flex-col justify-between">
          <div>
            <div className="text-xs font-bold text-white uppercase tracking-wider mb-3 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-cyan-400" />
                Multi-Agent Pipeline Latency Profiling
              </span>
              <span className="text-emerald-400 text-[10px] font-bold">Measured Live Telemetry</span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="p-2.5 rounded-lg bg-[#091124] border border-slate-800 flex justify-between">
                <span className="text-slate-400">Agent 1 (Threat Classifier)</span>
                <span className="text-cyan-300 font-bold">{a1Lat.toFixed(3)} ms / flow</span>
              </div>
              <div className="p-2.5 rounded-lg bg-[#091124] border border-slate-800 flex justify-between">
                <span className="text-slate-400">Agent 2 (Anomaly Scorer)</span>
                <span className="text-emerald-400 font-bold">{a2Lat.toFixed(3)} ms / flow</span>
              </div>
              <div className="p-2.5 rounded-lg bg-[#091124] border border-slate-800 flex justify-between">
                <span className="text-slate-400">Agent 3 (Evidence Fusion)</span>
                <span className="text-purple-400 font-bold">{a3Lat.toFixed(3)} ms / flow</span>
              </div>
              <div className="p-2.5 rounded-lg bg-[#091124] border border-slate-800 flex justify-between">
                <span className="text-slate-400">Agent 4 (Temporal Correlation)</span>
                <span className="text-amber-400 font-bold">{a4Lat.toFixed(3)} ms / flow</span>
              </div>
              <div className="p-2.5 rounded-lg bg-[#091124] border border-slate-800 flex justify-between">
                <span className="text-slate-400">Agent 5 (Adaptive Defense)</span>
                <span className="text-rose-400 font-bold">{a5Lat.toFixed(3)} ms / flow</span>
              </div>
            </div>
          </div>

          <div className="p-2.5 rounded-lg bg-cyan-950/40 border border-cyan-500/30 text-[11px] text-cyan-200 mt-3">
            Observed 5-agent pipeline average: <strong>{totalLat.toFixed(3)} ms / flow</strong>.
          </div>
        </div>
      </div>
    </div>
  );
};
