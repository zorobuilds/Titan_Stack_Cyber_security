import React, { useCallback, useState, useEffect, useRef } from 'react';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { OrbitDeck } from './components/OrbitDeck';
import { LiveReplayWidget } from './components/LiveReplayWidget';
import { AgentTraceWidget } from './components/AgentTraceWidget';
import { ActivePoliciesWidget } from './components/ActivePoliciesWidget';
import { ChronologicalTimeline } from './components/ChronologicalTimeline';
import { FlowDetailsWidget } from './components/FlowDetailsWidget';
import { ThreatIntelligenceGraph } from './components/ThreatIntelligenceGraph';
import { SubmissionsModal } from './components/SubmissionsModal';
import { UploadDatasetModal } from './components/UploadDatasetModal';
import { CopilotDrawer } from './components/CopilotDrawer';

// Dedicated Tab Views
import { LiveReplayView } from './views/LiveReplayView';
import { AgentsView } from './views/AgentsView';
import { NetworkGraphView } from './views/NetworkGraphView';
import { PoliciesView } from './views/PoliciesView';
import { InvestigationView } from './views/InvestigationView';
import { AnalyticsView } from './views/AnalyticsView';
import { DatasetView } from './views/DatasetView';
import { ModelLabView } from './views/ModelLabView';
import { ApiSubmissionView } from './views/ApiSubmissionView';
import { LogsView } from './views/LogsView';
import { SettingsView } from './views/SettingsView';

import type { ReplayFlowItem, PolicyModel } from './types';
import { INITIAL_COPILOT_STATE, type CopilotState } from './components/3d/agentStates';

