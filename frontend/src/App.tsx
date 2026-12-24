import React, { useState, useEffect, useRef } from 'react';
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

export const App: React.FC = () => {
  const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const initialTab = urlParams?.get('tab') || (typeof window !== 'undefined' ? window.location.hash.replace('#', '') : '') || 'command';
  const initialIndex = parseInt(urlParams?.get('idx') || '0', 10);

  const [records, setRecords] = useState<ReplayFlowItem[]>([]);
  const [policies, setPolicies] = useState<PolicyModel[]>([]);
  const [datasetName, setDatasetName] = useState<string>('records.csv (200 flows)');
  const [currentIndex, setCurrentIndex] = useState<number>(isNaN(initialIndex) ? 0 : initialIndex);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<number>(1);
  const [autoScroll, setAutoScroll] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeTab, setActiveTab] = useState<string>(initialTab);
  const [isSubmissionsOpen, setIsSubmissionsOpen] = useState<boolean>(false);
  const [isUploadOpen, setIsUploadOpen] = useState<boolean>(false);
  const [isCopilotOpen, setIsCopilotOpen] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const [wsReady, setWsReady] = useState<boolean>(false);

  const fetchReplayData = async () => {
    try {
      const [recRes, polRes, dsRes] = await Promise.all([
        fetch('/api/replay/records'),
        fetch('/api/policies'),
        fetch('/api/dataset/current'),
      ]);

      if (recRes.ok) {
        const recData = await recRes.json();
        setRecords(recData);
      }
      if (polRes.ok) {
        const polData = await polRes.json();
        setPolicies(polData);
      }
      if (dsRes.ok) {
        const dsData = await dsRes.json();
        setDatasetName(dsData.filename);
      }
    } catch (err) {
      console.error('Failed to fetch replay data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [recRes, polRes, dsRes] = await Promise.all([
          fetch('/api/replay/records'),
          fetch('/api/policies'),
          fetch('/api/dataset/current'),
        ]);
        if (!active) return;
        if (recRes.ok) setRecords(await recRes.json());
        if (polRes.ok) setPolicies(await polRes.json());
        if (dsRes.ok) {
          const dsData = await dsRes.json();
          if (active) setDatasetName(dsData.filename);
        }
      } catch (err) {
        console.error('Failed to fetch replay data:', err);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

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

  const currentFlow = records.length > 0 ? records[currentIndex] : null;

  // Scanned slice: ONLY requests scanned up to currentIndex are revealed
  const scannedRecords = records.slice(0, currentIndex + 1);

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    if (!value.trim() || records.length === 0) return;
    const q = value.toLowerCase().trim();
    const foundIdx = records.findIndex(
      (r) =>
        r.record_id.toLowerCase().includes(q) ||
        r.source_ip.toLowerCase().includes(q) ||
        r.destination_ip.toLowerCase().includes(q) ||
        (r.agent3?.final_class.toLowerCase().includes(q) ?? false) ||
        (r.agent4?.group_id?.toLowerCase().includes(q) ?? false) ||
        r.applied_policy_id.toLowerCase().includes(q),
    );
    if (foundIdx !== -1) {
      setCurrentIndex(foundIdx);
      setIsPlaying(false);
      sendWsCmd({ command: 'pause' });
      sendWsCmd({ command: 'seek', index: foundIdx });
    }
  };

  // Handlers
  const handlePlayToggle = () => {
    setIsPlaying((prev) => {
      const next = !prev;
      if (next) {
        sendWsCmd({ command: 'set_speed', speed });
        sendWsCmd({ command: 'seek', index: currentIndex });
        sendWsCmd({ command: 'start' });
      } else {
        sendWsCmd({ command: 'pause' });
      }
      return next;
    });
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

  const handleUploadSuccess = () => {
    setCurrentIndex(0);
    setIsPlaying(false);
    sendWsCmd({ command: 'reset' });
    fetchReplayData();
  };

  return (
    <div className="h-screen w-screen bg-[#070b14] text-slate-100 flex flex-col font-sans select-none overflow-hidden">
      {/* Top Cyber Command Header */}
      <Header
        searchQuery={searchQuery}
        onSearchChange={handleSearchChange}
        onOpenSubmissions={() => setIsSubmissionsOpen(true)}
        onOpenUpload={() => setIsUploadOpen(true)}
        onOpenCopilot={() => setIsCopilotOpen(true)}
        isStreaming={isPlaying}
      />

      <div className="flex flex-1 overflow-hidden">
        {/* Left Navigation Sidebar */}
        <Sidebar
          activeTab={activeTab}
          onTabChange={setActiveTab}
          isReplayRunning={isPlaying}
        />

        {/* Main Content Area */}
        <main className="flex-1 p-3.5 overflow-y-auto space-y-3.5 scrollbar-thin">
          {loading ? (
            <div className="h-[600px] flex items-center justify-center font-mono text-cyan-400">
              <div className="flex flex-col items-center gap-3">
                <div className="w-8 h-8 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin glow-cyan" />
                <span>Initializing CyberSentinel X Multi-Agent Runtime...</span>
              </div>
            </div>
          ) : (
            <>
              {/* TAB 1: COMMAND CENTRE (Default Dashboard) */}
              {activeTab === 'command' && (
                <>
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    {/* 3D Holographic Orbit Deck (8 cols) */}
                    <div className="lg:col-span-8">
                      <OrbitDeck currentFlow={currentFlow} isReplayRunning={isPlaying} />
                    </div>

                    {/* Right Telemetry Stack (4 cols) - height matched to 3D stage */}
                    <div
                      className="lg:col-span-4 flex flex-col justify-between gap-3"
                      style={{ minHeight: 'clamp(520px, 62vh, 720px)' }}
                    >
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
                        currentRecordId={currentFlow?.record_id || 'F000001'}
                        onViewAll={() => setActiveTab('policies')}
                      />
                    </div>
                  </div>

                  {/* BOTTOM SECTION: Timeline, Flow Details, Threat Intelligence Graph (16px gap) */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
                    <ChronologicalTimeline
                      records={records}
                      currentIndex={currentIndex}
                      onSelectIndex={handleSelectIndex}
                      autoScroll={autoScroll}
                      onToggleAutoScroll={() => setAutoScroll((prev) => !prev)}
                    />

                    <FlowDetailsWidget currentFlow={currentFlow} />

                    <ThreatIntelligenceGraph currentFlow={currentFlow} />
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
                  currentRecordId={currentFlow?.record_id}
                  onOpenSubmissions={() => setIsSubmissionsOpen(true)}
                />
              )}

              {/* TAB 6: INVESTIGATION */}
              {activeTab === 'investigation' && <InvestigationView records={scannedRecords} />}

              {/* TAB 7: ANALYTICS */}
              {activeTab === 'analytics' && <AnalyticsView records={scannedRecords} policies={policies} />}

              {/* TAB 8: DATASET */}
              {activeTab === 'dataset' && <DatasetView />}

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
        onUploadSuccess={handleUploadSuccess}
      />

      {/* Agent 8 Air-Gapped Incident Copilot Drawer */}
      <CopilotDrawer
        isOpen={isCopilotOpen}
        onClose={() => setIsCopilotOpen(false)}
        currentFlow={currentFlow}
      />
    </div>
  );
};

export default App;
