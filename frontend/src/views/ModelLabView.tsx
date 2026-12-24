import React, { useEffect, useState } from 'react';
import { Cpu, Award } from 'lucide-react';
import type { EvaluationSummary } from '../types';

const BENCHMARK_CLASSES = ['BENIGN', 'BRUTE_FORCE', 'DOS', 'DDOS', 'PORT_SCAN'];

export const ModelLabView: React.FC = () => {
  const [summary, setSummary] = useState<EvaluationSummary | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/metrics')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) {
          setSummary(data as EvaluationSummary);
        }
      })
      .catch((err) => console.error('Failed to fetch model metrics:', err));
    return () => {
      active = false;
    };
  }, []);

  const report = summary?.classification_report || {};
  const metrics = BENCHMARK_CLASSES.map((cls) => {
    const row = report[cls];
    return {
      cls,
      precision: row ? row.precision.toFixed(4) : '---',
      recall: row ? row.recall.toFixed(4) : '---',
      f1: row ? row['f1-score'].toFixed(4) : '---',
      support: row ? Math.round(row.support).toLocaleString() : '---',
      ok: row ? row['f1-score'] >= 0.99 : null,
    };
  });

  const evalCount = summary?.eval_samples?.toLocaleString() || '---';
  const macroF1 = summary ? summary.macro_f1.toFixed(4) : '---';
  const accuracyPct = summary ? `${(summary.accuracy * 100).toFixed(2)}%` : '---';

  return (
    <div className="space-y-4 font-mono">
      {/* Top Banner */}
      <div className="p-4 rounded-xl cyber-panel border border-cyan-500/20 flex flex-wrap items-center justify-between gap-3 shadow-lg">
        <div>
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Cpu className="w-4 h-4 text-cyan-400" />
            Model Lab
          </h2>
          <p className="text-xs text-slate-400 font-sans mt-0.5">
            Saved evaluation of the shipped A1 model on {evalCount} CICIDS2017 flows
          </p>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-purple-950/60 border border-purple-500/40 text-purple-300 text-xs font-bold glow-purple">
          <Award className="w-4 h-4" />
          <span>Macro F1: {macroF1} ({accuracyPct} Accuracy)</span>
        </div>
      </div>

      {/* Metrics Table */}
      <div className="p-4 rounded-xl cyber-panel border border-cyan-500/20 shadow-lg">
        <div className="text-xs font-bold text-white uppercase tracking-wider mb-3">
          Per-Class Validation Performance ({evalCount} evaluation flows)
        </div>

        <table className="w-full text-left text-xs font-mono">
          <thead className="bg-[#0b1428] text-slate-400 border-b border-cyan-500/20">
            <tr>
              <th className="py-2.5 px-4">Attack Class</th>
              <th className="py-2.5 px-4">Precision</th>
              <th className="py-2.5 px-4">Recall</th>
              <th className="py-2.5 px-4">F1-Score</th>
              <th className="py-2.5 px-4">Support (Flows)</th>
              <th className="py-2.5 px-4">Check</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {metrics.map((m) => (
              <tr key={m.cls} className="hover:bg-slate-800/40 transition-colors">
                <td className="py-3 px-4 font-bold text-cyan-300">{m.cls}</td>
                <td className="py-3 px-4 text-slate-200">{m.precision}</td>
                <td className="py-3 px-4 text-slate-200">{m.recall}</td>
                <td className="py-3 px-4 font-bold text-purple-300">{m.f1}</td>
                <td className="py-3 px-4 text-slate-400">{m.support}</td>
                <td className="py-3 px-4">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] border font-bold w-max ${
                      m.ok ? 'bg-emerald-950 border-emerald-500/40 text-emerald-400' : 'bg-slate-900 border-slate-600 text-slate-300'
                    }`}
                  >
                    {m.ok === null ? 'No data' : m.ok ? 'F1 ≥ 0.99' : 'F1 < 0.99'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 text-[11px] text-slate-400 font-sans leading-relaxed">
          These are attack types the model was trained on, from the same 2017 dataset. When a whole attack family is left
          out of training, detection drops sharply; see <code className="text-cyan-300">python -m backend.ml.verify_claims</code>.
        </p>
      </div>

      {/* Serialization Details */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="p-4 rounded-xl cyber-panel border border-cyan-500/20">
          <div className="text-xs uppercase text-cyan-400 font-bold mb-2">Saved Model Checkpoints</div>
          <div className="space-y-1.5 text-slate-300">
            <div>• <strong className="text-white">Threat Classifier:</strong> <code className="text-cyan-300">backend/saved_models/threat_detector.joblib</code></div>
            <div>• <strong className="text-white">Anomaly Scorer:</strong> <code className="text-cyan-300">backend/saved_models/anomaly_detector.joblib</code></div>
            <div>• <strong className="text-white">Robust Scaler:</strong> <code className="text-cyan-300">backend/saved_models/robust_scaler.joblib</code></div>
            <div>• <strong className="text-white">Feature Profiler:</strong> <code className="text-cyan-300">backend/saved_models/feature_stats.joblib</code></div>
          </div>
        </div>

        <div className="p-4 rounded-xl cyber-panel border border-cyan-500/20">
          <div className="text-xs uppercase text-cyan-400 font-bold mb-2">Training Configuration</div>
          <div className="space-y-1 text-slate-300">
            <div>• Engine: <span className="text-cyan-300 font-semibold">XGBoost (Hist) + Vectorized Batch Inference</span></div>
            <div>• Anomaly Strategy: <span className="text-emerald-300 font-semibold">{summary?.a2_mode || '---'}</span></div>
            <div>• Benign Baseline Flows: <span className="text-purple-300 font-semibold">{summary?.benign_train_samples?.toLocaleString() || '---'}</span></div>
            <div>• Training Latencies: <span className="text-slate-200 font-semibold">A1: {summary?.training_time_a1?.toFixed(2) || '--'}s | A2: {summary?.training_time_a2?.toFixed(2) || '--'}s</span></div>
          </div>
        </div>
      </div>
    </div>
  );
};
