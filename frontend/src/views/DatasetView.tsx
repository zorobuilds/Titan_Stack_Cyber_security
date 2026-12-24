import React, { useState, useRef, useEffect } from 'react';
import { Database, Zap, Upload, CheckCircle2, AlertCircle, RefreshCw, Loader2, Sparkles, FileSpreadsheet } from 'lucide-react';

interface DatasetInfo {
  filename: string;
  source: string;
  total_records: number;
  allowed_count: number;
  blocked_count: number;
  policies_count: number;
  matched_features_count?: number;
  missing_features_count?: number;
  match_ratio?: number;
  is_insufficient?: boolean;
}

export const DatasetView: React.FC = () => {
  const [datasetInfo, setDatasetInfo] = useState<DatasetInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchCurrentDataset = async () => {
    try {
      const res = await fetch('/api/dataset/current');
      if (res.ok) {
        const data = await res.json();
        setDatasetInfo(data);
      }
    } catch (err) {
      console.error('Failed to fetch dataset info:', err);
    }
  };

  useEffect(() => {
    fetchCurrentDataset();
  }, []);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || !e.target.files[0]) return;
    const file = e.target.files[0];

    setLoading(true);
    setStatusMsg(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/dataset/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || 'Upload failed');
      }

      setStatusMsg({
        type: 'success',
        text: `Successfully ingested ${data.filename}! Replayed ${data.total_records} flows (${data.allowed_count} allowed, ${data.blocked_count} blocked).`,
      });
      fetchCurrentDataset();
    } catch (err: any) {
      setStatusMsg({
        type: 'error',
        text: err.message || 'Error uploading dataset file.',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleResetDefault = async () => {
    setLoading(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/dataset/reset-default', { method: 'POST' });
      await res.json();
      setStatusMsg({
        type: 'success',
        text: 'Reset to official hidden test dataset (200 records.csv flows).',
      });
      fetchCurrentDataset();
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to reset dataset' });
    } finally {
      setLoading(false);
    }
  };

  const handleLoadEvalSample = async () => {
    setLoading(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/dataset/load-sample-eval', { method: 'POST' });
      await res.json();
      setStatusMsg({
        type: 'success',
        text: 'Loaded 300 flows from CICIDS2017 validation partition for testing!',
      });
      fetchCurrentDataset();
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to load eval sample' });
    } finally {
      setLoading(false);
    }
  };

  const features = [
    'Destination Port', 'Flow Duration', 'Total Fwd Packets', 'Total Backward Packets',
    'Total Length of Fwd Packets', 'Total Length of Bwd Packets', 'Fwd Packet Length Max',
    'Fwd Packet Length Min', 'Fwd Packet Length Mean', 'Fwd Packet Length Std',
    'Bwd Packet Length Max', 'Bwd Packet Length Min', 'Bwd Packet Length Mean',
    'Bwd Packet Length Std', 'Flow Bytes/s', 'Flow Packets/s', 'Flow IAT Mean',
    'Flow IAT Std', 'Flow IAT Max', 'Flow IAT Min', 'Fwd IAT Total', 'Fwd IAT Mean',
    'Fwd IAT Std', 'Fwd IAT Max', 'Fwd IAT Min', 'Bwd IAT Total', 'Bwd IAT Mean',
    'Bwd IAT Std', 'Bwd IAT Max', 'Bwd IAT Min', 'Fwd PSH Flags', 'Bwd PSH Flags',
    'Fwd URG Flags', 'Bwd URG Flags', 'Fwd Header Length', 'Bwd Header Length',
    'Fwd Packets/s', 'Bwd Packets/s', 'Min Packet Length', 'Max Packet Length',
    'Packet Length Mean', 'Packet Length Std', 'Packet Length Variance', 'FIN Flag Count',
    'SYN Flag Count', 'RST Flag Count', 'PSH Flag Count', 'ACK Flag Count',
    'URG Flag Count', 'CWE Flag Count', 'ECE Flag Count', 'Down/Up Ratio',
    'Average Packet Size', 'Avg Fwd Segment Size', 'Avg Bwd Segment Size',
    'Fwd Header Length_duplicated_0', 'Fwd Avg Bytes/Bulk', 'Fwd Avg Packets/Bulk',
    'Fwd Avg Bulk Rate', 'Bwd Avg Bytes/Bulk', 'Bwd Avg Packets/Bulk',
    'Bwd Avg Bulk Rate', 'Subflow Fwd Packets', 'Subflow Fwd Bytes',
    'Subflow Bwd Packets', 'Subflow Bwd Bytes', 'Init_Win_bytes_forward',
    'Init_Win_bytes_backward', 'act_data_pkt_fwd', 'min_seg_size_forward',
    'Active Mean', 'Active Std', 'Active Max', 'Active Min', 'Idle Mean',
    'Idle Std', 'Idle Max', 'Idle Min'
  ];

  const filtered = features.filter((f) => f.toLowerCase().includes(searchTerm.toLowerCase()));

  return (
    <div className="space-y-4 font-mono">
      {/* Top Header */}
      <div className="p-4 rounded-xl cyber-panel border border-cyan-500/20 flex flex-wrap items-center justify-between gap-3 shadow-lg">
        <div>
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Database className="w-4 h-4 text-cyan-400" />
            Dataset Management & Rust Ingestion Pipeline
          </h2>
          <p className="text-xs text-slate-400 font-sans mt-0.5">
            Ingest custom flow CSV/Parquet files or switch benchmark partitions dynamically
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-950/60 border border-cyan-500/40 text-cyan-300 text-xs font-bold">
            <Zap className="w-3.5 h-3.5 text-cyan-400" />
            <span>Polars (Rust Engine) Active</span>
          </div>
        </div>
      </div>

      {/* Status Messages */}
      {statusMsg && (
        <div
          className={`p-3 rounded-xl border flex items-center gap-2 text-xs font-mono transition-all ${
            statusMsg.type === 'success'
              ? 'bg-emerald-950/70 border-emerald-500/50 text-emerald-300'
              : 'bg-rose-950/70 border-rose-500/50 text-rose-300'
          }`}
        >
          {statusMsg.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* DRAG-AND-DROP INGESTION HUB & PRESET SWITCHER */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Upload Zone (7 cols) */}
        <div className="lg:col-span-7 rounded-xl cyber-panel border border-cyan-500/30 p-5 flex flex-col justify-between">
          <div>
            <div className="text-xs font-bold text-white uppercase tracking-wider mb-1 flex items-center gap-2">
              <Upload className="w-4 h-4 text-cyan-400" />
              Upload New Traffic Dataset
            </div>
            <p className="text-xs text-slate-400 font-sans mb-3">
              Drop any network flow dataset (`.csv` or `.parquet`). The Rust engine normalizes 78 features and immediately loads it into the multi-agent scanner.
            </p>

            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-cyan-500/40 hover:border-cyan-400 rounded-xl p-6 text-center cursor-pointer bg-[#0c1834]/50 hover:bg-[#0c1834]/80 transition-all group"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.parquet"
                onChange={handleFileUpload}
                className="hidden"
              />
              <div className="flex flex-col items-center gap-2">
                <div className="p-3 rounded-full bg-cyan-500/10 group-hover:bg-cyan-500/20 text-cyan-400 transition-colors">
                  {loading ? (
                    <Loader2 className="w-6 h-6 animate-spin text-cyan-400" />
                  ) : (
                    <Upload className="w-6 h-6 text-cyan-400" />
                  )}
                </div>
                <div className="text-xs font-bold text-slate-200">
                  {loading ? 'Processing dataset with Polars engine...' : 'Click to select or drop CSV / Parquet file'}
                </div>
                <div className="text-[10px] text-slate-400 font-mono">
                  Supports records.csv, flows.parquet, or custom captured traffic
                </div>
              </div>
            </div>
          </div>

          {/* Quick Preset Selector Buttons */}
          <div className="mt-4 pt-3 border-t border-cyan-500/20">
            <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold mb-2">
              Quick Dataset Switcher Presets
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleResetDefault}
                disabled={loading}
                className="px-3 py-1.5 rounded-lg bg-cyan-950 hover:bg-cyan-900 border border-cyan-500/40 text-cyan-300 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>Load Official Hidden Test (200 flows)</span>
              </button>

              <button
                onClick={handleLoadEvalSample}
                disabled={loading}
                className="px-3 py-1.5 rounded-lg bg-purple-950 hover:bg-purple-900 border border-purple-500/40 text-purple-300 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Load Validation Set Sample (300 flows)</span>
              </button>
            </div>
          </div>
        </div>

        {/* Current Active Dataset Telemetry (5 cols) */}
        <div className="lg:col-span-5 rounded-xl cyber-panel border border-cyan-500/30 p-5 flex flex-col justify-between">
          <div>
            <div className="text-xs font-bold text-white uppercase tracking-wider mb-2 flex items-center gap-2">
              <Database className="w-4 h-4 text-emerald-400" />
              Active Loaded Dataset
            </div>

            <div className="p-3 rounded-lg bg-[#070e1c] border border-cyan-500/20 mb-3">
              <div className="text-[10px] text-slate-400 uppercase">Dataset Name</div>
              <div className="text-sm font-bold text-cyan-300 mt-0.5 truncate" title={datasetInfo?.filename}>
                {datasetInfo?.filename || 'Loading...'}
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                Source Type: <span className="text-slate-300 uppercase">{datasetInfo?.source || '---'}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2.5 rounded-lg bg-[#070e1c] border border-slate-800">
                <span className="text-[10px] text-slate-400">Total Flows</span>
                <div className="text-lg font-bold text-white mt-0.5">
                  {datasetInfo?.total_records ?? 0}
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-[#070e1c] border border-slate-800">
                <span className="text-[10px] text-slate-400">Policies Created</span>
                <div className="text-lg font-bold text-amber-400 mt-0.5">
                  {datasetInfo?.policies_count ?? 0}
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-[#070e1c] border border-slate-800">
                <span className="text-[10px] text-emerald-400">Allowed Flows</span>
                <div className="text-lg font-bold text-emerald-300 mt-0.5">
                  {datasetInfo?.allowed_count ?? 0}
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-[#070e1c] border border-slate-800">
                <span className="text-[10px] text-rose-400">Blocked Flows</span>
                <div className="text-lg font-bold text-rose-300 mt-0.5">
                  {datasetInfo?.blocked_count ?? 0}
                </div>
              </div>
            </div>

            {/* Feature Mapping Audit */}
            <div className="mt-3 p-2.5 rounded-lg bg-[#070e1c] border border-slate-800 flex items-center justify-between">
              <span className="text-[10px] text-slate-400 uppercase">Feature Mapping</span>
              <span className={`text-xs font-bold ${datasetInfo?.is_insufficient ? 'text-rose-400' : 'text-cyan-300'}`}>
                {datasetInfo?.matched_features_count ?? 78} / 78 features mapped
              </span>
            </div>
          </div>

          <div className="mt-3 text-[10px] text-slate-400 leading-tight">
            Strict Causality: Any loaded dataset is replayed in chronological order with active firewall checks prior to flow inspection.
          </div>
        </div>
      </div>

      {/* Feature Dictionary Explorer */}
      <div className="p-4 rounded-xl cyber-panel border border-cyan-500/20 shadow-lg h-[320px] flex flex-col justify-between">
        <div className="flex items-center justify-between mb-3 border-b border-cyan-500/20 pb-2">
          <div className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-cyan-400" />
            78 Permitted Network Flow Features ({filtered.length} features matching)
          </div>
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search feature name..."
            className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1 text-xs text-slate-200 focus:border-cyan-400 focus:outline-none font-mono"
          />
        </div>

        <div className="flex-1 overflow-y-auto scrollbar-thin grid grid-cols-1 md:grid-cols-3 gap-2 pr-1">
          {filtered.map((feat, i) => (
            <div
              key={i}
              className="p-2 rounded-lg bg-[#091124] border border-slate-800 text-xs text-slate-300 truncate hover:border-cyan-500/30"
            >
              <span className="text-cyan-400 mr-1.5 font-bold">{i + 1}.</span>
              <span>{feat}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
