import React from 'react';
import type { PolicyModel, ReplayFlowItem } from '../types';
import { getPolicyViews, isInForce } from '../lib/policies';
import { ShieldCheck, ChevronRight } from 'lucide-react';

interface ActivePoliciesWidgetProps {
  policies: PolicyModel[];
  records: ReplayFlowItem[];
  currentSeq: number;
  onViewAll: () => void;
}

export const ActivePoliciesWidget: React.FC<ActivePoliciesWidgetProps> = ({
  policies,
  records,
  currentSeq,
  onViewAll,
}) => {
  const created = getPolicyViews(policies, records, currentSeq).filter((v) => v.phase !== 'pending');
  const inForce = created.filter(isInForce);
  // Newest first; expired rules only fill the space that is left
  const shown = [...inForce.reverse(), ...created.filter((v) => v.phase === 'expired').reverse()].slice(0, 6);

  return (
    <div className="flex-1 rounded-xl cyber-panel p-3 shadow-lg border border-cyan-500/20 font-mono">
      <div className="flex items-center justify-between mb-2 whitespace-nowrap">
        <span className="text-[10px] uppercase tracking-wider text-cyan-400 font-bold flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5" />
          Active Policies ({inForce.length})
        </span>
        <button
          onClick={onViewAll}
          className="text-[10px] text-cyan-400 hover:text-cyan-300 flex items-center gap-0.5 cursor-pointer"
        >
          View all <ChevronRight className="w-3 h-3" />
        </button>
      </div>

      {shown.length === 0 ? (
        <p className="min-h-[3.9rem] flex items-center justify-center text-[11px] text-slate-400">No blocking rules yet at this point in the replay.</p>
      ) : (
        <ul className="space-y-1 min-h-[3.9rem]">
          {shown.map(({ policy, phase, flowsLeft }, i) => (
            <li
              key={policy.policy_id}
              className={`${i < 2 ? 'flex' : 'hidden 2xl:flex'} items-center gap-2 py-1 px-2 rounded-lg bg-[#091124]/70 border border-slate-800/80 text-[11px] whitespace-nowrap ${
                phase === 'expired' ? 'opacity-70' : ''
              }`}
            >
              <span className="font-bold text-cyan-300">{policy.policy_id}</span>
              <span className="text-slate-300 truncate flex-1">{policy.scope_value}</span>
              <span
                className={`px-1.5 rounded text-[10px] leading-4 font-bold border ${
                  phase === 'expired'
                    ? 'border-slate-600 text-slate-300'
                    : phase === 'expiring'
                      ? 'bg-amber-950/70 border-amber-500/40 text-amber-300'
                      : 'bg-emerald-950/70 border-emerald-500/40 text-emerald-300'
                }`}
              >
                {phase === 'expired' ? 'Expired' : `${flowsLeft} flow${flowsLeft === 1 ? '' : 's'} left`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
