import React, { useState } from 'react';
import type { ReplayFlowItem } from '../types';

interface FlowDetailsWidgetProps {
  currentFlow: ReplayFlowItem | null;
}

export const FlowDetailsWidget: React.FC<FlowDetailsWidgetProps> = ({ currentFlow }) => {
  const [activeTab, setActiveTab] = useState<'features' | 'raw' | 'agent' | 'policy'>('features');
  const f = currentFlow?.features;

  return (
    <div className="rounded-xl cyber-panel p-3.5 shadow-lg border border-cyan-500/20 flex flex-col justify-between h-[210px]">
      {/* Header with Tab Navigation */}
      <div className="flex items-center justify-between mb-2 border-b border-cyan-500/10 pb-1.5">
        <span className="text-xs font-bold text-white uppercase tracking-wider font-mono">
          Flow Details
        </span>

        <div className="flex items-center gap-1">
          {(['raw', 'features', 'agent', 'policy'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-2.5 py-0.5 rounded text-[10px] font-mono capitalize transition-colors ${
                activeTab === tab
                  ? 'bg-cyan-500/25 border border-cyan-400/50 text-cyan-300 font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab === 'agent' ? 'Agent Output' : tab}
            </button>
          ))}
        </div>
      </div>

      {/* Content Body */}
      <div className="h-44 overflow-y-auto scrollbar-thin text-xs font-mono pr-1">
        {activeTab === 'features' && f && (
          <div className="space-y-1.5">
            <div className="flex justify-between py-0.5 border-b border-slate-800/40">
              <span className="text-slate-400">Flow Duration</span>
              <span className="text-cyan-300 font-semibold">{(f['Flow Duration'] / 1_000_000).toFixed(2)} s</span>
            </div>
            <div className="flex justify-between py-0.5 border-b border-slate-800/40">
              <span className="text-slate-400">Total Fwd Packets</span>
              <span className="text-slate-200">{f['Total Fwd Packets']}</span>
            </div>
            <div className="flex justify-between py-0.5 border-b border-slate-800/40">
              <span className="text-slate-400">Total Backward Packets</span>
              <span className="text-slate-200">{f['Total Backward Packets']}</span>
            </div>
            <div className="flex justify-between py-0.5 border-b border-slate-800/40">
              <span className="text-slate-400">Flow Bytes/s</span>
              <span className="text-slate-200">{f['Flow Bytes/s'].toFixed(1)}</span>
            </div>
            <div className="flex justify-between py-0.5 border-b border-slate-800/40">
              <span className="text-slate-400">Fwd Packet Length Mean</span>
              <span className="text-slate-200">{f['Fwd Packet Length Mean'].toFixed(1)}</span>
            </div>
            <div className="flex justify-between py-0.5 border-b border-slate-800/40">
              <span className="text-slate-400">Bwd Packet Length Mean</span>
              <span className="text-slate-200">{f['Bwd Packet Length Mean'].toFixed(1)}</span>
            </div>
            <div className="flex justify-between py-0.5 border-b border-slate-800/40">
              <span className="text-slate-400">SYN Flag Count</span>
              <span className="text-slate-200">{f['SYN Flag Count']}</span>
            </div>
            <div className="flex justify-between py-0.5 border-b border-slate-800/40">
              <span className="text-slate-400">ACK Flag Count</span>
              <span className="text-slate-200">{f['ACK Flag Count']}</span>
            </div>
            <div className="flex justify-between py-0.5">
              <span className="text-slate-400">Protocol</span>
              <span className="text-cyan-300 font-bold">{currentFlow?.protocol === 6 ? 'TCP' : 'UDP'}</span>
            </div>
          </div>
        )}

        {activeTab === 'raw' && currentFlow && (
          <pre className="text-[10px] text-slate-300 bg-slate-900/60 p-2.5 rounded-lg overflow-x-auto">
            {JSON.stringify(currentFlow, null, 2)}
          </pre>
        )}

        {activeTab === 'agent' && currentFlow && (
          <div className="space-y-2 text-xs">
            <div className="p-2 rounded bg-cyan-950/40 border border-cyan-500/20">
              <span className="text-cyan-400 font-bold">A3 Fusion Rationale:</span>
              <p className="text-slate-300 text-[11px] mt-0.5">{currentFlow.agent3?.rationale}</p>
            </div>
            {currentFlow.agent2?.top_features && (
              <div className="p-2 rounded bg-emerald-950/40 border border-emerald-500/20">
                <span className="text-emerald-400 font-bold">A2 Top Deviance Features:</span>
                <ul className="list-disc list-inside text-slate-300 text-[11px] mt-0.5">
                  {currentFlow.agent2.top_features.map((tf, i) => (
                    <li key={i}>
                      {tf.feature_name}: val={tf.value} (z-score: {tf.deviation_score})
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {activeTab === 'policy' && currentFlow && (
          <div className="space-y-2 text-xs">
            <div className="p-2 rounded bg-[#0b1428] border border-cyan-500/20">
              <div className="text-slate-400 text-[11px]">Replay Action:</div>
              <div className={`text-sm font-bold ${currentFlow.action === 'BLOCK' ? 'text-rose-400' : 'text-emerald-400'}`}>
                {currentFlow.action} {currentFlow.applied_policy_id ? `(${currentFlow.applied_policy_id})` : ''}
              </div>
            </div>
            {currentFlow.agent5?.policy && (
              <div className="p-2 rounded bg-amber-950/40 border border-amber-500/30">
                <div className="text-amber-400 font-bold text-[11px]">Policy Generated:</div>
                <div className="text-slate-300 text-[11px]">
                  ID: {currentFlow.agent5.policy.policy_id} | Scope: {currentFlow.agent5.policy.scope_type} ({currentFlow.agent5.policy.scope_value})
                  <br />
                  Expires After: {currentFlow.agent5.policy.expires_after_record_id}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
