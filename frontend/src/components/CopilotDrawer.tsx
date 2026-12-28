import React, { useState } from 'react';
import { Bot, Send, ShieldAlert, Terminal, X, Sparkles } from 'lucide-react';
import type { ReplayFlowItem } from '../types';
import type { CopilotState } from './3d/agentStates';

export interface CopilotIncidentBrief {
  arbitrated_verdict: string;
  confidence_level: string;
  mitre_tactic: string;
  mitre_technique_id: string;
  severity: string;
  recommended_action: string;
  recommended_scope: string;
  recommended_ttl_flows: number;
  root_cause_summary: string;
  firewall_rule_nft: string;
  suricata_rule: string;
  engine_backend: string;
  rule_validated: boolean;
}

interface CopilotDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  currentFlow: ReplayFlowItem | null;
  onCopilotStateChange?: (state: CopilotState) => void;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  incident?: CopilotIncidentBrief;
}

export const CopilotDrawer: React.FC<CopilotDrawerProps> = ({
  isOpen,
  onClose,
  currentFlow,
  onCopilotStateChange,
}) => {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'init',
      role: 'assistant',
      text: 'Ask about the current flow, its MITRE ATT&CK mapping, or the firewall rule for it. Everything runs on this machine.',
    },
  ]);

  if (!isOpen) return null;

  const runCopilot = async (payload: { record_id?: string; question?: string; max_seq?: number }, userLabel: string) => {
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: userLabel }]);
    setLoading(true);
    onCopilotStateChange?.({
      loading: true,
      recordId: payload.record_id ?? null,
      severity: null,
      mitreTechniqueId: null,
      error: null,
    });
    try {
      const res = await fetch('/api/copilot/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || 'Copilot analysis failed');
      }
      const incident = data.incident as CopilotIncidentBrief | undefined;
      onCopilotStateChange?.({
        loading: false,
        recordId: payload.record_id ?? data.record_id ?? null,
        severity: incident?.severity ?? null,
        mitreTechniqueId: incident?.mitre_technique_id ?? null,
        error: null,
      });
      const answerText =
        data.answer ||
        incident?.root_cause_summary ||
        'Incident brief generated.';
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: answerText,
          incident,
        },
      ]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach offline Copilot.';
      onCopilotStateChange?.({
        loading: false,
        recordId: payload.record_id ?? null,
        severity: null,
        mitreTechniqueId: null,
        error: msg,
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: msg,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleAnalyzeCurrent = () => {
    const recId = currentFlow?.record_id;
    const maxSeq = currentFlow?.seq;
    runCopilot(
      { record_id: recId, max_seq: maxSeq },
      `Analyze flow #${recId || 'latest'}`,
    );
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || loading) return;
    setQuestion('');
    runCopilot(
      {
        record_id: currentFlow?.record_id,
        question: trimmed,
        max_seq: currentFlow?.seq,
      },
      trimmed,
    );
  };

  return (
    <div role="dialog" aria-label="Incident copilot" className="fixed inset-y-0 right-0 w-full max-w-md bg-[#060b18]/98 border-l border-cyan-500/30 shadow-2xl z-50 flex flex-col font-mono backdrop-blur-xl">
      {/* Header */}
      <div className="p-4 border-b border-cyan-500/20 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-purple-500/20 border border-purple-400/40 glow-purple">
            <Bot className="w-5 h-5 text-purple-300" />
          </div>
          <div>
            <div className="text-sm font-bold text-white flex items-center gap-2">
              <span>Agent 8: Incident Copilot</span>
              <span className="px-1.5 py-0.5 rounded text-[9px] bg-emerald-950 border border-emerald-500/40 text-emerald-400">
                OFFLINE
              </span>
            </div>
            <div className="text-[10px] text-slate-400">
              Sees flows up to #{currentFlow?.record_id || '---'}
            </div>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 cursor-pointer"
          aria-label="Close Copilot Drawer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Quick Action Bar */}
      <div className="px-4 py-2.5 border-b border-slate-800/80 flex items-center justify-between gap-2 bg-[#091124]">
        <button
          onClick={handleAnalyzeCurrent}
          disabled={loading}
          className="flex-1 py-1.5 px-3 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 border border-purple-400/50 text-purple-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Incident brief for #{currentFlow?.record_id || 'latest'}</span>
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 scrollbar-thin text-xs">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`p-3 rounded-xl border ${
              m.role === 'user'
                ? 'bg-cyan-950/40 border-cyan-500/30 text-cyan-100 ml-6'
                : 'bg-[#091124] border-slate-800 text-slate-200 mr-2'
            }`}
          >
            <div className="leading-relaxed font-sans">{m.text}</div>

            {m.incident && (
              <div className="mt-3 pt-2.5 border-t border-slate-800 space-y-2 text-[11px]">
                <div className="flex flex-wrap gap-1.5">
                  <span className="px-2 py-0.5 rounded bg-rose-950 border border-rose-500/40 text-rose-300 font-bold flex items-center gap-1">
                    <ShieldAlert className="w-3 h-3" />
                    {m.incident.arbitrated_verdict} ({m.incident.severity})
                  </span>
                  <span className="px-2 py-0.5 rounded bg-purple-950 border border-purple-500/40 text-purple-300 font-bold">
                    {m.incident.mitre_technique_id} • {m.incident.mitre_tactic}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-emerald-950 border border-emerald-500/40 text-emerald-300">
                    {m.incident.engine_backend === 'deterministic_fallback' ? 'Rule-based (no LLM loaded)' : m.incident.engine_backend}
                  </span>
                </div>

                <div className="p-2 rounded bg-slate-950 border border-slate-800 text-[10px] text-cyan-300 break-words">
                  <div className="text-slate-400 uppercase mb-0.5 flex items-center gap-1">
                    <Terminal className="w-3 h-3" /> Validated nftables Rule
                  </div>
                  <code>{m.incident.firewall_rule_nft}</code>
                </div>

                <div className="p-2 rounded bg-slate-950 border border-slate-800 text-[10px] text-amber-300 break-words">
                  <div className="text-slate-400 uppercase mb-0.5">Validated Suricata Rule</div>
                  <code>{m.incident.suricata_rule}</code>
                </div>
              </div>
            )}
          </div>
        ))}
        {loading && (
          <div className="text-purple-300 text-xs animate-pulse px-2">
            Preparing the brief…
          </div>
        )}
      </div>

      {/* Input */}
      <form onSubmit={handleSend} className="p-3 border-t border-cyan-500/20 bg-[#070d1d] flex gap-2">
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about MITRE, root cause, or nftables rule..."
          className="flex-1 bg-[#0b1428] border border-cyan-500/30 rounded-lg px-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-400"
        />
        <button
          type="submit"
          disabled={loading || !question.trim()}
          className="px-3 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 text-slate-950 font-bold flex items-center justify-center cursor-pointer"
          aria-label="Send Copilot Query"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
