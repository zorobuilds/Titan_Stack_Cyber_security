# CyberSentinel X v2.0: 8-Agent Autonomous NDR & Air-Gapped Adaptive Defense

**TitanStack — CyberSentinel X** is a 100% air-gapped, dual-lane **8-Agent Network Detection & Response (NDR)** platform featuring a Rust-powered Polars data pipeline, strict temporal causality replay engine, offline QLoRA-tuned **CyberSentinel-Llama** incident copilot, and a real-time 3D WebGL Command Deck.

> **Air-Gap Principle:** *Wire-speed deterministic & ML defense on the Fast Path + local loopback CyberSentinel-Llama intelligence on the Cognitive Slow Path — with **zero external API calls** and **zero telemetry leaving the machine**.*

---

## 🚀 Quick Start

### 1. Installation & Dependencies
Clone the repository and install the Python dependencies:

```bash
git clone https://github.com/zorobuilds/Titan_Stack_Cyber_security.git
cd Titan_Stack_Cyber_security
pip install -r requirements.txt
```

### Optional: Built-In Offline Llama (GGUF / QLoRA) Setup
Without extra LLM weights, Agent 8 runs out of the box using its **built-in deterministic MITRE ATT&CK & rule synthesizer** (`deterministic_fallback`). To enable full generative Llama-3.2-3B reasoning 100% offline on a fresh machine, choose either option:

1. **Option A — Quantized GGUF (Recommended for CPU / Laptop GPUs):**
   ```bash
   # Install GGUF runtime (or use Ollama at 127.0.0.1:11434)
   pip install llama-cpp-python huggingface_hub

   # Download a quantized Llama-3.2-3B GGUF model to the exact expected filename:
   huggingface-cli download bartowski/Llama-3.2-3B-Instruct-GGUF Llama-3.2-3B-Instruct-Q4_K_M.gguf \
     --local-dir backend/saved_models
   mv backend/saved_models/Llama-3.2-3B-Instruct-Q4_K_M.gguf backend/saved_models/cybersentinel-llama-3.2-3b-q4_k_m.gguf
   # Or register with local Ollama (127.0.0.1:11434):
   python backend/ml/finetune_llama_mac.py --backend modelfile-only
   ollama create cybersentinel-llama -f backend/saved_models/Modelfile
   ```
2. **Option B — Bundled QLoRA Adapter (`backend/saved_models/cybersentinel-llama-lora/`):**
   ```bash
   pip install transformers peft accelerate bitsandbytes huggingface_hub
   # Pre-cache the base model once while online so TRANSFORMERS_OFFLINE=1 works offline:
   python -c "from transformers import AutoModelForCausalLM; AutoModelForCausalLM.from_pretrained('unsloth/Llama-3.2-3B-Instruct-bnb-4bit')"
   ```

---

### 2. Launch the System (One Command)
Run the unified application server:

```bash
python run_system.py
```

* **Windows:** Double-click `start.bat`.
* **macOS / Linux:** Run `./start.sh`.

Then open your browser to:
👉 **http://127.0.0.1:8000**

> **Note:** The pre-compiled production frontend bundle is included in `frontend/dist/`. You do **not** need Node.js or npm installed to run and view the complete application.

---

### 3. Frontend Development Mode (Optional)
If you wish to modify the React / TypeScript / Three.js UI with live Hot Module Replacement (HMR):

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173** (automatically proxies API requests to port `8000`).

---

## 🤖 8-Agent Dual-Lane Architecture

CyberSentinel X v2.0 splits processing into a sub-millisecond **Fast Path (Agents 1–7)** and an asynchronous **Cognitive Slow Path (Agent 8)** so heavy LLM reasoning never bottlenecks packet/flow throughput (see [ARCHITECTURE_V2.md](ARCHITECTURE_V2.md) for the full design specification):

