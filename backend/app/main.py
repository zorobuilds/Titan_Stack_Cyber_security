"""
FastAPI application for CyberSentinel X Command Deck.
Exposes REST and WebSocket endpoints for live replay streaming, config tuning, and telemetry.
"""
import asyncio
import logging
import threading
from contextlib import asynccontextmanager
from pathlib import Path
from typing import List, Dict, Any, Optional
import joblib

from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException, UploadFile, File, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
import polars as pl

from backend.app.config import (
    AGENT_CONFIG,
    ALLOWED_UPLOAD_EXTENSIONS,
    CLASSES,
    DATA_DIR,
    HIDDEN_CSV_PATH,
    MAX_REPLAY_FLOWS,
    MAX_UPLOAD_BYTES,
    SAVED_MODELS_DIR,
    SUBMISSIONS_DIR,
    get_system_mode,
    reset_agent_config,
    update_agent_config,
)
from backend.app.engine.normalizer import sanitize_dataframe
from backend.app.engine.replay_orchestrator import ReplayOrchestrator
from backend.app.engine.live_ingress import FirewallEnforcer, LiveIngressManager
from backend.app.agents.copilot_agent import CyberSentinelLlamaCopilot
from backend.app.models.schemas import AgentConfigUpdate, CopilotQueryRequest

logger = logging.getLogger("cybersentinel")

_state_lock = threading.Lock()
_orchestrator: Optional[ReplayOrchestrator] = None
_copilot = CyberSentinelLlamaCopilot()
_live_ingress = LiveIngressManager()
_firewall_enforcer = FirewallEnforcer(enforce=False)
current_dataset_info: Dict[str, Any] = {
    "filename": "No dataset loaded",
    "source": "none",
    "total_records": 0,
    "matched_features_count": 0,
    "missing_features_count": 78,
    "match_ratio": 0.0,
    "is_insufficient": False,
}


def _init_default_orchestrator() -> Optional[ReplayOrchestrator]:
    """Load the default hidden evaluation dataset gracefully without crashing if missing."""
    global _orchestrator, current_dataset_info
    with _state_lock:
        if _orchestrator is not None:
            return _orchestrator
        if not HIDDEN_CSV_PATH.exists():
            logger.warning("Default dataset missing at %s; starting in standby mode.", HIDDEN_CSV_PATH)
            return None
        orch = ReplayOrchestrator()
        orch.run_replay()
        _orchestrator = orch
        current_dataset_info = {
            "filename": "records.csv (Official Hidden Evaluation Set)",
            "source": "official_hidden",
            "total_records": len(orch.replay_items),
            "matched_features_count": 78,
            "missing_features_count": 0,
            "match_ratio": 1.0,
            "is_insufficient": False,
        }
        return _orchestrator


def get_orchestrator() -> Optional[ReplayOrchestrator]:
    if _orchestrator is None:
        return _init_default_orchestrator()
    return _orchestrator


@asynccontextmanager
async def lifespan(_app: FastAPI):
    _init_default_orchestrator()
    yield


app = FastAPI(
    title="CyberSentinel X API",
    description="Multi-Agent Network Intrusion Detection & Adaptive Defense Engine",
    version="2.0.0",
    lifespan=lifespan,
)

# Enable CORS for frontend Vite dev server and production
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://127.0.0.1:5173", "http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/status")
def get_system_status() -> Dict[str, Any]:
    orch = get_orchestrator()
    return {
        "status": "ONLINE",
        "system_name": "CyberSentinel X",
        "version": "2.0.0",
        "system_mode": get_system_mode(),
        "orchestrator_status": "READY" if orch is not None else "STANDBY",
        "current_dataset": current_dataset_info["filename"],
        "agents": {
            "A1_ThreatDetection": "ONLINE",
            "A2_AnomalyDetection": "ONLINE",
            "A3_EvidenceFusion": "ONLINE",
            "A4_TemporalCorrelation": "ONLINE",
            "A5_AdaptiveDefense": "ONLINE",
            "A6_ZeroDayDrift": f"ONLINE ({orch.agent6.backend_name})" if orch else "STANDBY",
            "A7_AssetGuard": "ONLINE",
            "A8_LlamaCopilot": f"ONLINE ({_copilot.backend_name})",
        },
        "total_records": len(orch.replay_items) if orch else 0,
        "total_policies": len(orch.agent5.policies) if orch else 0,
    }


