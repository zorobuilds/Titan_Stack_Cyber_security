"""
Offline Dataset Builder for Agent 8 (CyberSentinel-Llama)
Samples diverse flows from data/training & data/eval parquet files, runs fast-path A1/A2/A6/A7,
and generates 3,000-5,000 strictly causal, Pydantic-validated JSONL instruction/completion pairs
for QLoRA / MLX fine-tuning on Mac or GPU.
"""
import argparse
import json
from pathlib import Path
from typing import Dict, List
import numpy as np
import polars as pl

from backend.app.agents.anomaly_agent import AnomalyDetectionAgent
from backend.app.agents.asset_guard_agent import AssetGuardAgent
from backend.app.agents.autoencoder_agent import ZeroDayDriftAgent
from backend.app.agents.copilot_agent import CyberSentinelLlamaCopilot, build_causal_incident_context
from backend.app.agents.fusion_agent import EvidenceFusionAgent
from backend.app.agents.threat_agent import ThreatDetectionAgent
from backend.app.config import BASE_DIR, FLOW_FEATURES, TRAIN_PARQUET_PATH
from backend.app.models.schemas import Agent4Result, Agent7Result, ReplayFlowItem


SYSTEM_PROMPT = (
    "You are CyberSentinel-Llama, an air-gapped Network Detection & Response (NDR) analyst. "
    "Given strictly causal flow telemetry (A1, A2, A4, A6, A7), output ONLY a valid JSON object "
    "with arbitrated_verdict, confidence_level, mitre_tactic, mitre_technique_id, severity, "
    "recommended_action, recommended_scope, recommended_ttl_flows, root_cause_summary, "
    "firewall_rule_nft, and suricata_rule."
)


def build_dataset(output_dir: Path, max_samples: int = 4000) -> Dict[str, int]:
    output_dir.mkdir(parents=True, exist_ok=True)
    df = pl.read_parquet(TRAIN_PARQUET_PATH)

    # Sample balanced diverse classes: BENIGN, BRUTE_FORCE, DOS, DDOS, PORT_SCAN
    per_class = max_samples // 5
    parts = []
    for cls_name in ["BENIGN", "BRUTE_FORCE", "DOS", "DDOS", "PORT_SCAN"]:
        sub = df.filter(pl.col("label") == cls_name)
        n_take = min(per_class, len(sub))
        if n_take > 0:
            parts.append(sub.sample(n=n_take, seed=42))
    sampled = pl.concat(parts).sample(fraction=1.0, shuffle=True, seed=42)

    X = sampled.select(FLOW_FEATURES).with_columns([
        pl.when(pl.col(c).is_infinite() | pl.col(c).is_nan() | pl.col(c).is_null())
        .then(0.0)
        .otherwise(pl.col(c))
        .alias(c)
        for c in FLOW_FEATURES
    ]).to_numpy().astype(np.float32)

    a1 = ThreatDetectionAgent()
    a2 = AnomalyDetectionAgent()
    a6 = ZeroDayDriftAgent()
    a3 = EvidenceFusionAgent()
    a7 = AssetGuardAgent()
    copilot = CyberSentinelLlamaCopilot(asset_guard=a7)

    a1_res = a1.predict_batch(X)
    a2_res = a2.evaluate_batch(X)
    a6_res = a6.evaluate_batch(X)

    labels = sampled["label"].to_list()
    rec_ids = sampled["record_id"].to_list() if "record_id" in sampled.columns else [f"T{i:06d}" for i in range(len(X))]

    records: List[Dict[str, object]] = []
    for i in range(len(X)):
        true_cls = str(labels[i])
        fused = a3.fuse(a1_res[i], a2_res[i], a6_reconstruction_score=a6_res[i].reconstruction_score)
        dst_port = int(max(0, min(65535, int(X[i, 0]))))
        src_ip = "172.16.0.1" if true_cls != "BENIGN" else f"192.168.10.{(i % 20) + 10}"
        dst_ip = "192.168.10.50" if true_cls != "BENIGN" else "10.0.0.5"

        guard: Agent7Result = a7.evaluate_guard(src_ip, dst_ip, dst_port, proposed_action="BLOCK")
        a4_stub = Agent4Result(
            group_id=f"Group #{(i % 15) + 1}" if true_cls != "BENIGN" else None,
            pattern_type="PORT_SWEEP" if true_cls == "PORT_SCAN" else ("HOST_FLOOD" if true_cls in ("DOS", "DDOS") else ("BRUTE_FORCE_BURST" if true_cls == "BRUTE_FORCE" else "ISOLATED")),
            member_records=[str(rec_ids[i])],
            latency_ms=0.1,
        )
        item = ReplayFlowItem(
            record_id=str(rec_ids[i]),
            seq=i + 1,
            day="2026-10-31",
            time_offset="00:00.0",
            source_ip=src_ip,
            destination_ip=dst_ip,
            source_port=40000 + (i % 1000),
            destination_port=dst_port,
            protocol=6,
            action="ALLOW",
            applied_policy_id="",
            features={},
            agent1=a1_res[i],
            agent2=a2_res[i],
            agent3=fused,
            agent4=a4_stub,
            agent6=a6_res[i],
            agent7=guard,
        )
        ctx = build_causal_incident_context(item, prior_offenses=(i % 3) if true_cls != "BENIGN" else 0)
        target = copilot.analyze_incident(item, prior_offenses=(i % 3) if true_cls != "BENIGN" else 0, allow_local_llm=False)
        target_json = target.model_dump(exclude={"engine_backend", "rule_validated"})

        records.append({
            "messages": [
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": json.dumps(ctx)},
                {"role": "assistant", "content": json.dumps(target_json)},
            ]
        })

    split = int(len(records) * 0.9)
    train_path = output_dir / "cybersentinel_llama_train.jsonl"
    val_path = output_dir / "cybersentinel_llama_val.jsonl"

    with open(train_path, "w", encoding="utf-8") as f:
        for row in records[:split]:
            f.write(json.dumps(row) + "\n")
    with open(val_path, "w", encoding="utf-8") as f:
        for row in records[split:]:
            f.write(json.dumps(row) + "\n")

    print(f"Generated {split} train and {len(records) - split} val pairs in {output_dir}")
    return {"train": split, "val": len(records) - split}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Build CyberSentinel-Llama offline training dataset")
    parser.add_argument("--output-dir", type=Path, default=BASE_DIR / "backend" / "ml" / "datasets")
    parser.add_argument("--max-samples", type=int, default=4000)
    args = parser.parse_args()
    build_dataset(args.output_dir, args.max_samples)
