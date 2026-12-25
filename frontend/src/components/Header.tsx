import React, { useState, useEffect, useRef } from 'react';
import { Shield, Search, Download, Upload, Bot } from 'lucide-react';

interface HeaderProps {
  /** Jumps to the first matching flow; returns false when nothing matches */
  onSearch: (q: string) => boolean;
  onOpenSubmissions: () => void;
  onOpenUpload: () => void;
  onOpenCopilot: () => void;
  isStreaming: boolean;
  isConnected: boolean;
}

const actionClass =
  'flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-mono whitespace-nowrap transition-colors cursor-pointer';

export const Header: React.FC<HeaderProps> = ({
  onSearch,
  onOpenSubmissions,
  onOpenUpload,
  onOpenCopilot,
  isStreaming,
  isConnected,
}) => {
  const [now, setNow] = useState(() => new Date());
  const [query, setQuery] = useState('');
  const [noMatch, setNoMatch] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const status = !isConnected
    ? { label: 'OFFLINE', cls: 'bg-rose-950/40 border-rose-500/40 text-rose-300', dot: 'bg-rose-500' }
    : isStreaming
      ? { label: 'STREAMING', cls: 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300', dot: 'bg-emerald-400 animate-pulse' }
      : { label: 'READY', cls: 'bg-cyan-950/40 border-cyan-500/40 text-cyan-300', dot: 'bg-cyan-400' };

  return (
    <header className="h-16 shrink-0 border-b border-cyan-500/20 bg-[#070d1d]/90 backdrop-blur-md px-4 flex items-center gap-4 select-none z-30">
      {/* Brand */}
      <div className="flex items-center gap-3 shrink-0">
        <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500/20 to-blue-600/30 border border-cyan-400/50 glow-cyan">
          <Shield className="w-6 h-6 text-cyan-400" />
        </div>
        <div className="whitespace-nowrap">
          <div className="text-lg leading-tight font-black tracking-wider text-white font-mono">
            CyberSentinel <span className="text-cyan-400 font-sans">X</span>
          </div>
          <p className="hidden 2xl:block text-[11px] text-slate-400 font-medium tracking-tight">
            Multi-Agent Network Intrusion Detection &amp; Adaptive Defense
          </p>
        </div>
      </div>

      {/* Search: applied on Enter so typing never moves the replay */}
      <form
        className="flex-1 min-w-0 max-w-lg mx-auto relative group"
        onSubmit={(e) => {
          e.preventDefault();
          if (query.trim()) setNoMatch(!onSearch(query));
        }}
      >
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-cyan-400/70 group-focus-within:text-cyan-300" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setNoMatch(false);
          }}
          aria-label="Search flows"
          placeholder="Record, IP, class, policy"
          className={`w-full bg-[#0b1428]/80 border rounded-lg py-2 pl-9 pr-20 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-1 font-mono ${
            noMatch
              ? 'border-amber-400/60 focus:ring-amber-400/50'
              : 'border-cyan-500/25 focus:border-cyan-400 focus:ring-cyan-400/50'
          }`}
        />
        <span
          role="status"
          className={`absolute right-2 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded text-[10px] font-mono border ${
            noMatch ? 'text-amber-300 border-amber-500/40 bg-amber-950' : 'text-cyan-300 border-cyan-500/30 bg-cyan-950'
          }`}
        >
          {noMatch ? 'No match' : query ? 'Enter ↵' : '⌘ K'}
        </span>
      </form>

      <div className="flex items-center gap-2 shrink-0">
        <div className={`flex items-center gap-2 px-2.5 py-1.5 rounded-full border text-[11px] font-mono font-semibold ${status.cls}`}>
          <span className={`w-2 h-2 rounded-full ${status.dot}`} />
          {status.label}
        </div>

        <time className="hidden 2xl:block px-2 font-mono text-xs text-cyan-300/80 whitespace-nowrap tabular-nums">
          {now.toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })}{' '}
          {now.toLocaleTimeString('en-GB')}
        </time>

        <button
          onClick={onOpenCopilot}
          className={`${actionClass} bg-purple-500/15 hover:bg-purple-500/25 border-purple-400/40 text-purple-300`}
          title="Open Agent 8, the offline incident copilot"
        >
          <Bot className="w-3.5 h-3.5" /> Copilot
        </button>
        <button
          onClick={onOpenUpload}
          className={`${actionClass} bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-400/40 text-emerald-300`}
          title="Upload a CSV or Parquet traffic dataset"
        >
          <Upload className="w-3.5 h-3.5" /> Upload
        </button>
        <button
          onClick={onOpenSubmissions}
          className={`${actionClass} bg-cyan-500/15 hover:bg-cyan-500/25 border-cyan-400/40 text-cyan-300`}
          title="Download the CSV exports for this run"
        >
          <Download className="w-3.5 h-3.5" /> Submissions
        </button>

        <div className="flex items-center gap-2 pl-3 ml-1 border-l border-cyan-500/20 whitespace-nowrap">
          <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-cyan-600 to-blue-500 flex items-center justify-center font-bold text-xs text-white border border-cyan-300/40">
            AP
          </div>
          <div className="hidden xl:block">
            <div className="text-xs font-semibold text-white leading-tight">Arpit Panwar</div>
            <div className="text-[10px] text-cyan-400/80 font-mono">Team TitanStack</div>
          </div>
        </div>
      </div>
    </header>
  );
};
