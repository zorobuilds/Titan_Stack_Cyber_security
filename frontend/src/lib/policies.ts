import type { PolicyModel, ReplayFlowItem } from '../types';

export type PolicyPhase = 'pending' | 'active' | 'expiring' | 'expired';

export interface PolicyView {
  policy: PolicyModel;
  phase: PolicyPhase;
  /** Flows the rule still covers after the current one */
  flowsLeft: number;
}

/** A rule with this many flows left, or fewer, is shown as expiring */
const EXPIRING_WITHIN = 5;

/**
 * Policy state as of the current flow. Uses real sequence numbers, so it also works for
 * uploaded datasets whose record IDs contain no usable number.
 */
export function getPolicyViews(
  policies: PolicyModel[],
  records: ReplayFlowItem[],
  currentSeq: number,
): PolicyView[] {
  const seqById = new Map(records.map((r) => [r.record_id, r.seq]));
  return policies.map((policy) => {
    const start = seqById.get(policy.activated_after_record_id) ?? Infinity;
    const end = seqById.get(policy.expires_after_record_id) ?? -Infinity;
    const flowsLeft = Math.max(0, end - currentSeq);
    let phase: PolicyPhase = 'active';
    if (currentSeq < start) phase = 'pending';
    else if (currentSeq >= end) phase = 'expired';
    else if (flowsLeft <= EXPIRING_WITHIN) phase = 'expiring';
    return { policy, phase, flowsLeft };
  });
}

export const isInForce = (v: PolicyView) => v.phase === 'active' || v.phase === 'expiring';
