# 🛡️ CyberSentinel X v2.0 — Offline Multi-Agent & Custom-Trained Llama Architecture

> **Design Principle:** *Wire-speed deterministic/ML defense on the Fast Path + Air-gapped, custom-trained Llama intelligence on the Cognitive Slow Path — with **zero external API calls** and **zero data ever leaving the local machine**.*

> **Status:** this is a design document. These parts are **not in the current code**: DuckDB/SQLite storage, ONNX export of A1, PCAP/eBPF live capture, applying rules to a real firewall, automatic Agent 8 triggering (it runs when an analyst asks), and a bundled GGUF model (Agent 8 uses its rule-based engine until you add one). Latency and memory figures for Llama below are estimates. Measured results are in the [README](README.md#-measured-speed-and-detection).

---

## 1. Core Design Goals & Offline Privacy Guarantee

CyberSentinel X v2.0 upgrades the current 5-agent prototype into a production-ready, **100% air-gapped autonomous Network Detection & Response (NDR)** architecture.

### Why "No Data Ever Leaves the System"
In real cybersecurity operations, network flow logs contain sensitive internal IP topologies, target ports, active services, and attack forensics. Sending this telemetry to cloud LLM APIs (OpenAI, Gemini, Anthropic, etc.) violates enterprise data sovereignty and air-gapped SOC rules.

CyberSentinel X v2.0 enforces **strict local isolation**:
1. **Zero Cloud APIs:** No API keys, no external HTTP inference calls, no SaaS telemetry.
2. **Local Model Weights Only:**
   - **Tabular Classifiers & Anomaly Models:** `.onnx` / `.joblib` / `.pt` stored locally in `backend/saved_models/`.
   - **Custom Fine-Tuned LLM (`CyberSentinel-Llama-3.2-3B-Q4_K_M.gguf`):** Quantized 4-bit GGUF model stored locally and served in-process via `llama-cpp-python` or a loopback-only `Ollama` daemon bound strictly to `127.0.0.1`.
3. **Offline Verification:** The entire stack operates cleanly with the host unplugged from the internet.
4. **Strict Temporal Causality Preserved:** Even the local Llama model only receives flow and cluster context up to `current_seq` — zero future leakage.

---

## 2. End-to-End Architecture Flow

The architecture splits processing into two decoupled execution lanes so heavy LLM reasoning **never bottlenecks high-speed packet/flow throughput**:

* **Lane 1 — Fast Path (< 1 ms per flow):** Polars (Rust) sanitization $\to$ $O(1)$ firewall gate $\to$ vectorized ML agents (A1, A2, A6) $\to$ $O(1)$ sliding-window correlation (A4) $\to$ causal defense (A5 + A7). Runs on **every single flow**.
* **Lane 2 — Cognitive Slow Path (Async Worker, per incident):** Custom fine-tuned offline **Llama (Agent 8)**. Triggered **only** on high-value events (`DISAGREED`, `CONFIRMED_ANOMALY`, new `A4` attack clusters, `A6` concept drift, or interactive analyst chat queries).

### Visual Architecture Flowchart

```mermaid
flowchart TD
    IN["Stage 0: Local Ingress (CSV / Parquet / PCAP / eBPF NIC)"] --> POL["Stage 1: Polars Rust Sanitizer (Clamp Inf/NaN, Alias Map, Monotonic seq)"]
    POL --> GATE{"Stage 2: O(1) Policy & Allowlist Gate (A5 + A7)"}

    GATE -- "Matched Active Rule (Strict Causality)" --> DROP["Action: BLOCK / RATE_LIMIT (Logged, No Retrigger)"]
    DROP --> DB[("Local DuckDB / SQLite Telemetry Store")]

    GATE -- "ALLOWED (Permitted Flow)" --> FAST["Parallel Batched ML Fast Path"]

    subgraph FAST_AGENTS ["Fast Path Agents (CPU / Local ONNX)"]
        A1["Agent 1: Threat Classifier (XGBoost / ONNX 5-Class)"]
        A2["Agent 2: Behavioral Anomaly (Benign-Trained IsoForest + Robust Z-Score)"]
        A6["Agent 6: Zero-Day & Drift (Benign Autoencoder + PSI Drift Monitor)"]
    end

    FAST --> A1
    FAST --> A2
    FAST --> A6

    A1 --> A3["Agent 3: Fast Evidence Fusion Arbiter"]
    A2 --> A3
    A6 --> A3

    A3 --> A4["Agent 4: O(1) Deque Temporal Correlation (Cross-Midnight Window)"]
    A4 --> A7["Agent 7: Asset Criticality & Blast-Radius Guard (Allowlist / CIDR Check)"]
    A7 --> A5["Agent 5: Adaptive Defense (Exponential Backoff + Multi-Scope Policies)"]

    A5 --> DB

    A3 -- "DISAGREED / CONFIRMED_ANOMALY" --> Q["Async Incident Queue"]
    A4 -- "New Attack Cluster" --> Q
    A6 -- "Concept Drift Detected" --> Q
    UI_CHAT["Analyst Q&A Query"] --> Q

    subgraph OFFLINE_LLM ["Stage 3: Cognitive Slow Path (100% Air-Gapped Local Loopback)"]
        Q --> LLAMA["Agent 8: Custom-Trained CyberSentinel-Llama (3B GGUF via llama.cpp / 127.0.0.1)"]
        LLAMA --> PYD["Pydantic Schema & Allowlist Validator (Anti-Hallucination Gate)"]
    end

    PYD -- "MITRE Tag, Incident Brief, nftables/Suricata Rule, Refined Verdict" --> DB
    DB --> API["Paginated REST + Live WebSocket (/ws/replay & /ws/copilot)"]
    API --> FE["React 19 Virtualized Dashboard + 3D WebGL Command Deck"]
```

---

## 3. Sequence Flow: How a Single Attack Moves Through the System

```mermaid
sequenceDiagram
    participant NIC as Local Data / PCAP Stream
    participant Rust as Polars Rust Engine
    participant Gate as A5+A7 O(1) Policy Gate
    participant ML as A1 + A2 + A6 Fast Agents
    participant A345 as A3 Fusion -> A4 Window -> A5 Defense
    participant Q as Async Slow-Path Queue
    participant Llama as Agent 8 (Offline Llama GGUF)
    participant UI as WebSocket + 3D Command Deck

    NIC->>Rust: Raw flow batch (78 features + metadata)
    Rust->>Gate: Sanitized float32 matrix (Inf/NaN clamped)
    alt Active Policy Exists & Not Allowlisted
        Gate-->>UI: Instant BLOCK (applied_policy_id = POL-XXX)
    else Flow Allowed
        Gate->>ML: Run A1 (XGBoost), A2 (IsoForest), A6 (Autoencoder)
        ML->>A345: Class probs + anomaly score + reconstruction error
        A345->>A345: Correlate deque window & synthesize backoff policy (POL-YYY for seq > cur)
        A345-->>UI: Stream lightweight flow summary over /ws/replay
        opt Disagreement, Zero-Day Anomaly, or New Attack Cluster
            A345->>Q: Enqueue strictly causal incident context (seq <= cur)
            Q->>Llama: Offline inference (JSON-grammar constrained)
            Llama->>Llama: Map MITRE ATT&CK + root cause + nftables rule
            Llama-->>UI: Push Incident Brief & Rule Suggestion over /ws/copilot
        end
    end
```

---

## 4. Detailed Agent Roster (8 Autonomous Agents)

### Fast Path Agents (Sub-Millisecond Deterministic & ML)

| Agent | Role | v2 Upgrade Over v1 |
| :--- | :--- | :--- |
| **A1 — Threat Detection** | 5-class supervised classification (`BENIGN`, `BRUTE_FORCE`, `DOS`, `DDOS`, `PORT_SCAN`) | Runs in vectorized batches instead of `1x78` row-by-row Python calls. ONNX export is planned. |
| **A2 — Anomaly Detection** | Unsupervised behavioral scoring & top-3 feature deviance | **Critical Fix:** Trained strictly on **`BENIGN`-only** flows (v1 accidentally sampled attacks in `IsolationForest`). Uses `log1p` + `RobustScaler` (median/IQR) so skewed metrics (`Flow Bytes/s`) don't drown out subtle anomalies. |
| **A3 — Evidence Fusion** | Fast arbitration between A1, A2, and A6 | Respects `config.py` thresholds (`threat_confidence_threshold`, `extreme_anomaly_threshold`). Replaces naive `"Port" in feature_name` guessing with `ZERO_DAY_ANOMALY` labeling and escalates ambiguous/disagreed cases to **Agent 8 (Llama)**. |
| **A4 — Temporal Correlation** | Multi-flow pattern clustering (`PORT_SWEEP`, `HOST_FLOOD`, `BRUTE_FORCE_BURST`, `DISTRIBUTED_FLOOD`) | Replaced `O(H)` list rebuilds with **$O(1)$ `collections.deque`** buckets per IP. Uses unified epoch timestamps so attacks spanning midnight (`23:59` $\to$ `00:01`) correlate accurately. Tracks multi-stage chains (`PORT_SCAN` $\to$ `BRUTE_FORCE`). |
| **A5 — Adaptive Defense** | Stateful causal policy synthesis & enforcement | **$O(1)$ lookup** via `active_by_ip` hash map + min-heap expiry. Adds **exponential backoff** for repeat offenders (25 $\to$ 100 $\to$ 500 flows) and dual scopes (`SOURCE_IP` in `competition` mode; `/24` subnet & port-service scopes in `production` mode). |
| **A6 — Zero-Day & Drift *(NEW)*** | Deep tabular Autoencoder + Concept Drift monitor | Trained strictly on `BENIGN` flows in PyTorch/ONNX. Experimental: reconstruction error flags unusual flows, but only a few percent of known attacks when used alone; tracks Population Stability Index (PSI) to alert when live network traffic drifts from training baselines. |
| **A7 — Asset & Blast-Radius Guard *(NEW)*** | Critical asset protection & safe-action guard | Maintains an Allowlist (gateways, DNS servers like `8.8.8.8`, internal DBs, loopback) and asset criticality tiers. Prevents self-inflicted DoS from IP spoofing by downgrading allowlisted targets from `BLOCK` to `RATE_LIMIT` / `ALERT_ONLY`. |

### Cognitive Slow Path Agent (100% Offline Custom-Trained Llama)

| Agent | Role | How It Runs Offline |
| :--- | :--- | :--- |
| **A8 — CyberSentinel-Llama Copilot *(NEW)*** | Semantic arbiter, MITRE ATT&CK mapper, rule synthesizer, and SOC Chat analyst | Custom QLoRA fine-tuned **`Llama-3.2-3B-Instruct`** quantized to **`Q4_K_M.gguf`**, running locally via **`llama-cpp-python`** (in-process) or **`Ollama` bound to `127.0.0.1:11434`**. Zero internet required. |

---

## 5. Custom-Trained Offline Llama Pipeline (Agent 8)

### A. Why Fine-Tune Llama Instead of Using a Generic Prompt?
A generic base LLM wastes tokens, rambles, invents non-existent network metrics, or outputs invalid firewall syntax. Fine-tuning on CyberSentinel X telemetry teaches the model:
1. Your exact **78 CIC-IDS flow features** (what `Fwd IAT Std`, `Init_Win_bytes_forward`, `SYN Flag Count`, and Z-score deviations mean together).
2. Your exact **strict JSON output schema** (zero conversational fluff).
3. Your exact **policy grammar** (`competition` vs `production`, allowlist checks, MITRE ATT&CK mapping).

### B. Recommended Model & Hardware Footprint

| Target Hardware | Base Model | Quantization | RAM / VRAM Needed | Expected Latency (estimate) |
| :--- | :--- | :--- | :--- | :--- |
| **Standard Laptop (CPU-only, 16 GB RAM)** | `Llama-3.2-1B-Instruct` + QLoRA | `Q4_K_M` (~0.8 GB file) | ~1.5 GB RAM | ~0.8–1.5s / incident |
| **Laptop / Desktop GPU (4–8 GB VRAM)** | `Llama-3.2-3B-Instruct` + QLoRA | `Q4_K_M` (~2.0 GB file) | ~2.8 GB VRAM | ~150–400 ms / incident |
| **Workstation / Server (12+ GB VRAM)** | `Llama-3.1-8B-Instruct` + QLoRA | `Q4_K_M` (~4.9 GB file) | ~6.0 GB VRAM | ~250–600 ms / incident |

### C. Building the Custom Training Dataset (Offline from Your Own Parquet Data)
Using `data/training/.../flows.parquet` (456,737 records) and `data/eval/.../flows.parquet` (114,185 records):

1. **Sample Diverse Incidents (3,000–5,000 examples):**
   - Clear attacks across all 4 attack classes (`BRUTE_FORCE`, `DOS`, `DDOS`, `PORT_SCAN`).
   - Hard boundary / disagreement cases (`A1=BENIGN` + `A2=HIGH_ANOMALY`, or low-confidence `A1`).
   - Multi-flow `A4` clusters (`PORT_SWEEP`, `HOST_FLOOD`, `DISTRIBUTED_FLOOD`, repeat offenders).
   - Benign traffic spikes (to train against false positives).
2. **Format as Input $\to$ Structured JSON Pairs:**

   **Input Prompt (Strictly Causal Context):**
   ```json
   {
     "incident_trigger": "DISAGREED_OR_CLUSTER",
     "flow": {
       "record_id": "F000074",
       "seq": 74,
       "src_ip": "172.16.0.1",
       "dst_ip": "192.168.10.50",
       "dst_port": 22,
       "protocol": 6
     },
     "agent1": {"predicted_class": "BENIGN", "confidence": 0.54},
     "agent2": {
       "anomaly_score": 0.91,
       "top_deviations": [
         {"feature": "Flow Packets/s", "z_score": 14.2},
         {"feature": "Init_Win_bytes_forward", "z_score": 9.8},
         {"feature": "SYN Flag Count", "z_score": 7.4}
       ]
     },
     "agent6": {"reconstruction_error": 0.88, "drift_psi": 0.04},
     "agent4": {"pattern": "BRUTE_FORCE_BURST", "recent_flows_same_ip": 6},
     "agent7": {"dst_asset_tier": "CRITICAL_AUTH_SERVER", "src_is_allowlisted": false},
     "prior_offenses_same_ip": 2
   }
   ```

   **Target Training Completion (Validated JSON):**
   ```json
   {
     "arbitrated_verdict": "BRUTE_FORCE",
     "confidence_level": "HIGH",
     "mitre_tactic": "Credential Access",
     "mitre_technique_id": "T1110.001",
     "severity": "HIGH",
     "recommended_action": "BLOCK",
     "recommended_scope": "SOURCE_IP",
     "recommended_ttl_flows": 100,
     "root_cause_summary": "Despite marginal A1 confidence (0.54), extreme anomaly signals from A2 (0.91) and A6 (0.88) combined with a 6-flow burst targeting SSH port 22 on a critical auth server confirm automated credential brute-forcing. Escalating TTL to 100 flows due to 2 prior offenses.",
     "firewall_rule_nft": "nft add element inet filter cybersentinel_block { 172.16.0.1 timeout 300s }",
     "suricata_rule": "alert tcp 172.16.0.1 any -> 192.168.10.50 22 (msg:\"CyberSentinel SSH Brute Force\"; threshold:type threshold, track by_src, count 5, seconds 60; sid:9000074; rev:1;)"
   }
   ```

### D. Fine-Tuning & Packaging Steps (100% Offline Deployment)
1. **Fine-Tune via QLoRA:** Use `Unsloth` (or Hugging Face `transformers` + `peft` + `trl` `SFTTrainer`) in 4-bit NF4 (`r=16`, `lora_alpha=32`, 2–3 epochs). Can be trained once on a local GPU or an isolated training box.
2. **Merge & Quantize to GGUF:** Merge the LoRA adapter back into the base weights and convert via `llama.cpp` (`convert_hf_to_gguf.py` + `llama-quantize ... Q4_K_M`) into a single self-contained file:
   `backend/saved_models/cybersentinel-llama-3.2-3b-q4_k_m.gguf`
3. **Verify Integrity Offline:** Store a SHA-256 checksum alongside the `.gguf` file and verify on startup.
4. **Constrained Grammar Decoding:** Run `llama-cpp-python` with `response_format={"type": "json_object"}` (GBNF grammar) + Pydantic validation so the LLM **cannot** emit malformed JSON or arbitrary shell commands.
5. **Graceful Fallback:** If a friend clones the repo without downloading the 2 GB `.gguf` file, Agent 8 automatically falls back to deterministic template synthesis so `run_system.py` / `start.bat` never fails.

---

## 6. Critical v1 Bugs Resolved in v2.0

| Component | Bug Found in v1 | Fixed in v2.0 |
| :--- | :--- | :--- |
| **`normalizer.py`** | `.fill_null(0.0).fill_nan(0.0)` did not clamp `inf`/`-inf`; missing `seq` filled with duplicate `1`s. | Explicit `pl.when(pl.col(c).is_infinite()).then(0.0)`; monotonic `pl.int_range(1, n_rows + 1)` fallback. |
| **`trainer.py`** | `IsolationForest` trained on `X_train` (included attack rows). | Trained strictly on `X_train[y_train == BENIGN]` + `RobustScaler`. |
| **`fusion_agent.py`** | Ignored `AGENT_CONFIG` thresholds; guessed `"PORT_SCAN"` vs `"DOS"` by string matching `"Port"`. | Uses config thresholds, integrates A6 reconstruction score, labels `ZERO_DAY_ANOMALY`, escalates edge cases to A8 Llama. |
| **`correlation_agent.py`** | Broken ISO timestamp parsing; midnight reset; `O(H)` linear history scan. | Unified epoch parser + $O(1)$ per-IP `deque` sliding window. |
| **`main.py`** | Startup crashed if `records.csv` missing; path traversal risk on upload filename; global singleton race condition; huge `/api/replay/records` payload. | FastAPI `lifespan` loader; `Path(file.filename).name` + size cap; paginated REST + lazy 78-feature fetch + real `/ws/replay` streaming. |
| **Frontend Views** | `SettingsView`, `NetworkGraphView`, `InvestigationView`, `AnalyticsView`, and `ModelLabView` had hardcoded/stubbed data. | Wired all views to live `/api/config/agents`, `/api/metrics`, dynamic record-derived topology graphs, and Agent 8 Copilot chat drawer. |

---

## 7. Security & Air-Gap Enforcement Checklist

- [ ] **Loopback Binding Only:** Local LLM server (if external process like Ollama) binds strictly to `127.0.0.1`, never `0.0.0.0`.
- [ ] **No Outbound Telemetry:** `HF_HUB_OFFLINE=1` and `TRANSFORMERS_OFFLINE=1` set at process startup so no library attempts network model downloads at runtime.
- [ ] **Firewall Command Safety:** Agent 8 only *proposes* `nftables` / `Suricata` rules; execution passes through **Agent 7's allowlist + IP/CIDR regex validator** (never passing raw LLM strings to `shell=True`).
- [ ] **Safe File Uploads:** `Path(filename).name` sanitization, `.csv`/`.parquet`/`.pcap` extension allowlist, and configurable max upload size.
- [ ] **Dual Mode Switch (`config.py`):**
  - `SYSTEM_MODE = "competition"`: Preserves strict `SOURCE_IP`-only policies and exact submission CSV schemas (`classification.csv`, `policy.csv`, `replay.csv`).
  - `SYSTEM_MODE = "production"`: Enables `/24` subnet blocking, exponential backoff, allowlists, PCAP/live capture, and full Agent 8 Llama active copilot responses.

---

## 8. Phased Implementation Roadmap

1. **Phase 1 — Hardening & Bug Fixes (Foundation):**
   Fix `normalizer.py` (`inf`/monotonic `seq`), retrain `IsolationForest` on `BENIGN` only, convert `defense_agent.py` & `correlation_agent.py` to $O(1)$ structures, vectorize A1/A2 replay inference, and wire all stubbed frontend views (`SettingsView`, `ModelLabView`, `NetworkGraphView`, `InvestigationView`) + WebSocket playback.
2. **Phase 2 — Fast Path Intelligence (Agents 6 & 7):**
   Train the benign Autoencoder (A6) + PSI drift tracker, and implement the Critical Asset / Allowlist & Blast-Radius Guard (A7) + exponential backoff in A5.
3. **Phase 3 — Custom-Trained Offline Llama (Agent 8):**
   Generate the 3,000–5,000 incident JSON dataset from `flows.parquet`, QLoRA fine-tune `Llama-3.2-3B-Instruct`, quantize to `Q4_K_M.gguf`, build the async `/ws/copilot` worker with Pydantic grammar validation, and add the **AI Incident Copilot** drawer to the Command Deck UI.
4. **Phase 4 — Live Packet Ingress & Real Firewall Hook:**
   Plug in `NFStream` / `eBPF` live capture and optional `nftables` dry-run/enforce toggle for live Linux/enterprise deployment.