```text
[ Flow Record ] ───► [ Polars (Rust) Sanitizer ] ───► [ A5 + A7 O(1) Policy & Allowlist Gate ]
                                                                     │
                             ┌───────────────────────────────────────┴───────────────────────────────────────┐
                             ▼                                                                               ▼
                    [ MATCHED ACTIVE POLICY ]                                                          [ ALLOWED ]
                  Action: BLOCK / RATE_LIMIT                                                    (Runs Fast Path ML + Rules)
                  applied_policy_id = POL-XXX                                                                │
                  (Does not retrigger rules)                                  ┌──────────────────────────────┼──────────────────────────────┐
                                                                              ▼                              ▼                              ▼
                                                                       [ Agent 1 (A1) ]               [ Agent 2 (A2) ]               [ Agent 6 (A6) ]
                                                                       Threat Classifier              Behavioral Anomaly             Zero-Day Autoencoder
                                                                       (XGBoost 5-Class)              (Benign IsoForest)             (& Causal PSI Drift)
                                                                              │                              │                              │
                                                                              └──────────────────────────────┼──────────────────────────────┘
                                                                                                             ▼
                                                                                                      [ Agent 3 (A3) ]
                                                                                                   Evidence Fusion Arbiter
                                                                                                             │
                                                                                                             ▼
                                                                                                      [ Agent 4 (A4) ]
                                                                                             O(1) Deque Temporal Correlation
                                                                                                             │
                                                                                                             ▼
                                                                                                      [ Agent 7 (A7) ]
                                                                                           Asset Criticality & Blast-Radius Guard
                                                                                                             │
                                                                                                             ▼
                                                                                                      [ Agent 5 (A5) ]
                                                                                           Adaptive Defense (Exponential Backoff)
                                                                                                             │
                                                      ┌──────────────────────────────────────────────────────┘
                                                      ▼  (On DISAGREED / ZERO_DAY_ANOMALY / Clusters / Drift / Analyst Q&A)
                                              [ Agent 8 (A8) ]
                                 CyberSentinel-Llama Cognitive Slow-Path Copilot
                            (100% Offline Loopback + Pydantic & Regex Rule Validator)
```

### Fast Path Agents (Agents 1–7)

1. **A1 — Threat Detection Agent (`threat_agent.py`):**
   Supervised 5-class XGBoost classifier (`BENIGN`, `BRUTE_FORCE`, `DOS`, `DDOS`, `PORT_SCAN`) trained on 456,737 flow records with balanced class weights and vectorized batch execution.

2. **A2 — Anomaly Detection Agent (`anomaly_agent.py`):**
   Unsupervised behavioral anomaly scorer combining a **benign-only** trained `IsolationForest` (`signed_log1p` + `RobustScaler`) with robust Z-score profiling to compute continuous anomaly scores ($0.0 \to 1.0$) and top-3 deviating features.

3. **A3 — Evidence Fusion Agent (`fusion_agent.py`):**
   Decision arbiter synthesizing signals from **A1**, **A2**, and **A6**. Respects runtime thresholds from `config.py`, assigns `evidence_status` (`AGREED`, `DISAGREED`, `CONFIRMED_ANOMALY`, `UNCERTAIN`), flags `ZERO_DAY_ANOMALY` candidates, and escalates ambiguous incidents to **A8**.

4. **A4 — Temporal Correlation Agent (`correlation_agent.py`):**
   $O(1)$ `collections.deque` sliding-window correlation engine with unified epoch timestamps (midnight-safe) that links multi-flow campaigns (`PORT_SWEEP`, `HOST_FLOOD`, `BRUTE_FORCE_BURST`, `DISTRIBUTED_FLOOD`) across endpoints and ports.

5. **A5 — Adaptive Defense Agent (`defense_agent.py`):**
   $O(1)$ stateful causal firewall policy engine (`active_by_ip` hash map + min-heap expiry) that synthesizes containment rules activating strictly *after* the triggering sequence, with exponential backoff for repeat offenders and multi-scope support (`SOURCE_IP` in `competition` mode; `/24` subnet & port scopes in `production` mode).

6. **A6 — Zero-Day & Drift Agent (`autoencoder_agent.py`):**
   Benign-trained PyTorch / ONNX `TabularAutoencoder` catching correlated multi-feature zero-day anomalies via reconstruction MSE, paired with a strictly causal incremental Population Stability Index (`PSI`) concept-drift monitor.

