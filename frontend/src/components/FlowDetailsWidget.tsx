import React, { useState } from 'react';
import type { ReplayFlowItem } from '../types';
import { protocolName } from '../lib/format';

interface FlowDetailsWidgetProps {
  currentFlow: ReplayFlowItem | null;
}

export const FlowDetailsWidget: React.FC<FlowDetailsWidgetProps> = ({ currentFlow }) => {
  const [activeTab, setActiveTab] = useState<'features' | 'raw' | 'agent' | 'policy'>('features');
  const f = currentFlow?.features;
  const num = (name: string, digits = 0) =>
    (f?.[name] ?? 0).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const rows: [string, string][] = [
    ['Flow duration', `${((f?.['Flow Duration'] ?? 0) / 1_000_000).toFixed(2)} s`],
    ['Forward packets', num('Total Fwd Packets')],
    ['Backward packets', num('Total Backward Packets')],
    ['Bytes per second', num('Flow Bytes/s', 1)],
    ['Mean forward packet length', num('Fwd Packet Length Mean', 1)],
    ['Mean backward packet length', num('Bwd Packet Length Mean', 1)],
    ['SYN flags', num('SYN Flag Count')],
    ['ACK flags', num('ACK Flag Count')],
    ['Protocol', protocolName(currentFlow?.protocol)],
  ];

  return (
    <div className="rounded-xl cyber-panel p-3 shadow-lg border border-cyan-500/20 flex flex-col h-[184px] min-w-0">
      {/* Header with Tab Navigation */}
      <div className="flex items-center justify-between gap-2 mb-2 border-b whitespace-nowrap border-cyan-500/10 pb-1.5">
        <span className="text-[11px] font-bold text-white uppercase tracking-wider font-mono">
          Flow Details
        </span>

        <div className="flex items-center gap-1">
          {(['raw', 'features', 'agent', 'policy'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-2 py-0.5 rounded text-[10px] font-mono capitalize transition-colors ${
                activeTab === tab
                  ? 'bg-cyan-500/25 border border-cyan-400/50 text-cyan-300 font-bold'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Content Body */}
      <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin text-xs font-mono pr-1">
        {activeTab === 'features' && f && (
          <dl>
            {rows.map(([label, value]) => (
              <div key={label} className="flex justify-between py-1 border-b border-slate-800/40 last:border-0">
                <dt className="text-slate-400">{label}</dt>
                <dd className="text-slate-200">{value}</dd>
              </div>
            ))}
          </dl>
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
                <span className="text-emerald-400 font-bold">A2 largest deviations:</span>
                <ul className="list-disc list-inside text-slate-300 text-[11px] mt-0.5">
                  {currentFlow.agent2.top_features.map((tf, i) => (
                    <li key={i}>
                      {tf.feature_name}: {tf.value.toLocaleString('en-US', { maximumFractionDigits: 2 })} (z-score {tf.deviation_score})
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