@app.get("/api/config/agents")
def get_agents_config() -> Dict[str, Any]:
    return {
        "system_mode": get_system_mode(),
        "config": dict(AGENT_CONFIG),
    }


@app.put("/api/config/agents")
def put_agents_config(payload: AgentConfigUpdate) -> Dict[str, Any]:
    updates = payload.model_dump(exclude_none=True, exclude={"re_evaluate"})
    if "policy_scope_type" in updates and updates["policy_scope_type"] not in ("SOURCE_IP", "SUBNET_24"):
        raise HTTPException(status_code=400, detail="policy_scope_type must be SOURCE_IP or SUBNET_24")
    if "policy_action" in updates and updates["policy_action"] not in ("BLOCK", "RATE_LIMIT", "ALERT_ONLY"):
        raise HTTPException(status_code=400, detail="policy_action must be BLOCK, RATE_LIMIT, or ALERT_ONLY")
    try:
        updated = update_agent_config(updates)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    replay_summary: Optional[Dict[str, Any]] = None
    if payload.re_evaluate:
        orch = get_orchestrator()
        if orch is not None:
            with _state_lock:
                replay_summary = orch.run_replay()

    return {
        "status": "SUCCESS",
        "system_mode": get_system_mode(),
        "config": updated,
        "replay_summary": replay_summary,
    }


@app.post("/api/config/agents/reset")
def reset_agents_config(re_evaluate: bool = True) -> Dict[str, Any]:
    updated = reset_agent_config()
    replay_summary: Optional[Dict[str, Any]] = None
    if re_evaluate:
        orch = get_orchestrator()
        if orch is not None:
            with _state_lock:
                replay_summary = orch.run_replay()
    return {
        "status": "SUCCESS",
        "system_mode": get_system_mode(),
        "config": updated,
        "replay_summary": replay_summary,
    }


@app.get("/api/dataset/current")
def get_current_dataset() -> Dict[str, Any]:
    orch = get_orchestrator()
    items = orch.replay_items if orch else []
    blocked_count = sum(1 for item in items if item.action == "BLOCK")
    rate_limited_count = sum(1 for item in items if item.action == "RATE_LIMIT")
    allowed_count = len(items) - blocked_count  # rate-limited and alert-only flows still pass
    return {
        "filename": current_dataset_info["filename"],
        "source": current_dataset_info["source"],
        "total_records": len(items),
        "allowed_count": allowed_count,
        "blocked_count": blocked_count,
        "rate_limited_count": rate_limited_count,
        "synthesized_metadata": current_dataset_info.get("synthesized_metadata", []),
        "policies_count": len(orch.agent5.policies) if orch else 0,
        "matched_features_count": current_dataset_info.get("matched_features_count", 0),
        "missing_features_count": current_dataset_info.get("missing_features_count", 78),
        "match_ratio": current_dataset_info.get("match_ratio", 0.0),
        "is_insufficient": current_dataset_info.get("is_insufficient", False),
    }


@app.post("/api/dataset/reset-default")
def reset_to_default_dataset() -> Dict[str, Any]:
    global _orchestrator, current_dataset_info
    if not HIDDEN_CSV_PATH.exists():
        raise HTTPException(status_code=404, detail=f"Default dataset not found at {HIDDEN_CSV_PATH}")
    with _state_lock:
        orch = ReplayOrchestrator()
        results = orch.run_replay()
        _orchestrator = orch
        current_dataset_info = {
            "filename": "records.csv (Official Hidden Evaluation Set)",
            "source": "official_hidden",
            "total_records": len(orch.replay_items),
            "matched_features_count": 78,
            "missing_features_count": 0,
            "match_ratio": 1.0,
            "is_insufficient": False,
        }
    return {
        "status": "SUCCESS",
        "filename": current_dataset_info["filename"],
        "total_records": len(orch.replay_items),
        "allowed_count": results["allowed_count"],
        "blocked_count": results["blocked_count"],
        "policies_count": results["policies_count"],
        "matched_features_count": 78,
        "missing_features_count": 0,
        "match_ratio": 1.0,
        "is_insufficient": False,
        "message": "Reset to official hidden test dataset (200 records).",
    }


