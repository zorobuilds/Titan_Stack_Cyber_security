import React, { useCallback, useState, useEffect } from 'react';
import { Database, Zap, Upload, CheckCircle2, AlertCircle, RefreshCw, Sparkles, FileSpreadsheet } from 'lucide-react';
import { FileDropZone } from '../components/FileDropZone';
import { errorText, readJson, uploadDataset, type UploadResult } from '../lib/upload';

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
  synthesized_metadata?: string[];
}

interface DatasetViewProps {
  /** Called after the backend switched dataset, so the rest of the app reloads it */
  onDatasetChanged: () => void;
}

export const DatasetView: React.FC<DatasetViewProps> = ({ onDatasetChanged }) => {
  const [datasetInfo, setDatasetInfo] = useState<DatasetInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  const fetchCurrentDataset = useCallback(async () => {
    try {
      setDatasetInfo(await readJson<DatasetInfo>(await fetch('/api/dataset/current')));
    } catch (err) {
      setStatusMsg({ type: 'error', text: errorText(err) });
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the fetch resolves
    void fetchCurrentDataset();
  }, [fetchCurrentDataset]);

  const run = async (action: () => Promise<string>) => {
    setLoading(true);
    setStatusMsg(null);
    try {
      const text = await action();
      setStatusMsg({ type: 'success', text });
      onDatasetChanged();
      await fetchCurrentDataset();
    } catch (err) {
      setStatusMsg({ type: 'error', text: errorText(err) });
    } finally {
      setLoading(false);
    }
  };

  const post = async (url: string) => readJson<UploadResult>(await fetch(url, { method: 'POST' }));
  const handleFile = (file: File) => run(async () => (await uploadDataset(file)).message);
  const handleResetDefault = () =>
    run(async () => {
      await post('/api/dataset/reset-default');
      return 'Official 200-flow test set loaded.';
    });
  const handleLoadEvalSample = () => run(async () => (await post('/api/dataset/load-sample-eval')).message);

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
            Dataset
          </h2>
          <p className="text-xs text-slate-400 font-sans mt-0.5">
            Upload flow records or switch between the bundled datasets
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-950/60 border border-cyan-500/40 text-cyan-300 text-xs font-bold">
            <Zap className="w-3.5 h-3.5 text-cyan-400" />
            <span>Polars</span>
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
              Columns are matched to the 78 CICIDS2017 flow features, then the file is replayed through the agents.
            </p>

            <FileDropZone busy={loading} onFile={handleFile} />
          </div>

          {/* Quick Preset Selector Buttons */}
          <div className="mt-4 pt-3 border-t border-cyan-500/20">
            <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold mb-2">
              Bundled datasets
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleResetDefault}
                disabled={loading}
                className="px-3 py-1.5 rounded-lg bg-cyan-950 hover:bg-cyan-900 border border-cyan-500/40 text-cyan-300 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>Official test set (200 flows)</span>
              </button>

              <button
                onClick={handleLoadEvalSample}
                disabled={loading}
                className="px-3 py-1.5 rounded-lg bg-purple-950 hover:bg-purple-900 border border-purple-500/40 text-purple-300 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Validation sample (300 flows)</span>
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
                {datasetInfo?.matched_features_count ?? '---'} / 78 matched
              </span>
            </div>
          </div>

          <p className="mt-3 text-[11px] text-slate-400 leading-snug font-sans">
            {datasetInfo?.synthesized_metadata?.includes('source_ip')
              ? 'This file has no source IPs. Placeholders are used, so correlation and blocking counts are not meaningful.'
              : 'Flows are replayed in order. Firewall rules are checked before each flow is analysed.'}
          </p>
        </div>
      </div>

      {/* Feature Dictionary Explorer */}
      <div className="p-4 rounded-xl cyber-panel border border-cyan-500/20 shadow-lg">
        <div className="flex items-center justify-between mb-3 border-b border-cyan-500/20 pb-2">
          <div className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-cyan-400" />
            Flow features ({filtered.length} of {features.length})
          </div>
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search feature name..."
            className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-1 text-xs text-slate-200 focus:border-cyan-400 focus:outline-none font-mono"
          />
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-2">
          {filtered.map((feat, i) => (
            <div
              key={i}
              className="p-2 rounded-lg bg-[#091124] border border-slate-800 text-xs text-slate-300 truncate"
              title={feat}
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
