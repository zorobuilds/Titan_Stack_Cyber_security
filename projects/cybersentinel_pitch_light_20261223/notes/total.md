# 01_cover
Every second, enterprise security teams face a painful trade-off: send sensitive network telemetry to cloud LLMs, or rely on rigid rules that miss zero-day attacks. We built CyberSentinel X version 2, an autonomous eight-agent intrusion detection and adaptive defense platform for Track 1 Cybersecurity. It pairs a sub-millisecond Polars and machine learning Fast Path with a custom-trained, completely air-gapped Llama copilot so zero data ever leaves the local machine.

---

# 02_problem_solution
Let's put the problem and our solution side by side. Modern SOC tools fail in three ways: cloud LLMs leak sensitive internal IPs off-premise, severe class imbalance like brute-force at one point two percent breaks naive classifiers, and inline LLM inference stalls wire-speed packets. CyberSentinel X solves all three with a dual-lane air-gapped engine: sub-millisecond Polars and ML agents on the Fast Path, an async offline QLoRA Llama on local loopback, and strict future-only causal policies guarded against self-DoS.

---

# 03_workflow_diagrams
Here is our complete multi-agent workflow. On the left, incoming CSV or Parquet flows are sanitized across seventy-eight features by Polars in under one point five milliseconds, checked against active rules, and streamed to the three-D Command Deck. On the right, the decision flowchart shows how O(1) policy matches block instantly, while permitted flows pass through XGBoost, Isolation Forest, and Autoencoder fusion—escalating only disagreed or zero-day incidents asynchronously to Agent Eight Llama.

---

# 04_techstack_architecture
This slide maps our end-to-end tech stack across both execution lanes. Polars in Rust handles high-speed data ingestion; XGBoost, Scikit-Learn Isolation Forest, and PyTorch Autoencoders power Fast Path agents A1 through A7; our custom QLoRA Llama three-point-two three-billion model runs locally behind Pydantic and regex firewall gates; and FastAPI WebSockets stream live telemetry into a React nineteen and Three.js three-D Command Deck.

---

# 05_challenges
Building this cleanly required solving three hard engineering bugs from version one. We retrained our Isolation Forest strictly on two hundred forty thousand benign flows using signed log-one-p and RobustScaler so extreme byte spikes stop drowning out subtle anomalies. We replaced linear history scans with O(1) per-IP deques, min-heap policy expiry, and cross-midnight UTC epoch parsing. As the chart shows, this pushed held-out F1 to one hundred percent across all five attack classes.

---

# 06_impact
CyberSentinel X is built to scale straight from hackathon evaluation to air-gapped enterprise SOCs. A single config switch transitions from strict competition source-IP blocking to production mode with slash-twenty-four subnets, exponential backoff, and live eBPF or nftables hooks. With twenty-nine passing backend tests and a three-point-six-eight gigabyte peak VRAM footprint, it runs securely on standard hardware with zero outbound bytes.

---

# 07_closing
To recap: eight autonomous agents, ninety-nine point nine nine eight percent evaluation accuracy across one hundred fourteen thousand flows, and zero external API calls. CyberSentinel X proves you never have to sacrifice data sovereignty for intelligent, real-time cyber defense. Thank you, and we are ready to launch the live three-D Command Deck for your questions.
