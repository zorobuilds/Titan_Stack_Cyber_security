import React, { useEffect, useState } from 'react';
import type { AgentConfigMap, EvaluationSummary, ReplayFlowItem } from '../types';
import { ShieldAlert, Activity, GitMerge, Clock, ShieldCheck, Waves, Server, Bot } from 'lucide-react';
import { formatLatency, humanize } from '../lib/format';
import { readJson } from '../lib/upload';

interface AgentsViewProps {
  currentFlow: ReplayFlowItem | null;
}

interface SystemStatus {
  agents: { A6_ZeroDayDrift: string; A8_LlamaCopilot: string };
}

export const AgentsView: React.FC<AgentsViewProps> = ({ currentFlow }) => {
  const [selected, setSelected] = useState('A1');
  const [metrics, setMetrics] = useState<EvaluationSummary | null>(null);
  const [config, setConfig] = useState<AgentConfigMap | null>(null);
  const [status, setStatus] = useState<SystemStatus | null>(null);

  useEffect(() => {
    let active = true;
    const load = <T,>(url: string, apply: (data: T) => void) =>
      fetch(url)
        .then((res) => readJson<T>(res))
        .then((data) => active && apply(data))
        .catch(() => undefined); // the fields below fall back to '---'
    void load<EvaluationSummary>('/api/metrics', setMetrics);
    void load<{ config: AgentConfigMap }>('/api/config/agents', (d) => setConfig(d.config));
    void load<SystemStatus>('/api/status', setStatus);
    return () => {
      active = false;
    };
  }, []);

  const { agent1: a1, agent2: a2, agent3: a3, agent4: a4, agent5: a5, agent6: a6, agent7: a7 } = currentFlow ?? {};
  const skipped = currentFlow?.action === 'BLOCK' ? 'Skipped: the flow was already blocked' : '---';
  // The API reports e.g. "ONLINE (pytorch_cpu)"
  const engine = (value?: string) => value?.match(/\((.+)\)/)?.[1] ?? '---';
  const a8Engine = engine(status?.agents.A8_LlamaCopilot);
  const count = (n?: number) => n?.toLocaleString() ?? '---';

  const agents: {
    code: string;
    name: string;
    role: string;
    icon: typeof Bot;
    facts: [string, string][];
    live: [string, string][];
  }[] = [
    {
      code: 'A1',
      name: 'Threat Detection',
      role: 'Classifies each flow into five classes',
      icon: ShieldAlert,
      facts: [
        ['Method', 'XGBoost, histogram trees, balanced class weights'],
        ['Training flows', count(metrics?.train_samples)],
        ['Evaluation', metrics ? `${(metrics.accuracy * 100).toFixed(2)}% accuracy on ${count(metrics.eval_samples)} CICIDS2017 flows` : '---'],
        ['Limit', 'Reliable on attack types it was trained on, not on new families'],
      ],
      live: [
        ['Prediction', a1 ? `${a1.predicted_class} (${(a1.confidence * 100).toFixed(1)}%)` : '---'],
        ['Compute time', formatLatency(a1?.latency_ms)],
      ],
    },
    {
      code: 'A2',
      name: 'Anomaly Detection',
      role: 'Scores how unusual a flow is, without labels',
      icon: Activity,
      facts: [
        ['Method', 'Isolation Forest plus z-scores against a benign baseline'],
        ['Benign training flows', count(metrics?.benign_train_samples)],
        ['Threshold', config ? `${config.anomaly_threshold} flagged, ${config.extreme_anomaly_threshold} extreme` : '---'],
        ['Limit', 'Catches few attacks alone. Used as supporting evidence'],
      ],
      live: [
        ['Anomaly score', a2 ? `${a2.anomaly_score.toFixed(3)} (${a2.is_anomaly ? 'anomalous' : 'normal'})` : '---'],
        ['Largest deviations', a2?.top_features.map((f) => f.feature_name).join(', ') || 'None'],
        ['Compute time', formatLatency(a2?.latency_ms)],
      ],
    },
    {
      code: 'A3',
      name: 'Evidence Fusion',
      role: 'Combines A1 and A2 into one verdict',
      icon: GitMerge,
      facts: [
        ['Method', 'Fixed decision rules, no model'],
        ['Outputs', 'Final class, evidence status and a written reason'],
      ],
      live: [
        ['Verdict', a3 ? `${a3.final_class} (${humanize(a3.evidence_status).toLowerCase()})` : '---'],
        ['Reason', a3?.rationale ?? '---'],
        ['Compute time', formatLatency(a3?.latency_ms)],
      ],
    },
    {
      code: 'A4',
      name: 'Temporal Correlation',
      role: 'Links related flows from the same source',
      icon: Clock,
      facts: [
        ['Method', 'Sliding time window per source IP'],
        ['Window', config ? `${config.time_window_seconds} seconds` : '---'],
        ['Triggers', config ? `${config.port_sweep_threshold} ports for a sweep, ${config.flow_burst_threshold} flows for a burst` : '---'],
      ],
      live: [
        ['Pattern', a4 && currentFlow?.action !== 'BLOCK' ? humanize(a4.pattern_type) : skipped],
        ['Group', a4 && currentFlow?.action !== 'BLOCK' ? (a4.group_id ? `${a4.group_id} (${a4.member_records.length} flows)` : 'None') : skipped],
        ['Compute time', formatLatency(a4?.latency_ms)],
      ],
    },
    {
      code: 'A5',
      name: 'Adaptive Defense',
      role: 'Creates temporary firewall rules',
      icon: ShieldCheck,
      facts: [
        ['Rule', config ? `${humanize(config.system_mode === 'production' ? config.policy_action : 'BLOCK')} by ${config.system_mode === 'production' && config.policy_scope_type === 'SUBNET_24' ? '/24 subnet' : 'source IP'}` : '---'],
        ['Duration', config ? `${config.default_policy_expiry_window} flows` : '---'],
        ['Order', 'Existing rules are checked before a flow is analysed'],
        ['Scope', 'Simulated. No real firewall is changed'],
      ],
      live: [
        ['Action', currentFlow ? `${currentFlow.action}${currentFlow.applied_policy_id ? ` by ${currentFlow.applied_policy_id}` : ''}` : '---'],
        ['New rule', a5?.policy ? `${a5.policy.policy_id} for ${a5.policy.scope_value}` : 'None'],
        ['Compute time', formatLatency(a5?.latency_ms)],
      ],
    },
    {
      code: 'A6',
      name: 'Zero-Day and Drift',
      role: 'Experimental: watches for traffic unlike the baseline',
      icon: Waves,
      facts: [
        ['Method', 'Autoencoder reconstruction error and population stability index'],
        ['Runtime', engine(status?.agents.A6_ZeroDayDrift)],
        ['Thresholds', config ? `${config.autoencoder_threshold} score, ${config.psi_drift_threshold} PSI` : '---'],
        ['Limit', 'Experimental. Flags only a few percent of known attacks alone'],
      ],
      live: [
        ['Reconstruction score', a6 ? `${a6.reconstruction_score.toFixed(3)} (${a6.is_zero_day_candidate ? 'candidate' : 'normal'})` : '---'],
        ['Drift (PSI)', a6 ? `${a6.drift_psi.toFixed(3)} (${a6.drift_detected ? 'drift' : 'stable'})` : '---'],
        ['Compute time', formatLatency(a6?.latency_ms)],
      ],
    },
    {
      code: 'A7',
      name: 'Asset Guard',
      role: 'Stops rules from cutting off critical hosts',
      icon: Server,
      facts: [
        ['Method', 'Allowlist and destination port tiers'],
        ['Allowlist guard', config ? (config.enable_allowlist_guard ? 'On in Production mode' : 'Off') : '---'],
      ],
      live: [
        ['Target tier', a7 ? humanize(a7.dst_asset_tier) : skipped],
        ['Source allowlisted', a7 ? (a7.src_is_allowlisted ? 'Yes' : 'No') : skipped],
        ['Compute time', formatLatency(a7?.latency_ms)],
      ],
    },
    {
      code: 'A8',
      name: 'Incident Copilot',
      role: 'Explains a flow and drafts firewall rules, offline',
      icon: Bot,
      facts: [
        ['Engine now', a8Engine === 'deterministic_fallback' ? 'Rule-based (no LLM loaded)' : a8Engine],
        ['Optional engine', 'Fine-tuned Llama 3.2 3B, if installed locally'],
        ['Safety', 'A rule must target the flow’s own source IP or it is replaced'],
      ],
      live: [['How to use', 'Open Copilot in the header to ask about the current flow']],
    },
  ];

  const agent = agents.find((a) => a.code === selected)!;
  const AgentIcon = agent.icon;

  return (
    <div className="space-y-4 font-mono">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3" role="tablist" aria-label="Agents">
        {agents.map((a) => (
          <button
            key={a.code}
            role="tab"
            aria-selected={a.code === selected}
            onClick={() => setSelected(a.code)}
            className={`p-3 rounded-xl border text-left cursor-pointer transition-colors ${
              a.code === selected ? 'bg-[#0c1a36] border-cyan-400' : 'cyber-panel border-cyan-500/20 hover:border-cyan-400/50'
            }`}
          >
            <span className="flex items-center gap-2 text-xs font-bold text-white">
              <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/40 text-cyan-300">{a.code}</span>
              <span className="truncate">{a.name}</span>
            </span>
            <span className="block mt-1.5 text-[11px] leading-snug text-slate-400 font-sans">{a.role}</span>
          </button>
        ))}
      </div>

      <div className="p-5 rounded-2xl cyber-panel border border-cyan-500/30">
        <div className="flex items-center gap-3 border-b border-cyan-500/20 pb-4 mb-4">
          <div className="p-2.5 rounded-xl bg-cyan-500/20 border border-cyan-400/50">
            <AgentIcon className="w-5 h-5 text-cyan-300" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">
              {agent.code} {agent.name}
            </h2>
            <p className="text-xs text-slate-400 font-sans">{agent.role}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
          {(
            [
              ['How it works', agent.facts],
              [`Current flow ${currentFlow?.record_id ?? ''}`, agent.live],
            ] as const
          ).map(([title, rows]) => (
            <section key={title}>
              <h3 className="text-xs uppercase tracking-wider text-cyan-400 font-bold mb-2">{title}</h3>
              <dl className="space-y-2">
                {rows.map(([label, value]) => (
                  <div key={label} className="p-3 rounded-lg bg-[#091124] border border-slate-800 text-xs">
                    <dt className="text-slate-400">{label}</dt>
                    <dd className="text-slate-100 font-semibold mt-1 break-words">{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
};
