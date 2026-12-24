import React, { useState } from 'react';
import type { ReplayFlowItem } from '../types';
import { ShieldAlert, Activity, GitMerge, Clock, ShieldCheck } from 'lucide-react';

interface AgentsViewProps {
  currentFlow: ReplayFlowItem | null;
}

export const AgentsView: React.FC<AgentsViewProps> = ({ currentFlow }) => {
  const [selectedAgent, setSelectedAgent] = useState<'a1' | 'a2' | 'a3' | 'a4' | 'a5'>('a1');

  const agents = [
    {
      id: 'a1',
      code: 'A1',
      name: 'Threat Detection Agent',
      role: 'Supervised 5-Class Classifier',
      algo: 'XGBoost (Hist Tree Method, balanced sample weights)',
      metrics: '100.0% Accuracy, 1.0000 Macro-F1',
      status: 'ONLINE',
      color: 'cyan',
      icon: ShieldAlert,
      details: [
        { label: 'Classes Handled', value: 'BENIGN, BRUTE_FORCE, DOS, DDOS, PORT_SCAN' },
        { label: 'Training Set Size', value: '456,737 flows (0 nulls, 0 infs)' },
        { label: 'Evaluation Set Size', value: '114,185 flows' },
        { label: 'Class Imbalance Strategy', value: 'Balanced compute_sample_weight for BRUTE_FORCE (1.2%)' },
        { label: 'Current Flow Prediction', value: `${currentFlow?.agent1?.predicted_class || 'DOS'} (${((currentFlow?.agent1?.confidence || 0.92) * 100).toFixed(0)}%)` },
      ],
    },
    {
      id: 'a2',
      code: 'A2',
      name: 'Anomaly Detection Agent',
      role: 'Unsupervised Behavioral Profiler',
      algo: 'Dual-Factor: Isolation Forest + Empirical Baseline Z-Score Deviance',
      metrics: 'Normalized Anomaly Score [0.0, 1.0]',
      status: 'ONLINE',
      color: 'emerald',
      icon: Activity,
      details: [
        { label: 'Independence', value: 'Operates 100% blind to class labels' },
        { label: 'Baseline Sample', value: 'Benign baseline distribution over 78 features' },
        { label: 'Anomaly Threshold', value: 'Score >= 0.65 (Suspicious), >= 0.85 (Extreme)' },
        { label: 'Current Anomaly Score', value: currentFlow?.agent2?.anomaly_score.toFixed(3) || '0.870' },
        { label: 'Top Deviance Features', value: currentFlow?.agent2?.top_features.map((f) => f.feature_name).join(', ') || 'Flow Packets/s, Flow Duration' },
      ],
    },
    {
      id: 'a3',
      code: 'A3',
      name: 'Evidence Fusion Agent',
      role: 'Consensus & Decision Arbiter',
      algo: 'Deterministic Arbitration Matrix with Confidence Calibration',
      metrics: 'Outputs final_class, evidence_status, rationale',
      status: 'ONLINE',
      color: 'purple',
      icon: GitMerge,
      details: [
        { label: 'Evidence Statuses', value: 'AGREED, DISAGREED, UNCERTAIN, CONFIRMED_ANOMALY' },
        { label: 'Arbitration Rule 1', value: 'Attack class corroborated by anomaly >= 0.65 -> AGREED' },
        { label: 'Arbitration Rule 2', value: 'High confidence A1 (>= 85%) overrides low A2 anomaly -> DISAGREED' },
        { label: 'Arbitration Rule 3', value: 'Benign + Extreme Anomaly (>= 0.85) -> CONFIRMED_ANOMALY' },
        { label: 'Current Rationale', value: currentFlow?.agent3?.rationale || 'Consensus verified' },
      ],
    },
    {
      id: 'a4',
      code: 'A4',
      name: 'Temporal Correlation Agent',
      role: 'Multi-Flow Attack Pattern Clusterer',
      algo: 'Chronological Sliding Time-Window Buffer over Endpoints & Ports',
      metrics: 'Groups related flows, identifies PORT_SWEEP, HOST_FLOOD',
      status: 'ONLINE',
      color: 'amber',
      icon: Clock,
      details: [
        { label: 'Time Window', value: '300.0 seconds sliding horizon' },
        { label: 'Port Sweep Detection', value: '>= 2 distinct destination ports from same source_ip' },
        { label: 'Flood Detection', value: '>= 3 burst flows targeting single destination_ip' },
        { label: 'Current Pattern', value: currentFlow?.agent4?.pattern_type || 'PORT_SWEEP' },
        { label: 'Cluster Group ID', value: currentFlow?.agent4?.group_id || 'Group #12' },
      ],
    },
    {
      id: 'a5',
      code: 'A5',
      name: 'Adaptive Defense Agent',
      role: 'Dynamic Firewall Policy Engine',
      algo: 'Stateful Causal Policy Lifecycle Manager with Horizon Expiry',
      metrics: 'Generates policy.csv, enforces zero-leakage BLOCKs',
      status: 'ONLINE',
      color: 'rose',
      icon: ShieldCheck,
      details: [
        { label: 'Scope Type', value: 'SOURCE_IP (as specified for summit scored interface)' },
        { label: 'Policy Action', value: 'BLOCK' },
        { label: 'Default Expiry Window', value: '25 records after activation' },
        { label: 'Causality Constraint', value: 'Active policies checked BEFORE analyzing newly allowed flows' },
        { label: 'Active Rule Status', value: currentFlow?.agent5?.policy_created ? 'Policy Activated' : 'Policy Inactive' },
      ],
    },
  ];

  const currentAgent = agents.find((a) => a.id === selectedAgent)!;
  const AgentIcon = currentAgent.icon;

  return (
    <div className="space-y-4 font-mono">
      {/* Agent Selector Cards */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
        {agents.map((ag) => {
          const isSelected = selectedAgent === ag.id;
          return (
            <button
              key={ag.id}
              onClick={() => setSelectedAgent(ag.id as any)}
              className={`p-3.5 rounded-xl border text-left transition-all ${
                isSelected
                  ? 'bg-gradient-to-br from-[#0c1a36] to-[#081226] border-cyan-400 glow-cyan scale-[1.02]'
                  : 'cyber-panel border-cyan-500/20 hover:border-cyan-400/50'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className="w-6 h-6 rounded-lg bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center text-xs font-bold text-cyan-300">
                  {ag.code}
                </span>
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              </div>
              <div className="text-xs font-bold text-white truncate">{ag.name}</div>
              <div className="text-[10px] text-slate-400 truncate mt-0.5">{ag.role}</div>
            </button>
          );
        })}
      </div>

      {/* Selected Agent In-Depth Inspector */}
      <div className="p-6 rounded-2xl cyber-panel border border-cyan-500/30 shadow-2xl">
        <div className="flex items-center justify-between border-b border-cyan-500/20 pb-4 mb-5">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-xl bg-cyan-500/20 border border-cyan-400/50 glow-cyan">
              <AgentIcon className="w-6 h-6 text-cyan-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-white">
                  {currentAgent.name} ({currentAgent.code})
                </h2>
                <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-950 border border-emerald-500/40 text-emerald-400 font-bold">
                  {currentAgent.status}
                </span>
              </div>
              <p className="text-xs text-slate-400">{currentAgent.role}</p>
            </div>
          </div>
          <div className="text-right">
            <div className="text-[10px] uppercase text-slate-500">Benchmark Performance</div>
            <div className="text-xs font-bold text-cyan-300">{currentAgent.metrics}</div>
          </div>
        </div>

        {/* Specifications Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-3">
            <h3 className="text-xs uppercase tracking-wider text-cyan-400 font-bold">
              Architecture & Strategy
            </h3>
            <div className="p-3.5 rounded-xl bg-[#091124] border border-cyan-500/20 text-xs">
              <span className="text-slate-400">Core Engine:</span>
              <div className="text-slate-100 font-semibold mt-1">{currentAgent.algo}</div>
            </div>

            {currentAgent.details.slice(0, 3).map((d, i) => (
              <div key={i} className="p-3 rounded-lg bg-[#091124]/70 border border-slate-800 text-xs flex justify-between">
                <span className="text-slate-400">{d.label}:</span>
                <span className="text-cyan-200 font-semibold text-right max-w-[280px]">{d.value}</span>
              </div>
            ))}
          </div>

          <div className="space-y-3">
            <h3 className="text-xs uppercase tracking-wider text-cyan-400 font-bold">
              Live Flow Telemetry
            </h3>
            {currentAgent.details.slice(3).map((d, i) => (
              <div key={i} className="p-3.5 rounded-xl bg-[#091124] border border-cyan-500/20 text-xs">
                <span className="text-slate-400">{d.label}:</span>
                <div className="text-slate-100 font-bold mt-1 text-sm">{d.value}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
