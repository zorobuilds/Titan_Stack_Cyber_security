# titanstack_fix_20261224_20261224_174958

- Source: `titanstack_fix_20261224_20261224_174958.pptx`
- Total slides: 8

## Slide 1

![Slide 1 Image 1](readback_files/image_482a57d012082f9a.jpg)

JAYPEE AGENTIC AI SUMMIT 2026 · TRACK 1: CYBERSECURITY

CyberSentinel X v2.0

Agentic AI cybersecurity: multi-agent network
intrusion detection and blocking, fully offline

99.99%

8 Agents

100%

On Test Data

AI Helpers

Private & Offline

TEAM & PROJECT DETAILS

Team: TitanStack · Track 1: Cybersecurity

Agrim Jain · Arush Gupta

Arpit Panwar · Arnav Yadav

College: KIET Deemed to be University

01 / 08 · Fast ML Detection + Built-In Offline Llama Assistant

### Speaker Notes

JAYPEE AGENTIC AI SUMMIT 2026 · TRACK 1: CYBERSECURITY CyberSentinel X v2.0 Agentic AI cybersecurity: multi-agent network intrusion detection and blocking, fully offline 99.99% On Test Data 8 Agents AI Helpers 100% Private & Offline TEAM & PROJECT DETAILS Team: TitanStack · Track 1: Cybersecurity Agrim Jain · Arush Gupta Arpit Panwar · Arnav Yadav College: KIET Deemed to be University 01 / 08 · Fast ML Detection + Built-In Offline Llama Assistant

## Slide 2

SLIDE 02 · THE PROBLEM & OUR SOLUTION

02 / 08

Security AI shouldn’t leak your data

Why conventional cloud and rule-based tools fail private networks — and how CyberSentinel X solves all three.

THE GAPS IN CURRENT SECURITY TOOLS

OUR 8-AGENT AIR-GAPPED SOLUTION

PROBLEM 01 · CLOUD PRIVACY RISK

SOLUTION 01 · 100% OFFLINE LOCAL RUNTIME

Sending flow logs to external LLM APIs exposes
internal IPs, ports, and attack forensics.

Local ONNX/XGBoost + fine-tuned Llama-3.2-3B GGUF
run on-device — 0 bytes ever sent to the cloud.

PROBLEM 02 · MISSED RARE & NEW ATTACKS

SOLUTION 02 · CONSENSUS VOTING + ZERO-DAY AI

Rare brute-force (1.2%) and novel zero-day flows
slip past unbalanced classifiers and static signatures.

Class-weighted XGBoost (A1) + benign IsoForest (A2)
& Autoencoder (A6) arbitrate via Evidence Fusion (A3).

PROBLEM 03 · SLOW & UNSAFE AUTO-BLOCKING

SOLUTION 03 · SUB-MS FAST LANE + ASSET GUARD

Heavy LLMs stall inline checks; unguarded auto-blocks
can cut off trusted DNS, gateways, or databases.

<1.5 ms/batch Polars prep + <1 ms/flow ML defense;
Asset Guard (A7) protects DNS & critical servers.

Core Innovation: Sub-ms/flow ML Fast Lane + async offline Llama-3.2-3B on one laptop, with zero cloud calls.

CyberSentinel X v2.0 · Built for private company networks, banks, hospitals, and campuses

### Speaker Notes

Existing cloud security tools expose private network logs, miss rare brute-force attacks that make up just 1.2 percent of traffic, and slow down inline defense while risking outages on trusted servers. CyberSentinel X solves all three on one laptop with zero internet access: local ML detectors and a fine-tuned Llama-3.2-3B copilot keep every byte on-device, class-weighted XGBoost paired with benign-only anomaly and autoencoder models catch both known and zero-day threats, and Asset Guard protects critical infrastructure.

## Slide 3

SLIDE 03 · AGENTIC WORKFLOW (A1–A8)

03 / 08

Autonomous Multi-Agent Loop, Not a Static Pipeline

Streaming flow replay runs through an O(1) causal gate, inter-agent arbitration, guarded self-defense, and async Llama escalation.

LANE 1 · FAST ML & AUTONOMOUS DEFENSE LOOP (<1 ms PER FLOW)

