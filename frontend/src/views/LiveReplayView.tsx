import React, { useEffect, useRef, useState } from 'react';
import type { ReplayFlowItem } from '../types';
import { isThreat, protocolName } from '../lib/format';

/** Newest rows rendered at once; filters and search still cover every scanned flow */
const MAX_ROWS = 500;
import { Play, Pause, RotateCcw, SkipForward, FastForward, Search, ShieldAlert } from 'lucide-react';

interface LiveReplayViewProps {
  records: ReplayFlowItem[];
  currentIndex: number;
  totalDatasetCount: number;
  onSelectIndex: (idx: number) => void;
  isPlaying: boolean;
  onPlayToggle: () => void;
  onReset: () => void;
  onStepForward: () => void;
  onFastForwardAll: () => void;
}

export const LiveReplayView: React.FC<LiveReplayViewProps> = ({
  records,
  currentIndex,
  totalDatasetCount,
  onSelectIndex,
  isPlaying,
  onPlayToggle,
  onReset,
  onStepForward,
  onFastForwardAll,
}) => {
  const [filter, setFilter] = useState<'all' | 'blocked' | 'allowed' | 'attack'>('all');
  const [query, setQuery] = useState('');

  const currentFlow = records.length > 0 ? (records[currentIndex] || records[records.length - 1]) : null;

  const currentRow = useRef<HTMLTableRowElement>(null);
  useEffect(() => {
    currentRow.current?.scrollIntoView({ block: 'nearest' });
  }, [currentFlow?.record_id]);

  const filtered = records.filter((r) => {
    if (filter === 'blocked' && r.action !== 'BLOCK') return false;
    if (filter === 'allowed' && r.action === 'BLOCK') return false;
    if (filter === 'attack' && !isThreat(r)) return false;
    if (query) {
      const q = query.toLowerCase();
      return (
        r.record_id.toLowerCase().includes(q) ||
        r.source_ip.toLowerCase().includes(q) ||
        r.destination_ip.toLowerCase().includes(q) ||
        (r.agent3?.final_class.toLowerCase().includes(q) ?? false)
      );
    }
    return true;
  });

  return (
    <div className="space-y-4 font-mono">
      {/* Top Replay & Scanner Control Bar */}
      <div className="p-4 rounded-xl cyber-panel border border-cyan-500/25 flex flex-wrap items-center justify-between gap-3 shadow-lg">
        <div className="flex items-center gap-2.5">
          <button
            onClick={onPlayToggle}
            className={`px-3 py-1.5 rounded-xl border flex items-center gap-2 font-mono text-xs font-bold transition-all cursor-pointer ${
              isPlaying
                ? 'bg-amber-500/20 border-amber-400 text-amber-300 glow-amber'
                : 'bg-cyan-500/20 border-cyan-400 text-cyan-300 glow-cyan'
            }`}
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-cyan-300" />}
            <span>{isPlaying ? 'Pause' : 'Start replay'}</span>
          </button>

          <button
            onClick={onStepForward}
            disabled={isPlaying}
            className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 border border-slate-600/40 text-slate-300 transition-colors disabled:opacity-40 cursor-pointer"
            title="Scan Next Single Flow (+1)"
          >
            <SkipForward className="w-4 h-4" />
          </button>

          <button
            onClick={onFastForwardAll}
            className="px-2.5 py-1.5 rounded-xl bg-purple-950/80 hover:bg-purple-900 border border-purple-500/40 text-purple-300 text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
            title="Scan All Remaining Ingestion Queue Flows Instantly"
          >
            <FastForward className="w-3.5 h-3.5" />
            <span>Skip to end</span>
          </button>

          <button
            onClick={onReset}
            className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 border border-slate-600/40 text-slate-300 transition-colors cursor-pointer"
            title="Reset Pipeline Scan to Flow 1"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <div className="ml-3 pl-3 border-l border-slate-700/80 text-xs">
            <span className="text-slate-400">Scanned: </span>
            <strong className="text-cyan-400 font-bold">{records.length}</strong>
            <span className="text-slate-500"> / {totalDatasetCount} flows ({((records.length / (totalDatasetCount || 1)) * 100).toFixed(1)}%)</span>
          </div>
        </div>

        {/* Filters and Search */}
        <div className="flex items-center gap-2">
          {(['all', 'blocked', 'allowed', 'attack'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-mono uppercase tracking-wider transition-all cursor-pointer ${
                filter === f
                  ? 'bg-cyan-500/30 border border-cyan-400 text-cyan-300 font-bold'
                  : 'bg-slate-800/60 border border-slate-700 text-slate-400 hover:text-white'
              }`}
            >
              {f}
            </button>
          ))}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search IP, ID, Class..."
              className="bg-slate-900/80 border border-slate-700 rounded-lg pl-8 pr-3 py-1 text-xs text-slate-200 font-mono focus:border-cyan-400 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Main Flow Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Scanned Flows Table (8 cols) */}
        <div className="lg:col-span-8 rounded-xl cyber-panel border border-cyan-500/20 p-4 overflow-hidden flex flex-col h-[max(460px,calc(100vh-11.4rem))]">
          <div className="text-xs font-bold text-white font-mono uppercase tracking-wider mb-2 flex justify-between items-center">
            <span className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
              Scanned flows ({filtered.length > MAX_ROWS ? `latest ${MAX_ROWS} of ${filtered.length}` : filtered.length})
            </span>
            <span className="text-slate-500 text-[11px] font-normal">
              Click a row to inspect it
            </span>
          </div>

          <div className="flex-1 overflow-y-auto scrollbar-thin">
            <table className="w-full text-left font-mono text-xs">
              <thead className="bg-[#0b1428] text-slate-400 sticky top-0 border-b border-cyan-500/20 z-10">
                <tr>
                  <th className="py-2 px-3">#ID</th>
                  <th className="py-2 px-3">Time</th>
                  <th className="py-2 px-3">Source IP</th>
                  <th className="py-2 px-3">Dest IP</th>
                  <th className="py-2 px-3">A3 Verdict</th>
                  <th className="py-2 px-3">Action</th>
                  <th className="py-2 px-3">Applied Policy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filtered.slice(-MAX_ROWS).map((r) => {
                  const isCur = r.record_id === currentFlow?.record_id;
                  const isBlocked = r.action === 'BLOCK';
                  const a3Class = r.agent3?.final_class || 'BENIGN';
                  return (
                    <tr
                      key={r.record_id}
                      ref={isCur ? currentRow : undefined}
                      onClick={() => onSelectIndex(records.findIndex((x) => x.record_id === r.record_id))}
                      className={`cursor-pointer transition-colors ${
                        isCur
                          ? 'bg-cyan-950/70 border-l-4 border-cyan-400 font-semibold'
                          : 'hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="py-2 px-3 text-cyan-300 font-bold">#{r.record_id}</td>
                      <td className="py-2 px-3 text-slate-400">{r.time_offset}</td>
                      <td className="py-2 px-3 text-slate-200">{r.source_ip}</td>
                      <td className="py-2 px-3 text-slate-400">{r.destination_ip}</td>
                      <td className="py-2 px-3">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            a3Class === 'BENIGN'
                              ? 'bg-emerald-950 text-emerald-400'
                              : 'bg-cyan-950 text-cyan-300 border border-cyan-500/40'
                          }`}
                        >
                          {a3Class}
                        </span>
                      </td>
                      <td className="py-2 px-3">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-black ${
                            isBlocked
                              ? 'bg-rose-950 text-rose-400 border border-rose-500/40'
                              : 'bg-emerald-950 text-emerald-400'
                          }`}
                        >
                          {r.action}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-slate-400">
                        {r.applied_policy_id || '---'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Selected Record Deep-Dive Inspector (4 cols) */}
        <div className="lg:col-span-4 rounded-xl cyber-panel border border-cyan-500/20 p-4 overflow-y-auto h-[max(460px,calc(100vh-11.4rem))]">
          <div>
            <div className="flex items-center justify-between border-b border-cyan-500/20 pb-3 mb-3">
              <span className="font-mono text-sm font-bold text-white flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-cyan-400" />
                Record #{currentFlow?.record_id || '---'}
              </span>
              <span
                className={`px-2 py-0.5 rounded text-xs font-mono font-black ${
                  currentFlow?.action === 'BLOCK'
                    ? 'bg-rose-950 text-rose-400 border border-rose-500/50'
                    : 'bg-emerald-950 text-emerald-400'
                }`}
              >
                {currentFlow?.action || 'ALLOW'}
              </span>
            </div>

            <div className="space-y-2.5 font-mono text-xs">
              <div className="p-2.5 rounded-lg bg-[#091124] border border-cyan-500/20">
                <div className="text-[10px] text-slate-400 uppercase">Network 5-Tuple</div>
                <div className="text-slate-200 mt-1">
                  <strong>{currentFlow?.source_ip}:{currentFlow?.source_port}</strong>
                  <span className="text-cyan-400 mx-1.5">➔</span>
                  <strong>{currentFlow?.destination_ip}:{currentFlow?.destination_port}</strong>
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Protocol {protocolName(currentFlow?.protocol)}, time {currentFlow?.time_offset}
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-[#091124] border border-cyan-500/20">
                <div className="text-[10px] text-slate-400 uppercase">A1 Threat Decision</div>
                <div className="text-cyan-300 font-bold mt-1">
                  {currentFlow?.agent1?.predicted_class || '---'} (Confidence: {((currentFlow?.agent1?.confidence || 0) * 100).toFixed(1)}%)
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-[#091124] border border-cyan-500/20">
                <div className="text-[10px] text-slate-400 uppercase">A2 Anomaly Analysis</div>
                <div className="text-emerald-400 font-bold mt-1">
                  Score: {currentFlow?.agent2?.anomaly_score.toFixed(3) || '0.000'}
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-[#091124] border border-cyan-500/20">
                <div className="text-[10px] text-slate-400 uppercase">A3 Rationale</div>
                <div className="text-slate-300 text-[11px] mt-1 leading-relaxed">
                  {currentFlow?.agent3?.rationale || 'Awaiting evaluation'}
                </div>
              </div>

              {currentFlow?.applied_policy_id && (
                <div className="p-2.5 rounded-lg bg-rose-950/40 border border-rose-500/40">
                  <div className="text-[10px] text-rose-400 font-bold uppercase">Enforced Defense Policy</div>
                  <div className="text-rose-200 font-bold mt-0.5">
                    {currentFlow.applied_policy_id} ({currentFlow.action})
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
