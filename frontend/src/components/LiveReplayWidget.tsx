import React from 'react';
import { Play, Pause, SkipForward, RotateCcw, FastForward, Upload, Database } from 'lucide-react';
import type { ReplayFlowItem } from '../types';

interface LiveReplayWidgetProps {
  currentFlow: ReplayFlowItem | null;
  currentIndex: number;
  totalRecords: number;
  isPlaying: boolean;
  speed: number;
  datasetName?: string;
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
  datasetName = 'records.csv (200 flows)',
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

  return (
    <div className="rounded-xl cyber-panel p-3.5 flex flex-col justify-between shadow-lg border border-cyan-500/20 font-mono">
      {/* Header and Controls */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] uppercase tracking-wider text-cyan-400 font-bold">
                Live Replay Scanner
              </span>
              <span className="px-1.5 py-0.2 rounded bg-cyan-950 text-cyan-300 text-[9px] border border-cyan-500/30">
                {scannedCount}/{totalRecords} Scanned ({percent.toFixed(0)}%)
              </span>
            </div>
            <div className="text-xs font-bold text-white flex items-center gap-2 mt-0.5">
              Current Flow:{' '}
              <span className="text-cyan-300 font-bold">
                #{currentFlow?.record_id || `F000001`}
              </span>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={onReset}
              className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700/80 border border-slate-600/40 text-slate-300 transition-colors cursor-pointer"
              title="Reset Scan to Flow 1"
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
              title={isPlaying ? 'Pause Continuous Scan' : 'Start Continuous Scan'}
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-cyan-300" />}
            </button>
            <button
              onClick={onStepForward}
              disabled={isPlaying}
              className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700/80 border border-slate-600/40 text-slate-300 disabled:opacity-40 transition-colors cursor-pointer"
              title="Scan Next Request (+1)"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={onFastForwardAll}
              className="p-1.5 rounded-lg bg-purple-950/80 hover:bg-purple-900/80 border border-purple-500/40 text-purple-300 transition-colors cursor-pointer"
              title="Fast Forward Scan to Completion (100%)"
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
        <div className="flex items-center justify-between text-[10px] text-slate-400 mb-2 pb-1.5 border-b border-cyan-500/10">
          <div className="flex items-center gap-1.5">
            <Database className="w-3 h-3 text-cyan-400" />
            <span className="truncate max-w-[140px] text-slate-300" title={datasetName}>
              {datasetName}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <span className="text-[9px] text-slate-500 mr-1">Speed:</span>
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

      {/* 5-Tuple & Flow Telemetry Grid */}
      <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs mb-2">
        <div className="flex justify-between py-0.5 border-b border-slate-800/50">
          <span className="text-slate-500">Source IP</span>
          <span className="text-slate-200 font-semibold truncate max-w-[110px]">
            {currentFlow?.source_ip || '---'}
          </span>
        </div>
        <div className="flex justify-between py-0.5 border-b border-slate-800/50">
          <span className="text-slate-500">Destination IP</span>
          <span className="text-slate-200 font-semibold truncate max-w-[110px]">
            {currentFlow?.destination_ip || '---'}
          </span>
        </div>
        <div className="flex justify-between py-0.5 border-b border-slate-800/50">
          <span className="text-slate-500">Protocol</span>
          <span className="text-cyan-300 font-bold">
            {currentFlow?.protocol === 6 ? 'TCP' : currentFlow?.protocol === 17 ? 'UDP' : `${currentFlow?.protocol || 'TCP'}`}
          </span>
        </div>
        <div className="flex justify-between py-0.5 border-b border-slate-800/50">
          <span className="text-slate-500">Ports</span>
          <span className="text-slate-300">
            {currentFlow ? `${currentFlow.source_port} ➔ ${currentFlow.destination_port}` : '---'}
          </span>
        </div>
        <div className="flex justify-between py-0.5 border-b border-slate-800/50">
          <span className="text-slate-500">Duration</span>
          <span className="text-emerald-400">
            {f ? `${(f['Flow Duration'] / 1_000_000).toFixed(2)} s` : '0.00 s'}
          </span>
        </div>
        <div className="flex justify-between py-0.5 border-b border-slate-800/50">
          <span className="text-slate-500">Packets</span>
          <span className="text-slate-200 font-bold">
            {f ? (f['Total Fwd Packets'] + f['Total Backward Packets']).toLocaleString() : '0'}
          </span>
        </div>
      </div>

      {/* Prominent Quick Upload Dataset Button */}
      <button
        onClick={onOpenUpload}
        className="w-full py-1.5 px-3 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-emerald-300 text-xs font-mono font-bold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm"
      >
        <Upload className="w-3.5 h-3.5 text-emerald-400" />
        <span>Upload New Dataset (.csv / .parquet)</span>
      </button>
    </div>
  );
};
