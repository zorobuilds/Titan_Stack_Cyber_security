"""
Model Training and Evaluation Pipeline using Rust-backed Polars and XGBoost.
"""
import time
import joblib
import numpy as np
import polars as pl
from pathlib import Path
from typing import Dict, Any, Tuple
from xgboost import XGBClassifier
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import RobustScaler
from sklearn.metrics import classification_report, accuracy_score, f1_score
from sklearn.utils.class_weight import compute_sample_weight

from backend.app.config import (
    TRAIN_PARQUET_PATH,
    EVAL_PARQUET_PATH,
    SAVED_MODELS_DIR,
    FLOW_FEATURES,
    CLASSES,
    CLASS_TO_IDX,
)


def signed_log1p(X: np.ndarray) -> np.ndarray:
    """Apply sign-preserving log1p transform so skewed flow rates don't drown subtle anomalies."""
    return np.sign(X) * np.log1p(np.abs(X))


def load_and_preprocess(parquet_path: Path) -> Tuple[np.ndarray, np.ndarray, pl.Series]:
    """
    Load parquet using Polars (Rust engine), scrub NaNs/Infs, and extract feature matrix + targets.
    """
    print(f"Loading {parquet_path.name} via Polars (Rust engine)...")
    t0 = time.perf_counter()
    df = pl.read_parquet(parquet_path)
    load_time = time.perf_counter() - t0
    print(f"Loaded {len(df):,} rows in {load_time:.3f}s")

    # Vectorized check & sanitize Infs and NaNs across all 78 numeric features
    exprs = []
    for c in FLOW_FEATURES:
        casted = pl.col(c).cast(pl.Float64, strict=False)
        exprs.append(
            pl.when(casted.is_infinite() | casted.is_nan() | casted.is_null())
            .then(0.0)
            .otherwise(casted)
            .alias(c)
        )
    df_clean = df.with_columns(exprs)

    # Extract feature matrix as contiguous float32 numpy array
    X = df_clean.select(FLOW_FEATURES).to_numpy().astype(np.float32)
    X = np.nan_to_num(X, nan=0.0, posinf=1e12, neginf=-1e12)

    # Target classes
    y_raw = df_clean["label"].to_list()
    y = np.array([CLASS_TO_IDX[label] for label in y_raw], dtype=np.int32)
    record_ids = df_clean["record_id"]

    return X, y, record_ids


