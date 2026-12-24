import React, { useMemo, useState } from 'react';
import type { ReplayFlowItem } from '../types';
import { SearchCode } from 'lucide-react';

interface InvestigationViewProps {
  records: ReplayFlowItem[];
}

export const InvestigationView: React.FC<InvestigationViewProps> = ({ records }) => {
  const ipChoices = useMemo(() => {
    const counts = new Map<string, { total: number; flagged: number }>();
    for (const r of records) {
      for (const ip of [r.source_ip, r.destination_ip]) {
        const cur = counts.get(ip) || { total: 0, flagged: 0 };
        cur.total += 1;
        if (r.action === 'BLOCK' || (r.agent3 && r.agent3.final_class !== 'BENIGN')) {
          cur.flagged += 1;
        }
        counts.set(ip, cur);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1].flagged - a[1].flagged || b[1].total - a[1].total)
      .map(([ip, stats]) => ({ ip, ...stats }));
  }, [records]);

  const [selectedIp, setSelectedIp] = useState<string>('');
  const targetIp =
    selectedIp && ipChoices.some((c) => c.ip === selectedIp)
      ? selectedIp
      : ipChoices[0]?.ip || '';

  const ipRecords = records.filter(
    (r) => r.source_ip === targetIp || r.destination_ip === targetIp,
  );
  const blockedCount = ipRecords.filter((r) => r.action === 'BLOCK').length;
  const allowedCount = ipRecords.filter((r) => r.action === 'ALLOW').length;
  const threatVectors = Array.from(
    new Set(
      ipRecords
        .map((r) => r.agent3?.final_class)
        .filter((c): c is string => Boolean(c && c !== 'BENIGN')),
    ),
  );

  return (
    <div className="space-y-4 font-mono">
      {/* Header Bar */}
      <div className="p-4 rounded-xl cyber-panel border border-cyan-500/20 flex flex-wrap items-center justify-between gap-3 shadow-lg">
        <div>
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <SearchCode className="w-4 h-4 text-cyan-400" />
            Forensic Threat Investigation & Root-Cause Trace
          </h2>
          <p className="text-xs text-slate-400 font-sans mt-0.5">
            Deep forensic timeline reconstruction across {ipChoices.length} observed IP entities
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-400">Target IP:</span>
          <select
            value={targetIp}
            onChange={(e) => setSelectedIp(e.target.value)}
            className="bg-[#091124] border border-cyan-500/40 rounded-lg px-3 py-1.5 text-xs text-cyan-300 font-bold focus:outline-none"
          >
            {ipChoices.map((c) => (
              <option key={c.ip} value={c.ip}>
                {c.ip} ({c.total} flows{c.flagged > 0 ? `, ${c.flagged} flagged` : ''})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Forensic Overview Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl cyber-panel border border-cyan-500/20">
          <div className="text-[10px] text-slate-400 uppercase">Total Intercepted Flows</div>
          <div className="text-lg font-bold text-white mt-1">{ipRecords.length} flows</div>
        </div>
        <div className="p-3.5 rounded-xl cyber-panel border border-rose-500/30 glow-rose">
          <div className="text-[10px] text-rose-300 uppercase">Blocked by Firewall</div>
          <div className="text-lg font-bold text-rose-400 mt-1">{blockedCount} flows</div>
        </div>
        <div className="p-3.5 rounded-xl cyber-panel border border-emerald-500/30">
          <div className="text-[10px] text-emerald-300 uppercase">Permitted / Analyzed</div>
          <div className="text-lg font-bold text-emerald-400 mt-1">{allowedCount} flows</div>
        </div>
        <div className="p-3.5 rounded-xl cyber-panel border border-amber-500/30">
          <div className="text-[10px] text-amber-300 uppercase">Attributed Threat Vectors</div>
          <div className="text-xs font-bold text-amber-300 mt-1">
            {threatVectors.length > 0 ? threatVectors.join(', ') : 'BENIGN ONLY'}
          </div>
        </div>
      </div>

      {/* Forensic Chronological Event Log */}
      <div className="p-4 rounded-xl cyber-panel border border-cyan-500/20 shadow-lg h-[460px] flex flex-col justify-between">
        <div className="text-xs font-bold text-white uppercase tracking-wider mb-2">
          Chronological Attack Lifecycle for {targetIp || '---'}
        </div>

        <div className="flex-1 overflow-y-auto scrollbar-thin space-y-2 pr-1">
          {ipRecords.map((r) => (
            <div
              key={r.record_id}
              className={`p-3 rounded-xl border flex items-center justify-between text-xs transition-all ${
                r.action === 'BLOCK'
                  ? 'bg-rose-950/30 border-rose-500/40 text-slate-200'
                  : r.agent5?.policy_created
                  ? 'bg-amber-950/40 border-amber-500/50 text-amber-200'
                  : 'bg-[#091124] border-slate-800 text-slate-300'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="font-bold text-cyan-300">#{r.record_id}</span>
                <span className="text-slate-400 text-[11px]">{r.time_offset}</span>
                <span className="px-2 py-0.5 rounded text-[10px] bg-slate-800 border border-slate-700 font-bold">
                  {r.agent3?.final_class}
                </span>
                <span className="text-slate-400 text-[11px]">
                  {r.source_ip} ➔ {r.destination_ip}:{r.destination_port}
                </span>
              </div>

              <div className="flex items-center gap-3">
                {r.agent5?.policy_created && (
                  <span className="px-2 py-0.5 rounded text-[10px] bg-amber-500/20 border border-amber-400 text-amber-300 font-bold">
                    POLICY TRIGGER ({r.agent5.policy?.policy_id})
                  </span>
                )}
                <span className={`px-2 py-0.5 rounded text-[10px] font-black ${
                  r.action === 'BLOCK' ? 'bg-rose-950 text-rose-400 border border-rose-500/50' : 'bg-emerald-950 text-emerald-400'
                }`}>
                  {r.action} {r.applied_policy_id ? `(${r.applied_policy_id})` : ''}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
