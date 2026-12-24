"""
Agent 2: Anomaly Detection Agent (A2)
Independently assesses unusual flows using baseline statistical profiling and Isolation Scoring.
"""
import time
import joblib
import numpy as np
from typing import Dict, Any, List, Union
from pathlib import Path

from backend.app.config import (
    SAVED_MODELS_DIR,
    FLOW_FEATURES,
    AGENT_CONFIG,
)
from backend.app.models.schemas import Agent2Result, FeatureContribution


def _signed_log1p(X: np.ndarray) -> np.ndarray:
    return np.sign(X) * np.log1p(np.abs(X))


class AnomalyDetectionAgent:
    """
    Anomaly Detection Agent (A2)
    Computes an unsupervised anomaly score in [0.0, 1.0] and extracts the top deviance features.
    """
    def __init__(
        self,
        model_path: Path = SAVED_MODELS_DIR / "anomaly_detector.joblib",
        stats_path: Path = SAVED_MODELS_DIR / "feature_stats.joblib",
        scaler_path: Path = SAVED_MODELS_DIR / "robust_scaler.joblib",
        anomaly_threshold: float = AGENT_CONFIG["anomaly_threshold"],
    ):
        if not model_path.exists():
            raise FileNotFoundError(f"Anomaly detector model not found at {model_path}.")
        if not stats_path.exists():
            raise FileNotFoundError(f"Feature stats not found at {stats_path}.")

        self.iso_forest = joblib.load(model_path)
        stats = joblib.load(stats_path)
        self.use_log1p_robust = bool(stats.get("use_log1p_robust", False))
        self.scaler = joblib.load(scaler_path) if (self.use_log1p_robust and scaler_path.exists()) else None
        self.medians = stats.get("medians", stats.get("means"))
        self.iqrs = stats.get("iqrs", stats.get("stds"))
        self.score_low = float(stats.get("score_low", -0.80))
        self.score_high = float(stats.get("score_high", -0.30))
        self.threshold = anomaly_threshold

    def _to_matrix(self, flow_features: Union[Dict[str, float], np.ndarray, List[float]]) -> np.ndarray:
        if isinstance(flow_features, dict):
            vector = np.array([float(flow_features.get(f, 0.0)) for f in FLOW_FEATURES], dtype=np.float32)
            X = vector.reshape(1, -1)
        elif isinstance(flow_features, list):
            arr = np.array(flow_features, dtype=np.float32)
            X = arr.reshape(1, -1) if arr.ndim == 1 else arr
        else:
            arr = flow_features.astype(np.float32)
            X = arr.reshape(1, -1) if arr.ndim == 1 else arr
        return np.nan_to_num(X, nan=0.0, posinf=1e12, neginf=-1e12)

    def evaluate_batch(self, X: np.ndarray) -> List[Agent2Result]:
        """
        Vectorized batch anomaly scoring and top-3 robust deviation extraction over an (N, 78) matrix.
        """
        if len(X) == 0:
            return []

        t0 = time.perf_counter()
        X_raw = np.nan_to_num(X.astype(np.float32, copy=False), nan=0.0, posinf=1e12, neginf=-1e12)

        if self.use_log1p_robust and self.scaler is not None:
            X_log = _signed_log1p(X_raw).astype(np.float32)
            X_model = np.clip(self.scaler.transform(X_log), -20.0, 20.0).astype(np.float32)
            z_matrix = np.abs((X_log - self.medians) / self.iqrs)
        else:
            X_model = X_raw
            z_matrix = np.abs((X_raw - self.medians) / self.iqrs)

        raw_scores = self.iso_forest.score_samples(X_model)
        span = max(self.score_high - self.score_low, 1e-6)
        norm_scores = np.clip(1.0 - (raw_scores - self.score_low) / span, 0.0, 1.0)

        # Argpartition is O(F) vs O(F log F) argsort; sort only the top 3 indices per row
        top3_part = np.argpartition(z_matrix, -3, axis=1)[:, -3:]
        total_ms = (time.perf_counter() - t0) * 1000.0
        per_flow_ms = round(max(total_ms / len(X_raw), 0.01), 3)

        thresh = float(AGENT_CONFIG.get("anomaly_threshold", self.threshold))
        results: List[Agent2Result] = []
        for i in range(len(X_raw)):
            idx_subset = top3_part[i]
            row_z = z_matrix[i]
            ordered_idx = idx_subset[np.argsort(row_z[idx_subset])[::-1]]

            top_features = [
                FeatureContribution(
                    feature_name=FLOW_FEATURES[idx],
                    value=round(float(X_raw[i, idx]), 3),
                    deviation_score=round(float(row_z[idx]), 2),
                )
                for idx in ordered_idx
            ]
            score_val = float(norm_scores[i])
            results.append(
                Agent2Result(
                    anomaly_score=round(score_val, 4),
                    is_anomaly=bool(score_val >= thresh),
                    top_features=top_features,
                    latency_ms=per_flow_ms,
                )
            )
        return results

    def evaluate_flow(self, flow_features: Union[Dict[str, float], np.ndarray, List[float]]) -> Agent2Result:
        """
        Calculates normalized anomaly score and the top 3 features deviating from normal baseline.
        """
        t0 = time.perf_counter()
        X = self._to_matrix(flow_features)
        res = self.evaluate_batch(X)[0]
        res.latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        return res
