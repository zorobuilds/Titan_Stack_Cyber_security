export interface Agent1Result {
  predicted_class: string;
  confidence: number;
  probabilities: Record<string, number>;
  latency_ms: number;
}

export interface FeatureContribution {
  feature_name: string;
  value: number;
  deviation_score: number;
}

export interface Agent2Result {
  anomaly_score: number;
  is_anomaly: boolean;
  top_features: FeatureContribution[];
  latency_ms: number;
}

export interface Agent3Result {
  final_class: string;
  evidence_status: string;
  rationale: string;
  latency_ms: number;
}

export interface Agent4Result {
  group_id: string | null;
  pattern_type: string;
  member_records: string[];
  latency_ms: number;
}

export interface PolicyModel {
  policy_id: string;
  activated_after_record_id: string;
  scope_type: string;
  scope_value: string;
  expires_after_record_id: string;
  policy_action: string;
  status: string;
}

export interface Agent5Result {
  policy_created: boolean;
  policy: PolicyModel | null;
  latency_ms: number;
}

export interface Agent6Result {
  reconstruction_error: number;
  reconstruction_score: number;
  is_zero_day_candidate: boolean;
  drift_psi: number;
  drift_detected: boolean;
  latency_ms: number;
}

export interface Agent7Result {
  src_is_allowlisted: boolean;
  dst_asset_tier: string;
  recommended_action: string;
  blast_radius_downgraded: boolean;
  reason: string;
  latency_ms: number;
}

export interface ReplayFlowItem {
  record_id: string;
  seq: number;
  day: string;
  time_offset: string;
  source_ip: string;
  destination_ip: string;
  source_port: number;
  destination_port: number;
  protocol: number;
  action: string;
  applied_policy_id: string;
  features: Record<string, number>;
  agent1?: Agent1Result;
  agent2?: Agent2Result;
  agent3?: Agent3Result;
  agent4?: Agent4Result;
  agent5?: Agent5Result;
  agent6?: Agent6Result;
  agent7?: Agent7Result;
}

export interface AgentConfigMap {
  system_mode: 'competition' | 'production';
  threat_confidence_threshold: number;
  threat_override_confidence: number;
  anomaly_threshold: number;
  extreme_anomaly_threshold: number;
  time_window_seconds: number;
  port_sweep_threshold: number;
  flow_burst_threshold: number;
  policy_scope_type: 'SOURCE_IP' | 'SUBNET_24';
  policy_action: 'BLOCK' | 'RATE_LIMIT' | 'ALERT_ONLY';
  default_policy_expiry_window: number;
  enable_exponential_backoff: boolean;
  autoencoder_threshold: number;
  psi_drift_threshold: number;
  enable_allowlist_guard: boolean;
}

export interface ClassMetrics {
  precision: number;
  recall: number;
  'f1-score': number;
  support: number;
}

export interface EvaluationSummary {
  accuracy: number;
  macro_f1: number;
  classification_report?: Record<string, ClassMetrics>;
  training_time_a1?: number;
  training_time_a2?: number;
  train_samples?: number;
  benign_train_samples?: number;
  eval_samples?: number;
  a2_mode?: string;
}
