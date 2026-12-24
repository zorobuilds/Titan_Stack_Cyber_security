import React, { useRef, useEffect } from 'react';
import type { ReplayFlowItem } from '../types';
import { Clock, ShieldCheck, ShieldAlert, Zap, Hourglass } from 'lucide-react';

interface ChronologicalTimelineProps {
  records: ReplayFlowItem[];
  currentIndex: number;
  onSelectIndex: (idx: number) => void;
  autoScroll: boolean;
  onToggleAutoScroll: () => void;
}

export const ChronologicalTimeline: React.FC<ChronologicalTimelineProps> = ({
  records,
  currentIndex,
  onSelectIndex,
  autoScroll,
  onToggleAutoScroll,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (autoScroll && containerRef.current) {
      const container = containerRef.current;
      const activeEl = container.querySelector('[data-active="true"]') as HTMLElement | null;
      if (activeEl) {
        // Horizontal scroll within container only - NEVER window vertical scroll
        const targetLeft = activeEl.offsetLeft - container.clientWidth / 2 + activeEl.clientWidth / 2;
        container.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
      }
    }
  }, [currentIndex, autoScroll]);

  const scannedCount = Math.min(currentIndex + 1, records.length);

  return (
    <div className="rounded-xl cyber-panel p-3.5 shadow-lg border border-cyan-500/20 flex flex-col justify-between h-[210px]">
      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <Clock className="w-3.5 h-3.5 text-cyan-400" />
          <span className="text-[11px] font-bold text-white uppercase tracking-wider font-mono">
            Chronological Replay Timeline
          </span>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-950/80 border border-cyan-500/30 text-cyan-300">
            {scannedCount}/{records.length} Scanned
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[10px] font-mono text-slate-400">Auto Scroll</span>
          <button
            onClick={onToggleAutoScroll}
            className={`w-8 h-4 rounded-full transition-colors relative ${
              autoScroll ? 'bg-cyan-500' : 'bg-slate-700'
            }`}
            title={autoScroll ? 'Disable Auto Scroll' : 'Enable Auto Scroll'}
          >
            <span
              className={`absolute top-0.5 left-0.5 w-3 h-3 rounded-full bg-white transition-transform ${
                autoScroll ? 'translate-x-4' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Horizontal Flow Timeline Capsule Strip */}
      <div
        ref={containerRef}
        className="flex items-center gap-2 overflow-x-auto pb-1 pt-1 scrollbar-thin select-none flex-1 items-center"
      >
        {records.map((r, idx) => {
          const isSelected = idx === currentIndex;
          const isScanned = idx <= currentIndex;

          // For unscanned flows: STRICTLY HIDE labels, verdicts and policies to prevent leakage
          if (!isScanned) {
            return (
              <button
                key={r.record_id}
                onClick={() => onSelectIndex(idx)}
                className="shrink-0 flex flex-col items-center px-2.5 py-1.5 rounded-xl border border-slate-800/80 bg-[#060a14]/60 text-slate-500 font-mono opacity-50 hover:opacity-80 transition-all cursor-pointer"
                title={`Flow #${r.record_id} (In Queue - Click to scan to this flow)`}
              >
                <div className="flex items-center gap-1 text-[10px] font-semibold text-slate-500 mb-0.5">
                  <span>#{r.record_id}</span>
                </div>
                <div className="text-[9px] font-mono text-slate-600 uppercase mb-1 flex items-center gap-1">
                  <Hourglass className="w-2.5 h-2.5" />
                  <span>QUEUED</span>
                </div>
                <span className="px-1.5 py-0.2 rounded text-[8px] font-mono border border-slate-800 bg-slate-900 text-slate-500">
                  PENDING
                </span>
              </button>
            );
          }

          // For scanned flows: show authentic multi-agent verdicts
          const a3Class = r.agent3?.final_class || 'BENIGN';
          const isBlocked = r.action === 'BLOCK';
          const isPolicyCreated = r.agent5?.policy_created;

          let badgeColor = 'bg-emerald-950/70 border-emerald-500/50 text-emerald-400';
          let actionLabel = 'ALLOW';
          let icon = <ShieldCheck className="w-2.5 h-2.5 text-emerald-400" />;

          if (isBlocked) {
            badgeColor = 'bg-rose-950/80 border-rose-500/60 text-rose-400';
            actionLabel = 'BLOCKED';
            icon = <ShieldAlert className="w-2.5 h-2.5 text-rose-400" />;
          } else if (isPolicyCreated) {
            badgeColor = 'bg-amber-950/80 border-amber-500/60 text-amber-300';
            actionLabel = 'POLICY CREATED';
            icon = <Zap className="w-2.5 h-2.5 text-amber-300" />;
          } else if (a3Class !== 'BENIGN') {
            badgeColor = 'bg-cyan-950/80 border-cyan-500/60 text-cyan-300';
            actionLabel = 'SUSPICIOUS';
          }

          return (
            <button
              key={r.record_id}
              data-active={isSelected}
              onClick={() => onSelectIndex(idx)}
              className={`shrink-0 flex flex-col items-center px-2.5 py-1.5 rounded-xl border font-mono transition-all duration-150 cursor-pointer ${
                isSelected
                  ? 'bg-cyan-950/95 border-cyan-400 glow-cyan scale-105 z-10 ring-1 ring-cyan-400'
                  : 'bg-[#091122]/90 border-slate-800 hover:border-cyan-500/50 opacity-95'
              }`}
            >
              <div className="flex items-center gap-1 text-[10px] font-bold text-slate-300 mb-0.5">
                <span className={isSelected ? 'text-cyan-300 font-black' : 'text-cyan-400'}>
                  #{r.record_id}
                </span>
              </div>
              <div className="text-[9px] font-semibold text-slate-300 uppercase mb-1 truncate max-w-[75px]">
                {a3Class}
              </div>
              <span className={`px-1.5 py-0.2 rounded text-[8px] font-black border flex items-center gap-1 ${badgeColor}`}>
                {icon}
                <span>{actionLabel}</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Footer Info */}
      <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 pt-1 border-t border-cyan-500/10">
        <span>Timeline causality strictly enforced • Unscanned flows masked</span>
        <span className="text-cyan-400">Click any scanned flow or queued flow to navigate</span>
      </div>
    </div>
  );
};
