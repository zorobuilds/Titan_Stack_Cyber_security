"""
Configuration and constants for CyberSentinel X multi-agent detection and replay system.
"""
import os
from pathlib import Path
from typing import List, Dict, Any

# Enforce strict offline air-gapped defaults before any ML/HF imports occur
os.environ.setdefault("HF_HUB_OFFLINE", "1")
os.environ.setdefault("TRANSFORMERS_OFFLINE", "1")

# Base paths
BASE_DIR = Path(__file__).resolve().parent.parent.parent
DATA_DIR = BASE_DIR / "data"
TRAIN_PARQUET_PATH = DATA_DIR / "training" / "Cyber" / "training" / "flows.parquet"
EVAL_PARQUET_PATH = DATA_DIR / "eval" / "Cyber" / "eval" / "flows.parquet"
HIDDEN_CSV_PATH = DATA_DIR / "hidden" / "Cyber" / "hidden" / "records.csv"

SAVED_MODELS_DIR = BASE_DIR / "backend" / "saved_models"
SUBMISSIONS_DIR = BASE_DIR / "backend" / "submissions"
# Exports from uploads, samples, and tuned/production runs (never overwrites the official files)
SESSION_EXPORT_DIR = SUBMISSIONS_DIR / "session"

SAVED_MODELS_DIR.mkdir(parents=True, exist_ok=True)
SUBMISSIONS_DIR.mkdir(parents=True, exist_ok=True)

# Dual-mode switch:
# - "competition": preserves strict SOURCE_IP-only policies, BLOCK action, and 5-class submission schema
# - "production": enables /24 subnet & port scopes, exponential backoff, allowlists, ZERO_DAY_ANOMALY, & A8 copilot
VALID_SYSTEM_MODES = ("competition", "production")
VALID_POLICY_ACTIONS = ("BLOCK", "RATE_LIMIT", "ALERT_ONLY")
VALID_SCOPE_TYPES = ("SOURCE_IP", "SUBNET_24")
SYSTEM_MODE: str = os.getenv("CYBERSENTINEL_MODE", "competition").lower()
if SYSTEM_MODE not in VALID_SYSTEM_MODES:
    SYSTEM_MODE = "competition"

# Upload safety limits
ALLOWED_UPLOAD_EXTENSIONS = {".csv", ".parquet"}
MAX_UPLOAD_BYTES = 100 * 1024 * 1024  # 100 MB
MAX_REPLAY_FLOWS = 20_000  # every flow is held in memory and listed in the browser

# 5 Benchmark classes
CLASSES: List[str] = ["BENIGN", "BRUTE_FORCE", "DOS", "DDOS", "PORT_SCAN"]
CLASS_TO_IDX: Dict[str, int] = {c: i for i, c in enumerate(CLASSES)}
IDX_TO_CLASS: Dict[int, str] = {i: c for i, c in enumerate(CLASSES)}

# The 78 numeric flow features (identical between parquet and hidden records.csv)
FLOW_FEATURES: List[str] = [
    "Destination Port", "Flow Duration", "Total Fwd Packets", "Total Backward Packets",
    "Total Length of Fwd Packets", "Total Length of Bwd Packets", "Fwd Packet Length Max",
    "Fwd Packet Length Min", "Fwd Packet Length Mean", "Fwd Packet Length Std",
    "Bwd Packet Length Max", "Bwd Packet Length Min", "Bwd Packet Length Mean",
    "Bwd Packet Length Std", "Flow Bytes/s", "Flow Packets/s", "Flow IAT Mean",
    "Flow IAT Std", "Flow IAT Max", "Flow IAT Min", "Fwd IAT Total", "Fwd IAT Mean",
    "Fwd IAT Std", "Fwd IAT Max", "Fwd IAT Min", "Bwd IAT Total", "Bwd IAT Mean",
    "Bwd IAT Std", "Bwd IAT Max", "Bwd IAT Min", "Fwd PSH Flags", "Bwd PSH Flags",
    "Fwd URG Flags", "Bwd URG Flags", "Fwd Header Length", "Bwd Header Length",
    "Fwd Packets/s", "Bwd Packets/s", "Min Packet Length", "Max Packet Length",
    "Packet Length Mean", "Packet Length Std", "Packet Length Variance", "FIN Flag Count",
    "SYN Flag Count", "RST Flag Count", "PSH Flag Count", "ACK Flag Count",
    "URG Flag Count", "CWE Flag Count", "ECE Flag Count", "Down/Up Ratio",
    "Average Packet Size", "Avg Fwd Segment Size", "Avg Bwd Segment Size",
    "Fwd Header Length_duplicated_0", "Fwd Avg Bytes/Bulk", "Fwd Avg Packets/Bulk",
    "Fwd Avg Bulk Rate", "Bwd Avg Bytes/Bulk", "Bwd Avg Packets/Bulk",
    "Bwd Avg Bulk Rate", "Subflow Fwd Packets", "Subflow Fwd Bytes",
    "Subflow Bwd Packets", "Subflow Bwd Bytes", "Init_Win_bytes_forward",
    "Init_Win_bytes_backward", "act_data_pkt_fwd", "min_seg_size_forward",
    "Active Mean", "Active Std", "Active Max", "Active Min", "Idle Mean",
    "Idle Std", "Idle Max", "Idle Min"
]