def train_models() -> Dict[str, Any]:
    """
    Train Threat Detection Model (Agent 1) and Benign-Only Anomaly Model (Agent 2),
    evaluate on eval/flows.parquet, and serialize models.
    """
    print("=" * 60)
    print("STARTING MODEL TRAINING PIPELINE (v2)")
    print("=" * 60)

    # 1. Load Training Data
    X_train, y_train, _ = load_and_preprocess(TRAIN_PARQUET_PATH)

    # 2. Compute balanced sample weights to address BRUTE_FORCE class imbalance
    print("Computing balanced sample weights...")
    sample_weights = compute_sample_weight(class_weight="balanced", y=y_train)

    # 3. Train Agent 1 Classifier (XGBoost 5-Class)
    print("Training Agent 1: 5-Class XGBoost Classifier (tree_method='hist')...")
    t0 = time.perf_counter()
    clf = XGBClassifier(
        n_estimators=120,
        max_depth=6,
        learning_rate=0.1,
        objective="multi:softprob",
        num_class=len(CLASSES),
        tree_method="hist",
        n_jobs=-1,
        random_state=42,
    )
    clf.fit(X_train, y_train, sample_weight=sample_weights)
    a1_train_time = time.perf_counter() - t0
    print(f"Agent 1 trained in {a1_train_time:.2f}s")

    # 4. Train Agent 2 Anomaly Scorer STRICTLY on BENIGN flows + log1p + RobustScaler
    print("Training Agent 2: Benign-Only IsolationForest + RobustScaler Profiler...")
    t0 = time.perf_counter()
    benign_mask = (y_train == CLASS_TO_IDX["BENIGN"])
    X_benign = X_train[benign_mask]
    X_benign_log = signed_log1p(X_benign).astype(np.float32)

    robust_scaler = RobustScaler(quantile_range=(25.0, 75.0))
    X_benign_scaled = robust_scaler.fit_transform(X_benign_log).astype(np.float32)
    # Clip extreme robust-scaled tails so zero-IQR columns cannot explode
    X_benign_scaled = np.clip(X_benign_scaled, -20.0, 20.0)

    medians = robust_scaler.center_.astype(np.float32)
    iqrs = np.where(robust_scaler.scale_ == 0.0, 1.0, robust_scaler.scale_).astype(np.float32)

    # Isolation Forest trained strictly on BENIGN-only subsample
    rng = np.random.default_rng(42)
    sample_indices = rng.choice(len(X_benign_scaled), size=min(50000, len(X_benign_scaled)), replace=False)
    iso_forest = IsolationForest(
        n_estimators=100,
        max_samples="auto",
        contamination=0.01,
        random_state=42,
        n_jobs=-1,
    )
    iso_forest.fit(X_benign_scaled[sample_indices])

    # Calibrate anomaly score bounds using quantile + margin so normal baseline tails stay < 0.85
    benign_raw_scores = iso_forest.score_samples(X_benign_scaled[sample_indices])
    score_high = float(np.percentile(benign_raw_scores, 95))            # normal benign upper end
    score_low = float(np.percentile(benign_raw_scores, 0.5)) - 0.12     # tail outlier bound
    if score_high <= score_low:
        score_low, score_high = -0.80, -0.30

    feature_stats = {
        "features": FLOW_FEATURES,
        "use_log1p_robust": True,
        "medians": medians,
        "iqrs": iqrs,
        "means": np.mean(X_benign, axis=0),
        "stds": np.where(np.std(X_benign, axis=0) == 0, 1.0, np.std(X_benign, axis=0)),
        "score_low": score_low,
        "score_high": score_high,
        "benign_train_count": int(len(X_benign)),
    }
    a2_train_time = time.perf_counter() - t0
    print(f"Agent 2 trained strictly on {len(X_benign):,} BENIGN flows in {a2_train_time:.2f}s (score range [{score_low:.3f}, {score_high:.3f}])")

    # 5. Evaluate on Held-out Eval Dataset (114,185 flows)
    print("\nEvaluating on Held-Out Official Validation Set (eval/flows.parquet)...")
    X_eval, y_eval, _ = load_and_preprocess(EVAL_PARQUET_PATH)

    y_pred = clf.predict(X_eval)
    eval_acc = float(accuracy_score(y_eval, y_pred))
    eval_f1_macro = float(f1_score(y_eval, y_pred, average="macro"))
    eval_report = classification_report(
        y_eval, y_pred, target_names=CLASSES, output_dict=True
    )

    print(f"--- EVALUATION RESULTS ---")
    print(f"Accuracy: {eval_acc:.4f} ({eval_acc * 100:.2f}%)")
    print(f"Macro F1-Score: {eval_f1_macro:.4f}")
    print("\nPer-class breakdown:")
    for cls_name in CLASSES:
        metrics = eval_report[cls_name]
        print(f"  {cls_name:12s} - Precision: {metrics['precision']:.4f}, Recall: {metrics['recall']:.4f}, F1: {metrics['f1-score']:.4f}, Support: {metrics['support']}")

    # 6. Serialize Trained Models
    print(f"\nSerializing models to {SAVED_MODELS_DIR}...")
    joblib.dump(clf, SAVED_MODELS_DIR / "threat_detector.joblib")
    joblib.dump(iso_forest, SAVED_MODELS_DIR / "anomaly_detector.joblib")
    joblib.dump(robust_scaler, SAVED_MODELS_DIR / "robust_scaler.joblib")
    joblib.dump(feature_stats, SAVED_MODELS_DIR / "feature_stats.joblib")

    summary = {
        "accuracy": eval_acc,
        "macro_f1": eval_f1_macro,
        "classification_report": eval_report,
        "training_time_a1": a1_train_time,
        "training_time_a2": a2_train_time,
        "train_samples": int(len(y_train)),
        "benign_train_samples": int(len(X_benign)),
        "eval_samples": int(len(y_eval)),
        "a2_mode": "BENIGN_ONLY_LOG1P_ROBUST",
    }
    joblib.dump(summary, SAVED_MODELS_DIR / "evaluation_summary.joblib")
    print("Models and evaluation summary successfully saved!")
    return summary


if __name__ == "__main__":
    train_models()
