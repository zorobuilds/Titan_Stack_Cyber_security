"""
Replay Orchestrator: Coordinates A1-A5 through the official causal replay cycle
and generates competition CSV submission files.
"""
import time
import csv
from pathlib import Path
from typing import List, Dict, Any, Optional
import numpy as np
import polars as pl

from backend.app.config import (
    AGENT_CONFIG,
    DEFAULT_AGENT_CONFIG,
    SESSION_EXPORT_DIR,
    HIDDEN_CSV_PATH,
    HIDDEN_METADATA_COLS,
    SUBMISSIONS_DIR,
    FLOW_FEATURES,
    CLASSES,
    get_system_mode,
)
from backend.app.engine.normalizer import sanitize_dataframe
from backend.app.models.schemas import (
    ReplayFlowItem,
    Agent1Result,
    Agent2Result,
    Agent3Result,
    Agent4Result,
    Agent5Result,
    Agent6Result,
    Agent7Result,
    PolicyModel,
)
from backend.app.agents.threat_agent import ThreatDetectionAgent
from backend.app.agents.anomaly_agent import AnomalyDetectionAgent
from backend.app.agents.fusion_agent import EvidenceFusionAgent
from backend.app.agents.correlation_agent import TemporalCorrelationAgent
from backend.app.agents.defense_agent import AdaptiveDefenseAgent
from backend.app.agents.autoencoder_agent import ZeroDayDriftAgent
from backend.app.agents.asset_guard_agent import AssetGuardAgent


