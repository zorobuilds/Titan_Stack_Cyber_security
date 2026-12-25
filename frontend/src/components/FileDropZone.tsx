import React, { useRef, useState } from 'react';
import { FileSpreadsheet, Loader2 } from 'lucide-react';

interface FileDropZoneProps {
  onFile: (file: File) => void;
  busy?: boolean;
  file?: File | null;
}

/** Click, keyboard or drag-and-drop file picker for CSV and Parquet */
export const FileDropZone: React.FC<FileDropZoneProps> = ({ onFile, busy = false, file }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const Icon = busy ? Loader2 : FileSpreadsheet;

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="Choose a CSV or Parquet file"
      onClick={() => !busy && inputRef.current?.click()}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !busy) {
          e.preventDefault();
          inputRef.current?.click();
        }
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const dropped = e.dataTransfer.files[0];
        if (dropped && !busy) onFile(dropped);
      }}
      className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors ${
        over ? 'border-cyan-300 bg-cyan-500/15' : 'border-cyan-500/40 hover:border-cyan-400 bg-[#0c1834]/50'
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".csv,.parquet"
        className="hidden"
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => {
          const picked = e.target.files?.[0];
          e.target.value = ''; // allow picking the same file again
          if (picked) onFile(picked);
        }}
      />
      <Icon className={`w-8 h-8 text-cyan-400 mx-auto mb-2 ${busy ? 'animate-spin' : ''}`} />
      <div className="text-xs font-bold text-slate-200 break-all">
        {busy ? 'Processing dataset…' : (file?.name ?? 'Click or drop a .csv or .parquet file')}
      </div>
      <div className="text-[11px] text-slate-400 mt-1">
        {file ? `${(file.size / 1024).toFixed(1)} KB` : 'Up to 100 MB and 20,000 flows'}
      </div>
    </div>
  );
};
