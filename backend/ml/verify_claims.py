"""
Recomputes the detection claims that can be checked with the data in this repository.

    python -m backend.ml.verify_claims

1. Shipped A1 model on the evaluation partition, with exact train duplicates reported separately
2. The same pipeline retrained on the training partition only (removes doubt about eval leakage)
3. Leave one attack family out: how often a family never seen in training is flagged as any attack
4. A2 and A6 detectors on their own
5. Repeat-flow blocking on the official 200-flow replay

The 2018, 2019 and 2025 cross-dataset figures cannot be recomputed here: that data is not in the repository.
"""
import contextlib
import io

import backend  # noqa: F401  (macOS OpenMP guard, must precede the ML imports)
import joblib
import numpy as np
import xgboost as xgb
from sklearn.utils.class_weight import compute_sample_weight

from backend.app.agents.anomaly_agent import AnomalyDetectionAgent
from backend.app.agents.autoencoder_agent import ZeroDayDriftAgent
from backend.app.config import CLASSES, EVAL_PARQUET_PATH, SAVED_MODELS_DIR, TRAIN_PARQUET_PATH
from backend.app.engine.replay_orchestrator import ReplayOrchestrator
from backend.app.engine.trainer import load_and_preprocess


def report(label: str, y: np.ndarray, pred: np.ndarray) -> None:
    benign, attack = y == 0, y != 0
    false_pos = int((pred[benign] != 0).sum())
    print(
        f"  {label:<38} accuracy {np.mean(pred == y):.4%} | false positives {false_pos}/{benign.sum()} "
        f"({false_pos / benign.sum():.3%}) | attacks flagged {np.mean(pred[attack] != 0):.3%}"
    )


def row_keys(x: np.ndarray) -> np.ndarray:
    return np.ascontiguousarray(x).view(np.dtype((np.void, x.dtype.itemsize * x.shape[1]))).ravel()


def main() -> None:
    x_train, y_train, _ = load_and_preprocess(TRAIN_PARQUET_PATH)
    x_eval, y_eval, _ = load_and_preprocess(EVAL_PARQUET_PATH)

    print(f"[1] Shipped A1 model on the evaluation partition ({len(y_eval):,} flows)")
    shipped = joblib.load(SAVED_MODELS_DIR / "threat_detector.joblib").predict(x_eval)
    seen = set(row_keys(x_train).tolist())
    duplicate = np.fromiter((k in seen for k in row_keys(x_eval).tolist()), dtype=bool, count=len(y_eval))
    report("all rows", y_eval, shipped)
    report(f"without {duplicate.sum():,} train duplicates", y_eval[~duplicate], shipped[~duplicate])

    print(f"[2] Retrained on the training partition only ({len(y_train):,} flows)")
    params = dict(n_estimators=120, max_depth=6, learning_rate=0.1, tree_method="hist", random_state=42)
    clean = xgb.XGBClassifier(**params).fit(x_train, y_train, sample_weight=compute_sample_weight("balanced", y_train))
    report("all rows", y_eval, clean.predict(x_eval))

    print("[3] Leave one attack family out: share of the unseen family flagged as any attack")
    for held_out in range(1, len(CLASSES)):
        keep = y_train != held_out
        remap = {c: i for i, c in enumerate(sorted(set(y_train[keep].tolist())))}
        labels = np.array([remap[c] for c in y_train[keep].tolist()])
        unseen = x_eval[y_eval == held_out]
        # Two settings on purpose: a large gap means the result depends on tuning, not on real generalisation
        rates = []
        for weights in (compute_sample_weight("balanced", labels), None):
            model = xgb.XGBClassifier(**params).fit(x_train[keep], labels, sample_weight=weights)
            rates.append(np.mean(model.predict(unseen) != 0))
        print(f"  {CLASSES[held_out]:<12} {rates[0]:.2%} with class weights (project setting) | {rates[1]:.2%} without")

    print("[4] A2 and A6 alone (20,000-flow sample, default thresholds)")
    idx = np.random.default_rng(0).choice(len(x_eval), 20_000, replace=False)
    xs, ys = x_eval[idx], y_eval[idx]
    a2 = np.array([r.is_anomaly for r in AnomalyDetectionAgent().evaluate_batch(xs)])
    a6 = np.array([r.is_zero_day_candidate for r in ZeroDayDriftAgent().evaluate_batch(xs)])
    for name, hit in (("A2", a2), ("A6", a6)):
        rates = ", ".join(f"{CLASSES[c]} {hit[ys == c].mean():.2%}" for c in range(1, len(CLASSES)))
        print(f"  {name}: benign flagged {hit[ys == 0].mean():.2%} | {rates}")

    print("[5] Official replay")
    orch = ReplayOrchestrator()
    with contextlib.redirect_stdout(io.StringIO()):
        orch.run_replay()
    offender = "172.16.0.1"
    flows = [i for i in orch.replay_items if i.source_ip == offender]
    blocked = sum(i.action == "BLOCK" for i in flows)
    print(f"  {offender}: {len(flows)} flows, {len(flows) - blocked} triggered rules, {blocked} blocked; "
          f"{sum(i.action == 'BLOCK' for i in orch.replay_items) - blocked} other flows blocked")


if __name__ == "__main__":
    main()
