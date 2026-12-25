"""
Regression tests for defects found while verifying the system end to end.
Run against the original code, 20 of these 23 tests fail; the other three pin behaviour that already worked.
"""
import csv
import io
import os
import subprocess
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from backend.app import main
from backend.app.agents.copilot_agent import CyberSentinelLlamaCopilot
from backend.app.agents.defense_agent import AdaptiveDefenseAgent
from backend.app.config import FLOW_FEATURES, HIDDEN_CSV_PATH, SUBMISSIONS_DIR, AGENT_CONFIG, update_agent_config
from backend.app.main import app
from backend.app.models.schemas import Agent3Result, CopilotIncidentResponse, ReplayFlowItem


@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c


def _csv(rows):
    buf = io.StringIO()
    w = csv.DictWriter(buf, fieldnames=list(rows[0]))
    w.writeheader()
    w.writerows(rows)
    return buf.getvalue().encode()


def _upload(client, body, name="regression.csv"):
    return client.post("/api/dataset/upload", files={"file": (name, io.BytesIO(body), "text/csv")})


def _official_rows():
    with open(HIDDEN_CSV_PATH, encoding="utf-8") as f:
        return list(csv.DictReader(f))


def _submission_bytes():
    return {p.name: p.read_bytes() for p in SUBMISSIONS_DIR.glob("*.csv")}


# --- Submission integrity -------------------------------------------------------------------

def test_official_replay_reproduces_committed_submission_byte_for_byte(client):
    committed = _submission_bytes()
    assert client.post("/api/dataset/reset-default").status_code == 200
    assert _submission_bytes() == committed


def test_other_runs_never_overwrite_official_submission(client):
    committed = _submission_bytes()
    assert _upload(client, _csv(_official_rows()[:20])).status_code == 200
    assert _submission_bytes() == committed
    # ...while the download endpoint serves the run that is on screen
    replay = client.get("/api/submissions/download/replay.csv").text.strip().splitlines()
    assert len(replay) == 21

    client.put("/api/config/agents", json={"system_mode": "production"})
    assert _submission_bytes() == committed


# --- Uploads --------------------------------------------------------------------------------

def test_upload_accepts_integer_column_that_becomes_float_after_row_100(client):
    rows = _official_rows()[:150]
    for i, row in enumerate(rows):
        row["Flow Duration"] = "5" if i < 140 else "5.5"
    res = _upload(client, _csv(rows))
    assert res.status_code == 200, res.text
    assert res.json()["total_records"] == 150


def test_empty_upload_is_rejected_and_keeps_current_dataset(client):
    header_only = ",".join(["record_id", *FLOW_FEATURES]).encode() + b"\n"
    assert _upload(client, header_only).status_code == 400
    assert client.get("/api/dataset/current").json()["total_records"] == 200


def test_oversized_upload_is_rejected(client, monkeypatch):
    monkeypatch.setattr(main, "MAX_REPLAY_FLOWS", 10)
    assert _upload(client, _csv(_official_rows()[:11])).status_code == 413


def test_missing_ip_columns_are_reported_as_placeholders(client):
    rows = [{k: v for k, v in r.items() if k not in ("source_ip", "destination_ip")} for r in _official_rows()[:20]]
    body = _upload(client, _csv(rows)).json()
    assert {"source_ip", "destination_ip"} <= set(body["synthesized_metadata"])
    assert "placeholder" in body["message"]
    client.post("/api/dataset/reset-default")
    assert client.get("/api/dataset/current").json()["synthesized_metadata"] == []


# --- Policies -------------------------------------------------------------------------------

def _attack(agent, seq, action=None):
    return agent.evaluate_and_respond(
        record_id=f"R{seq}", seq=seq, source_ip="10.1.1.1", fused_class="DDOS", anomaly_score=0.9,
        group_id=None, pattern_type="ISOLATED", recommended_action=action,
    )


