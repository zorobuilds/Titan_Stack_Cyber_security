import React from 'react';
import { Play, Pause, SkipForward, RotateCcw, FastForward, Upload, Database } from 'lucide-react';
import type { ReplayFlowItem } from '../types';
import { protocolName } from '../lib/format';

interface LiveReplayWidgetProps {
  currentFlow: ReplayFlowItem | null;
  currentIndex: number;
  totalRecords: number;
  isPlaying: boolean;
  speed: number;
  datasetName: string;
  onPlayToggle: () => void;
  onStepForward: () => void;
  onFastForwardAll: () => void;
  onReset: () => void;
  onSpeedChange: (speed: number) => void;
  onOpenUpload: () => void;
}

export const LiveReplayWidget: React.FC<LiveReplayWidgetProps> = ({
  currentFlow,
  currentIndex,
  totalRecords,
  isPlaying,
  speed,
  datasetName,
  onPlayToggle,
  onStepForward,
  onFastForwardAll,
  onReset,
  onSpeedChange,
  onOpenUpload,
}) => {
  const scannedCount = totalRecords > 0 ? currentIndex + 1 : 0;
  const percent = totalRecords > 0 ? (scannedCount / totalRecords) * 100 : 0;
  const f = currentFlow?.features;
  const fields: [string, string][] = [
    ['Source', currentFlow?.source_ip ?? '---'],
    ['Target', currentFlow?.destination_ip ?? '---'],
    ['Protocol', protocolName(currentFlow?.protocol)],
    ['Ports', currentFlow ? `${currentFlow.source_port} → ${currentFlow.destination_port}` : '---'],
    ['Duration', f ? `${(f['Flow Duration'] / 1_000_000).toFixed(2)} s` : '---'],
    ['Packets', f ? (f['Total Fwd Packets'] + f['Total Backward Packets']).toLocaleString() : '---'],
  ];

  return (
    <div className="rounded-xl cyber-panel p-3 shadow-lg border border-cyan-500/20 font-mono">
      {/* Header and Controls */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <div className="min-w-0">
            <div className="text-[10px] uppercase tracking-wider text-cyan-400 font-bold whitespace-nowrap">
              Live Replay
            </div>
            <div className="text-sm font-bold text-cyan-300 truncate" title={currentFlow?.record_id}>
              {currentFlow?.record_id ?? 'No flow loaded'}
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={onReset}
              className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700/80 border border-slate-600/40 text-slate-300 transition-colors cursor-pointer"
              title="Reset to the first flow"
              aria-label="Reset to the first flow"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={onPlayToggle}
              className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
                isPlaying
                  ? 'bg-amber-500/20 border-amber-400 text-amber-300 glow-amber'
                  : 'bg-cyan-500/20 border-cyan-400 text-cyan-300 glow-cyan'
              }`}
              title={isPlaying ? 'Pause replay' : 'Start replay'}
              aria-label={isPlaying ? 'Pause replay' : 'Start replay'}
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-cyan-300" />}
            </button>
            <button
              onClick={onStepForward}
              disabled={isPlaying || currentIndex >= totalRecords - 1}
              className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700/80 border border-slate-600/40 text-slate-300 disabled:opacity-40 transition-colors cursor-pointer"
              title="Next flow"
              aria-label="Next flow"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={onFastForwardAll}
              className="p-1.5 rounded-lg bg-purple-950/80 hover:bg-purple-900/80 border border-purple-500/40 text-purple-300 transition-colors cursor-pointer"
              title="Skip to the last flow"
              aria-label="Skip to the last flow"
            >
              <FastForward className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Progress Bar with glowing scrubber */}
        <div className="w-full bg-slate-800/80 rounded-full h-1.5 mb-2 overflow-hidden border border-cyan-500/20">
          <div
            className="bg-gradient-to-r from-cyan-500 to-blue-500 h-full rounded-full transition-all duration-150 glow-cyan"
            style={{ width: `${percent}%` }}
          />
        </div>

        {/* Speed Controls & Dataset Banner */}
        <div className="flex items-center justify-between gap-3 text-[10px] text-slate-400 mb-2 pb-1.5 border-b border-cyan-500/10">
          <div className="flex items-center gap-1.5 min-w-0 whitespace-nowrap">
            <Database className="w-3 h-3 shrink-0 text-cyan-400" />
            <span className="truncate text-slate-300" title={datasetName}>
              {datasetName}
            </span>
            <span className="text-cyan-300 shrink-0">
              {scannedCount}/{totalRecords} ({percent.toFixed(0)}%)
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0" role="group" aria-label="Replay speed">
            {[1, 2, 5, 10].map((s) => (
              <button
                key={s}
                onClick={() => onSpeedChange(s)}
                className={`px-1.5 py-0.5 rounded text-[9px] font-bold transition-colors cursor-pointer ${
                  speed === s
                    ? 'bg-cyan-500/30 text-cyan-300 border border-cyan-400/50'
                    : 'bg-slate-800/50 text-slate-400 hover:text-slate-200'
                }`}
              >
                {s}x
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 5-tuple and flow telemetry */}
      <dl className="grid grid-cols-2 gap-x-4 text-[11px]">
        {fields.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-2 py-1 border-b border-slate-800/50 whitespace-nowrap min-w-0">
            <dt className="text-slate-400">{label}</dt>
            <dd className="text-slate-200 font-semibold truncate" title={value}>
              {value}
            </dd>
          </div>
        ))}
      </dl>

      <button
        onClick={onOpenUpload}
        className="w-full mt-2.5 py-1.5 px-3 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-emerald-300 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
      >
        <Upload className="w-3.5 h-3.5" />
        Upload dataset (.csv / .parquet)
      </button>
    </div>
  );
};
