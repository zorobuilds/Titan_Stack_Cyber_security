"""
Pydantic data schemas for CyberSentinel X.
"""
from typing import List, Dict, Optional, Any
from pydantic import BaseModel, Field


class Agent1Result(BaseModel):
    predicted_class: str
    confidence: float
    probabilities: Dict[str, float]
    latency_ms: float


class FeatureContribution(BaseModel):
    feature_name: str
    value: float
    deviation_score: float


class Agent2Result(BaseModel):
    anomaly_score: float
    is_anomaly: bool
    top_features: List[FeatureContribution]
    latency_ms: float


class Agent3Result(BaseModel):
    final_class: str
    evidence_status: str  # "AGREED", "DISAGREED", "CONFIRMED_ANOMALY", "OVERRULED"
    rationale: str
    latency_ms: float


class Agent4Result(BaseModel):
    group_id: Optional[str] = None
    pattern_type: str  # "ISOLATED", "PORT_SWEEP", "HOST_FLOOD", "BRUTE_FORCE_BURST"
    member_records: List[str]
    latency_ms: float


class PolicyModel(BaseModel):
    policy_id: str
    activated_after_record_id: str
    scope_type: str  # "SOURCE_IP"
    scope_value: str
    expires_after_record_id: str
    policy_action: str  # "BLOCK"
    status: str = "Active"  # "Active", "Expiring", "Expired"


class Agent5Result(BaseModel):
    policy_created: bool
    policy: Optional[PolicyModel] = None
    latency_ms: float


class Agent6Result(BaseModel):
    reconstruction_error: float
    reconstruction_score: float
    is_zero_day_candidate: bool
    drift_psi: float
    drift_detected: bool
    latency_ms: float


class Agent7Result(BaseModel):
    src_is_allowlisted: bool
    dst_asset_tier: str
    recommended_action: str
    blast_radius_downgraded: bool
    reason: str
    latency_ms: float


class CopilotIncidentResponse(BaseModel):
    arbitrated_verdict: str
    confidence_level: str  # "HIGH", "MEDIUM", "LOW"
    mitre_tactic: str
    mitre_technique_id: str
    severity: str  # "CRITICAL", "HIGH", "MEDIUM", "LOW"
    recommended_action: str  # "BLOCK", "RATE_LIMIT", "ALERT_ONLY", "ALLOW"
    recommended_scope: str  # "SOURCE_IP", "SUBNET_24"
    recommended_ttl_flows: int = Field(ge=0, le=5000)
    root_cause_summary: str
    firewall_rule_nft: str
    suricata_rule: str
    engine_backend: str = "deterministic_fallback"
    rule_validated: bool = True


class CopilotQueryRequest(BaseModel):
    record_id: Optional[str] = None
    question: Optional[str] = None
    max_seq: Optional[int] = None


class ReplayFlowItem(BaseModel):
    record_id: str
    seq: int
    day: str
    time_offset: str
    source_ip: str
    destination_ip: str
    source_port: int
    destination_port: int
    protocol: int
    action: str  # "ALLOW", "BLOCK"
    applied_policy_id: str
    features: Dict[str, float]
    agent1: Optional[Agent1Result] = None
    agent2: Optional[Agent2Result] = None
    agent3: Optional[Agent3Result] = None
    agent4: Optional[Agent4Result] = None
    agent5: Optional[Agent5Result] = None
    agent6: Optional[Agent6Result] = None
    agent7: Optional[Agent7Result] = None


class ReplayProgress(BaseModel):
    current_index: int
    total_records: int
    current_record_id: str
    active_policies_count: int
    total_blocked: int
    total_allowed: int


class AgentConfigUpdate(BaseModel):
    system_mode: Optional[str] = None
    threat_confidence_threshold: Optional[float] = Field(default=None, ge=0.05, le=0.99)
    threat_override_confidence: Optional[float] = Field(default=None, ge=0.50, le=0.99)
    anomaly_threshold: Optional[float] = Field(default=None, ge=0.10, le=0.99)
    extreme_anomaly_threshold: Optional[float] = Field(default=None, ge=0.50, le=0.99)
    time_window_seconds: Optional[float] = Field(default=None, ge=10.0, le=3600.0)
    port_sweep_threshold: Optional[int] = Field(default=None, ge=2, le=50)
    flow_burst_threshold: Optional[int] = Field(default=None, ge=2, le=100)
    policy_scope_type: Optional[str] = None
    policy_action: Optional[str] = None
    default_policy_expiry_window: Optional[int] = Field(default=None, ge=1, le=5000)
    enable_exponential_backoff: Optional[bool] = None
    autoencoder_threshold: Optional[float] = Field(default=None, ge=0.10, le=0.99)
    psi_drift_threshold: Optional[float] = Field(default=None, ge=0.05, le=1.0)
    enable_allowlist_guard: Optional[bool] = None
    re_evaluate: bool = True