INGRESS

O(1) GATE

Polars Replay

A5+A7 Gate

A1 · THREAT CLASSIFIER

A3 · EVIDENCE FUSION ARBITER

A7 · ASSET & BLAST GUARD

Class-weighted XGBoost across
5 classes (99.998% eval acc).

CSV/Parquet 78-field
batches cleaned in
<1.5 ms/batch
(NIC Stage 3 ready).

Checks causal rules
& allowlist before
ML runs
(seq > trigger).

Votes & resolves A1/A2/A6
conflicts (AGREED / DISAGREED
/ ZERO_DAY_ANOMALY).

Allowlist & criticality check
downgrades trusted targets to
RATE_LIMIT / ALERT_ONLY.

A2 · ANOMALY SCORER

Benign-only IsoForest + Robust
Z-score deviance (0.0–1.0).

A4 · TEMPORAL CORRELATION

A5 · ADAPTIVE DEFENSE

Match

O(1) midnight-safe deque
links PORT_SWEEP &
HOST_FLOOD flow bursts.

Authors causal policies with
exponential TTL backoff for
future flows (loops to Gate).

A6 · ZERO-DAY & DRIFT

INSTANT BLOCK

Benign PyTorch Autoencoder
MSE + causal PSI drift monitor.

Rule matched (no ML)

AUTONOMOUS FEEDBACK LOOP: NEW POLICY ACTIVE FOR seq > cur

LANE 2 · COGNITIVE SLOW PATH (ASYNC ESCALATION ONLY — NEVER BLOCKS FAST LANE)

A8 · OFFLINE CYBERSENTINEL-LLAMA COPILOT (3B GGUF)

PYDANTIC + A7 SAFETY GATE

Triggered on A3 conflicts, A6 zero-days/drift, or A4 clusters — outputs MITRE tags & briefs.

Validates JSON schema & allowlist before UI/firewall.

TWO-SPEED TIMING & CAUSAL GUARANTEE

Batch Prep (Polars): <1.5 ms per batch (78 fields) · Fast Lane (A1–A7): <1 ms per replayed flow
Cognitive Slow Path (A8): Async local Llama reviews escalated edge cases with zero future leakage.

CyberSentinel X v2.0 · Every autonomous policy activates strictly after its trigger record (seq > cur)

### Speaker Notes

CyberSentinel X operates as an autonomous eight-agent feedback loop rather than a static pipeline. Polars cleans 78-field CSV or Parquet replay batches in under 1.5 milliseconds per batch, and our O(1) policy gate enforces active causal rules before ML runs. Allowed flows move into the sub-millisecond Fast Lane where Agents 1, 2, and 6 vote, Agent 3 arbitrates conflicts, Agent 4 correlates bursts across midnight, and Agent 7 gates Agent 5 before writing new future-only rules back to the gate. Only edge cases escalate asynchronously to Agent 8, our offline Llama copilot, protected by a Pydantic and allowlist safety gate.

## Slide 4

SLIDE 04 · SYSTEM ARCHITECTURE & TOOLS USED

04 / 08

Fast AI Blocks. Local AI Explains.

Fast Lane (<1 ms/flow) arbitrates & blocks replayed flows; offline Llama (A8) explains edge cases.

Instant BLOCK

A1 · A2 · A6 AI

A3 + A4 Arbiter

A7 + A5 Loop

Log Store

Match

<1 ms/flow detection

Arbitrates & clusters

Guarded rule → Gate

Saves live data

1. Clean Logs

2. A5+A7 Gate

78 fields/batch
<1.5 ms/batch

Checks active
rules

Hard / New Alert

Allow

OFFLINE
AI
HELPER

A8 Offline Llama (3B)

Safety Filter Gate

3D Screen

Explains attacks privately

Checks rules before use

12 views + AI

DATA & SERVER

FAST SECURITY AI

OFFLINE AI HELPER

3D DASHBOARD

Polars: <1.5 ms/batch

XGBoost: Finds 5 attack
types

Llama 3B: Runs offline

React 19: 12 easy UI
screens

IsoForest: Odd activity

No Cloud: Zero internet
needed

FastAPI: Sends live updates

