import type { ReplayFlowItem } from '../types';

export const protocolName = (p?: number) =>
  p === 6 ? 'TCP' : p === 17 ? 'UDP' : p === 1 ? 'ICMP' : p === undefined ? '---' : `IP ${p}`;

/** Latency without false precision: very small values are shown as a bound, not as zero */
export const formatLatency = (ms?: number) => {
  if (!ms) return '---'; // missing, or the agent skipped this flow
  if ( ms < 0.001) return '<0.001 ms';
  return `${ms < 1 ? ms.toFixed(3) : ms.toFixed(1)} ms`;
};

/** STANDARD_ENDPOINT -> Standard endpoint */
export const humanize = (s: string) => {
  const t = s.replace(/_/g, ' ').toLowerCase();
  return t.charAt(0).toUpperCase() + t.slice(1);
};

export const isThreat = (r?: ReplayFlowItem | null) =>
  Boolean(r?.agent3 && r.agent3.final_class !== 'BENIGN' && !r.agent3.final_class.startsWith('UNMAPPED'));
