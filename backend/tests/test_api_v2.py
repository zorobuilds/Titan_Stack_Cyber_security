"""
Tests for v2 API hardening: upload security, pagination, lazy feature fetch, config tuning, and WebSocket replay.
"""
import io
from fastapi.testclient import TestClient
from backend.app.main import app


def test_upload_rejects_traversal_and_bad_extension():
    with TestClient(app) as client:
        bad_ext = client.post(
            "/api/dataset/upload",
            files={"file": ("evil.exe", io.BytesIO(b"MZ"), "application/octet-stream")},
        )
        assert bad_ext.status_code == 400

        # Path traversal filename must sanitize to basename and reject bad extension or stay in uploads/
        traversal = client.post(
            "/api/dataset/upload",
            files={"file": ("../../etc/passwd.txt", io.BytesIO(b"bad"), "text/plain")},
        )
        assert traversal.status_code == 400


def test_paginated_and_lazy_replay_endpoints():
    with TestClient(app) as client:
        paged = client.get("/api/replay/records/paged?offset=0&limit=10&include_features=false")
        assert paged.status_code == 200
        body = paged.json()
        assert body["total"] == 200
        assert len(body["items"]) == 10
        assert "features" not in body["items"][0]

        single = client.get("/api/replay/records/F000001")
        assert single.status_code == 200
        item = single.json()
        assert item["record_id"] == "F000001"
        assert "features" in item
        assert len(item["features"]) == 78

        missing = client.get("/api/replay/records/NO_SUCH_ID")
        assert missing.status_code == 404


def test_agents_config_get_put_and_reset():
    with TestClient(app) as client:
        res = client.get("/api/config/agents")
        assert res.status_code == 200
        assert res.json()["system_mode"] == "competition"

        upd = client.put(
            "/api/config/agents",
            json={"system_mode": "production", "anomaly_threshold": 0.70, "re_evaluate": False},
        )
        assert upd.status_code == 200
        assert upd.json()["system_mode"] == "production"
        assert upd.json()["config"]["anomaly_threshold"] == 0.70

        bad = client.put("/api/config/agents", json={"system_mode": "unknown", "re_evaluate": False})
        assert bad.status_code == 400

        rst = client.post("/api/config/agents/reset?re_evaluate=false")
        assert rst.status_code == 200
        assert rst.json()["system_mode"] == "competition"
        assert rst.json()["config"]["anomaly_threshold"] == 0.65


def test_websocket_replay_step_and_seek():
    with TestClient(app) as client:
        with client.websocket_connect("/ws/replay") as ws:
            ws.send_json({"command": "seek", "index": 5})
            ws.send_json({"command": "step"})
            msg = ws.receive_json()
            assert msg["type"] == "FLOW_UPDATE"
            assert msg["index"] == 5
            assert msg["item"]["record_id"] == "F000006"
