"""
Test submission files against Jaypee Summit Track 1 specifications.
"""
import pytest
import polars as pl
from pathlib import Path
from backend.app.config import SUBMISSIONS_DIR, CLASSES


def test_submission_files_exist():
    assert (SUBMISSIONS_DIR / "classification.csv").exists(), "classification.csv missing"
    assert (SUBMISSIONS_DIR / "policy.csv").exists(), "policy.csv missing"
    assert (SUBMISSIONS_DIR / "policies.csv").exists(), "policies.csv missing"
    assert (SUBMISSIONS_DIR / "replay.csv").exists(), "replay.csv missing"


def test_classification_schema():
    df = pl.read_csv(SUBMISSIONS_DIR / "classification.csv")
    assert df.height == 200, f"Expected 200 rows in classification.csv, got {df.height}"
    expected_cols = ["record_id", "predicted_class", "anomaly_score", "evidence_status"]
    assert df.columns == expected_cols, f"Column mismatch in classification.csv: {df.columns}"
    
    # Check classes
    unique_classes = set(df["predicted_class"].unique().to_list())
    assert unique_classes.issubset(set(CLASSES)), f"Unknown classes in predictions: {unique_classes}"
    
    # Check anomaly score range
    scores = df["anomaly_score"].to_list()
    assert all(0.0 <= s <= 1.0 for s in scores), "Anomaly score outside [0.0, 1.0]"
    
    # Check record ID format
    assert df["record_id"][0] == "F000001"
    assert df["record_id"][-1] == "F000200"


def test_policy_schema():
    df = pl.read_csv(SUBMISSIONS_DIR / "policy.csv")
    expected_cols = [
        "policy_id",
        "activated_after_record_id",
        "scope_type",
        "scope_value",
        "expires_after_record_id",
        "policy_action",
    ]
    assert df.columns == expected_cols, f"Column mismatch in policy.csv: {df.columns}"
    
    if df.height > 0:
        # All scope_types must be SOURCE_IP
        assert all(s == "SOURCE_IP" for s in df["scope_type"]), "Invalid scope_type in policy.csv"
        # All policy_actions must be BLOCK
        assert all(a == "BLOCK" for a in df["policy_action"]), "Invalid policy_action in policy.csv"
        # Policy IDs must match POL-XXX
        assert all(p.startswith("POL-") for p in df["policy_id"]), "Invalid policy_id format"


def test_replay_schema():
    df = pl.read_csv(SUBMISSIONS_DIR / "replay.csv")
    assert df.height == 200, f"Expected 200 rows in replay.csv, got {df.height}"
    expected_cols = ["record_id", "action", "applied_policy_id"]
    assert df.columns == expected_cols, f"Column mismatch in replay.csv: {df.columns}"

    actions = df["action"].to_list()
    policy_ids = df["applied_policy_id"].to_list()

    for act, pol_id in zip(actions, policy_ids):
        assert act in ["ALLOW", "BLOCK"], f"Invalid action: {act}"
        if act == "ALLOW":
            assert pol_id is None or pol_id == "", f"ALLOW must have empty applied_policy_id, got {pol_id}"
        elif act == "BLOCK":
            assert pol_id is not None and str(pol_id).startswith("POL-"), f"BLOCK must have valid policy_id, got {pol_id}"


def test_strict_causality():
    """Verify that no record is blocked before its policy was activated."""
    df_pol = pl.read_csv(SUBMISSIONS_DIR / "policy.csv")
    df_rep = pl.read_csv(SUBMISSIONS_DIR / "replay.csv")

    pol_activations = {
        row["policy_id"]: int(row["activated_after_record_id"].replace("F", ""))
        for row in df_pol.to_dicts()
    }
    pol_expirations = {
        row["policy_id"]: int(row["expires_after_record_id"].replace("F", ""))
        for row in df_pol.to_dicts()
    }

    for row in df_rep.to_dicts():
        rec_seq = int(row["record_id"].replace("F", ""))
        if row["action"] == "BLOCK":
            pid = row["applied_policy_id"]
            act_seq = pol_activations[pid]
            exp_seq = pol_expirations[pid]
            assert rec_seq > act_seq, f"Record {row['record_id']} blocked before policy {pid} activated after {act_seq}"
            assert rec_seq <= exp_seq, f"Record {row['record_id']} blocked after policy {pid} expired at {exp_seq}"
