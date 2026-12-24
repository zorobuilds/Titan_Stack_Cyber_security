# CyberSentinel X v2.0: 8-Agent Offline Network Detection & Adaptive Defense

**TitanStack — CyberSentinel X** is an offline **8-agent network detection and response** prototype. It replays recorded flow data (CSV or Parquet) in time order, classifies each flow, creates simulated firewall rules, and shows the result in a 3D web dashboard. An incident copilot explains alerts with built-in rules, or with a local fine-tuned Llama if you install one.

> **Offline by design:** the running app makes no external API calls. It does not capture live traffic or change a real firewall.

---

## 🚀 Quick Start

### 1. Installation & Dependencies
Clone the repository and install the Python dependencies:

```bash
git clone https://github.com/zorobuilds/Titan_Stack_Cyber_security.git
cd Titan_Stack_Cyber_security
pip install -r requirements.txt
```

Python 3.10 or newer is required (checked with 3.12). On **macOS**, XGBoost also needs the OpenMP runtime: `brew install libomp`.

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

CyberSentinel X v2.0 splits processing into a **Fast Path (Agents 1–7)** and an on-demand **Slow Path (Agent 8)**, so the copilot never delays the replay. [ARCHITECTURE_V2.md](ARCHITECTURE_V2.md) is the design specification, including parts that are not built yet:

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
                                                      ▼  (On request: incident brief or analyst question)
                                              [ Agent 8 (A8) ]
                                 CyberSentinel-Llama Cognitive Slow-Path Copilot
                            (100% Offline Loopback + Pydantic & Regex Rule Validator)
