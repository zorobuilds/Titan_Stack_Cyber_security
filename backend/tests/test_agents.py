"""
Unit tests for Agents 1 through 5.
"""
import pytest
import numpy as np
from backend.app.config import FLOW_FEATURES, CLASSES
from backend.app.agents.threat_agent import ThreatDetectionAgent
from backend.app.agents.anomaly_agent import AnomalyDetectionAgent
from backend.app.agents.fusion_agent import EvidenceFusionAgent
from backend.app.agents.correlation_agent import TemporalCorrelationAgent
from backend.app.agents.defense_agent import AdaptiveDefenseAgent


@pytest.fixture
def dummy_features():
    return {f: 0.0 for f in FLOW_FEATURES}


def test_agent1_threat_prediction(dummy_features):
    a1 = ThreatDetectionAgent()
    res = a1.predict_flow(dummy_features)
    assert res.predicted_class in CLASSES
    assert 0.0 <= res.confidence <= 1.0
    assert len(res.probabilities) == 5
    assert res.latency_ms > 0.0


def test_agent2_anomaly_detection(dummy_features):
    a2 = AnomalyDetectionAgent()
    res = a2.evaluate_flow(dummy_features)
    assert 0.0 <= res.anomaly_score <= 1.0
    assert isinstance(res.is_anomaly, bool)
    assert len(res.top_features) == 3


def test_agent3_evidence_fusion():
    a3 = EvidenceFusionAgent()
    
    # 1. Agreement case
    from backend.app.models.schemas import Agent1Result, Agent2Result
    a1_agree = Agent1Result(predicted_class="DOS", confidence=0.92, probabilities={}, latency_ms=1.0)
    a2_agree = Agent2Result(anomaly_score=0.85, is_anomaly=True, top_features=[], latency_ms=1.0)
    res_agree = a3.fuse(a1_agree, a2_agree)
    assert res_agree.final_class == "DOS"
    assert res_agree.evidence_status == "AGREED"

    # 2. Benign agreement
    a1_benign = Agent1Result(predicted_class="BENIGN", confidence=0.99, probabilities={}, latency_ms=1.0)
    a2_benign = Agent2Result(anomaly_score=0.10, is_anomaly=False, top_features=[], latency_ms=1.0)
    res_benign = a3.fuse(a1_benign, a2_benign)
    assert res_benign.final_class == "BENIGN"
    assert res_benign.evidence_status == "AGREED"


def test_agent4_correlation():
    a4 = TemporalCorrelationAgent(time_window_seconds=120.0)
    
    # Send 3 flows hitting different destination ports from same source IP
    res1 = a4.correlate("F001", 1, "2017-07-04", "00:10.0", "192.168.1.50", "10.0.0.1", 1000, 80, 6, "PORT_SCAN", 0.70)
    res2 = a4.correlate("F002", 2, "2017-07-04", "00:15.0", "192.168.1.50", "10.0.0.1", 1001, 443, 6, "PORT_SCAN", 0.72)
    
    assert res2.pattern_type == "PORT_SWEEP"
    assert res2.group_id is not None
    assert len(res2.member_records) == 2


def test_agent1_and_agent2_batch_consistency(dummy_features):
    a1 = ThreatDetectionAgent()
    a2 = AnomalyDetectionAgent()
    assert a2.use_log1p_robust is True

    X = np.zeros((4, len(FLOW_FEATURES)), dtype=np.float32)
    b1 = a1.predict_batch(X)
    b2 = a2.evaluate_batch(X)
    s1 = a1.predict_flow(dummy_features)
    s2 = a2.evaluate_flow(dummy_features)

    assert len(b1) == 4 and len(b2) == 4
    assert b1[0].predicted_class == s1.predicted_class
    assert b1[0].confidence == s1.confidence
    assert b2[0].anomaly_score == s2.anomaly_score
    assert b2[0].is_anomaly == s2.is_anomaly