export const App: React.FC = () => {
  const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const initialTab = urlParams?.get('tab') || (typeof window !== 'undefined' ? window.location.hash.replace('#', '') : '') || 'command';
  const initialIndex = parseInt(urlParams?.get('idx') || '0', 10);

  const [records, setRecords] = useState<ReplayFlowItem[]>([]);
  const [policies, setPolicies] = useState<PolicyModel[]>([]);
  const [datasetName, setDatasetName] = useState<string>('');
  const [currentIndex, setCurrentIndex] = useState<number>(isNaN(initialIndex) ? 0 : initialIndex);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<number>(1);
  const [autoScroll, setAutoScroll] = useState<boolean>(true);
  const [systemMode, setSystemMode] = useState<string>('competition');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<string>(initialTab);
  const [isSubmissionsOpen, setIsSubmissionsOpen] = useState<boolean>(false);
  const [isUploadOpen, setIsUploadOpen] = useState<boolean>(false);
  const [isCopilotOpen, setIsCopilotOpen] = useState<boolean>(false);
  const [copilotState, setCopilotState] = useState<CopilotState>(INITIAL_COPILOT_STATE);
  const [loading, setLoading] = useState<boolean>(true);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const [wsReady, setWsReady] = useState<boolean>(false);

  const fetchReplayData = useCallback(async () => {
    try {
      const responses = await Promise.all(
        ['/api/replay/records', '/api/policies', '/api/dataset/current', '/api/config/agents'].map((u) => fetch(u)),
      );
      const failed = responses.find((res) => !res.ok);
      if (failed) throw new Error(`${new URL(failed.url).pathname} returned ${failed.status}`);
      const [recs, pols, dataset, config] = await Promise.all(responses.map((res) => res.json()));
      setRecords(recs);
      setPolicies(pols);
      setDatasetName(dataset.filename);
      setSystemMode(config.system_mode);
      // A shorter dataset must not leave the cursor past the end
      setCurrentIndex((prev) => Math.min(Math.max(0, prev), Math.max(0, recs.length - 1)));
      setLoadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the fetch resolves
    void fetchReplayData();
  }, [fetchReplayData]);

  // Connect WebSocket /ws/replay for live streaming playback
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws/replay`);
    wsRef.current = ws;

    ws.onopen = () => setWsReady(true);
    ws.onclose = () => {
      setWsReady(false);
      wsRef.current = null;
    };
    ws.onerror = () => setWsReady(false);
    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'FLOW_UPDATE' && typeof msg.index === 'number') {
          setCurrentIndex(msg.index);
        } else if (msg.type === 'REPLAY_FINISHED') {
          setIsPlaying(false);
        }
      } catch (err) {
        console.error('Invalid WebSocket replay frame:', err);
      }
    };

    return () => {
      ws.close();
    };
  }, []);

  // Fallback timer loop only if /ws/replay is unavailable
  useEffect(() => {
    if (isPlaying && !wsReady) {
      const intervalMs = Math.max(100, 1000 / speed);
      timerRef.current = setInterval(() => {
        setCurrentIndex((prev) => {
          if (prev < records.length - 1) {
            return prev + 1;
          }
          setIsPlaying(false);
          return prev;
        });
      }, intervalMs);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isPlaying, speed, records.length, wsReady]);

  const sendWsCmd = (payload: Record<string, unknown>) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  };

  const currentFlow = records[currentIndex] ?? null;

  // Scanned slice: ONLY requests scanned up to currentIndex are revealed
  const scannedRecords = records.slice(0, currentIndex + 1);

  const handleSearch = (value: string): boolean => {
    const q = value.toLowerCase().trim();
    const matches = (r: ReplayFlowItem) =>
      [r.record_id, r.source_ip, r.destination_ip, r.agent3?.final_class, r.agent4?.group_id, r.applied_policy_id].some(
        (field) => field?.toLowerCase().includes(q),
      );
    // Search forward from the current flow and wrap, so pressing Enter again finds the next match
    const order = records.map((_, i) => (currentIndex + 1 + i) % records.length);
    const found = order.find((i) => matches(records[i]));
    if (found === undefined) return false;
    handleSelectIndex(found);
    return true;
  };

  // Handlers
  const handlePlayToggle = () => {
    if (isPlaying) {
      sendWsCmd({ command: 'pause' });
      setIsPlaying(false);
      return;
    }
    if (records.length === 0) return;
    // Play at the end restarts from the first flow
    const start = currentIndex >= records.length - 1 ? 0 : currentIndex;
    setCurrentIndex(start);
    sendWsCmd({ command: 'set_speed', speed });
    sendWsCmd({ command: 'seek', index: start });
    sendWsCmd({ command: 'start' });
    setIsPlaying(true);
  };
  const handleStepForward = () => {
    if (currentIndex < records.length - 1) {
      const nextIdx = currentIndex + 1;
      setCurrentIndex(nextIdx);
      sendWsCmd({ command: 'seek', index: nextIdx });
    }
  };
  const handleFastForwardAll = () => {
    setIsPlaying(false);
    sendWsCmd({ command: 'pause' });
    const lastIdx = Math.max(0, records.length - 1);
    setCurrentIndex(lastIdx);
    sendWsCmd({ command: 'seek', index: lastIdx });
  };
  const handleReset = () => {
    setIsPlaying(false);
    setCurrentIndex(0);
    sendWsCmd({ command: 'reset' });
  };
  const handleSpeedChange = (newSpeed: number) => {
    setSpeed(newSpeed);
    sendWsCmd({ command: 'set_speed', speed: newSpeed });
  };
  const handleSelectIndex = (idx: number) => {
    setCurrentIndex(idx);
    setIsPlaying(false);
    sendWsCmd({ command: 'pause' });
    sendWsCmd({ command: 'seek', index: idx });
  };

  const handleDatasetChanged = () => {
    setCurrentIndex(0);
    setIsPlaying(false);
    sendWsCmd({ command: 'reset' });
    fetchReplayData();
  };

  return (
    <div className="h-screen w-screen bg-[#070b14] text-slate-100 flex flex-col font-sans overflow-hidden">
      {/* Top Cyber Command Header */}
      <Header
        onSearch={handleSearch}
        onOpenSubmissions={() => setIsSubmissionsOpen(true)}
        onOpenUpload={() => setIsUploadOpen(true)}
        onOpenCopilot={() => setIsCopilotOpen(true)}
        isStreaming={isPlaying}
        isConnected={wsReady}
      />

      <div className="flex flex-1 overflow-hidden">
        {/* Left Navigation Sidebar */}
        <Sidebar
          activeTab={activeTab}
          onTabChange={setActiveTab}
          isReplayRunning={isPlaying}
          isConnected={wsReady}
          systemMode={systemMode}
        />

        {/* Main Content Area */}
        <main className="flex-1 min-w-0 p-3.5 overflow-y-auto space-y-3.5 scrollbar-thin">
          {loading ? (
            <div className="h-[600px] flex items-center justify-center font-mono text-cyan-400">
              <div className="flex flex-col items-center gap-3">
                <div className="w-8 h-8 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin glow-cyan" />
                <span>Initializing CyberSentinel X Multi-Agent Runtime...</span>
              </div>
            </div>
          ) : loadError ? (
            <div role="alert" className="h-[60vh] flex flex-col items-center justify-center gap-3 font-mono text-sm text-slate-300">
              <span className="text-rose-300 font-bold">Could not load replay data</span>
              <span className="text-slate-400">{loadError}</span>
              <button
                onClick={() => void fetchReplayData()}
                className="px-4 py-2 rounded-lg border border-cyan-400/50 bg-cyan-500/15 text-cyan-300 cursor-pointer"
              >
                Try again
              </button>
            </div>
          ) : (
            <>
              {/* TAB 1: COMMAND CENTRE (Default Dashboard) */}
              {activeTab === 'command' && (
                <>
                  {/* Top row fills the space above the bottom widgets; the deck stretches to the right column */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 lg:min-h-[calc(100vh-18.6rem)]">
                    <div className="lg:col-span-7 2xl:col-span-8 min-w-0">
                      <OrbitDeck currentFlow={currentFlow} copilotState={copilotState} />
                    </div>

                    <div className="lg:col-span-5 2xl:col-span-4 min-w-0 flex flex-col gap-3">
                      <LiveReplayWidget
                        currentFlow={currentFlow}
                        currentIndex={currentIndex}
                        totalRecords={records.length}
                        isPlaying={isPlaying}
                        speed={speed}
                        datasetName={datasetName}
                        onPlayToggle={handlePlayToggle}
                        onStepForward={handleStepForward}
                        onFastForwardAll={handleFastForwardAll}
                        onReset={handleReset}
                        onSpeedChange={handleSpeedChange}
                        onOpenUpload={() => setIsUploadOpen(true)}
                      />

                      <AgentTraceWidget currentFlow={currentFlow} />

                      <ActivePoliciesWidget
                        policies={policies}
                        records={records}
                        currentSeq={currentFlow?.seq ?? 0}
                        onViewAll={() => setActiveTab('policies')}
                      />
                    </div>
                  </div>

                  {/* BOTTOM SECTION: Timeline, Flow Details, Threat Intelligence Graph (16px gap) */}
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5">
                    <ChronologicalTimeline
                      records={records}
                      currentIndex={currentIndex}
                      onSelectIndex={handleSelectIndex}
                      autoScroll={autoScroll}
                      onToggleAutoScroll={() => setAutoScroll((prev) => !prev)}
                    />

                    <FlowDetailsWidget currentFlow={currentFlow} />

                    <ThreatIntelligenceGraph currentFlow={currentFlow} records={scannedRecords} />
                  </div>
                </>
              )}

              {/* TAB 2: LIVE REPLAY (Displays scanned records up to current horizon) */}
              {activeTab === 'replay' && (
                <LiveReplayView
                  records={scannedRecords}
                  currentIndex={currentIndex}
                  totalDatasetCount={records.length}
                  onSelectIndex={handleSelectIndex}
                  isPlaying={isPlaying}
                  onPlayToggle={handlePlayToggle}
                  onReset={handleReset}
                  onStepForward={handleStepForward}
                  onFastForwardAll={handleFastForwardAll}
                />
              )}

              {/* TAB 3: AGENTS */}
              {activeTab === 'agents' && <AgentsView currentFlow={currentFlow} />}

              {/* TAB 4: NETWORK GRAPH */}
              {activeTab === 'graph' && <NetworkGraphView currentFlow={currentFlow} records={scannedRecords} />}

              {/* TAB 5: POLICIES */}
              {activeTab === 'policies' && (
                <PoliciesView
                  policies={policies}
                  records={records}
                  currentSeq={currentFlow?.seq ?? 0}
                  onOpenSubmissions={() => setIsSubmissionsOpen(true)}
                />
              )}

              {/* TAB 6: INVESTIGATION */}
              {activeTab === 'investigation' && <InvestigationView records={scannedRecords} />}

              {/* TAB 7: ANALYTICS */}
              {activeTab === 'analytics' && <AnalyticsView records={scannedRecords} />}

              {/* TAB 8: DATASET */}
              {activeTab === 'dataset' && <DatasetView onDatasetChanged={handleDatasetChanged} />}

              {/* TAB 9: MODEL LAB */}
              {activeTab === 'model_lab' && <ModelLabView />}

              {/* TAB 10: API SUBMISSION */}
              {activeTab === 'submission' && <ApiSubmissionView />}

              {/* TAB 11: LOGS (Only logs for requests scanned so far) */}
              {activeTab === 'logs' && <LogsView records={scannedRecords} />}

              {/* TAB 12: SETTINGS */}
              {activeTab === 'settings' && <SettingsView onConfigUpdated={fetchReplayData} />}
            </>
          )}
        </main>
      </div>

      {/* Submissions Modal */}
      <SubmissionsModal
        isOpen={isSubmissionsOpen}
        onClose={() => setIsSubmissionsOpen(false)}
      />

      {/* Dataset Upload Modal */}
      <UploadDatasetModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        onUploadSuccess={handleDatasetChanged}
      />

      {/* Agent 8 Air-Gapped Incident Copilot Drawer */}
      <CopilotDrawer
        isOpen={isCopilotOpen}
        onClose={() => setIsCopilotOpen(false)}
        currentFlow={currentFlow}
        onCopilotStateChange={setCopilotState}
      />
    </div>
  );
};

export default App;