```

### Fast Path Agents (Agents 1–7)

1. **A1 — Threat Detection Agent (`threat_agent.py`):**
   Supervised 5-class XGBoost classifier (`BENIGN`, `BRUTE_FORCE`, `DOS`, `DDOS`, `PORT_SCAN`) with balanced class weights and batch inference. `evaluation_metrics.json` records 685,947 training flows for the shipped model. The script that built that larger set is not in this repository; `backend/ml` training uses the 456,737-flow partition.

2. **A2 — Anomaly Detection Agent (`anomaly_agent.py`):**
   Unsupervised behavioral anomaly scorer combining a **benign-only** trained `IsolationForest` (`signed_log1p` + `RobustScaler`) with robust Z-score profiling to compute continuous anomaly scores ($0.0 \to 1.0$) and top-3 deviating features.

3. **A3 — Evidence Fusion Agent (`fusion_agent.py`):**
   Decision arbiter synthesizing signals from **A1**, **A2**, and **A6**. Respects runtime thresholds from `config.py`, assigns `evidence_status` (`AGREED`, `DISAGREED`, `CONFIRMED_ANOMALY`, `UNCERTAIN`), flags `ZERO_DAY_ANOMALY` candidates, and escalates ambiguous incidents to **A8**.

4. **A4 — Temporal Correlation Agent (`correlation_agent.py`):**
   $O(1)$ `collections.deque` sliding-window correlation engine with unified epoch timestamps (midnight-safe) that links multi-flow campaigns (`PORT_SWEEP`, `HOST_FLOOD`, `BRUTE_FORCE_BURST`, `DISTRIBUTED_FLOOD`) across endpoints and ports.

5. **A5 — Adaptive Defense Agent (`defense_agent.py`):**
   $O(1)$ stateful causal firewall policy engine (`active_by_ip` hash map + min-heap expiry) that synthesizes containment rules activating strictly *after* the triggering sequence, with exponential backoff for repeat offenders and multi-scope support (`SOURCE_IP` in `competition` mode; `/24` subnet & port scopes in `production` mode).

6. **A6 — Zero-Day & Drift Agent (`autoencoder_agent.py`):**
   **Experimental.** Benign-trained PyTorch `TabularAutoencoder` that flags unusual flows by reconstruction error (it catches only a few percent of known attacks on its own), paired with a strictly causal incremental Population Stability Index (`PSI`) concept-drift monitor.

7. **A7 — Asset Criticality & Blast-Radius Guard (`asset_guard_agent.py`):**
   Classifies destination asset tiers (`CORE_INFRASTRUCTURE`, `CRITICAL_AUTH_SERVER`, `DATABASE_TIER`, `WEB_APP_SERVER`, `STANDARD_ENDPOINT`) and protects allowlisted infrastructure (`127.0.0.1`, `8.8.8.8`, `1.1.1.1`, loopback/link-local CIDRs) by downgrading destructive `BLOCK` actions to `RATE_LIMIT` or `ALERT_ONLY` in `production` mode.

### Cognitive Slow Path Agent (Agent 8)

8. **A8 — CyberSentinel-Llama Copilot (`copilot_agent.py`):**
   Offline incident explainer, MITRE ATT&CK mapper, `nftables` / Suricata rule synthesizer, and interactive SOC Analyst Q&A copilot. Supports local quantized GGUF (`llama_cpp`), loopback-only Ollama (`127.0.0.1:11434`), and a built-in deterministic fallback when LLM weights are not loaded. Fine-tuning pipelines (`backend/ml/build_llama_dataset.py`, `finetune_cuda.py`, `finetune_llama_mac.py`) and LoRA adapter weights (`backend/saved_models/cybersentinel-llama-lora/`) are included.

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
* **Sanitization:** Clamps `NaN`, `+Inf`, and `-Inf` across all 78 network flow features and synthesizes monotonic `seq` indices.
* **Robust Alias Mapping:** Automatically normalizes messy CSV/Parquet headers, leading/trailing whitespace (e.g., `" Flow Duration"`), and casing differences.

---

## 📏 Measured Speed and Detection

Run both on your own machine:

```bash
python -m backend.ml.benchmark       # latency, prints the hardware it ran on
python -m backend.ml.verify_claims   # accuracy, unseen attack families, blocking (about 1 minute)
```

**Speed** (medians, CPU only; compare rows only as different machines, not as a controlled test)

| Machine | Polars prep, 1,000 flows | A1+A2+A6 inference, 10,000 flows |
| :--- | :--- | :--- |
| Apple M5, 16 GB, macOS (verified December 2026) | 2.2 ms | 343–352 ms (0.035 ms/flow) |
| Intel laptop, Windows (reported by the team, not re-run) | 4.68 ms | 690.5 ms (0.069 ms/flow) |

**Detection** (recomputed from the data in this repository)

* Known attack types: 99.99% accuracy on 114,185 CICIDS2017 evaluation flows. A model retrained on the training partition alone gives the same result.
* Attack families left out of training: brute force 0%, DoS and port scan under 2%, DDoS 45–95% depending on training settings. Do not rely on A1 for new attack families.
* Official 200-flow replay: 93 of the 100 flows from the one attacking IP are blocked by 7 rules. No other source is blocked.

**Not reproducible here:** 99.78% recall and 0.25% false positives on unseen CICDDoS2019 traffic, and the 2018 and 2025 results. The team reported them, but the data and scripts are not in this repository.

## 📊 Verification & Test Suite

Run the complete verification test suite:

```bash
python -m pytest backend/tests
```

* `test_agents.py`: Core unit tests for Agents 1–5 and causal replay enforcement.
* `test_agents_v2.py`: Unit tests for Agent 6 (Autoencoder & causal PSI), Agent 7 (Blast-Radius Guard), Agent 8 (Copilot & firewall regex validation), and A5 exponential backoff.
* `test_api_v2.py`: FastAPI integration tests for v2 config, paginated replay, dataset switching, copilot analysis, and firewall dry-run endpoints.
* `test_regressions.py`: Regression tests for bugs fixed in the replay, upload, configuration, copilot and WebSocket code.
* `test_submission_schema.py`: Validates submission CSV column schemas and row counts.
* `test_upload_normalization.py`: Confirms Polars CSV/Parquet sanitization and infinity/NaN handling.

---

## 📁 Generated Submissions & Artifacts

The official run writes these to `backend/submissions/`. Uploads and changed settings write to `backend/submissions/session/`, so they never overwrite the official files:
* `classification.csv`: Predictions (`record_id, predicted_class, anomaly_score, evidence_status`).
* `policy.csv` & `policies.csv`: Active containment policies (`policy_id, activated_after_record_id, scope_type, scope_value, expires_after_record_id, policy_action`).
* `replay.csv`: Chronological replay enforcement log (`record_id, action, applied_policy_id`).