class ReplayOrchestrator:
    """
    Coordinates chronological replay of hidden network flows.
    Enforces strict causality, records telemetry, and exports official submission CSVs.
    """
    def __init__(self, hidden_csv_path: Path = HIDDEN_CSV_PATH, audit_info: Optional[Dict[str, Any]] = None):
        self.csv_path = hidden_csv_path
        self.audit_info = audit_info
        self.export_dir = SUBMISSIONS_DIR
        self.df_hidden: Optional[pl.DataFrame] = None
        
        # Instantiate agents
        self.agent1 = ThreatDetectionAgent()
        self.agent2 = AnomalyDetectionAgent()
        self.agent3 = EvidenceFusionAgent()
        self.agent4 = TemporalCorrelationAgent()
        self.agent5 = AdaptiveDefenseAgent()
        self.agent6 = ZeroDayDriftAgent()
        self.agent7 = AssetGuardAgent()

        self.replay_items: List[ReplayFlowItem] = []
        self._load_records()

    def _load_records(self):
        """Load hidden CSV using Polars (Rust engine) and sort by seq order."""
        if not self.csv_path.exists():
            raise FileNotFoundError(f"Hidden records CSV not found at {self.csv_path}")

        # Scan the whole file for dtypes: a column that starts with integers may contain floats later.
        raw_df = pl.read_csv(self.csv_path, infer_schema_length=None, schema_overrides={"record_id": pl.Utf8})
        if self.audit_info is None:
            self.df_hidden, self.audit_info = sanitize_dataframe(raw_df)
        else:
            self.df_hidden = raw_df

        self.df_hidden = self.df_hidden.sort("seq")
        seq_map = {
            int(row["seq"]): str(row["record_id"])
            for row in self.df_hidden.select(["seq", "record_id"]).to_dicts()
        }
        self.agent5.set_sequence_mapping(seq_map)

    def run_replay(self) -> Dict[str, Any]:
        """
        Execute full chronological replay loop across all hidden flows.
        """
        if self.df_hidden is None:
            self._load_records()

        # Reset stateful agents
        self.agent4.reset()
        self.agent5.reset()
        # Build into a new list and swap at the end so concurrent readers never see a half-built replay
        items: List[ReplayFlowItem] = []

        meta_rows = self.df_hidden.select(HIDDEN_METADATA_COLS).to_dicts()
        total_records = len(meta_rows)
        blocked_count = 0
        rate_limited_count = 0
        allowed_count = 0

        print(f"Starting Replay across {total_records} official hidden flows in chronological order...")
        t_start = time.perf_counter()

        is_insufficient = bool(self.audit_info and self.audit_info.get("is_insufficient", False))
        X_matrix = self.df_hidden.select(FLOW_FEATURES).to_numpy().astype(np.float32)
        X_matrix = np.nan_to_num(X_matrix, nan=0.0, posinf=1e12, neginf=-1e12)

        if is_insufficient:
            matched_c = self.audit_info.get("matched_features_count", 0) if self.audit_info else 0
            a1_batch = [
                Agent1Result(
                    predicted_class="UNMAPPED / insufficient data",
                    confidence=0.0,
                    probabilities={c: 0.0 for c in CLASSES},
                    latency_ms=0.0,
                )
                for _ in range(total_records)
            ]
            a2_batch = [
                Agent2Result(
                    anomaly_score=0.0,
                    is_anomaly=False,
                    top_features=[],
                    latency_ms=0.0,
                )
                for _ in range(total_records)
            ]
            a6_batch = [
                Agent6Result(
                    reconstruction_error=0.0,
                    reconstruction_score=0.0,
                    is_zero_day_candidate=False,
                    drift_psi=0.0,
                    drift_detected=False,
                    latency_ms=0.0,
                )
                for _ in range(total_records)
            ]
        else:
            a1_batch = self.agent1.predict_batch(X_matrix)
            a2_batch = self.agent2.evaluate_batch(X_matrix)
            a6_batch = self.agent6.evaluate_batch(X_matrix)

        is_production = get_system_mode() == "production"
        guard_active = is_production and bool(AGENT_CONFIG.get("enable_allowlist_guard", True))
        proposed_action = str(AGENT_CONFIG.get("policy_action", "BLOCK")) if is_production else "BLOCK"

        for idx, row in enumerate(meta_rows):
            record_id = str(row["record_id"])
            seq = int(row["seq"])
            day = str(row["day"])
            time_offset = str(row["time_offset"])
            source_ip = str(row["source_ip"])
            destination_ip = str(row["destination_ip"])
            source_port = int(row["source_port"])
            destination_port = int(row["destination_port"])
            protocol = int(row["protocol"])

            feat_vals = X_matrix[idx]
            flow_feats = {f: float(feat_vals[j]) for j, f in enumerate(FLOW_FEATURES)}

            # --- STEP 1: APPLY ACTIVE DEFENSE POLICIES BEFORE ANALYZING (STRICT CAUSALITY) ---
            action, applied_policy_id = self.agent5.check_active_policies(record_id, seq, source_ip)
            if action == "BLOCK" and guard_active and self.agent7.is_allowlisted(source_ip):
                # A /24 rule raised by a neighbour must not cut off an allowlisted host in that subnet
                action, applied_policy_id = "ALLOW", ""

            # Per Summit requirements:
            # All hidden records must be classified for classification.csv (even if blocked during replay)
            a1_res = a1_batch[idx]
            a2_res = a2_batch[idx]
            a6_res = a6_batch[idx]
            if is_insufficient:
                matched_c = self.audit_info.get("matched_features_count", 0) if self.audit_info else 0
                a3_res = Agent3Result(
                    final_class="UNMAPPED / insufficient data",
                    evidence_status="UNCERTAIN",
                    rationale=f"Insufficient flow features mapped ({matched_c}/78 matched). Cannot reliably classify flow.",
                    latency_ms=0.0,
                )
            else:
                a6_score = a6_res.reconstruction_score if get_system_mode() == "production" else None
                recent_src_cnt = len(self.agent4.src_buckets.get(source_ip, ()))
                a3_res = self.agent3.fuse(
                    a1_res,
                    a2_res,
                    a6_reconstruction_score=a6_score,
                    recent_src_suspicious_count=recent_src_cnt,
                )

            a4_res: Optional[Agent4Result] = None
            a5_res: Optional[Agent5Result] = None
            a7_res: Optional[Agent7Result] = None

            if action == "BLOCK":
                blocked_count += 1
                # Blocked traffic does not enter network or generate new policies
                a4_res = Agent4Result(
                    group_id=None,
                    pattern_type="BLOCKED_BY_FIREWALL",
                    member_records=[record_id],
                    latency_ms=0.0
                )
                a7_res = self.agent7.evaluate_guard(
                    source_ip=source_ip,
                    destination_ip=destination_ip,
                    destination_port=destination_port,
                    proposed_action="BLOCK",
                )
                a5_res = Agent5Result(
                    policy_created=False,
                    policy=None,
                    latency_ms=0.0
                )
            else:
                allowed_count += 1
                rate_limited_count += action == "RATE_LIMIT"
                # --- STEP 2: ANALYZE ALLOWED FLOW WITH CORRELATION AND ADAPTIVE DEFENSE ---
                a4_res = self.agent4.correlate(
                    record_id=record_id,
                    seq=seq,
                    day=day,
                    time_offset=time_offset,
                    source_ip=source_ip,
                    destination_ip=destination_ip,
                    source_port=source_port,
                    destination_port=destination_port,
                    protocol=protocol,
                    fused_class=a3_res.final_class,
                    anomaly_score=a2_res.anomaly_score,
                )

                a7_res = self.agent7.evaluate_guard(
                    source_ip=source_ip,
                    destination_ip=destination_ip,
                    destination_port=destination_port,
                    proposed_action=proposed_action,
                )

                a5_res = self.agent5.evaluate_and_respond(
                    record_id=record_id,
                    seq=seq,
                    source_ip=source_ip,
                    fused_class=a3_res.final_class,
                    anomaly_score=a2_res.anomaly_score,
                    group_id=a4_res.group_id,
                    pattern_type=a4_res.pattern_type,
                    recommended_action=a7_res.recommended_action,
                )

            item = ReplayFlowItem(
                record_id=record_id,
                seq=seq,
                day=day,
                time_offset=time_offset,
                source_ip=source_ip,
                destination_ip=destination_ip,
                source_port=source_port,
                destination_port=destination_port,
                protocol=protocol,
                action=action,
                applied_policy_id=applied_policy_id,
                features=flow_feats,
                agent1=a1_res,
                agent2=a2_res,
                agent3=a3_res,
                agent4=a4_res,
                agent5=a5_res,
                agent6=a6_res,
                agent7=a7_res,
            )
            items.append(item)

        self.replay_items = items
        total_time = time.perf_counter() - t_start
        print(f"Replay complete in {total_time:.3f}s: {allowed_count} Allowed, {blocked_count} Blocked, {len(self.agent5.policies)} Policies Created.")

        # Export official submission CSV files
        self.export_submission_files()

        return {
            "total_records": total_records,
            "allowed_count": allowed_count,
            "blocked_count": blocked_count,
            "rate_limited_count": rate_limited_count,
            "policies_count": len(self.agent5.policies),
            "total_time_seconds": total_time,
        }

    def is_official_run(self) -> bool:
        official_config = {**DEFAULT_AGENT_CONFIG, "system_mode": "competition"}
        return Path(self.csv_path).resolve() == HIDDEN_CSV_PATH.resolve() and dict(AGENT_CONFIG) == official_config

    def export_submission_files(self) -> Dict[str, Path]:
        """
        Generate classification.csv, policy.csv, policies.csv, and replay.csv.
        Only the official dataset under default competition settings writes to SUBMISSIONS_DIR.
        Uploads, samples, and tuned or production runs go to SESSION_EXPORT_DIR.
        """
        out_dir = SUBMISSIONS_DIR if self.is_official_run() else SESSION_EXPORT_DIR
        out_dir.mkdir(parents=True, exist_ok=True)
        self.export_dir = out_dir
        
        # 1. classification.csv
        # Columns: record_id, predicted_class, anomaly_score, evidence_status
        cls_path = out_dir / "classification.csv"
        with open(cls_path, "w", newline="", encoding="utf-8") as f:
            writer = csv.writer(f, lineterminator="\n")
            writer.writerow(["record_id", "predicted_class", "anomaly_score", "evidence_status"])
            for item in self.replay_items:
                writer.writerow([
                    item.record_id,
                    item.agent3.final_class if item.agent3 else "BENIGN",
                    f"{item.agent2.anomaly_score:.4f}" if item.agent2 else "0.0000",
                    item.agent3.evidence_status if item.agent3 else "AGREED",
                ])

        # 2. policy.csv & policies.csv (both identical for submission compatibility)
        # Columns: policy_id, activated_after_record_id, scope_type, scope_value, expires_after_record_id, policy_action
        pol_rows = [
            [
                pol.policy_id,
                pol.activated_after_record_id,
                pol.scope_type,
                pol.scope_value,
                pol.expires_after_record_id,
                pol.policy_action,
            ]
            for pol in self.agent5.policies
        ]

        pol_path = out_dir / "policy.csv"
        pols_path = out_dir / "policies.csv"
        for p in [pol_path, pols_path]:
            with open(p, "w", newline="", encoding="utf-8") as f:
                writer = csv.writer(f, lineterminator="\n")
                writer.writerow([
                    "policy_id",
                    "activated_after_record_id",
                    "scope_type",
                    "scope_value",
                    "expires_after_record_id",
                    "policy_action",
                ])
                writer.writerows(pol_rows)

        # 3. replay.csv
        # Columns: record_id, action, applied_policy_id
        rep_path = out_dir / "replay.csv"
        with open(rep_path, "w", newline="", encoding="utf-8") as f:
            writer = csv.writer(f, lineterminator="\n")
            writer.writerow(["record_id", "action", "applied_policy_id"])
            for item in self.replay_items:
                writer.writerow([
                    item.record_id,
                    item.action,
                    item.applied_policy_id,
                ])

        print(f"Exported all submission files to {out_dir}")
        return {
            "classification": cls_path,
            "policy": pol_path,
            "policies": pols_path,
            "replay": rep_path,
        }


if __name__ == "__main__":
    orchestrator = ReplayOrchestrator()
    results = orchestrator.run_replay()
    print("Orchestration results:", results)
