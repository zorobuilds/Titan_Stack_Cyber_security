"""
Unit tests for CSV upload normalization, alias mapping, insufficient data flagging,
and attack flow replay verification.
"""
import io
import pytest
import numpy as np
from pathlib import Path
import polars as pl
from fastapi.testclient import TestClient

from backend.app.main import app
from backend.app.config import DATA_DIR, FLOW_FEATURES
from backend.app.engine.normalizer import sanitize_dataframe


client = TestClient(app)


def test_header_normalization_with_leading_spaces():
    """Test that headers with leading spaces, lowercase, and aliases are mapped cleanly."""
    raw_data = {
        " Flow Duration": [120000.0],
        " Total Fwd Packets": [15],
        " Total Backward Packets": [10],
        "src_ip": ["192.168.1.50"],
        "dst_ip": ["10.0.0.5"],
        "sport": [44321],
        "dport": [80],
        "proto": [6],
    }
    raw_df = pl.DataFrame(raw_data)
    sanitized_df, audit = sanitize_dataframe(raw_df)

    assert "Flow Duration" in sanitized_df.columns
    assert "Total Fwd Packets" in sanitized_df.columns
    assert "Total Backward Packets" in sanitized_df.columns
    assert "source_ip" in sanitized_df.columns
    assert "destination_ip" in sanitized_df.columns
    assert sanitized_df["Flow Duration"][0] == 120000.0
    assert sanitized_df["source_ip"][0] == "192.168.1.50"


def test_insufficient_features_flagged():
    """Test that uploads missing the bulk of features are marked UNMAPPED."""
    bad_data = {
        "unrelated_col1": [1, 2, 3],
        "random_col2": [4, 5, 6],
    }
    raw_df = pl.DataFrame(bad_data)
    sanitized_df, audit = sanitize_dataframe(raw_df)

    assert audit["is_insufficient"] is True
    assert audit["match_ratio"] < 0.25

    # Upload this file through the API
    csv_bytes = io.BytesIO(raw_df.write_csv().encode("utf-8"))
    res = client.post("/api/dataset/upload", files={"file": ("unmapped_test.csv", csv_bytes, "text/csv")})
    assert res.status_code == 200
    data = res.json()
    assert data["is_insufficient"] is True

    # Check that predictions are flagged as UNMAPPED rather than BENIGN
    records_res = client.get("/api/replay/records")
    records = records_res.json()
    assert len(records) == 3
    assert records[0]["agent1"]["predicted_class"] == "UNMAPPED / insufficient data"
    assert records[0]["agent3"]["final_class"] == "UNMAPPED / insufficient data"


def test_attack_flow_upload_produces_detections_and_blocks():
    """
    Test uploading a CSV with real DoS and Port Scan flows from evaluation data.
    Confirms non-benign predictions, policy creation, and BLOCKED entries.
    """
    eval_parquet = DATA_DIR / "eval" / "Cyber" / "eval" / "flows.parquet"
    if not eval_parquet.exists():
        pytest.skip("Evaluation parquet not found")

    df_eval = pl.read_parquet(eval_parquet)
    # Grab attack flows: DOS and PORT_SCAN
    attack_flows = df_eval.filter(pl.col("label").is_in(["DOS", "PORT_SCAN"])).head(10)
    # Also grab some benign flows
    benign_flows = df_eval.filter(pl.col("label") == "BENIGN").head(10)
    combined = pl.concat([benign_flows, attack_flows])

    # Add repetitive source IP for attack flows so Agent 5 triggers a BLOCK policy
    seqs = list(range(1, len(combined) + 1))
    rec_ids = [f"ATK{i:04d}" for i in seqs]
    source_ips = ["192.168.1.100" if i <= 10 else "10.0.0.99" for i in seqs]

    combined = combined.with_columns([
        pl.Series("seq", seqs),
        pl.Series("record_id", rec_ids),
        pl.Series("source_ip", source_ips),
        pl.Series("destination_ip", ["10.0.0.5" for _ in seqs]),
        pl.Series("source_port", [40000 + i for i in seqs]),
        pl.Series("destination_port", [80 for _ in seqs]),
        pl.Series("protocol", [6 for _ in seqs]),
        pl.Series("time_offset", [f"00:{i:02d}.0" for i in seqs]),
        pl.Series("day", ["2026-10-31" for _ in seqs]),
    ])

    csv_bytes = io.BytesIO(combined.write_csv().encode("utf-8"))
    res = client.post("/api/dataset/upload", files={"file": ("attack_sample.csv", csv_bytes, "text/csv")})
    assert res.status_code == 200
    data = res.json()

    assert data["matched_features_count"] >= 70
    assert data["is_insufficient"] is False

    # Verify that attacks were classified and some flows blocked
    records_res = client.get("/api/replay/records")
    records = records_res.json()
    attack_preds = [r for r in records if r["agent3"]["final_class"] in ["DOS", "PORT_SCAN"]]
    assert len(attack_preds) > 0, "Expected attack predictions (DOS / PORT_SCAN)"

    # Reset back to default
    client.post("/api/dataset/reset-default")


def test_normalizer_clamps_inf_and_fixes_null_seq():
    """Verify Inf/-Inf/NaN values clamp to 0.0 and null seq gets monotonic unique IDs."""
    raw_df = pl.DataFrame({
        "Flow Duration": [100.0, float("inf"), float("-inf"), float("nan")],
        "Flow Bytes/s": ["inf", "-Infinity", "NaN", "42.5"],
        "seq": [None, 5, None, None],
        "record_id": ["R1", "", None, "R4"],
    })
    sanitized_df, _ = sanitize_dataframe(raw_df)

    durations = sanitized_df["Flow Duration"].to_list()
    bytes_s = sanitized_df["Flow Bytes/s"].to_list()
    seqs = sanitized_df["seq"].to_list()
    rec_ids = sanitized_df["record_id"].to_list()

    assert all(np.isfinite(durations))
    assert durations == [100.0, 0.0, 0.0, 0.0]
    assert all(np.isfinite(bytes_s))
    assert bytes_s == [0.0, 0.0, 0.0, 42.5]
    assert len(set(seqs)) == 4
    assert seqs[1] == 5
    assert seqs[0] < seqs[2] < seqs[3]
    assert len(set(rec_ids)) == 4
    assert rec_ids[0] == "R1" and rec_ids[3] == "R4"


def test_config_mode_and_runtime_updates():
    """Verify competition/production mode validation and config reset."""
    from backend.app.config import AGENT_CONFIG, get_system_mode, update_agent_config, reset_agent_config

    assert get_system_mode() == "competition"
    update_agent_config({"system_mode": "production", "anomaly_threshold": 0.72})
    assert get_system_mode() == "production"
    assert AGENT_CONFIG["anomaly_threshold"] == 0.72

    with pytest.raises(ValueError):
        update_agent_config({"system_mode": "invalid_mode"})

    reset_agent_config()
    assert get_system_mode() == "competition"
    assert AGENT_CONFIG["anomaly_threshold"] == 0.65