Three.js: Live 3D agent bots

DuckDB: Saves logs on
device

1-Click Run: python
run_system.py

PyTorch: New attacks

Safety Gate: Blocks bad
commands

CyberSentinel X v2.0 · 100% offline runtime with zero external API keys required

### Speaker Notes

Our two-speed engine keeps high-throughput defense completely isolated from LLM latency. Polars normalizes 78 features in under 1.5 milliseconds per batch and feeds the O(1) Agent 5 and Agent 7 policy gate. Unmatched flows pass through Fast Lane agents A1 through A7 in under one millisecond per flow, writing guarded rules back to the gate while DuckDB and FastAPI stream updates to the React 19 and Three.js Command Deck. Hard or novel alerts escalate asynchronously to Agent 8, our offline Llama 3B assistant, through a strict safety filter gate.

## Slide 5

SLIDE 05 · KEY FEATURES & USER FLOW

05 / 08

Upload, Scan, See, Block

Four simple steps from uploading network logs to viewing 3D alerts and blocking attackers.

STEP 02

STEP 04

STEP 01

STEP 03

Auto Scan

Block & Export

Upload Logs

3D View & AI

Fast AI scans each
replayed flow in causal
order (<1 ms/flow).

Download clean CSV
reports or safe block
rules.

Drop a CSV or network
file, or run the built-in test.

Watch 3D bots react and
ask our local AI why.

01 FAIR TIME-ORDER REPLAY

02 LIVE 3D COMMAND DECK

NO FUTURE LEAKS

3D DASHBOARD

Streams CSV/Parquet flows in time
order (NIC-ready in Stage 3).

A live 3D view where AI agents turn
red when an attack hits.

03 PRIVATE AI ASSISTANT

04 TWO EASY MODES

100% OFFLINE

FLEXIBLE

Built-in Llama explains each threat clearly and
suggests safe firewall rules.

Switch with one click between hackathon testing
mode and full company protection.

CyberSentinel X v2.0 · Simple web interface works smoothly even on large traffic files

### Speaker Notes

Operating CyberSentinel X takes four simple steps. First, drop a CSV or Parquet network flow file or run the built-in benchmark replay. Second, the Fast Lane scans each replayed flow in strict causal order in under one millisecond per flow with zero future leakage. Third, watch the 3D agent bots react in real time on the Command Deck and ask the built-in offline Llama copilot why an alert fired. Finally, export verified CSV reports or guarded firewall rules, and switch effortlessly between hackathon mode and production protection.

## Slide 6

SLIDE 06 · FEASIBILITY & CHALLENGES

06 / 08

Runs on a Normal Laptop

Runs smoothly on a regular laptop while fixing rare-attack misses and slow AI delays.

EASY HARDWARE & ZERO API COST

TEST RESULTS (114,185 FLOWS)

Runs on a normal laptop GPU (3.7 GB VRAM) or CPU
fallback—no paid cloud APIs needed.

Results on Unseen Test Traffic

> [Chart] eval-imbalance-chart — BAR_CLUSTERED (57)

| Category | Test Flows |
| --- | --- |
| Normal | 60001 |
| DoS | 24000 |
| DDoS | 14400 |
| Port Scan | 14400 |
| Brute Force | 1384 |

CHALLENGE 1 · RARE ATTACKS (1.2%)

Few examples to learn from. Fixed with
balanced training on normal traffic.

CHALLENGE 2 · FAKE IPS & MIDNIGHT BUG

A safe-list protects trusted servers;
tracking works past midnight.

ACCURACY BY ATTACK TYPE

100.0% F1

100.0% F1

Brute Force

DDoS

CHALLENGE 3 · AI SPEED & SAFETY

AI works in the background;
risky commands are filtered out.

99.99% F1

99.99% F1

Normal

DoS / Scan

Leakage-free: IPs/time dropped (78 features); 456k/114k split; 0.003% benign FPR.

CyberSentinel X v2.0 · Trained on 456,737 flows and tested on 114,185 separate flows

### Speaker Notes