def test_policy_starts_after_its_trigger_and_stops_after_expiry():
    a5 = AdaptiveDefenseAgent(expiry_window_records=5)
    a5.set_sequence_mapping({i: f"R{i}" for i in range(1, 21)})
    policy = _attack(a5, 3).policy
    assert (policy.activated_after_record_id, policy.expires_after_record_id) == ("R3", "R8")
    decisions = {s: a5.check_active_policies(f"R{s}", s, "10.1.1.1")[0] for s in range(3, 11)}
    assert decisions == {3: "ALLOW", 4: "BLOCK", 5: "BLOCK", 6: "BLOCK", 7: "BLOCK", 8: "BLOCK", 9: "ALLOW", 10: "ALLOW"}


def test_policy_expiry_names_a_real_record_when_sequence_has_gaps():
    a5 = AdaptiveDefenseAgent(expiry_window_records=25)
    a5.set_sequence_mapping({1: "R1", 10: "R10", 20: "R20", 100: "R100"})
    assert _attack(a5, 1).policy.expires_after_record_id == "R20"


def test_alert_only_policy_is_not_duplicated_for_every_flow():
    update_agent_config({"system_mode": "production"})
    a5 = AdaptiveDefenseAgent(expiry_window_records=25)
    a5.set_sequence_mapping({i: f"R{i}" for i in range(1, 21)})
    for seq in range(1, 11):
        _attack(a5, seq, action="ALERT_ONLY")
    assert len(a5.policies) == 1


def test_production_honours_configured_policy_action(client):
    res = client.put("/api/config/agents", json={"system_mode": "production", "policy_action": "RATE_LIMIT"})
    assert res.status_code == 200
    assert {p["policy_action"] for p in client.get("/api/policies").json()} == {"RATE_LIMIT"}
    current = client.get("/api/dataset/current").json()
    assert current["blocked_count"] == 0
    assert current["rate_limited_count"] > 0
    assert current["allowed_count"] == current["total_records"]


def test_subnet_policy_does_not_block_allowlisted_neighbour(client):
    rows = _official_rows()
    attack = next(r for r in rows if r["source_ip"] == "172.16.0.1")
    flows = []
    for i, ip in enumerate(["8.8.8.9", "8.8.8.8", "8.8.8.10"], start=1):
        flows.append({**attack, "record_id": f"N{i}", "seq": str(i), "source_ip": ip})
    client.put("/api/config/agents", json={"system_mode": "production", "policy_scope_type": "SUBNET_24"})
    assert _upload(client, _csv(flows)).status_code == 200
    actions = {r["source_ip"]: r["action"] for r in client.get("/api/replay/records").json()}
    assert actions == {"8.8.8.9": "ALLOW", "8.8.8.8": "ALLOW", "8.8.8.10": "BLOCK"}


def test_rejected_config_update_changes_nothing(client):
    before = dict(AGENT_CONFIG)
    for bad in ({"system_mode": "nope"}, {"policy_action": "DROP"}, {"policy_scope_type": "ASN"}):
        res = client.put("/api/config/agents", json={"anomaly_threshold": 0.42, "re_evaluate": False, **bad})
        assert res.status_code == 400
    assert dict(AGENT_CONFIG) == before


# --- Metrics, WebSockets, causality ---------------------------------------------------------

def test_metrics_are_never_invented(client, monkeypatch, tmp_path):
    monkeypatch.setattr(main, "SAVED_MODELS_DIR", tmp_path)
    assert client.get("/api/metrics").status_code == 404


def test_replay_websocket_controls_and_malformed_input(client):
    with client.websocket_connect("/ws/replay") as ws:
        for bad in ("not json", "[1, 2]", '{"command": "set_speed", "speed": "fast"}', '{"command": "seek", "index": "x"}'):
            ws.send_text(bad)
            assert ws.receive_json()["type"] == "ERROR"
        ws.send_json({"command": "seek", "index": 198})
        ws.send_json({"command": "step"})
        first = ws.receive_json()
        assert (first["type"], first["index"], first["item"]["seq"]) == ("FLOW_UPDATE", 198, 199)
        ws.send_json({"command": "set_speed", "speed": 100})
        ws.send_json({"command": "start"})
        assert ws.receive_json()["index"] == 199
        assert ws.receive_json()["type"] == "REPLAY_FINISHED"


