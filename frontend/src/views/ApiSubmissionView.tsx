import React from 'react';
import { Send, Download, FileText } from 'lucide-react';
import { useSubmissionFiles } from '../lib/useSubmissionFiles';

export const ApiSubmissionView: React.FC = () => {
  const { files, datasetName } = useSubmissionFiles();

  return (
    <div className="space-y-4 font-mono">
      <div className="p-4 rounded-xl cyber-panel border border-cyan-500/20 shadow-lg">
        <h2 className="text-sm font-bold text-white flex items-center gap-2">
          <Send className="w-4 h-4 text-cyan-400" />
          Submission Files
        </h2>
        <p className="text-xs text-slate-400 font-sans mt-0.5">
          Exports for the run loaded now: <span className="text-cyan-300">{datasetName}</span>. The hidden set has no
          labels, so accuracy on it is not known.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {files.map((file) => (
          <div key={file.name} className="p-4 rounded-xl cyber-panel border border-cyan-500/25 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-cyan-300 flex items-center gap-2">
                <FileText className="w-4 h-4" />
                {file.name}
              </span>
              <span className="px-2 py-0.5 rounded text-[11px] bg-cyan-950 border border-cyan-400/40 text-cyan-300 whitespace-nowrap">
                {file.rows}
              </span>
            </div>
            <p className="text-xs text-slate-300 font-sans">{file.desc}</p>
            <p className="text-[11px] text-slate-400 break-words flex-1">{file.columns}</p>
            <a
              href={`/api/submissions/download/${file.name}`}
              download={file.name}
              className="self-start flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-cyan-200 text-xs font-bold"
            >
              <Download className="w-3.5 h-3.5" /> Download
            </a>
          </div>
        ))}
      </div>
    </div>
  );
};
