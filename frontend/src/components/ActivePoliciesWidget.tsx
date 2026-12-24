import React from 'react';
import type { PolicyModel } from '../types';
import { ShieldCheck, ChevronRight } from 'lucide-react';

interface ActivePoliciesWidgetProps {
  policies: PolicyModel[];
  currentRecordId: string;
  onViewAll?: () => void;
}

export const ActivePoliciesWidget: React.FC<ActivePoliciesWidgetProps> = ({
  policies,
  currentRecordId,
  onViewAll,
}) => {
  // Only display policies activated on or before the current scanned request
  const currentNum = parseInt(currentRecordId.replace(/\D/g, '') || '0', 10);
  const activeScanned = policies.filter((p) => {
    const actNum = parseInt(p.activated_after_record_id.replace(/\D/g, '') || '0', 10);
    return actNum <= currentNum;
  });

  const displayPolicies = activeScanned.slice(0, 4);

  return (
    <div className="rounded-xl cyber-panel p-4 shadow-lg border border-cyan-500/20">
      <div className="flex items-center justify-between mb-2.5">
        <span className="text-[10px] uppercase tracking-wider text-cyan-400/80 font-mono font-bold flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />
          Active Policies ({activeScanned.length})
        </span>
        <button
          onClick={onViewAll}
          className="text-[10px] text-cyan-400 hover:text-cyan-300 font-mono flex items-center gap-0.5 transition-colors"
        >
          View All <ChevronRight className="w-3 h-3" />
        </button>
      </div>

      <div className="space-y-1.5">
        {displayPolicies.length === 0 ? (
          <div className="text-center py-4 text-xs font-mono text-slate-500">
            No active firewall policies yet.
          </div>
        ) : (
          displayPolicies.map((p, idx) => {
            const isExpiring = idx === displayPolicies.length - 1 && policies.length > 2;
            return (
              <div
                key={p.policy_id}
                className="flex items-center justify-between py-1.5 px-2.5 rounded-lg bg-[#091124]/70 border border-slate-800/80 hover:border-cyan-500/30 transition-colors text-xs font-mono"
              >
                <div className="flex items-center gap-2">
                  <span className="font-bold text-cyan-300">{p.policy_id}</span>
                  <span className="text-slate-300">{p.scope_value}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      isExpiring
                        ? 'bg-amber-950/70 border border-amber-500/40 text-amber-400'
                        : 'bg-emerald-950/70 border border-emerald-500/40 text-emerald-400'
                    }`}
                  >
                    {isExpiring ? 'Expiring' : 'Active'}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