@app.post("/api/dataset/load-sample-eval")
def load_sample_eval_dataset() -> Dict[str, Any]:
    global _orchestrator, current_dataset_info
    eval_parquet = DATA_DIR / "eval" / "Cyber" / "eval" / "flows.parquet"
    if not eval_parquet.exists():
        raise HTTPException(status_code=404, detail="Evaluation parquet not found")

    raw_df = pl.read_parquet(eval_parquet).head(300)
    df, audit_info = sanitize_dataframe(raw_df)

    upload_dir = DATA_DIR / "uploads"
    upload_dir.mkdir(parents=True, exist_ok=True)
    sample_csv = upload_dir / "eval_sample_300.csv"
    df.write_csv(sample_csv)

    with _state_lock:
        orch = ReplayOrchestrator(hidden_csv_path=sample_csv, audit_info=audit_info)
        results = orch.run_replay()
        _orchestrator = orch
        current_dataset_info = {
            "filename": "CICIDS2017 Validation Partition Sample (300 flows)",
            "source": "eval_sample",
            "total_records": len(orch.replay_items),
            "matched_features_count": audit_info["matched_features_count"],
            "missing_features_count": audit_info["missing_features_count"],
            "match_ratio": audit_info["match_ratio"],
            "is_insufficient": audit_info["is_insufficient"],
            "synthesized_metadata": audit_info["synthesized_metadata"],
        }

    return {
        "status": "SUCCESS",
        "filename": current_dataset_info["filename"],
        "total_records": len(orch.replay_items),
        "allowed_count": results["allowed_count"],
        "blocked_count": results["blocked_count"],
        "policies_count": results["policies_count"],
        "matched_features_count": audit_info["matched_features_count"],
        "missing_features_count": audit_info["missing_features_count"],
        "match_ratio": audit_info["match_ratio"],
        "is_insufficient": audit_info["is_insufficient"],
        "message": "Loaded 300 flows from CICIDS2017 validation partition. This partition has no IP columns, so placeholder IPs are used: correlation and blocking results are not meaningful.",
    }


def _serialize_item(item: Any, include_features: bool) -> Dict[str, Any]:
    if include_features:
        return item.model_dump()
    return item.model_dump(exclude={"features"})


@app.get("/api/replay/records")
def get_all_replay_records(
    include_features: bool = Query(default=True),
    offset: int = Query(default=0, ge=0),
    limit: Optional[int] = Query(default=None, ge=1, le=5000),
) -> List[Dict[str, Any]]:
    """Return replay records with optional slicing and lazy 78-feature suppression."""
    orch = get_orchestrator()
    if orch is None:
        return []
    items = orch.replay_items[offset : offset + limit] if limit is not None else orch.replay_items[offset:]
    return [_serialize_item(item, include_features) for item in items]


@app.get("/api/replay/records/paged")
def get_paged_replay_records(
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=100, ge=1, le=1000),
    include_features: bool = Query(default=False),
) -> Dict[str, Any]:
    """Paginated replay endpoint with lazy 78-feature loading."""
    orch = get_orchestrator()
    items = orch.replay_items if orch else []
    window = items[offset : offset + limit]
    return {
        "total": len(items),
        "offset": offset,
        "limit": limit,
        "items": [_serialize_item(item, include_features) for item in window],
    }


@app.get("/api/replay/records/{record_id}")
def get_single_replay_record(record_id: str) -> Dict[str, Any]:
    """Lazy per-record lookup returning full 78 features and agent traces."""
    orch = get_orchestrator()
    if orch is None:
        raise HTTPException(status_code=404, detail="No dataset loaded")
    for item in orch.replay_items:
        if item.record_id == record_id:
            return item.model_dump()
    raise HTTPException(status_code=404, detail=f"Record '{record_id}' not found")


@app.get("/api/policies")
def get_policies() -> List[Dict[str, Any]]:
    orch = get_orchestrator()
    if orch is None:
        return []
    return [p.model_dump() for p in orch.agent5.policies]


