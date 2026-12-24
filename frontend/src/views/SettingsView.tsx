import React, { useState, useEffect } from 'react';
import { Settings as SettingsIcon, Save, RotateCcw, Shield, AlertCircle, CheckCircle2 } from 'lucide-react';
import type { AgentConfigMap } from '../types';

interface SettingsViewProps {
  onConfigUpdated?: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ onConfigUpdated }) => {
  const [systemMode, setSystemMode] = useState<'competition' | 'production'>('competition');
  const [a1Conf, setA1Conf] = useState(0.50);
  const [a2Anom, setA2Anom] = useState(0.65);
  const [a4Window, setA4Window] = useState(300);
  const [a5Expiry, setA5Expiry] = useState(25);
  const [backoffEnabled, setBackoffEnabled] = useState(true);
  const [allowlistEnabled, setAllowlistEnabled] = useState(true);
  const [policyAction, setPolicyAction] = useState<AgentConfigMap['policy_action']>('BLOCK');
  const [policyScope, setPolicyScope] = useState<AgentConfigMap['policy_scope_type']>('SOURCE_IP');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const applyConfigState = (cfg: AgentConfigMap) => {
    setSystemMode(cfg.system_mode);
    setA1Conf(cfg.threat_confidence_threshold);
    setA2Anom(cfg.anomaly_threshold);
    setA4Window(cfg.time_window_seconds);
    setA5Expiry(cfg.default_policy_expiry_window);
    setBackoffEnabled(cfg.enable_exponential_backoff);
    setAllowlistEnabled(cfg.enable_allowlist_guard);
    setPolicyAction(cfg.policy_action);
    setPolicyScope(cfg.policy_scope_type);
  };

  useEffect(() => {
    let active = true;
    fetch('/api/config/agents')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.config) {
          applyConfigState(data.config as AgentConfigMap);
        }
      })
      .catch((err) => console.error('Failed to load agent config:', err));
    return () => {
      active = false;
    };
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/config/agents', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          system_mode: systemMode,
          threat_confidence_threshold: a1Conf,
          anomaly_threshold: a2Anom,
          time_window_seconds: a4Window,
          default_policy_expiry_window: a5Expiry,
          enable_exponential_backoff: backoffEnabled,
          enable_allowlist_guard: allowlistEnabled,
          policy_action: policyAction,
          policy_scope_type: policyScope,
          re_evaluate: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || 'Failed to save configuration');
      }
      if (data.config) {
        applyConfigState(data.config as AgentConfigMap);
      }
      setStatusMsg({
        type: 'success',
        text: `Saved in ${systemMode === 'production' ? 'Production' : 'Testing'} mode. The dataset was replayed with these settings.`,
      });
      onConfigUpdated?.();
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to update agent configuration',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/config/agents/reset?re_evaluate=true', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || 'Failed to reset configuration');
      }
      if (data.config) {
        applyConfigState(data.config as AgentConfigMap);
      }
      setStatusMsg({ type: 'success', text: 'Defaults restored and dataset replayed.' });
      onConfigUpdated?.();
    } catch (err) {
      setStatusMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to reset configuration',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 font-mono">
      {/* Top Banner */}
      <div className="p-4 rounded-xl cyber-panel border border-cyan-500/20 flex flex-wrap items-center justify-between gap-3 shadow-lg">
        <div>
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <SettingsIcon className="w-4 h-4 text-cyan-400" />
            Settings
          </h2>
          <p className="text-xs text-slate-400 font-sans mt-0.5">
            Changes apply to the server and replay the current dataset
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleReset}
            disabled={saving}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-300 text-xs font-bold transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 text-xs font-bold transition-colors glow-cyan cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Applying...' : 'Save and replay'}</span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          className={`p-3 rounded-xl border flex items-center gap-2 text-xs ${
            statusMsg.type === 'success'
              ? 'bg-emerald-950/70 border-emerald-500/50 text-emerald-300'
              : 'bg-rose-950/70 border-rose-500/50 text-rose-300'
          }`}
        >
          {statusMsg.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* System Mode Switch */}
      <div className="p-4 rounded-xl cyber-panel border border-cyan-500/20 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-xs font-bold text-white flex items-center gap-2">
            <Shield className="w-4 h-4 text-purple-400" />
            Mode
          </div>
          <p className="text-[11px] text-slate-400 font-sans mt-0.5">
            <strong>Testing</strong> follows the competition rules: five classes, source-IP blocks only.{' '}
            <strong>Production</strong> adds longer blocks for repeat offenders, the allowlist guard and experimental zero-day labels.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {(['competition', 'production'] as const).map((m) => (
            <button
              key={m}
              onClick={() => setSystemMode(m)}
              className={`px-3 py-1.5 rounded-lg border text-xs font-bold uppercase cursor-pointer transition-all ${
                systemMode === m
                  ? 'bg-purple-500/25 border-purple-400 text-purple-200 glow-purple'
                  : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
              }`}
            >
              {m === 'competition' ? 'Testing' : 'Production'}
            </button>
          ))}
        </div>
      </div>

      {/* Settings Forms */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Agent 1 & Agent 2 Thresholds */}
        <div className="p-4 rounded-xl cyber-panel border border-cyan-500/20 space-y-4">
          <div className="text-xs font-bold text-cyan-300 uppercase tracking-wider border-b border-cyan-500/20 pb-2">
            Detection Agents (A1 & A2)
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-slate-300">Agent 1 Threat Confidence Threshold:</span>
              <span className="text-cyan-400 font-bold">{(a1Conf * 100).toFixed(0)}%</span>
            </div>
            <input
              type="range"
              min="0.30"
              max="0.95"
              step="0.05"
              value={a1Conf}
              onChange={(e) => setA1Conf(parseFloat(e.target.value))}
              className="w-full accent-cyan-400"
            />
            <span className="text-[11px] text-slate-400">Minimum probability required for A1 to assert attack verdict</span>
          </div>

          <div className="space-y-2 pt-2">
            <div className="flex justify-between text-xs">
              <span className="text-slate-300">Agent 2 Anomaly Detection Threshold:</span>
              <span className="text-emerald-400 font-bold">{a2Anom.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0.40"
              max="0.90"
              step="0.05"
              value={a2Anom}
              onChange={(e) => setA2Anom(parseFloat(e.target.value))}
              className="w-full accent-emerald-400"
            />
            <span className="text-[11px] text-slate-400">Normalized anomaly score required to flag behavioral deviance</span>
          </div>
        </div>

        {/* Agent 4 & Agent 5 Policy Dynamics */}
        <div className="p-4 rounded-xl cyber-panel border border-cyan-500/20 space-y-4">
          <div className="text-xs font-bold text-amber-300 uppercase tracking-wider border-b border-cyan-500/20 pb-2">
            Correlation & Defense (A4 & A5)
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-slate-300">Temporal Sliding Window (seconds):</span>
              <span className="text-amber-400 font-bold">{a4Window} s</span>
            </div>
            <input
              type="range"
              min="60"
              max="600"
              step="30"
              value={a4Window}
              onChange={(e) => setA4Window(parseInt(e.target.value, 10))}
              className="w-full accent-amber-400"
            />
            <span className="text-[11px] text-slate-400">How far back A4 looks for port sweeps and floods</span>
          </div>

          <div className="space-y-2 pt-2">
            <div className="flex justify-between text-xs">
              <span className="text-slate-300">Default Policy Expiry (flows):</span>
              <span className="text-rose-400 font-bold">{a5Expiry} records</span>
            </div>
            <input
              type="range"
              min="10"
              max="100"
              step="5"
              value={a5Expiry}
              onChange={(e) => setA5Expiry(parseInt(e.target.value, 10))}
              className="w-full accent-rose-400"
            />
            <span className="text-[11px] text-slate-400">Base TTL window (escalates 1x → 4x → 20x in Production backoff)</span>
          </div>

          {(
            [
              ['Rule action (Production)', policyAction, setPolicyAction, { BLOCK: 'Block', RATE_LIMIT: 'Rate limit', ALERT_ONLY: 'Alert only' }],
              ['Rule scope (Production)', policyScope, setPolicyScope, { SOURCE_IP: 'Source IP', SUBNET_24: '/24 subnet' }],
            ] as [string, string, (v: never) => void, Record<string, string>][]
          ).map(([label, value, set, options]) => (
            <label key={label} className="flex items-center justify-between text-xs text-slate-300">
              {label}
              <select
                value={value}
                disabled={systemMode !== 'production'}
                onChange={(e) => set(e.target.value as never)}
                className="bg-[#091124] border border-cyan-500/40 rounded-lg px-2 py-1 text-cyan-300 disabled:opacity-50"
              >
                {Object.entries(options).map(([v, text]) => (
                  <option key={v} value={v}>
                    {text}
                  </option>
                ))}
              </select>
            </label>
          ))}

          <div className="flex items-center justify-between pt-2 border-t border-slate-800">
            <span className="text-slate-300 text-xs">Longer blocks for repeat offenders (Production)</span>
            <input
              type="checkbox"
              checked={backoffEnabled}
              onChange={(e) => setBackoffEnabled(e.target.checked)}
              className="accent-amber-400 w-4 h-4 cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between">
            <span className="text-slate-300 text-xs">Allowlist guard (Production)</span>
            <input
              type="checkbox"
              checked={allowlistEnabled}
              onChange={(e) => setAllowlistEnabled(e.target.checked)}
              className="accent-emerald-400 w-4 h-4 cursor-pointer"
            />
          </div>

        </div>
      </div>
    </div>
  );
};