The entire system runs smoothly on a standard laptop GPU with 3.7 gigabytes of VRAM or CPU fallback, with zero cloud API costs. We solved the 1.2 percent brute-force imbalance via class-weighted training and benign-only anomaly baselines, protected trusted servers with Asset Guard, and fixed midnight-wrap correlation with epoch-unified sliding deques. On 114,185 unseen CICIDS2017 evaluation flows—with all IP, port, and timestamp metadata excluded from the 78 features on a strict separate 456k-to-114k split—the model achieves 99.998 percent accuracy, 100 percent F1 on Brute Force and DDoS, and a 0.003 percent benign false-positive rate.

## Slide 7

SLIDE 07 · IMPACT & FUTURE GROWTH

07 / 08

Tested in Replay, Built to Scale

Strong test results today with an easy path from hackathon project to real company networks.

93%

<1.5 ms

0 Bytes

29 / 29

Attacks Blocked

Batch Prep Speed

Sent to Cloud

Tests Passing

78 fields/batch (<1 ms/flow ML)

93 of 100 attacks stopped

100% private & offline

All safety checks pass

WHO IT HELPS

AIR-GAPPED PROTECTION

Banks, hospitals, colleges and defence teams that must protect networks
without sharing private data.

![Slide 7 Image 2](readback_files/image_1b559f3712e08512.jpg)

HOW IT GROWS

Blocks bad IPs & creates verified test reports.

STAGE 1 · HACKATHON

Blocks whole attacker groups & spares trusted
servers.

STAGE 2 · COMPANY USE

One config switch upgrades from hackathon
testing to full office protection—with zero cloud
access.

Connects straight to live routers & Linux firewalls.

STAGE 3 · LIVE NETWORK

CyberSentinel X v2.0 · Official 200-flow test: 7 auto-created rules stopped 93% of attacks

### Speaker Notes

In our official 200-flow chronological replay benchmark, seven auto-generated causal rules blocked 93 percent of attacks with zero bytes sent to the cloud. Batch preparation cleans 78 fields in under 1.5 milliseconds per batch while per-flow ML inference runs in under one millisecond, and all 29 automated backend tests pass. With one configuration switch, CyberSentinel X scales from hackathon replay evaluation to subnet-level enterprise defense and Stage 3 live NIC and router firewall integration.

## Slide 8

SLIDE 08 · PROTOTYPE & REFERENCES

08 / 08

It’s Already Built

Streaming flow replay shows each agent’s decision and any active block policy.

LIVE PROTOTYPE · 3D COMMAND DECK

HOW TO RUN LOCALLY

![Slide 8 Image 3](readback_files/image_8d1aee5f234c5e6f.jpg)

Start App: python run_system.py (or start.bat)
Run Tests: pytest backend/tests (29/29 pass)
Web UI: Opens at http://127.0.0.1:8000

[https://github.com/zorobuilds/Titan_Stack_Cyber_security.git](https://github.com/zorobuilds/Titan_Stack_Cyber_security.git)

DATA & TOOLS USED

Dataset: CICIDS2017 (456k train / 114k test flows)

Attack Guide: MITRE ATT&CK threat patterns

AI Models: XGBoost, PyTorch & Llama-3.2-3B

Browser Capture (http://127.0.0.1:8000) · Team CyberSentinel
React 19 + Three.js 3D Command Deck · Live Replay Scanner & A1–A7 Telemetry

Tools: Polars, FastAPI, React 19, Three.js

12 BUILT-IN SCREENS + AI CHAT

Main Deck · Live Replay · AI Agents · Network Map · Rules · Investigation ·
Charts · Upload · Model Lab · Exports · Settings

Thank You! Ready for Live 3D Demo & Q&A

CyberSentinel X v2.0 · Jaypee Agentic AI International Summit 2026 — Track 1: Cybersecurity

### Speaker Notes

Slide 8 showcases an actual browser capture of our working React 19 and Three.js 3D Command Deck running locally at 127.0.0.1:8000, showing the Live Replay Scanner and real-time agent telemetry across 12 built-in screens. Anyone can launch the application locally with python run_system.py, run the 29 passing backend tests, and inspect the full source code on our GitHub repository at github.com/zorobuilds/Titan_Stack_Cyber_security.git. Thank you, and we are ready for a live 3D demo and questions.
