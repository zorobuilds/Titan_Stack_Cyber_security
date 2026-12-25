import React from 'react';
import { X, Download, Shield } from 'lucide-react';
import { useSubmissionFiles } from '../lib/useSubmissionFiles';

interface SubmissionsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SubmissionsModal: React.FC<SubmissionsModalProps> = ({ isOpen, onClose }) => {
  const { files, datasetName } = useSubmissionFiles(isOpen);
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Submission files"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 font-mono"
    >
      <div className="bg-[#091124] border border-cyan-400/40 rounded-2xl w-full max-w-xl max-h-full overflow-y-auto p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-cyan-500/20 pb-4 mb-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-xl bg-cyan-500/20 border border-cyan-400/50">
              <Shield className="w-5 h-5 text-cyan-300" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-white">Submission files</h2>
              <p className="text-xs text-slate-400 truncate">Run: {datasetName}</p>
            </div>
          </div>
          <button onClick={onClose} aria-label="Close" className="p-1.5 rounded-lg bg-slate-800/60 hover:bg-slate-700 text-slate-300 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <ul className="space-y-2.5">
          {files.map((file) => (
            <li key={file.name} className="p-3 rounded-xl bg-[#0d1832] border border-cyan-500/25 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-cyan-300">{file.name}</span>
                  <span className="text-[11px] text-slate-300">{file.rows}</span>
                </div>
                <p className="text-[11px] text-slate-400 font-sans mt-1">{file.desc}</p>
              </div>
              <a
                href={`/api/submissions/download/${file.name}`}
                download={file.name}
                className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-cyan-200 text-xs"
              >
                <Download className="w-3.5 h-3.5" /> Download
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};
