"""
Agent 8: CyberSentinel-Llama Cognitive Slow-Path Copilot (100% Air-Gapped Loopback)
- Connects strictly to loopback Ollama (127.0.0.1:11434) or local GGUF via llama_cpp if installed.
- Enforces Pydantic schema validation + Agent 7 allowlist + strict nftables/Suricata regex gate.
- Falls back gracefully to deterministic MITRE ATT&CK & rule synthesis when GGUF/Ollama is absent.
"""
import hashlib
import importlib.util
import ipaddress
import json
import logging
import os
import re
import time
from pathlib import Path
from typing import Any, Dict, Optional

from backend.app.agents.asset_guard_agent import AssetGuardAgent
from backend.app.config import SAVED_MODELS_DIR
from backend.app.models.schemas import CopilotIncidentResponse, ReplayFlowItem

logger = logging.getLogger("cybersentinel.copilot")


DEFAULT_GGUF_PATH = SAVED_MODELS_DIR / "cybersentinel-llama-3.2-3b-q4_k_m.gguf"
DEFAULT_LORA_DIR = SAVED_MODELS_DIR / "cybersentinel-llama-lora"
DEFAULT_OLLAMA_MODEL = os.getenv("CYBERSENTINEL_OLLAMA_MODEL", "cybersentinel-llama")
OLLAMA_LOOPBACK_HOST = "http://127.0.0.1:11434"

# Strict firewall validation patterns (rejects shell metacharacters & unparsed strings)
_SHELL_META_RE = re.compile(r"[;&|`$<>\\]")
_NFT_ALLOW_RE = re.compile(
    r"^nft add element inet filter (cybersentinel_(?:block|ratelimit)) \{ ([0-9a-fA-F:\.]+) timeout \d+s \}$"
)

MITRE_MAP: Dict[str, tuple[str, str, str]] = {
    "PORT_SCAN": ("Discovery", "T1046", "Network Service Discovery"),
    "BRUTE_FORCE": ("Credential Access", "T1110.001", "Password Guessing / Brute Force"),
    "DOS": ("Impact", "T1499", "Endpoint Denial of Service"),
    "DDOS": ("Impact", "T1498", "Network Denial of Service"),
    "ZERO_DAY_ANOMALY": ("Initial Access / Impact", "T1190", "Anomalous Zero-Day Traffic Behavior"),
    "BENIGN": ("None", "N/A", "Normal Baseline Traffic"),
}


