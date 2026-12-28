import type { ReplayFlowItem } from '../../types';
import { humanize } from '../../lib/format';

export type AgentId = 'A1' | 'A2' | 'A3' | 'A4' | 'A5' | 'A6' | 'A7' | 'A8';

export type AgentStatus =
  | 'standby'
  | 'idle'
  | 'working'
  | 'done'
  | 'alert'
  | 'skipped';

export interface CopilotState {
  loading: boolean;
  recordId: string | null;
  severity: string | null;
  mitreTechniqueId: string | null;
  error?: string | null;
}

export interface AgentDisplayState {
  id: AgentId;
  role: string;
  color: string;
  experimental?: boolean;
  status: AgentStatus;
  line1: string;
  line2: string;
  /** True when A7 flags a protected/downgraded source (amber rather than red) */
  isProtected?: boolean;
  /** Human-readable status icon cue so colour is never the only signal */
  icon: 'off' | 'idle' | 'work' | 'ok' | 'alert' | 'protected' | 'skip';
}

export interface AgentMeta {
  id: AgentId;
  role: string;
  color: string;
  experimental?: boolean;
}

export const AGENT_METADATA: readonly AgentMeta[] = [
  { id: 'A1', role: 'Threat classifier', color: '#84cc16' },
  { id: 'A2', role: 'Anomaly check', color: '#059669', experimental: true },
  { id: 'A3', role: 'Verdict fusion', color: '#9333ea' },
  { id: 'A4', role: 'Burst correlation', color: '#eab308' },
  { id: 'A5', role: 'Rule writer', color: '#ec4899' },
  { id: 'A6', role: 'Drift and pattern', color: '#4f46e5', experimental: true },
  { id: 'A7', role: 'Server guard', color: '#f97316' },
  { id: 'A8', role: 'Offline explainer', color: '#c026d3' },
] as const;

export const INITIAL_COPILOT_STATE: CopilotState = {
  loading: false,
  recordId: null,
  severity: null,
  mitreTechniqueId: null,
  error: null,
};

function isNonBenign(label: string | undefined | null): boolean {
  if (!label) return false;
  return label.toUpperCase() !== 'BENIGN';
}

function makeStandby(meta: AgentMeta, reason = 'Standby'): AgentDisplayState {
  return {
    id: meta.id,
    role: meta.role,
    color: meta.color,
    experimental: meta.experimental,
    status: 'standby',
    line1: reason,
    line2: '---',
    icon: 'off',
  };
}

function makeNoData(meta: AgentMeta): AgentDisplayState {
  return {
    id: meta.id,
    role: meta.role,
    color: meta.color,
    experimental: meta.experimental,
    status: 'idle',
    line1: 'No data',
    line2: '---',
    icon: 'idle',
  };
}

function makeWorking(meta: AgentMeta, hint: string): AgentDisplayState {
  return {
    id: meta.id,
    role: meta.role,
    color: meta.color,
    experimental: meta.experimental,
    status: 'working',
    line1: hint,
    line2: 'Processing...',
    icon: 'work',
  };
}

/**
 * Pure state machine mapping real backend flow + power + copilot state to the 8 agents.
 * No three.js imports. Both the 3D scene and result cards read this output so they agree.
 *
 * `activeWorkingIds` optionally overrides specific agents to `'working'` during
 * paused/step choreography without losing settled values from other agents.
 */
