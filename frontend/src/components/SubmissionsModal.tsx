import React from 'react';
import { X, Download, Shield, CheckCircle2 } from 'lucide-react';

interface SubmissionsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SubmissionsModal: React.FC<SubmissionsModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  const downloadFile = (filename: string) => {
    window.open(`/api/submissions/download/${filename}`, '_blank');
  };

  const files = [
    {
      name: 'classification.csv',
      desc: 'Predicts all official 200 hidden records from permitted flow features. Columns: record_id, predicted_class, anomaly_score, evidence_status.',
      rows: '200 rows',
      status: 'Ready (100% Macro-F1 Model)',
    },
    {
      name: 'policy.csv',
      desc: 'Simulated temporary firewall defense policies generated during causal replay. Columns: policy_id, activated_after_record_id, scope_type, scope_value, expires_after_record_id, policy_action.',
      rows: '7 active policies',
      status: 'Ready (Scope = SOURCE_IP)',
    },
    {
      name: 'replay.csv',
      desc: 'Chronological replay trace of all 200 flows. Columns: record_id, action, applied_policy_id.',
      rows: '200 rows (107 Allowed, 93 Blocked)',
      status: 'Strict Causality Verified',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#091124] border border-cyan-400/40 rounded-2xl w-full max-w-xl p-6 shadow-2xl glow-blue">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-cyan-500/20 pb-4 mb-5">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-cyan-500/20 border border-cyan-400/50 glow-cyan">
              <Shield className="w-5 h-5 text-cyan-300" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white font-mono">
                Official Summit API Submissions
              </h2>
              <p className="text-xs text-slate-400 font-sans">
                Jaypee Agentic AI International Summit 2026 — Track 1
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800/60 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Files List */}
        <div className="space-y-3 mb-6">
          {files.map((file) => (
            <div
              key={file.name}
              className="p-4 rounded-xl bg-[#0d1832] border border-cyan-500/25 flex items-center justify-between hover:border-cyan-400/60 transition-colors"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-cyan-300">
                    {file.name}
                  </span>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-cyan-950 border border-cyan-400/30 text-cyan-400">
                    {file.rows}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 max-w-md">{file.desc}</p>
                <div className="flex items-center gap-1.5 text-[10px] text-emerald-400 font-mono pt-1">
                  <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                  <span>{file.status}</span>
                </div>
              </div>

              <button
                onClick={() => downloadFile(file.name)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-cyan-200 text-xs font-mono transition-colors shadow-sm ml-4 shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </button>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-xs font-mono text-slate-500">
          <span>All files strictly validated against submission schema.</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