def test_copilot_websocket_survives_malformed_input(client):
    with client.websocket_connect("/ws/copilot") as ws:
        ws.send_text("not json")
        assert ws.receive_json()["type"] == "COPILOT_ERROR"
        ws.send_json({"command": "ask", "max_seq": "abc"})
        assert ws.receive_json()["type"] == "COPILOT_ERROR"
        ws.send_json({"command": "analyze_record", "record_id": "F000005", "max_seq": 5})
        assert ws.receive_json()["type"] == "INCIDENT_BRIEF"


def test_copilot_prior_offenses_exclude_future_policies(client):
    items = main.get_orchestrator().replay_items
    attacker = [i for i in items if i.source_ip == "172.16.0.1"]
    assert main._prior_offenses(attacker[0]) == 0
    assert main._prior_offenses(attacker[-1]) == 7


# --- Copilot rule safety --------------------------------------------------------------------

@pytest.mark.parametrize("action,rule", [
    ("BLOCK", "nft add element inet filter cybersentinel_block { 10.0.0.1 timeout 300s }"),   # another host
    ("BLOCK", "nft add element inet filter cybersentinel_block { 203.0.113.0/24 timeout 300s }"),  # wider scope
    ("BLOCK", "nft add element inet filter cybersentinel_ratelimit { 203.0.113.7 timeout 300s }"),  # wrong set
    ("ALLOW", "nft flush ruleset"),  # destructive text alongside a harmless action
])
def test_copilot_replaces_unsafe_model_rules(action, rule):
    item = ReplayFlowItem(
        record_id="X1", seq=1, day="", time_offset="", source_ip="203.0.113.7", destination_ip="192.168.1.5",
        source_port=1, destination_port=80, protocol=6, action="ALLOW", applied_policy_id="", features={},
        agent3=Agent3Result(final_class="DDOS", evidence_status="AGREED", rationale="", latency_ms=0.0),
    )
    raw = CopilotIncidentResponse(
        arbitrated_verdict="DDOS", confidence_level="HIGH", mitre_tactic="Impact", mitre_technique_id="T1498",
        severity="HIGH", recommended_action=action, recommended_scope="SOURCE_IP", recommended_ttl_flows=25,
        root_cause_summary="", firewall_rule_nft=rule, suricata_rule="alert ip any any -> any any (sid:1;)",
    )
    safe = CyberSentinelLlamaCopilot()._validate_and_sanitize_response(raw, item)
    assert safe.firewall_rule_nft != rule
    assert "203.0.113.7" in safe.firewall_rule_nft


def test_copilot_reports_fallback_when_local_model_cannot_load(monkeypatch, tmp_path):
    (tmp_path / "adapter_config.json").write_text("{}")
    copilot = CyberSentinelLlamaCopilot(lora_dir=tmp_path)
    copilot._backend = "local_qlora_peft"  # peft installed, base weights absent
    assert copilot._ensure_peft_loaded() is False
    assert copilot.backend_name == "deterministic_fallback"


# --- Platform -------------------------------------------------------------------------------

@pytest.mark.skipif(sys.platform != "darwin", reason="macOS OpenMP runtime clash")
def test_ml_stack_runs_in_a_fresh_macos_process_without_env_setup():
    env = {k: v for k, v in os.environ.items() if k != "OMP_NUM_THREADS"}
    code = (
        "from backend.app.engine.replay_orchestrator import ReplayOrchestrator as R;"
        "assert R().run_replay()['blocked_count'] == 93"
    )
    root = Path(__file__).resolve().parents[2]
    done = subprocess.run([sys.executable, "-c", code], cwd=root, env=env, capture_output=True, text=True, timeout=120)
    assert done.returncode == 0, done.stderr[-2000:]


def test_mlx_dataset_is_staged_under_the_names_mlx_lm_reads(tmp_path):
    from backend.ml.finetune_llama_mac import stage_mlx_dataset

    root = Path(__file__).resolve().parents[2]
    staged = stage_mlx_dataset(root / "backend" / "ml" / "datasets", tmp_path / "data")
    assert sorted(p.name for p in staged.iterdir()) == ["train.jsonl", "valid.jsonl"]


def test_copilot_horizon_ends_at_the_requested_flow(client):
    body = client.post("/api/copilot/analyze", json={"record_id": "F000014"}).json()
    assert body["causal_horizon_count"] == 14