@app.post("/api/dataset/upload")
async def upload_new_dataset(file: UploadFile = File(...)) -> Dict[str, Any]:
    """
    Upload a new CSV or Parquet dataset for live multi-agent scanning and replay evaluation.
    Sanitizes filenames against path traversal, enforces extension allowlist & max upload bytes.
    """
    global _orchestrator, current_dataset_info

    safe_filename = Path(file.filename or "upload.csv").name
    if not safe_filename or safe_filename in (".", ".."):
        raise HTTPException(status_code=400, detail="Invalid filename")

    suffix = Path(safe_filename).suffix.lower()
    if suffix not in ALLOWED_UPLOAD_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file extension '{suffix}'. Allowed: {sorted(ALLOWED_UPLOAD_EXTENSIONS)}",
        )

    upload_dir = DATA_DIR / "uploads"
    upload_dir.mkdir(parents=True, exist_ok=True)
    dest_path = (upload_dir / safe_filename).resolve()
    if dest_path.parent != upload_dir.resolve():
        raise HTTPException(status_code=400, detail="Invalid upload path")

    total_bytes = 0
    chunk_size = 1024 * 1024
    with open(dest_path, "wb") as buffer:
        while True:
            chunk = await file.read(chunk_size)
            if not chunk:
                break
            total_bytes += len(chunk)
            if total_bytes > MAX_UPLOAD_BYTES:
                buffer.close()
                dest_path.unlink(missing_ok=True)
                raise HTTPException(
                    status_code=413,
                    detail=f"Upload exceeds maximum allowed size of {MAX_UPLOAD_BYTES // (1024 * 1024)} MB",
                )
            buffer.write(chunk)

    # Parsing, inference, and replay are CPU-bound: keep them off the event loop so /ws/replay stays live
    return await asyncio.to_thread(_ingest_uploaded_file, dest_path, safe_filename)


def _ingest_uploaded_file(dest_path: Path, safe_filename: str) -> Dict[str, Any]:
    global _orchestrator, current_dataset_info
    upload_dir = dest_path.parent
    try:
        if dest_path.suffix.lower() == ".parquet":
            raw_df = pl.read_parquet(dest_path)
        else:
            raw_df = pl.read_csv(dest_path, infer_schema_length=None)
        if raw_df.is_empty():
            raise HTTPException(status_code=400, detail="Dataset contains no rows; the current dataset was kept.")
        if len(raw_df) > MAX_REPLAY_FLOWS:
            raise HTTPException(
                status_code=413,
                detail=f"Dataset has {len(raw_df):,} flows; the interactive replay limit is {MAX_REPLAY_FLOWS:,}.",
            )

        df, audit_info = sanitize_dataframe(raw_df)

        cleaned_csv_path = upload_dir / f"clean_{Path(safe_filename).stem}.csv"
        df.write_csv(cleaned_csv_path)

        with _state_lock:
            orch = ReplayOrchestrator(hidden_csv_path=cleaned_csv_path, audit_info=audit_info)
            results = orch.run_replay()
            _orchestrator = orch
            current_dataset_info = {
                "filename": f"{safe_filename} (Custom Upload)",
                "source": "custom_upload",
                "total_records": len(orch.replay_items),
                "matched_features_count": audit_info["matched_features_count"],
                "missing_features_count": audit_info["missing_features_count"],
                "match_ratio": audit_info["match_ratio"],
                "is_insufficient": audit_info["is_insufficient"],
                "synthesized_metadata": audit_info["synthesized_metadata"],
            }

        return {
            "status": "SUCCESS",
            "filename": safe_filename,
            "total_records": len(orch.replay_items),
            "allowed_count": results["allowed_count"],
            "blocked_count": results["blocked_count"],
            "policies_count": results["policies_count"],
            "matched_features_count": audit_info["matched_features_count"],
            "missing_features_count": audit_info["missing_features_count"],
            "match_ratio": audit_info["match_ratio"],
            "is_insufficient": audit_info["is_insufficient"],
            "message": f"Successfully loaded and replayed {len(orch.replay_items)} flows from {safe_filename} ({audit_info['matched_features_count']}/78 features matched)."
            + (" Source IPs were missing, so placeholders were used: correlation and blocking results are not meaningful."
               if "source_ip" in audit_info["synthesized_metadata"] else ""),
            "synthesized_metadata": audit_info["synthesized_metadata"],
        }

    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Failed to process dataset: {str(exc)}") from exc


