import React from 'react';
import {
  LayoutDashboard,
  PlaySquare,
  Bot,
  Network,
  ShieldCheck,
  SearchCode,
  LineChart,
  Database,
  Cpu,
  Send,
  ScrollText,
  Settings,
} from 'lucide-react';

interface SidebarProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  isReplayRunning: boolean;
  isConnected: boolean;
  systemMode: string;
}

const navItems = [
  { id: 'command', label: 'Command Centre', icon: LayoutDashboard },
  { id: 'replay', label: 'Live Replay', icon: PlaySquare },
  { id: 'agents', label: 'Agents', icon: Bot },
  { id: 'graph', label: 'Network Graph', icon: Network },
  { id: 'policies', label: 'Policies', icon: ShieldCheck },
  { id: 'investigation', label: 'Investigation', icon: SearchCode },
  { id: 'analytics', label: 'Analytics', icon: LineChart },
  { id: 'dataset', label: 'Dataset', icon: Database },
  { id: 'model_lab', label: 'Model Lab', icon: Cpu },
  { id: 'submission', label: 'API Submission', icon: Send },
  { id: 'logs', label: 'Logs', icon: ScrollText },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onTabChange,
  isReplayRunning,
  isConnected,
  systemMode,
}) => {
  const rows = [
    {
      label: 'Backend',
      value: isConnected ? 'Online' : 'Offline',
      cls: isConnected ? 'text-emerald-400' : 'text-rose-400',
    },
    {
      label: 'Replay',
      value: isReplayRunning ? 'Streaming' : 'Idle',
      cls: isReplayRunning ? 'text-cyan-300' : 'text-slate-300',
    },
    {
      label: 'Mode',
      value: systemMode === 'production' ? 'Production' : 'Testing',
      cls: systemMode === 'production' ? 'text-amber-300' : 'text-cyan-300',
    },
  ];

  return (
    <aside className="w-52 bg-[#060a16]/95 border-r border-cyan-500/20 flex flex-col justify-between py-4 select-none shrink-0 overflow-y-auto gap-3">
      {/* Navigation Items */}
      <nav className="space-y-1 px-3">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onTabChange(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-all duration-150 ${
                isActive
                  ? 'bg-gradient-to-r from-blue-600/30 to-cyan-500/10 text-cyan-300 border border-cyan-400/40 glow-blue font-semibold'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40 border border-transparent'
              }`}
            >
              <Icon
                className={`w-4 h-4 ${
                  isActive ? 'text-cyan-400' : 'text-slate-400'
                }`}
              />
              <span className="tracking-wide">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Live system state */}
      <dl className="px-3 py-2.5 mx-3 rounded-xl bg-[#0b1428]/80 border border-cyan-500/20 space-y-1.5 text-[11px] font-mono">
        {rows.map((r) => (
          <div key={r.label} className="flex items-center justify-between whitespace-nowrap">
            <dt className="text-slate-400">{r.label}</dt>
            <dd className={`flex items-center gap-1.5 font-semibold ${r.cls}`}>
              <span className="w-1.5 h-1.5 rounded-full bg-current" />
              {r.value}
            </dd>
          </div>
        ))}
      </dl>
    </aside>
  );
};
