import React, { useState } from 'react';
import type { ReplayFlowItem } from '../types';
import { ScrollText, ShieldAlert, Zap, Radio, Search } from 'lucide-react';

interface LogsViewProps {
  records: ReplayFlowItem[];
}

export const LogsView: React.FC<LogsViewProps> = ({ records }) => {
  const [level, setLevel] = useState<'ALL' | 'BLOCK' | 'POLICY' | 'WARN' | 'DETECT'>('ALL');
  const [query, setQuery] = useState('');

  // Generate log entries strictly from flows scanned so far
  const logEntries: Array<{ id: string; time: string; level: 'BLOCK' | 'POLICY' | 'WARN' | 'DETECT'; msg: string }> = [];

  records.forEach((r) => {
    if (r.agent5?.policy_created) {
      logEntries.push({
        id: `${r.record_id}-POL`,
        time: r.time_offset,
        level: 'POLICY',
        msg: `[A5 DEFENSE] New firewall policy ${r.agent5.policy?.policy_id} activated on SOURCE_IP ${r.agent5.policy?.scope_value} (expires after flow #${r.agent5.policy?.expires_after_record_id})`,
      });
    }
    if (r.action === 'BLOCK') {
      logEntries.push({
        id: `${r.record_id}-BLK`,
        time: r.time_offset,
        level: 'BLOCK',
        msg: `[FIREWALL BLOCKED] Flow #${r.record_id} from ${r.source_ip}:${r.source_port} BLOCKED by active policy ${r.applied_policy_id}`,
      });
    }
    if (r.agent4?.group_id) {
      logEntries.push({
        id: `${r.record_id}-GRP`,
        time: r.time_offset,
        level: 'WARN',
        msg: `[A4 CORRELATION] Flow #${r.record_id} clustered into ${r.agent4.group_id} (${r.agent4.pattern_type}) - Endpoints: ${r.source_ip} ➔ ${r.destination_ip}`,
      });
    }
    if (r.agent3 && r.agent3.final_class !== 'BENIGN') {
      logEntries.push({
        id: `${r.record_id}-DET`,
        time: r.time_offset,
        level: 'DETECT',
        msg: `[A1/A3 DETECT] Intrusion flagged on #${r.record_id}: ${r.agent3.final_class} (Confidence: ${((r.agent1?.confidence || 0) * 100).toFixed(0)}%, Status: ${r.agent3.evidence_status})`,
      });
    }
  });

  const filtered = logEntries.filter((l) => {
    if (level !== 'ALL' && l.level !== level) return false;
    if (query) return l.msg.toLowerCase().includes(query.toLowerCase());
    return true;
  });

  return (
    <div className="space-y-4 font-mono">
      {/* Top Filter and Telemetry Bar */}
      <div className="p-4 rounded-xl cyber-panel border border-cyan-500/20 flex flex-wrap items-center justify-between gap-3 shadow-lg">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-cyan-500/20 border border-cyan-400/40 glow-cyan">
            <ScrollText className="w-5 h-5 text-cyan-400" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              System Audit & Agent Event Stream
            </h2>
            <p className="text-xs text-slate-400 font-sans mt-0.5">
              Live progressive event telemetry from scanned flows only ({records.length} flows scanned)
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {(['ALL', 'BLOCK', 'POLICY', 'WARN', 'DETECT'] as const).map((lvl) => (
            <button
              key={lvl}
              onClick={() => setLevel(lvl)}
              className={`px-2.5 py-1 rounded text-[10px] font-bold transition-all cursor-pointer ${
                level === lvl
                  ? 'bg-cyan-500/30 border border-cyan-400 text-cyan-300 shadow-sm'
                  : 'bg-slate-850 border border-slate-700/80 text-slate-400 hover:text-slate-200'
              }`}
            >
              {lvl}
            </button>
          ))}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search audit trail..."
              className="bg-slate-900 border border-slate-700 rounded-lg pl-8 pr-3 py-1 text-xs text-slate-200 focus:outline-none focus:border-cyan-400 font-mono"
            />
          </div>
        </div>
      </div>

      {/* Log Terminal Window */}
      <div className="p-4 rounded-xl cyber-panel border border-cyan-500/20 shadow-lg h-[540px] flex flex-col justify-between">
        <div className="flex items-center justify-between border-b border-cyan-500/20 pb-2 mb-3 text-xs text-slate-400">
          <span className="flex items-center gap-2 text-cyan-300 font-bold">
            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
            LIVE PIPELINE STREAM ({filtered.length} events logged)
          </span>
          <span>Showing logs up to scanned flow #{records[records.length - 1]?.record_id || '0'}</span>
        </div>

        {filtered.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-slate-500 space-y-2">
            <ScrollText className="w-10 h-10 stroke-[1.5] text-slate-600" />
            <div className="text-sm font-semibold text-slate-400">
              {records.length === 0
                ? 'Ingestion queue awaiting start. Click "Start Scan" in Command Centre.'
                : 'No security events or anomalies detected in the scanned flows matching filter.'}
            </div>
            <div className="text-xs text-slate-500">
              Scanned {records.length} flows so far. Incoming threat detections and policies will appear here in real-time.
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto scrollbar-thin space-y-1.5 text-xs font-mono pr-2">
            {filtered.map((log) => {
              let badgeClass = 'bg-cyan-950 text-cyan-300 border-cyan-500/40';
              let Icon = Zap;

              if (log.level === 'BLOCK') {
                badgeClass = 'bg-rose-950/80 text-rose-400 border-rose-500/50 glow-rose';
                Icon = ShieldAlert;
              } else if (log.level === 'POLICY') {
                badgeClass = 'bg-amber-950/80 text-amber-300 border-amber-500/50';
                Icon = Zap;
              } else if (log.level === 'WARN') {
                badgeClass = 'bg-purple-950/80 text-purple-300 border-purple-500/50';
                Icon = Radio;
              }

              return (
                <div
                  key={log.id}
                  className="p-2.5 rounded-lg bg-[#070e1c]/80 border border-slate-800/80 flex items-start gap-3 hover:border-cyan-500/30 transition-colors"
                >
                  <span className="text-slate-500 text-[10px] whitespace-nowrap pt-0.5">
                    [{log.time}]
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[9px] font-black border uppercase tracking-wider shrink-0 flex items-center gap-1 ${badgeClass}`}
                  >
                    <Icon className="w-2.5 h-2.5" />
                    {log.level}
                  </span>
                  <span className="text-slate-200 leading-relaxed font-sans text-xs">
                    {log.msg}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-3 pt-2 border-t border-cyan-500/10 flex items-center justify-between text-[10px] text-slate-500">
          <span>Zero future leakage: audit trail strictly bounds on scanned causal horizon</span>
          <span>Buffer capacity: 10,000 entries</span>
        </div>
      </div>
    </div>
  );
};