7. **A7 — Asset Criticality & Blast-Radius Guard (`asset_guard_agent.py`):**
   Classifies destination asset tiers (`CORE_INFRASTRUCTURE`, `CRITICAL_AUTH_SERVER`, `DATABASE_TIER`, `WEB_APP_SERVER`, `STANDARD_ENDPOINT`) and protects allowlisted infrastructure (`127.0.0.1`, `8.8.8.8`, `1.1.1.1`, loopback/link-local CIDRs) by downgrading destructive `BLOCK` actions to `RATE_LIMIT` or `ALERT_ONLY` in `production` mode.

### Cognitive Slow Path Agent (Agent 8)

8. **A8 — CyberSentinel-Llama Copilot (`copilot_agent.py`):**
   100% air-gapped local incident arbiter, MITRE ATT&CK mapper, `nftables` / Suricata rule synthesizer, and interactive SOC Analyst Q&A copilot. Supports local quantized GGUF (`llama_cpp`), loopback-only Ollama (`127.0.0.1:11434`), and a built-in deterministic fallback when LLM weights are not loaded. Fine-tuning pipelines (`backend/ml/build_llama_dataset.py`, `finetune_cuda.py`, `finetune_llama_mac.py`) and LoRA adapter weights (`backend/saved_models/cybersentinel-llama-lora/`) are included.

---

## ⚙️ Dual-Mode Operation & API Surface

CyberSentinel X supports two runtime modes controlled via `CYBERSENTINEL_MODE` or `/api/config/agents`:
* **`competition` (default):** Enforces `SOURCE_IP`-only `BLOCK` policies and preserves the exact submission CSV schema.
* **`production`:** Enables `/24` subnet & service-port scopes, exponential backoff, `AssetGuardAgent` blast-radius downgrades, `ZERO_DAY_ANOMALY` verdicts, and full Agent 8 Copilot arbitration.

Key REST & WebSocket endpoints in `backend/app/main.py`:
* `GET /api/status`, `GET/PUT /api/config/agents`, `POST /api/config/agents/reset`
* `GET /api/replay/records`, `GET /api/replay/records/paged`, `GET /api/replay/records/{record_id}`, `WS /ws/replay`
* `POST /api/dataset/upload`, `POST /api/dataset/reset-default`, `POST /api/dataset/load-sample-eval`
* `POST /api/copilot/analyze`, `WS /ws/copilot`
* `GET /api/firewall/status`, `POST /api/firewall/dry-run`, `GET /api/policies`, `GET /api/metrics`

---

## ⚡ Rust-Powered Data Pipeline (Polars)

Data sanitization and feature mapping are powered by **Polars (Rust Engine)**:
* **Multi-Threaded SIMD:** Parallel processing across CPU cores with zero Pandas overhead.
* **Sub-Millisecond Sanitization:** Clamps `NaN`, `+Inf`, and `-Inf` across all 78 network flow features and synthesizes monotonic `seq` indices.
* **Robust Alias Mapping:** Automatically normalizes messy CSV/Parquet headers, leading/trailing whitespace (e.g., `" Flow Duration"`), and casing differences.

---

## 📊 Verification & Test Suite

Run the complete verification test suite:

```bash
python -m pytest backend/tests
```

* `test_agents.py`: Core unit tests for Agents 1–5 and causal replay enforcement.
* `test_agents_v2.py`: Unit tests for Agent 6 (Autoencoder & causal PSI), Agent 7 (Blast-Radius Guard), Agent 8 (Copilot & firewall regex validation), and A5 exponential backoff.
* `test_api_v2.py`: FastAPI integration tests for v2 config, paginated replay, dataset switching, copilot analysis, and firewall dry-run endpoints.
* `test_submission_schema.py`: Validates submission CSV column schemas and row counts.
* `test_upload_normalization.py`: Confirms Polars CSV/Parquet sanitization and infinity/NaN handling.

---

## 📁 Generated Submissions & Artifacts

Submission CSVs are generated in `backend/submissions/`:
* `classification.csv`: Predictions (`record_id, predicted_class, anomaly_score, evidence_status`).
* `policy.csv` & `policies.csv`: Active containment policies (`policy_id, activated_after_record_id, scope_type, scope_value, expires_after_record_id, policy_action`).
* `replay.csv`: Chronological replay enforcement log (`record_id, action, applied_policy_id`).

Architecture diagrams and slide decks are available in `presentation_assets/` and `TitanStack_CyberSentinel_X.pptx`.