@app.get("/api/metrics")
def get_model_metrics() -> Dict[str, Any]:
    summary_path = SAVED_MODELS_DIR / "evaluation_summary.joblib"
    if summary_path.exists():
        summary = joblib.load(summary_path)
        return dict(summary)
    raise HTTPException(status_code=404, detail="No evaluation summary found. Run backend/app/engine/trainer.py first.")


@app.get("/api/submissions/download/{filename}")
def download_submission_file(filename: str):
    allowed_files = ["classification.csv", "policy.csv", "policies.csv", "replay.csv"]
    if filename not in allowed_files:
        raise HTTPException(status_code=400, detail="Invalid submission filename")

    orch = get_orchestrator()
    file_path = (orch.export_dir if orch is not None else SUBMISSIONS_DIR) / filename
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="File not found")

    return FileResponse(
        path=file_path,
        filename=filename,
        media_type="text/csv",
    )


def _resolve_causal_item(record_id: Optional[str], max_seq: Optional[int]):
    orch = get_orchestrator()
    if orch is None or not orch.replay_items:
        return None, 0
    causal_items = [
        it for it in orch.replay_items
        if max_seq is None or it.seq <= max_seq
    ]
    if not causal_items:
        return None, 0
    if record_id:
        for it in causal_items:
            if it.record_id == record_id:
                # Without an explicit horizon, the requested flow itself is the horizon
                return it, len(causal_items) if max_seq is not None else sum(c.seq <= it.seq for c in causal_items)
        raise HTTPException(status_code=404, detail=f"Record '{record_id}' not found within causal horizon")
    # Default to most recent suspicious flow within causal horizon, or last causal flow
    flagged = [it for it in causal_items if it.agent3 and it.agent3.final_class != "BENIGN"]
    return (flagged[-1] if flagged else causal_items[-1]), len(causal_items)


def _prior_offenses(item: Any) -> int:
    """Policies already raised against this source before this flow (never counts future policies)."""
    orch = get_orchestrator()
    if orch is None or item is None:
        return 0
    activation_seq = orch.agent5.record_id_to_seq
    return sum(
        1
        for p in orch.agent5.policies
        if p.scope_value == item.source_ip and activation_seq.get(p.activated_after_record_id, item.seq) < item.seq
    )


@app.post("/api/copilot/analyze")
def analyze_with_copilot(req: CopilotQueryRequest) -> Dict[str, Any]:
    """
    Air-gapped Agent 8 analysis & interactive SOC Q&A strictly bounded to seq <= max_seq.
    """
    item, causal_count = _resolve_causal_item(req.record_id, req.max_seq)
    if req.question:
        return _copilot.answer_analyst_query(req.question, item, causal_count, _prior_offenses(item))
    if item is None:
        raise HTTPException(status_code=404, detail="No flows available in causal horizon")
    incident = _copilot.analyze_incident(item, prior_offenses=_prior_offenses(item))
    return {
        "record_id": item.record_id,
        "seq": item.seq,
        "causal_horizon_count": causal_count,
        "incident": incident.model_dump(),
    }


async def _receive_command(websocket: WebSocket) -> Optional[Dict[str, Any]]:
    """Read one client command; returns None for anything that is not a JSON object."""
    try:
        msg = await websocket.receive_json()
    except (ValueError, KeyError):
        return None
    return msg if isinstance(msg, dict) else None


@app.websocket("/ws/copilot")
async def websocket_copilot_stream(websocket: WebSocket):
    """
    Cognitive Slow-Path WebSocket worker:
    - 'analyze_record': returns MITRE brief + validated nftables/Suricata rules for a flow
    - 'ask': answers interactive SOC analyst query strictly within causal horizon (max_seq)
    """
    await websocket.accept()
    try:
        while True:
            msg = await _receive_command(websocket)
            if msg is None:
                await websocket.send_json({"type": "COPILOT_ERROR", "detail": "Expected a JSON object"})
                continue
            action = msg.get("command", "ask")
            rec_id = msg.get("record_id")
            max_seq = msg.get("max_seq")
            try:
                item, causal_count = _resolve_causal_item(rec_id, int(max_seq) if max_seq is not None else None)
            except HTTPException as exc:
                await websocket.send_json({"type": "COPILOT_ERROR", "detail": exc.detail})
                continue
            except (TypeError, ValueError):
                await websocket.send_json({"type": "COPILOT_ERROR", "detail": "max_seq must be an integer"})
                continue

            if action == "analyze_record" and item is not None:
                incident = await asyncio.to_thread(_copilot.analyze_incident, item, _prior_offenses(item))
                await websocket.send_json({
                    "type": "INCIDENT_BRIEF",
                    "record_id": item.record_id,
                    "seq": item.seq,
                    "incident": incident.model_dump(),
                })
            else:
                question = str(msg.get("question", "Summarize current threat posture."))
                reply = await asyncio.to_thread(
                    _copilot.answer_analyst_query, question, item, causal_count, _prior_offenses(item)
                )
                await websocket.send_json({
                    "type": "COPILOT_REPLY",
                    **reply,
                })
    except WebSocketDisconnect:
        pass


