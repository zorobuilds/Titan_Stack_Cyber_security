"""
Agent 1: Threat Detection Agent (A1)
Supervised 5-class classification on CICIDS2017 flow features.
"""
import time
import joblib
import numpy as np
from typing import Dict, Any, List, Union
from pathlib import Path

from backend.app.config import (
    SAVED_MODELS_DIR,
    FLOW_FEATURES,
    CLASSES,
    IDX_TO_CLASS,
)
from backend.app.models.schemas import Agent1Result


class ThreatDetectionAgent:
    """
    Threat Detection Agent (A1)
    Loads serialized multi-class classifier and predicts attack category + confidence.
    """
    def __init__(self, model_path: Path = SAVED_MODELS_DIR / "threat_detector.joblib"):
        if not model_path.exists():
            raise FileNotFoundError(f"Threat detector model not found at {model_path}. Run trainer first.")
        self.model = joblib.load(model_path)
        self.classes = CLASSES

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

    def predict_batch(self, X: np.ndarray) -> List[Agent1Result]:
        """
        Vectorized batch inference over an (N, 78) feature matrix.
        """
        if len(X) == 0:
            return []

        t0 = time.perf_counter()
        X_clean = np.nan_to_num(X.astype(np.float32, copy=False), nan=0.0, posinf=1e12, neginf=-1e12)
        probs_batch = self.model.predict_proba(X_clean)
        pred_indices = np.argmax(probs_batch, axis=1)
        total_ms = (time.perf_counter() - t0) * 1000.0
        per_flow_ms = round(max(total_ms / len(X_clean), 0.01), 3)

        results: List[Agent1Result] = []
        for i in range(len(X_clean)):
            probs = probs_batch[i]
            pred_idx = int(pred_indices[i])
            results.append(
                Agent1Result(
                    predicted_class=IDX_TO_CLASS[pred_idx],
                    confidence=round(float(probs[pred_idx]), 4),
                    probabilities={cls_name: float(probs[j]) for j, cls_name in enumerate(self.classes)},
                    latency_ms=per_flow_ms,
                )
            )
        return results

    def predict_flow(self, flow_features: Union[Dict[str, float], np.ndarray, List[float]]) -> Agent1Result:
        """
        Evaluate a single flow record and return predicted class, confidence, probabilities, and latency.
        """
        t0 = time.perf_counter()
        X = self._to_matrix(flow_features)
        res = self.predict_batch(X)[0]
        res.latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        return res
