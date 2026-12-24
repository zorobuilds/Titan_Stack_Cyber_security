import React, { useState } from 'react';
import type { PolicyModel } from '../types';
import { ShieldCheck, Download, ShieldAlert, Clock, Eye, Shield } from 'lucide-react';

interface PoliciesViewProps {
  policies: PolicyModel[];
  currentRecordId?: string;
  onOpenSubmissions: () => void;
}

export const PoliciesView: React.FC<PoliciesViewProps> = ({
  policies,
  currentRecordId = 'F000001',
  onOpenSubmissions,
}) => {
  const [showFullAudit, setShowFullAudit] = useState(false);
  const curSeq = parseInt(currentRecordId.replace(/\D/g, '') || '1', 10);

  // Strictly causal: only policies triggered on or before current scanned flow exist
  const dynamicallyTriggeredPolicies = policies.filter((p) => {
    const actSeq = parseInt(p.activated_after_record_id.replace(/\D/g, '') || '0', 10);
    return curSeq > actSeq;
  });

  const displayedPolicies = showFullAudit ? policies : dynamicallyTriggeredPolicies;

  const enforcingCount = dynamicallyTriggeredPolicies.filter((p) => {
    const expSeq = parseInt(p.expires_after_record_id.replace(/\D/g, '') || '999999', 10);
    return curSeq <= expSeq;
  }).length;

  const expiredCount = dynamicallyTriggeredPolicies.filter((p) => {
    const expSeq = parseInt(p.expires_after_record_id.replace(/\D/g, '') || '999999', 10);
    return curSeq > expSeq;
  }).length;

  return (
    <div className="space-y-4 font-mono">
      {/* Header bar */}
      <div className="p-4 rounded-xl cyber-panel border border-cyan-500/20 flex flex-wrap items-center justify-between gap-3 shadow-lg">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-cyan-400" />
            <h2 className="text-sm font-bold text-white">
              Adaptive Firewall Policy Governance
            </h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-cyan-500/20 text-cyan-300 border border-cyan-400/40">
              {dynamicallyTriggeredPolicies.length} Triggered at #{currentRecordId}
            </span>
          </div>
          <p className="text-xs text-slate-400 font-sans mt-0.5">
            Containment rules dynamically synthesized in real-time by Agent 5 (Adaptive Defense) when threats are arbitrated.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setShowFullAudit((prev) => !prev)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
              showFullAudit
                ? 'bg-purple-500/25 border-purple-400 text-purple-200'
                : 'bg-slate-800/80 hover:bg-slate-700/80 border-slate-700 text-slate-300'
            }`}
            title="Toggle between dynamically triggered policies and full dataset simulation audit"
          >
            <Eye className="w-3.5 h-3.5 text-cyan-400" />
            <span>{showFullAudit ? 'Showing Full Audit (All 7)' : 'Live Run (Triggered Only)'}</span>
          </button>

          <button
            onClick={onOpenSubmissions}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-cyan-300 text-xs font-bold transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export policy.csv</span>
          </button>
        </div>
      </div>

      {/* Dynamic Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-3.5 rounded-xl bg-[#071329]/80 border border-cyan-500/20 shadow-md">
          <div className="text-[10px] text-slate-400 uppercase tracking-wider">Dynamically Created</div>
          <div className="text-xl font-black text-cyan-300 mt-0.5">{dynamicallyTriggeredPolicies.length}</div>
          <div className="text-[10px] text-slate-500 mt-0.5">Synthesized by Agent 5 during replay</div>
        </div>

        <div className="p-3.5 rounded-xl bg-[#14060b]/80 border border-rose-500/30 shadow-md">
          <div className="text-[10px] text-rose-300/80 uppercase tracking-wider">Currently Enforcing</div>
          <div className="text-xl font-black text-rose-400 mt-0.5">{enforcingCount}</div>
          <div className="text-[10px] text-rose-400/60 mt-0.5">Active IP containment rules</div>
        </div>

        <div className="p-3.5 rounded-xl bg-[#1c1204]/80 border border-amber-500/30 shadow-md">
          <div className="text-[10px] text-amber-300/80 uppercase tracking-wider">Expired Rules</div>
          <div className="text-xl font-black text-amber-400 mt-0.5">{expiredCount}</div>
          <div className="text-[10px] text-amber-400/60 mt-0.5">Cooldown window completed</div>
        </div>
      </div>

      {/* Policies Table */}
      <div className="p-4 rounded-xl cyber-panel border border-cyan-500/20 shadow-lg">
        {displayedPolicies.length === 0 ? (
          <div className="text-center py-12 text-xs font-mono text-slate-500">
            <Shield className="w-10 h-10 text-cyan-500/40 mx-auto mb-2.5 animate-pulse" />
            <p className="font-bold text-slate-300 text-sm">No Firewall Policies Triggered Yet</p>
            <p className="text-[11px] text-slate-400 mt-1 max-w-md mx-auto font-sans">
              Agent 5 (Adaptive Defense) dynamically synthesizes firewall containment rules only when a high-confidence attack (e.g. DoS, Port Scan) is arbitrated during live replay.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-[#0b1428] text-slate-400 border-b border-cyan-500/20">
                <tr>
                  <th className="py-2.5 px-4">Policy ID</th>
                  <th className="py-2.5 px-4">Triggered After Flow</th>
                  <th className="py-2.5 px-4">Scope</th>
                  <th className="py-2.5 px-4">Blocked Target</th>
                  <th className="py-2.5 px-4">Expires After Flow</th>
                  <th className="py-2.5 px-4">Action</th>
                  <th className="py-2.5 px-4">Live State at #{currentRecordId}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {displayedPolicies.map((p) => {
                  const actSeq = parseInt(p.activated_after_record_id.replace(/\D/g, '') || '0', 10);
                  const expSeq = parseInt(p.expires_after_record_id.replace(/\D/g, '') || '999999', 10);

                  let statusLabel = 'ACTIVE';
                  let statusColor = 'bg-emerald-950 text-emerald-400 border-emerald-500/40';
                  let Icon = ShieldCheck;

                  if (curSeq <= actSeq) {
                    statusLabel = 'SCHEDULED IN DATASET';
                    statusColor = 'bg-slate-900 text-slate-400 border-slate-700';
                    Icon = Clock;
                  } else if (curSeq > expSeq) {
                    statusLabel = 'EXPIRED';
                    statusColor = 'bg-amber-950/60 text-amber-400 border-amber-500/40';
                    Icon = Clock;
                  } else {
                    statusLabel = 'ENFORCING';
                    statusColor = 'bg-rose-950 text-rose-300 border-rose-500/50 glow-rose font-black';
                    Icon = ShieldAlert;
                  }

                  return (
                    <tr key={p.policy_id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-4 font-bold text-cyan-300">{p.policy_id}</td>
                      <td className="py-3 px-4 text-slate-200 font-semibold">#{p.activated_after_record_id}</td>
                      <td className="py-3 px-4 text-slate-300">{p.scope_type}</td>
                      <td className="py-3 px-4 font-bold text-rose-300">{p.scope_value}</td>
                      <td className="py-3 px-4 text-slate-200 font-semibold">#{p.expires_after_record_id}</td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded text-[10px] font-black bg-rose-950 text-rose-400 border border-rose-500/40">
                          {p.policy_action}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold border flex items-center gap-1.5 w-fit ${statusColor}`}>
                          <Icon className="w-2.5 h-2.5" />
                          <span>{statusLabel}</span>
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