def verify_gguf_checksum(gguf_path: Path) -> bool:
    """Verify SHA-256 checksum if a .sha256 sidecar exists alongside the local GGUF file."""
    if not gguf_path.exists():
        return False
    sha_path = gguf_path.with_suffix(gguf_path.suffix + ".sha256")
    if not sha_path.exists():
        return True
    expected = sha_path.read_text(encoding="utf-8").strip().split()[0].lower()
    digest = hashlib.sha256()
    with open(gguf_path, "rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest().lower() == expected


def build_causal_incident_context(item: ReplayFlowItem, prior_offenses: int = 0) -> Dict[str, Any]:
    """Extract strictly causal context (only telemetry up to item.seq) for Agent 8."""
    return {
        "incident_trigger": item.agent3.evidence_status if item.agent3 else "ANALYST_REVIEW",
        "flow": {
            "record_id": item.record_id,
            "seq": item.seq,
            "source_ip": item.source_ip,
            "destination_ip": item.destination_ip,
            "destination_port": item.destination_port,
            "protocol": item.protocol,
            "firewall_action": item.action,
        },
        "agent1": {
            "predicted_class": item.agent1.predicted_class if item.agent1 else "BENIGN",
            "confidence": item.agent1.confidence if item.agent1 else 0.0,
        },
        "agent2": {
            "anomaly_score": item.agent2.anomaly_score if item.agent2 else 0.0,
            "top_deviations": [
                {"feature": f.feature_name, "z_score": f.deviation_score}
                for f in (item.agent2.top_features if item.agent2 else [])
            ],
        },
        "agent6": {
            "reconstruction_score": item.agent6.reconstruction_score if item.agent6 else 0.0,
            "drift_psi": item.agent6.drift_psi if item.agent6 else 0.0,
        },
        "agent4": {
            "pattern": item.agent4.pattern_type if item.agent4 else "ISOLATED",
            "recent_flows_same_ip": len(item.agent4.member_records) if item.agent4 else 1,
        },
        "agent7": {
            "dst_asset_tier": item.agent7.dst_asset_tier if item.agent7 else "STANDARD_ENDPOINT",
            "src_is_allowlisted": item.agent7.src_is_allowlisted if item.agent7 else False,
        },
        "prior_offenses_same_ip": prior_offenses,
    }


def _safe_ip(ip_str: str) -> str:
    try:
        return str(ipaddress.ip_address(ip_str))
    except ValueError:
        return "0.0.0.0"


def _is_safe_nft_rule(rule: str, source_ip: str, action: str) -> bool:
    """Accept a model-written rule only if it targets this flow's source IP with the approved action."""
    match = _NFT_ALLOW_RE.match(rule)
    expected_set = {"BLOCK": "cybersentinel_block", "RATE_LIMIT": "cybersentinel_ratelimit"}.get(action)
    return bool(match and match.group(1) == expected_set and match.group(2) == _safe_ip(source_ip))


def _synthesize_nft_rule(source_ip: str, action: str, ttl_flows: int) -> str:
    clean_ip = _safe_ip(source_ip)
    if action == "ALLOW" or action == "ALERT_ONLY":
        return f"# No block rule required for {clean_ip} (action={action})"
    table_set = "cybersentinel_ratelimit" if action == "RATE_LIMIT" else "cybersentinel_block"
    timeout_sec = max(60, min(ttl_flows * 12, 3600))
    return f"nft add element inet filter {table_set} {{ {clean_ip} timeout {timeout_sec}s }}"


def _synthesize_suricata_rule(item: ReplayFlowItem, verdict: str, mitre_id: str) -> str:
    src = _safe_ip(item.source_ip)
    dst = _safe_ip(item.destination_ip)
    port = int(item.destination_port) if 0 < int(item.destination_port) <= 65535 else "any"
    proto = "udp" if item.protocol == 17 else "tcp"
    sid = 9000000 + (item.seq % 999999)
    safe_msg = re.sub(r"[^A-Za-z0-9 _\-/]", "", f"CyberSentinel {verdict} {mitre_id}")
    return (
        f'alert {proto} {src} any -> {dst} {port} '
        f'(msg:"{safe_msg}"; threshold:type threshold, track by_src, count 5, seconds 60; sid:{sid}; rev:1;)'
    )


class CyberSentinelLlamaCopilot:
    """
    Agent 8: Air-gapped Cognitive Slow-Path Copilot.
    """
    def __init__(
        self,
        gguf_path: Path = DEFAULT_GGUF_PATH,
        lora_dir: Path = DEFAULT_LORA_DIR,
        ollama_model: str = DEFAULT_OLLAMA_MODEL,
        asset_guard: Optional[AssetGuardAgent] = None,
    ):
        self.gguf_path = gguf_path
        self.lora_dir = lora_dir
        self.ollama_model = ollama_model
        self.asset_guard = asset_guard or AssetGuardAgent()
        self._llama_cpp_model = None
        self._peft_model = None
        self._peft_tokenizer = None
        self._backend = self._detect_backend()

    def _detect_backend(self) -> str:
        # 1. Check local GGUF + llama_cpp (in-process, zero HuggingFace hub dependencies)
        if self.gguf_path.exists() and verify_gguf_checksum(self.gguf_path):
            try:
                from llama_cpp import Llama  # type: ignore
                self._llama_cpp_model = Llama(model_path=str(self.gguf_path), n_ctx=2048, verbose=False)
                return "llama_cpp_gguf"
            except ImportError:
                pass
        # 2. Check local fine-tuned PEFT QLoRA adapter only when transformers/peft are installed
        if (
            (self.lora_dir / "adapter_config.json").exists()
            and importlib.util.find_spec("peft") is not None
            and importlib.util.find_spec("transformers") is not None
        ):
            return "local_qlora_peft"
        return "deterministic_fallback"

    def _ensure_peft_loaded(self) -> bool:
        if self._peft_model is not None and self._peft_tokenizer is not None:
            return True
        if not (self.lora_dir / "adapter_config.json").exists():
            return False
        if os.getenv("CYBERSENTINEL_SKIP_PEFT_LOAD", "0") == "1":
            return False
        try:
            import torch
            from peft import PeftModel
            from transformers import AutoModelForCausalLM, AutoTokenizer

            adapter_cfg = json.loads((self.lora_dir / "adapter_config.json").read_text(encoding="utf-8"))
            base_id = adapter_cfg.get("base_model_name_or_path", "unsloth/Llama-3.2-3B-Instruct-bnb-4bit")

            tokenizer = AutoTokenizer.from_pretrained(str(self.lora_dir), local_files_only=True)
            base_model = AutoModelForCausalLM.from_pretrained(
                base_id,
                device_map="auto",
                local_files_only=True,
                use_kernels=False,
            )
            peft_model = PeftModel.from_pretrained(base_model, str(self.lora_dir), local_files_only=True)
            peft_model.eval()
            self._peft_tokenizer = tokenizer
            self._peft_model = peft_model
            return True
        except Exception as exc:
            logger.warning("Failed to load local PEFT QLoRA adapter: %s", exc)
            # Report what is really answering, and do not retry a multi-GB load on every request
            self._backend = "deterministic_fallback"
            return False

    @property
    def backend_name(self) -> str:
        return self._backend

    def _validate_and_sanitize_response(
        self,
        raw: CopilotIncidentResponse,
        item: ReplayFlowItem,
    ) -> CopilotIncidentResponse:
        """
        Anti-hallucination & Agent 7 allowlist gate for LLM-emitted rules.
        """
        proposed = raw.recommended_action
        if proposed not in ("BLOCK", "RATE_LIMIT", "ALERT_ONLY", "ALLOW"):
            proposed = "ALERT_ONLY"
        guard = self.asset_guard.evaluate_guard(
            source_ip=item.source_ip,
            destination_ip=item.destination_ip,
            destination_port=item.destination_port,
            proposed_action=proposed,
        )
        safe_action = guard.recommended_action
        safe_nft = raw.firewall_rule_nft.strip()

        # Reject shell metacharacters or allowlist violations
        if not _is_safe_nft_rule(safe_nft, item.source_ip, safe_action):
            safe_nft = _synthesize_nft_rule(item.source_ip, safe_action, raw.recommended_ttl_flows)

        safe_suricata = raw.suricata_rule.strip()
        if _SHELL_META_RE.search(safe_suricata) or not safe_suricata.startswith("alert "):
            safe_suricata = _synthesize_suricata_rule(item, raw.arbitrated_verdict, raw.mitre_technique_id)

        return raw.model_copy(
            update={
                "recommended_action": safe_action,
                "firewall_rule_nft": safe_nft,
                "suricata_rule": safe_suricata,
                "rule_validated": True,
            }
        )

    def _try_local_llm_json(self, prompt_payload: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        """Attempt strictly air-gapped local inference (PEFT QLoRA, llama_cpp, or 127.0.0.1 Ollama)."""
        system_msg = (
            "You are CyberSentinel-Llama, an air-gapped Network Detection & Response (NDR) analyst. "
            "Given strictly causal flow telemetry (A1, A2, A4, A6, A7), output ONLY a valid JSON object "
            "with arbitrated_verdict, confidence_level, mitre_tactic, mitre_technique_id, severity, "
            "recommended_action, recommended_scope, recommended_ttl_flows, root_cause_summary, "
            "firewall_rule_nft, and suricata_rule."
        )
        user_msg = json.dumps(prompt_payload)

        if self._backend == "local_qlora_peft" and self._ensure_peft_loaded():
            try:
                import torch
                messages = [
                    {"role": "system", "content": system_msg},
                    {"role": "user", "content": user_msg},
                ]
                encoded = self._peft_tokenizer.apply_chat_template(
                    messages,
                    tokenize=True,
                    add_generation_prompt=True,
                    return_tensors="pt",
                )
                if hasattr(encoded, "to"):
                    encoded = encoded.to(self._peft_model.device)
                if isinstance(encoded, dict) or hasattr(encoded, "keys"):
                    input_ids = encoded["input_ids"]
                    gen_kwargs = {"input_ids": input_ids, "attention_mask": encoded.get("attention_mask")}
                else:
                    input_ids = encoded.to(self._peft_model.device)
                    gen_kwargs = {"input_ids": input_ids}

                prompt_len = input_ids.shape[1]
                with torch.inference_mode():
                    out_ids = self._peft_model.generate(
                        **{k: v for k, v in gen_kwargs.items() if v is not None},
                        max_new_tokens=320,
                        do_sample=False,
                        pad_token_id=self._peft_tokenizer.eos_token_id,
                    )
                gen_text = self._peft_tokenizer.decode(out_ids[0][prompt_len:], skip_special_tokens=True).strip()
                match = re.search(r"\{.*\}", gen_text, re.DOTALL)
                if match:
                    return json.loads(match.group(0))
                logger.warning("PEFT QLoRA output did not contain JSON object: %s", gen_text[:200])
            except Exception as exc:
                logger.warning("PEFT QLoRA inference failed, falling back: %s", exc)
                return None

        prompt_text = f"{system_msg}\nTELEMETRY:\n{user_msg}"

        if self._llama_cpp_model is not None:
            try:
                out = self._llama_cpp_model.create_chat_completion(
                    messages=[{"role": "user", "content": prompt_text}],
                    response_format={"type": "json_object"},
                    max_tokens=384,
                    temperature=0.1,
                )
                return json.loads(out["choices"][0]["message"]["content"])
            except Exception:
                return None

        # Try loopback-only Ollama (127.0.0.1:11434) if running locally with our custom model
        try:
            import ollama
            client = ollama.Client(host=OLLAMA_LOOPBACK_HOST, timeout=3.0)
            models_resp = client.list()
            names = [getattr(m, "model", "") or (m.get("name", "") if isinstance(m, dict) else "") for m in getattr(models_resp, "models", [])]
            if any(self.ollama_model in n for n in names):
                resp = client.chat(
                    model=self.ollama_model,
                    messages=[{"role": "user", "content": prompt_text}],
                    format="json",
                    options={"temperature": 0.1},
                )
                self._backend = "ollama_loopback"
                return json.loads(resp["message"]["content"])
        except Exception:
            return None

        return None

    def analyze_incident(
        self,
        item: ReplayFlowItem,
        prior_offenses: int = 0,
        allow_local_llm: bool = True,
    ) -> CopilotIncidentResponse:
        """
        Produce a MITRE-mapped incident brief and validated firewall/Suricata rules
        using strictly causal context (seq <= item.seq).
        """
        context = build_causal_incident_context(item, prior_offenses=prior_offenses)

        if allow_local_llm:
            llm_dict = self._try_local_llm_json(context)
            if llm_dict is not None:
                try:
                    parsed = CopilotIncidentResponse(**llm_dict, engine_backend=self._backend)
                    return self._validate_and_sanitize_response(parsed, item)
                except Exception:
                    pass

        verdict = item.agent3.final_class if item.agent3 else "BENIGN"
        a1_conf = item.agent1.confidence if item.agent1 else 0.0
        a2_score = item.agent2.anomaly_score if item.agent2 else 0.0
        a6_score = item.agent6.reconstruction_score if item.agent6 else 0.0
        pattern = item.agent4.pattern_type if item.agent4 else "ISOLATED"

        tactic, tech_id, tech_name = MITRE_MAP.get(verdict, MITRE_MAP["ZERO_DAY_ANOMALY"])
        is_threat = verdict != "BENIGN"

        if not is_threat:
            severity = "LOW"
            conf_level = "HIGH" if a1_conf >= 0.85 else "MEDIUM"
            action = "ALLOW"
            ttl = 0
        else:
            severity = "CRITICAL" if (a2_score >= 0.85 or a6_score >= 0.85 or prior_offenses >= 2) else "HIGH"
            conf_level = "HIGH" if (a1_conf >= 0.80 or a2_score >= 0.85) else "MEDIUM"
            action = item.agent7.recommended_action if item.agent7 else "BLOCK"
            ttl = 25 * (4 ** min(prior_offenses, 2))

        top_devs = ", ".join(
            f"{f.feature_name} (z={f.deviation_score})"
            for f in (item.agent2.top_features[:2] if item.agent2 else [])
        ) or "baseline flow metrics"

        summary = (
            f"Flow #{item.record_id} ({item.source_ip} -> {item.destination_ip}:{item.destination_port}) "
            f"classified as {verdict} ({tech_id} {tech_name}). "
            f"A1 confidence={a1_conf:.2f}, A2 anomaly={a2_score:.2f}, A6 recon={a6_score:.2f}, "
            f"A4 pattern={pattern} driven by {top_devs}."
        )

        raw = CopilotIncidentResponse(
            arbitrated_verdict=verdict,
            confidence_level=conf_level,
            mitre_tactic=tactic,
            mitre_technique_id=tech_id,
            severity=severity,
            recommended_action=action,
            recommended_scope="SOURCE_IP",
            recommended_ttl_flows=ttl,
            root_cause_summary=summary,
            firewall_rule_nft=_synthesize_nft_rule(item.source_ip, action, ttl),
            suricata_rule=_synthesize_suricata_rule(item, verdict, tech_id),
            engine_backend="deterministic_fallback",
        )
        return self._validate_and_sanitize_response(raw, item)

    def answer_analyst_query(
        self,
        question: str,
        item: Optional[ReplayFlowItem],
        causal_count: int,
        prior_offenses: int = 0,
    ) -> Dict[str, Any]:
        """Interactive air-gapped SOC analyst Q&A bounded strictly to causal telemetry."""
        t0 = time.perf_counter()
        if item is None:
            return {
                "answer": "No flows are currently loaded in the causal window. Upload or start replay to inspect telemetry.",
                "backend": self._backend,
                "causal_horizon_seq": 0,
                "latency_ms": round((time.perf_counter() - t0) * 1000.0, 2),
            }

        incident = self.analyze_incident(item, prior_offenses=prior_offenses, allow_local_llm=True)
        q_lower = question.lower().strip()
        if "rule" in q_lower or "nft" in q_lower or "suricata" in q_lower or "block" in q_lower:
            answer = (
                f"Validated mitigation for #{item.record_id} ({item.source_ip}): action={incident.recommended_action}. "
                f"nftables: `{incident.firewall_rule_nft}` | Suricata: `{incident.suricata_rule}`"
            )
        elif "mitre" in q_lower or "tactic" in q_lower or "technique" in q_lower:
            answer = (
                f"MITRE ATT&CK mapping for #{item.record_id}: {incident.mitre_tactic} "
                f"({incident.mitre_technique_id}) — verdict {incident.arbitrated_verdict} ({incident.severity} severity)."
            )
        else:
            answer = (
                f"[Causal horizon: {causal_count} flows up to #{item.record_id}] "
                f"{incident.root_cause_summary} Recommended action: {incident.recommended_action} "
                f"({incident.mitre_tactic} / {incident.mitre_technique_id})."
            )

        return {
            "answer": answer,
            "incident": incident.model_dump(),
            "backend": incident.engine_backend,
            "causal_horizon_seq": item.seq,
            "latency_ms": round((time.perf_counter() - t0) * 1000.0, 2),
        }
