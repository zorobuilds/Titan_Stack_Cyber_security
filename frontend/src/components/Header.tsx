import React, { useState, useEffect } from 'react';
import { Shield, Search, Download, Upload, Bot } from 'lucide-react';

interface HeaderProps {
  onSearchChange: (q: string) => void;
  searchQuery: string;
  onOpenSubmissions: () => void;
  onOpenUpload: () => void;
  onOpenCopilot: () => void;
  isStreaming: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  onSearchChange,
  searchQuery,
  onOpenSubmissions,
  onOpenUpload,
  onOpenCopilot,
  isStreaming: _isStreaming,
}) => {
  const [timeStr, setTimeStr] = useState('Fri, 31 Oct 2026  10:24:17 AM');

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const datePart = 'Fri, 31 Oct 2026';
      const timePart = now.toLocaleTimeString('en-US', { hour12: true });
      setTimeStr(`${datePart}  ${timePart}`);
    };
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <header className="h-16 border-b border-cyan-500/20 bg-[#070d1d]/90 backdrop-blur-md px-5 flex items-center justify-between select-none z-30 sticky top-0">
      {/* Brand & Subtitle */}
      <div className="flex items-center gap-3.5">
        <div className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500/20 to-blue-600/30 border border-cyan-400/50 glow-cyan">
          <Shield className="w-6 h-6 text-cyan-400" />
          <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-cyan-400 rounded-full animate-ping" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xl font-black tracking-wider text-white font-mono flex items-center gap-1.5">
              CyberSentinel <span className="text-cyan-400 text-2xl font-sans">X</span>
            </span>
          </div>
          <p className="text-[11px] text-slate-400 font-medium tracking-tight">
            Multi-Agent Network Intrusion Detection & Adaptive Defense
          </p>
        </div>
      </div>

      {/* Global Search Bar */}
      <div className="flex-1 max-w-md mx-8">
        <div className="relative group">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-cyan-400/70 group-focus-within:text-cyan-300 transition-colors" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search record ID, IP, policy, group..."
            className="w-full bg-[#0b1428]/80 border border-cyan-500/25 rounded-lg py-2 pl-10 pr-16 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400/50 transition-all font-mono shadow-inner"
          />
          <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1 px-1.5 py-0.5 rounded bg-cyan-950/60 border border-cyan-500/30 text-[10px] text-cyan-300 font-mono">
            <span>⌘</span>
            <span>K</span>
          </div>
        </div>
      </div>

      {/* Right Telemetry & Actions */}
      <div className="flex items-center gap-4">
        {/* Live Status Pill */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-950/40 border border-emerald-500/40 text-emerald-400 text-xs font-mono font-semibold glow-emerald">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
          </span>
          <span>LIVE</span>
        </div>

        {/* Competition Timestamp */}
        <div className="font-mono text-xs text-cyan-300/80 tracking-wide font-medium hidden xl:block">
          {timeStr}
        </div>

        {/* AI Copilot Button */}
        <button
          onClick={onOpenCopilot}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-500/15 hover:bg-purple-500/25 border border-purple-400/40 text-purple-300 text-xs font-mono transition-colors shadow-sm cursor-pointer"
          title="Open Air-Gapped Agent 8 Incident Copilot"
        >
          <Bot className="w-3.5 h-3.5 text-purple-400" />
          <span>AI Copilot</span>
        </button>

        {/* Upload Dataset Button */}
        <button
          onClick={onOpenUpload}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-emerald-300 text-xs font-mono transition-colors shadow-sm"
          title="Upload new CSV or Parquet traffic dataset"
        >
          <Upload className="w-3.5 h-3.5 text-emerald-400" />
          <span>Upload Dataset</span>
        </button>

        {/* Quick CSV Submissions Button */}
        <button
          onClick={onOpenSubmissions}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-cyan-300 text-xs font-mono transition-colors shadow-sm"
          title="Download Official Summit Submission CSVs"
        >
          <Download className="w-3.5 h-3.5 text-cyan-400" />
          <span>Submissions</span>
        </button>

        {/* User Profile */}
        <div className="flex items-center gap-2.5 pl-3 border-l border-cyan-500/20">
          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-cyan-600 to-blue-500 flex items-center justify-center font-bold text-xs text-white border border-cyan-300/40 shadow-sm">
            AP
          </div>
          <div className="text-left hidden lg:block">
            <div className="text-xs font-semibold text-white leading-tight">Arpit Panwar</div>
            <div className="text-[10px] text-cyan-400/80 font-mono">Team CyberSentinel</div>
          </div>
        </div>
      </div>
    </header>
  );
};
