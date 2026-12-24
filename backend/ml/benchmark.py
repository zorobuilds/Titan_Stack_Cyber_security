"""
Reproducible latency benchmark. Prints the machine it ran on next to every number.

    python -m backend.ml.benchmark [--repeats 15] [--json out.json]

Stages (median and p95 over the repeats, after one warm-up run):
  prep    Polars cleaning, column mapping and feature matrix
  detect  batch inference for A1 (XGBoost), A2 (Isolation Forest) and A6 (autoencoder)
  replay  full official 200-flow replay through agents A1-A7, plus CSV load and preparation
Real CICIDS2017 rows from the evaluation partition are used, not synthetic data.
"""
import argparse
import contextlib
import io
import json
import os
import platform
import statistics
import subprocess
import time
from typing import Any, Callable, Dict, List

import backend  # noqa: F401  (macOS OpenMP guard, must precede the ML imports)
import numpy as np
import polars as pl

from backend.app.agents.anomaly_agent import AnomalyDetectionAgent
from backend.app.agents.autoencoder_agent import ZeroDayDriftAgent
from backend.app.agents.threat_agent import ThreatDetectionAgent
from backend.app.config import EVAL_PARQUET_PATH, FLOW_FEATURES
from backend.app.engine.normalizer import sanitize_dataframe
from backend.app.engine.replay_orchestrator import ReplayOrchestrator


def hardware() -> Dict[str, Any]:
    cpu = platform.processor() or platform.machine()
    ram_bytes = None
    if platform.system() == "Darwin":
        cpu = subprocess.check_output(["sysctl", "-n", "machdep.cpu.brand_string"], text=True).strip()
        ram_bytes = int(subprocess.check_output(["sysctl", "-n", "hw.memsize"], text=True))
    elif platform.system() == "Linux":
        with open("/proc/cpuinfo", encoding="utf-8") as f:
            cpu = next((line.split(":", 1)[1].strip() for line in f if line.startswith("model name")), cpu)
        ram_bytes = os.sysconf("SC_PAGE_SIZE") * os.sysconf("SC_PHYS_PAGES")
    return {
        "cpu": cpu,
        "cores": os.cpu_count(),
        "ram_gb": round(ram_bytes / 1024**3) if ram_bytes else None,
        "os": f"{platform.system()} {platform.release()}",
        "python": platform.python_version(),
        "omp_num_threads": os.environ.get("OMP_NUM_THREADS", "default"),
        "accelerator": "none (CPU only)",
    }


def measure(fn: Callable[[], Any], repeats: int) -> Dict[str, float]:
    fn()  # warm-up
    samples: List[float] = []
    for _ in range(repeats):
        t0 = time.perf_counter()
        fn()
        samples.append((time.perf_counter() - t0) * 1000.0)
    samples.sort()
    return {
        "median_ms": round(statistics.median(samples), 3),
        "p95_ms": round(samples[min(len(samples) - 1, int(0.95 * len(samples)))], 3),
        "min_ms": round(samples[0], 3),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--repeats", type=int, default=15)
    parser.add_argument("--json", type=str, default=None, help="also write the results to this file")
    args = parser.parse_args()

    a1, a2, a6 = ThreatDetectionAgent(), AnomalyDetectionAgent(), ZeroDayDriftAgent()
    source = pl.read_parquet(EVAL_PARQUET_PATH)
    results: Dict[str, Any] = {"hardware": hardware(), "repeats": args.repeats, "stages": {}}

    for n in (1_000, 10_000):
        raw = source.sample(n=n, seed=7)

        def prep() -> Any:
            clean, _ = sanitize_dataframe(raw)
            return clean.select(FLOW_FEATURES).to_numpy().astype(np.float32)

        matrix = prep()
        stages = {
            "prep": prep,
            "A1": lambda: a1.predict_batch(matrix),
            "A2": lambda: a2.evaluate_batch(matrix),
            "A6": lambda: a6.evaluate_batch(matrix),
            "A1+A2+A6": lambda: (a1.predict_batch(matrix), a2.evaluate_batch(matrix), a6.evaluate_batch(matrix)),
        }
        for name, fn in stages.items():
            stat = measure(fn, args.repeats)
            stat["per_flow_ms"] = round(stat["median_ms"] / n, 5)
            results["stages"][f"{name} @ {n:,} flows"] = stat

    orchestrator = ReplayOrchestrator()

    def replay() -> None:
        with contextlib.redirect_stdout(io.StringIO()):
            orchestrator.run_replay()

    stat = measure(replay, args.repeats)
    stat["per_flow_ms"] = round(stat["median_ms"] / 200, 5)
    results["stages"]["Full replay A1-A7 @ 200 flows"] = stat

    hw = results["hardware"]
    print(f"Hardware : {hw['cpu']}, {hw['cores']} cores, {hw['ram_gb']} GB RAM, {hw['os']}")
    print(f"Runtime  : Python {hw['python']}, OMP_NUM_THREADS={hw['omp_num_threads']}, accelerator: {hw['accelerator']}")
    print(f"Repeats  : {args.repeats} after 1 warm-up\n")
    print(f"{'Stage':<34}{'median ms':>11}{'p95 ms':>10}{'ms/flow':>10}")
    for name, s in results["stages"].items():
        print(f"{name:<34}{s['median_ms']:>11.2f}{s['p95_ms']:>10.2f}{s['per_flow_ms']:>10.4f}")
    if args.json:
        with open(args.json, "w", encoding="utf-8") as f:
            json.dump(results, f, indent=2)


if __name__ == "__main__":
    main()