def test_agent5_defense_policy_lifecycle():
    a5 = AdaptiveDefenseAgent(expiry_window_records=10)
    seq_map = {i: f"F{i:06d}" for i in range(1, 50)}
    a5.set_sequence_mapping(seq_map)

    # 1. Initially allowed
    act, pid = a5.check_active_policies("F000001", 1, "10.0.0.99")
    assert act == "ALLOW"
    assert pid == ""

    # 2. Evaluate and respond creates policy
    res = a5.evaluate_and_respond("F000001", 1, "10.0.0.99", "DOS", 0.90, "Group #1", "HOST_FLOOD")
    assert res.policy_created is True
    assert res.policy.policy_id == "POL-001"
    assert res.policy.activated_after_record_id == "F000001"
    assert res.policy.expires_after_record_id == "F000011"

    # 3. Next record (seq 2) from same IP is BLOCKED
    act2, pid2 = a5.check_active_policies("F000002", 2, "10.0.0.99")
    assert act2 == "BLOCK"
    assert pid2 == "POL-001"

    # 4. After expiry (seq 12), policy no longer blocks
    act12, pid12 = a5.check_active_policies("F000012", 12, "10.0.0.99")
    assert act12 == "ALLOW"
    assert pid12 == ""


def test_dataset_upload_endpoint():
    from fastapi.testclient import TestClient
    from backend.app.main import app
    from backend.app.config import HIDDEN_CSV_PATH

    client = TestClient(app)
    with open(HIDDEN_CSV_PATH, "rb") as f:
        res = client.post("/api/dataset/upload", files={"file": ("unit_test_dataset.csv", f, "text/csv")})
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "SUCCESS"
    assert data["total_records"] == 200
    assert data["allowed_count"] == 107
    assert data["blocked_count"] == 93


def test_agent4_cross_midnight_correlation():
    """Flows at 23:59:50 and next day 00:00:10 (20s apart) must correlate across midnight."""
    a4 = TemporalCorrelationAgent(time_window_seconds=60.0)
    r1 = a4.correlate("F1", 1, "2026-10-31", "23:59:50.0", "10.1.2.3", "192.168.1.5", 5000, 22, 6, "PORT_SCAN", 0.8)
    r2 = a4.correlate("F2", 2, "2026-11-01", "00:00:10.0", "10.1.2.3", "192.168.1.5", 5001, 80, 6, "PORT_SCAN", 0.82)
    assert r1.pattern_type == "ISOLATED"
    assert r2.pattern_type == "PORT_SWEEP"
    assert r2.group_id is not None
    assert r2.member_records == ["F1", "F2"]


def test_agent5_production_exponential_backoff():
    """In production mode, repeat offenders receive escalating TTL windows (25 -> 100 -> 500)."""
    from backend.app.config import update_agent_config, reset_agent_config

    try:
        update_agent_config({"system_mode": "production", "default_policy_expiry_window": 10})
        a5 = AdaptiveDefenseAgent()
        seq_map = {i: f"F{i:06d}" for i in range(1, 300)}
        a5.set_sequence_mapping(seq_map)

        # Offense 1 at seq 1 -> expires at 1 + 10 = 11
        p1 = a5.evaluate_and_respond("F000001", 1, "172.16.0.99", "DOS", 0.9, "G1", "HOST_FLOOD")
        assert p1.policy_created and p1.policy.expires_after_record_id == "F000011"

        # Offense 2 at seq 15 (after expiry) -> 4x backoff = 40 -> expires at 15 + 40 = 55
        p2 = a5.evaluate_and_respond("F000015", 15, "172.16.0.99", "DOS", 0.9, "G1", "HOST_FLOOD")
        assert p2.policy_created and p2.policy.expires_after_record_id == "F000055"
    finally:
        reset_agent_config()


def test_agent3_production_zero_day_label():
    """Extreme anomaly on benign A1 prediction produces ZERO_DAY_ANOMALY in production mode."""
    from backend.app.config import update_agent_config, reset_agent_config
    from backend.app.models.schemas import Agent1Result, Agent2Result

    a3 = EvidenceFusionAgent()
    a1 = Agent1Result(predicted_class="BENIGN", confidence=0.80, probabilities={"BENIGN": 0.80, "DOS": 0.20}, latency_ms=1.0)
    a2 = Agent2Result(anomaly_score=0.92, is_anomaly=True, top_features=[], latency_ms=1.0)

    try:
        update_agent_config({"system_mode": "competition"})
        res_comp = a3.fuse(a1, a2)
        assert res_comp.evidence_status == "CONFIRMED_ANOMALY"
        assert res_comp.final_class in CLASSES

        update_agent_config({"system_mode": "production"})
        res_prod = a3.fuse(a1, a2)
        assert res_prod.evidence_status == "CONFIRMED_ANOMALY"
        assert res_prod.final_class == "ZERO_DAY_ANOMALY"
    finally:
        reset_agent_config()