export function deriveAgentStates(
  currentFlow: ReplayFlowItem | null,
  powered: boolean,
  copilotState: CopilotState | null = null,
  activeWorkingIds?: ReadonlySet<AgentId>,
): AgentDisplayState[] {
  const standby = !powered || !currentFlow;
  const blocked = currentFlow?.action === 'BLOCK';

  return AGENT_METADATA.map((meta): AgentDisplayState => {
    // A8 runs ONLY on analyst request, regardless of flow standby (though respects power off)
    if (meta.id === 'A8') {
      if (!powered) return makeStandby(meta, 'Standby');
      if (!copilotState) {
        return {
          ...meta,
          status: 'idle',
          line1: 'On request',
          line2: 'Ask Copilot',
          icon: 'idle',
        };
      }
      // Clear A8 when flow changes to a different record_id from the one it analysed
      const matchesFlow =
        !currentFlow || !copilotState.recordId || copilotState.recordId === currentFlow.record_id;

      if (copilotState.loading && matchesFlow) {
        return makeWorking(meta, 'Analyzing...');
      }
      if (!matchesFlow || (!copilotState.severity && !copilotState.mitreTechniqueId && !copilotState.error)) {
        return {
          ...meta,
          status: 'idle',
          line1: 'On request',
          line2: 'Ask Copilot',
          icon: 'idle',
        };
      }
      if (copilotState.error) {
        return {
          ...meta,
          status: 'idle',
          line1: 'Error',
          line2: copilotState.error,
          icon: 'idle',
        };
      }
      const sev = (copilotState.severity ?? 'INFO').toUpperCase();
      const isAlert = sev === 'HIGH' || sev === 'CRITICAL';
      return {
        ...meta,
        status: isAlert ? 'alert' : 'done',
        line1: sev,
        line2: copilotState.mitreTechniqueId ?? '---',
        icon: isAlert ? 'alert' : 'ok',
      };
    }

    if (standby || !currentFlow) {
      return makeStandby(meta, powered ? 'Waiting for flow' : 'Standby');
    }

    const isWorking = activeWorkingIds?.has(meta.id) ?? false;

    switch (meta.id) {
      case 'A1': {
        const a1 = currentFlow.agent1;
        if (!a1) return makeNoData(meta);
        if (isWorking) return makeWorking(meta, 'Classifying');
        const alert = isNonBenign(a1.predicted_class);
        return {
          ...meta,
          status: alert ? 'alert' : 'done',
          line1: a1.predicted_class,
          line2: `${(a1.confidence * 100).toFixed(1)}% conf`,
          icon: alert ? 'alert' : 'ok',
        };
      }

      case 'A2': {
        const a2 = currentFlow.agent2;
        if (!a2) return makeNoData(meta);
        if (isWorking) return makeWorking(meta, 'Checking');
        const alert = Boolean(a2.is_anomaly);
        return {
          ...meta,
          status: alert ? 'alert' : 'done',
          line1: a2.anomaly_score.toFixed(2),
          line2: alert ? 'Anomaly' : 'Normal',
          icon: alert ? 'alert' : 'ok',
        };
      }

      case 'A3': {
        const a3 = currentFlow.agent3;
        if (!a3) return makeNoData(meta);
        if (isWorking) return makeWorking(meta, 'Fusing');
        const alert = isNonBenign(a3.final_class);
        return {
          ...meta,
          status: alert ? 'alert' : 'done',
          line1: a3.final_class,
          line2: humanize(a3.evidence_status),
          icon: alert ? 'alert' : 'ok',
        };
      }

      case 'A4': {
        if (blocked) {
          return {
            ...meta,
            status: 'skipped',
            line1: 'Skipped: already blocked',
            line2: currentFlow.applied_policy_id || 'Firewall block',
            icon: 'skip',
          };
        }
        const a4 = currentFlow.agent4;
        if (!a4) return makeNoData(meta);
        if (isWorking) return makeWorking(meta, 'Correlating');
        const count = a4.member_records?.length ?? 0;
        const alert = Boolean(a4.group_id && count > 2);
        return {
          ...meta,
          status: alert ? 'alert' : 'done',
          line1: a4.group_id ?? humanize(a4.pattern_type),
          line2: `${count} flow${count === 1 ? '' : 's'}`,
          icon: alert ? 'alert' : 'ok',
        };
      }

      case 'A5': {
        if (blocked) {
          return {
            ...meta,
            status: 'skipped',
            line1: 'Skipped: already blocked',
            line2: currentFlow.applied_policy_id || 'No rule applied',
            icon: 'skip',
          };
        }
        const a5 = currentFlow.agent5;
        if (!a5) return makeNoData(meta);
        if (isWorking) return makeWorking(meta, 'Evaluating');
        const policyCreated = Boolean(a5.policy_created);
        const ruleId = a5.policy?.policy_id ?? (currentFlow.applied_policy_id || 'No rule');
        return {
          ...meta,
          status: policyCreated ? 'alert' : 'done',
          line1: policyCreated ? 'NEW RULE' : currentFlow.action,
          line2: ruleId,
          icon: policyCreated ? 'alert' : 'ok',
        };
      }

      case 'A6': {
        const a6 = currentFlow.agent6;
        if (!a6) return makeNoData(meta);
        if (isWorking) return makeWorking(meta, 'Scanning drift');
        const alert = Boolean(a6.is_zero_day_candidate || a6.drift_detected);
        return {
          ...meta,
          status: alert ? 'alert' : 'done',
          line1: `Score ${a6.reconstruction_score.toFixed(2)}`,
          line2: `PSI ${a6.drift_psi.toFixed(2)}${a6.is_zero_day_candidate ? ' · 0-day' : a6.drift_detected ? ' · Drift' : ''}`,
          icon: alert ? 'alert' : 'ok',
        };
      }

      case 'A7': {
        const a7 = currentFlow.agent7;
        if (!a7) return makeNoData(meta);
        if (isWorking) return makeWorking(meta, 'Guarding');
        const isProtected = Boolean(a7.blast_radius_downgraded || a7.src_is_allowlisted);
        return {
          ...meta,
          status: isProtected ? 'alert' : 'done',
          isProtected,
          line1: humanize(a7.dst_asset_tier),
          line2: isProtected ? `Protected · ${a7.recommended_action}` : a7.recommended_action,
          icon: isProtected ? 'protected' : 'ok',
        };
      }
    }
  });
}

export function deriveOrchestratorStatus(
  currentFlow: ReplayFlowItem | null,
  powered: boolean,
): { text: string; isThreat: boolean } {
  if (!powered) {
    return { text: 'Deck on standby', isThreat: false };
  }
  if (!currentFlow) {
    return { text: 'Waiting for a flow', isThreat: false };
  }
  const blocked = currentFlow.action === 'BLOCK';
  const a1Threat = isNonBenign(currentFlow.agent1?.predicted_class);
  const a3Threat = isNonBenign(currentFlow.agent3?.final_class);
  const a5Created = Boolean(currentFlow.agent5?.policy_created);
  const isThreat = blocked || a1Threat || a3Threat || a5Created;

  if (blocked) {
    return {
      text: `Blocked by ${currentFlow.applied_policy_id || 'active rule'}`,
      isThreat: true,
    };
  }
  if (a5Created) {
    return {
      text: `${currentFlow.agent3?.final_class ?? 'Threat'} detected, rule ${currentFlow.agent5?.policy?.policy_id ?? ''} created`.trim(),
      isThreat: true,
    };
  }
  if (isThreat) {
    return {
      text: `${currentFlow.agent3?.final_class ?? currentFlow.agent1?.predicted_class ?? 'Threat'} detected`,
      isThreat: true,
    };
  }
  return { text: 'Flow allowed', isThreat: false };
}
