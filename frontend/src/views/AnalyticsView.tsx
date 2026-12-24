import React, { useEffect, useState } from 'react';
import type { EvaluationSummary, ReplayFlowItem } from '../types';
import { LineChart, BarChart3, Activity } from 'lucide-react';
import { formatLatency, isThreat } from '../lib/format';

interface AnalyticsViewProps {
  records: ReplayFlowItem[];
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ records }) => {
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
  const allowed = total - blocked;
  const rulesCreated = records.filter((r) => r.agent5?.policy_created).length;

  const maliciousTotal = records.filter(isThreat).length;
  const blockedThreats = records.filter((r) => r.action === 'BLOCK' && isThreat(r)).length;
  const containment = maliciousTotal > 0 ? `${((blockedThreats / maliciousTotal) * 100).toFixed(1)}%` : 'none yet';

  const classCounts: Record<string, number> = {};
  records.forEach((r) => {
    const c = r.agent3?.final_class || 'BENIGN';
    classCounts[c] = (classCounts[c] || 0) + 1;
  });

  // Mean over the flows each agent actually processed (A4 and A5 skip blocked flows)
  const meanLatency = (select: (r: ReplayFlowItem) => number | undefined) => {
    const values = records.map(select).filter((v): v is number => Boolean(v));
    return values.length ? values.reduce((a, b) => a + b, 0) / values.length : undefined;
  };
  const latencies = [
    { name: 'A1 Threat detection', color: 'text-cyan-300', ms: meanLatency((r) => r.agent1?.latency_ms) },
    { name: 'A2 Anomaly detection', color: 'text-emerald-400', ms: meanLatency((r) => r.agent2?.latency_ms) },
    { name: 'A3 Evidence fusion', color: 'text-purple-300', ms: meanLatency((r) => r.agent3?.latency_ms) },
    { name: 'A4 Correlation', color: 'text-amber-300', ms: meanLatency((r) => r.agent4?.latency_ms) },
    { name: 'A5 Adaptive defense', color: 'text-rose-300', ms: meanLatency((r) => r.agent5?.latency_ms) },
    { name: 'A6 Drift', color: 'text-sky-300', ms: meanLatency((r) => r.agent6?.latency_ms) },
    { name: 'A7 Asset guard', color: 'text-teal-300', ms: meanLatency((r) => r.agent7?.latency_ms) },
  ];
  const totalLat = latencies.reduce((sum, l) => sum + (l.ms ?? 0), 0);

  return (
    <div className="space-y-4 font-mono">
      {/* Top Banner */}
      <div className="p-4 rounded-xl cyber-panel border border-cyan-500/20 flex items-center justify-between shadow-lg">
        <div>
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <LineChart className="w-4 h-4 text-cyan-400" />
            Analytics
          </h2>
          <p className="text-xs text-slate-400 font-sans mt-0.5">
            Statistics for the flows scanned so far
          </p>
        </div>
        <div className="px-3 py-1 rounded-full bg-emerald-950/60 border border-emerald-500/40 text-emerald-400 text-xs font-bold">
          Threat flows blocked: {containment}
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl cyber-panel border border-cyan-500/20">
          <span className="text-[10px] text-slate-400 uppercase">Scanned flows</span>
          <div className="text-2xl font-bold text-white mt-1">{total}</div>
          <div className="text-[10px] text-cyan-400 mt-1">
            {total > 0 ? `Seq ${records[0].seq}–${records[total - 1].seq}` : 'Awaiting playback'}
          </div>
        </div>

        <div className="p-4 rounded-xl cyber-panel border border-rose-500/30 glow-rose">
          <span className="text-[10px] text-rose-300 uppercase">Blocked</span>
          <div className="text-2xl font-bold text-rose-400 mt-1">
            {blocked} ({((blocked / safeDenom) * 100).toFixed(1)}%)
          </div>
          <div className="text-[10px] text-rose-300 mt-1">
            {rulesCreated} rule{rulesCreated === 1 ? '' : 's'} created so far
          </div>
        </div>

        <div className="p-4 rounded-xl cyber-panel border border-emerald-500/30 glow-emerald">
          <span className="text-[10px] text-emerald-300 uppercase">Allowed</span>
          <div className="text-2xl font-bold text-emerald-400 mt-1">
            {allowed} ({((allowed / safeDenom) * 100).toFixed(1)}%)
          </div>
          <div className="text-[10px] text-emerald-300 mt-1">Includes the flows that triggered a rule</div>
        </div>

        <div className="p-4 rounded-xl cyber-panel border border-purple-500/30">
          <span className="text-[10px] text-purple-300 uppercase">A1 macro F1</span>
          <div className="text-2xl font-bold text-purple-300 mt-1">
            {evalSummary ? evalSummary.macro_f1.toFixed(4) : '---'}
          </div>
          <div className="text-[10px] text-purple-400 mt-1">
            {evalSummary?.eval_samples?.toLocaleString() || '---'} CICIDS2017 flows, not this replay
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
              Predicted classes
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
                Agent compute time
              </span>
              <span className="text-emerald-400 text-[10px] font-bold">Mean per flow</span>
            </div>

            <dl className="space-y-1.5 text-xs">
              {latencies.map((l) => (
                <div key={l.name} className="px-2.5 py-2 rounded-lg bg-[#091124] border border-slate-800 flex justify-between">
                  <dt className="text-slate-300">{l.name}</dt>
                  <dd className={`font-bold ${l.color}`}>{formatLatency(l.ms)}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="p-2.5 rounded-lg bg-cyan-950/40 border border-cyan-500/30 text-[11px] text-cyan-200 mt-3">
            Sum of agent compute per flow: <strong>{totalLat.toFixed(3)} ms</strong>, on the machine running this server.
          </div>
        </div>
      </div>
    </div>
  );
};