# Hidden metadata columns
HIDDEN_METADATA_COLS: List[str] = [
    "record_id", "seq", "day", "time_offset", "source_ip", "destination_ip",
    "source_port", "destination_port", "protocol"
]

# Agent parameter configurations (mutated safely via API/runtime config helpers)
DEFAULT_AGENT_CONFIG: Dict[str, Any] = {
    "system_mode": SYSTEM_MODE,
    # Agent 1 (Threat Detection)
    "threat_confidence_threshold": 0.50,
    "threat_override_confidence": 0.85,
    # Agent 2 (Anomaly Detection)
    "anomaly_threshold": 0.65,
    "extreme_anomaly_threshold": 0.85,
    # Agent 4 (Temporal Correlation)
    "time_window_seconds": 300.0,
    "port_sweep_threshold": 2,
    "flow_burst_threshold": 3,
    # Agent 5 (Adaptive Defense Policy)
    "policy_scope_type": "SOURCE_IP",
    "policy_action": "BLOCK",
    "default_policy_expiry_window": 25,  # records after activation
    "enable_exponential_backoff": True,
    # Agent 6 (Zero-Day Autoencoder & Drift)
    "autoencoder_threshold": 0.70,
    "psi_drift_threshold": 0.25,
    # Agent 7 (Asset & Blast-Radius Guard)
    "enable_allowlist_guard": True,
}

AGENT_CONFIG: Dict[str, Any] = dict(DEFAULT_AGENT_CONFIG)


def get_system_mode() -> str:
    """Return active system mode ('competition' or 'production')."""
    mode = str(AGENT_CONFIG.get("system_mode", "competition")).lower()
    return mode if mode in VALID_SYSTEM_MODES else "competition"


def update_agent_config(updates: Dict[str, Any]) -> Dict[str, Any]:
    """Validate and apply runtime updates to AGENT_CONFIG."""
    # Validate before mutating anything so a rejected update leaves the config untouched
    if "system_mode" in updates and str(updates["system_mode"]).lower() not in VALID_SYSTEM_MODES:
        raise ValueError(f"Invalid system_mode '{updates['system_mode']}'. Must be one of {VALID_SYSTEM_MODES}.")
    if "policy_action" in updates and updates["policy_action"] not in VALID_POLICY_ACTIONS:
        raise ValueError(f"Invalid policy_action '{updates['policy_action']}'. Must be one of {VALID_POLICY_ACTIONS}.")
    if "policy_scope_type" in updates and updates["policy_scope_type"] not in VALID_SCOPE_TYPES:
        raise ValueError(f"Invalid policy_scope_type '{updates['policy_scope_type']}'. Must be one of {VALID_SCOPE_TYPES}.")
    for key, value in updates.items():
        if key not in DEFAULT_AGENT_CONFIG:
            continue
        if key == "system_mode":
            AGENT_CONFIG[key] = str(value).lower()
        else:
            AGENT_CONFIG[key] = value
    return dict(AGENT_CONFIG)


def reset_agent_config() -> Dict[str, Any]:
    """Restore AGENT_CONFIG to its default values."""
    AGENT_CONFIG.clear()
    AGENT_CONFIG.update(DEFAULT_AGENT_CONFIG)
    return dict(AGENT_CONFIG)