@app.get("/api/firewall/status")
def get_firewall_and_ingress_status() -> Dict[str, Any]:
    return {
        "ingress": _live_ingress.status(),
        "firewall_enforce": _firewall_enforcer.enforce,
        "recent_audit": _firewall_enforcer.audit_log[-20:],
    }


@app.post("/api/firewall/dry-run")
def dry_run_firewall_rule(target: str, action: str = "BLOCK", timeout_seconds: int = 300) -> Dict[str, Any]:
    """Validate and dry-run an nftables rule through Agent 7's allowlist & IP/CIDR parser."""
    try:
        return _firewall_enforcer.apply_ip_rule(target, action=action, timeout_seconds=timeout_seconds)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.websocket("/ws/replay")
async def websocket_replay_stream(websocket: WebSocket):
    """
    WebSocket endpoint for live traffic replay streaming.
    Supports client commands: 'start', 'pause', 'step', 'reset', 'set_speed', 'seek'.
    """
    await websocket.accept()
    playback_state = {
        "running": False,
        "current_idx": 0,
        "delay_seconds": 0.3,
    }

    try:
        while True:
            orch = get_orchestrator()
            items = orch.replay_items if orch else []
            try:
                msg = await asyncio.wait_for(
                    _receive_command(websocket),
                    timeout=playback_state["delay_seconds"] if playback_state["running"] else None,
                )
                if msg is None:
                    await websocket.send_json({"type": "ERROR", "detail": "Expected a JSON object"})
                    continue
                cmd = msg.get("command")
                if cmd == "start":
                    playback_state["running"] = True
                elif cmd == "pause":
                    playback_state["running"] = False
                elif cmd == "step":
                    playback_state["running"] = False
                    if playback_state["current_idx"] < len(items):
                        item = items[playback_state["current_idx"]]
                        await websocket.send_json({
                            "type": "FLOW_UPDATE",
                            "index": playback_state["current_idx"],
                            "total_records": len(items),
                            "item": item.model_dump(),
                        })
                        playback_state["current_idx"] += 1
                elif cmd == "reset":
                    playback_state["current_idx"] = 0
                    playback_state["running"] = False
                elif cmd == "set_speed":
                    speed = max(0.25, float(msg.get("speed", 1.0)))
                    playback_state["delay_seconds"] = max(0.05, 0.3 / speed)
                elif cmd == "seek":
                    if items:
                        target = max(0, min(int(msg.get("index", 0)), len(items) - 1))
                        playback_state["current_idx"] = target
                    else:
                        playback_state["current_idx"] = 0
            except asyncio.TimeoutError:
                pass
            except (TypeError, ValueError, OverflowError):
                await websocket.send_json({"type": "ERROR", "detail": "Invalid command value"})
                continue

            if playback_state["running"]:
                if playback_state["current_idx"] < len(items):
                    item = items[playback_state["current_idx"]]
                    await websocket.send_json({
                        "type": "FLOW_UPDATE",
                        "index": playback_state["current_idx"],
                        "total_records": len(items),
                        "item": item.model_dump(),
                    })
                    playback_state["current_idx"] += 1
                else:
                    playback_state["running"] = False
                    await websocket.send_json({"type": "REPLAY_FINISHED"})

    except WebSocketDisconnect:
        pass


# Serve compiled frontend static files if present
frontend_dist = Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"
if frontend_dist.exists():
    app.mount("/", StaticFiles(directory=str(frontend_dist), html=True), name="frontend")

