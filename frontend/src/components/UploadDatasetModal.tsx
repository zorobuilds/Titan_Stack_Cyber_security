import React, { useState, useRef } from 'react';
import { Upload, X, FileSpreadsheet, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';

interface UploadDatasetModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUploadSuccess: () => void;
}

export const UploadDatasetModal: React.FC<UploadDatasetModalProps> = ({
  isOpen,
  onClose,
  onUploadSuccess,
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setError(null);
      setSuccessMsg(null);
    }
  };

  const handleUpload = async () => {
    if (!file) {
      setError('Please select a dataset file (.csv or .parquet).');
      return;
    }

    setUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/dataset/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || 'Failed to process dataset');
      }

      if (data.is_insufficient) {
        setSuccessMsg(`Uploaded with warnings: only ${data.matched_features_count}/78 features were matched. Records marked UNMAPPED / insufficient data.`);
      } else {
        setSuccessMsg(`Successfully uploaded! Matched ${data.matched_features_count}/78 features (${data.total_records} flows replayed).`);
      }
      setTimeout(() => {
        onUploadSuccess();
        onClose();
        setFile(null);
        setSuccessMsg(null);
      }, 2000);
    } catch (err: any) {
      setError(err.message || 'Error uploading file.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#091124] border border-cyan-400/40 rounded-2xl w-full max-w-lg p-6 shadow-2xl glow-blue font-mono">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-cyan-500/20 pb-4 mb-5">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-cyan-500/20 border border-cyan-400/50 glow-cyan">
              <Upload className="w-5 h-5 text-cyan-300" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Upload New Traffic Dataset</h2>
              <p className="text-xs text-slate-400 font-sans">
                Upload hidden flow records or validation CSV for live multi-agent scanning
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

        {/* Drop Zone */}
        <div
          onClick={() => fileInputRef.current?.click()}
          className="border-2 border-dashed border-cyan-500/40 hover:border-cyan-400 rounded-xl p-8 text-center cursor-pointer bg-[#0c1834]/50 hover:bg-[#0c1834]/80 transition-all mb-4"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.parquet"
            onChange={handleFileChange}
            className="hidden"
          />
          <FileSpreadsheet className="w-10 h-10 text-cyan-400 mx-auto mb-2 animate-bounce" />
          {file ? (
            <div>
              <div className="text-sm font-bold text-cyan-300">{file.name}</div>
              <div className="text-xs text-slate-400 mt-1">{(file.size / 1024).toFixed(1)} KB</div>
            </div>
          ) : (
            <div>
              <div className="text-xs font-bold text-slate-200">
                Click or drag & drop to choose a dataset
              </div>
              <div className="text-[10px] text-slate-400 mt-1">
                Supports .csv or .parquet containing network flow features
              </div>
            </div>
          )}
        </div>

        {/* Status Alerts */}
        {error && (
          <div className="p-3 rounded-lg bg-rose-950/60 border border-rose-500/50 text-rose-300 text-xs flex items-center gap-2 mb-4">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="p-3 rounded-lg bg-emerald-950/60 border border-emerald-500/50 text-emerald-300 text-xs flex items-center gap-2 mb-4">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleUpload}
            disabled={!file || uploading}
            className="px-5 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 text-slate-950 text-xs font-bold transition-all glow-cyan flex items-center gap-2"
          >
            {uploading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Scanning & Ingesting...</span>
              </>
            ) : (
              <>
                <Upload className="w-4 h-4" />
                <span>Upload & Start Live Replay</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
