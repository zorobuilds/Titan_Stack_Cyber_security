"""
Agent 6: Zero-Day Autoencoder & Concept Drift Agent (A6)
Detects correlated multi-feature zero-day anomalies via benign Autoencoder reconstruction MSE
and monitors causal Population Stability Index (PSI) concept drift.
"""
import time
from pathlib import Path
from typing import Dict, Any, List, Optional
import joblib
import numpy as np
import torch

from backend.app.config import SAVED_MODELS_DIR, FLOW_FEATURES, AGENT_CONFIG
from backend.app.engine.train_autoencoder import TabularAutoencoder, PSI_TRACKED_INDICES
from backend.app.engine.trainer import signed_log1p
from backend.app.models.schemas import Agent6Result


class ZeroDayDriftAgent:
    """
    Agent 6 (A6):
    - Runs benign-trained Autoencoder (ONNX Runtime if exported, else PyTorch inference_mode,
      else RobustScaler L2 fallback) to catch multi-feature zero-days.
    - Tracks incremental causal Population Stability Index (PSI) across flows 0..i.
    """
    def __init__(
        self,
        pt_path: Path = SAVED_MODELS_DIR / "autoencoder.pt",
        onnx_path: Path = SAVED_MODELS_DIR / "autoencoder.onnx",
        meta_path: Path = SAVED_MODELS_DIR / "autoencoder_meta.joblib",
        scaler_path: Path = SAVED_MODELS_DIR / "robust_scaler.joblib",
    ):
        self.scaler = joblib.load(scaler_path) if scaler_path.exists() else None
        self.meta: Dict[str, Any] = joblib.load(meta_path) if meta_path.exists() else {}
        self.mse_p50 = float(self.meta.get("mse_p50", 0.1))
        self.mse_p99 = float(self.meta.get("mse_p99", 5.0))
        self.tracked_indices: List[int] = list(self.meta.get("psi_tracked_indices", PSI_TRACKED_INDICES))
        self.bin_edges: Optional[np.ndarray] = self.meta.get("psi_bin_edges")
        self.expected_ratios: Optional[np.ndarray] = self.meta.get("psi_expected_ratios")

        self.ort_session = None
        self.pt_model: Optional[TabularAutoencoder] = None
        self.backend_name = "robust_l2_fallback"

        if onnx_path.exists():
            try:
                import onnxruntime as ort
                self.ort_session = ort.InferenceSession(str(onnx_path), providers=["CPUExecutionProvider"])
                self.backend_name = "onnxruntime"
            except Exception:
                self.ort_session = None

        if self.ort_session is None and pt_path.exists():
            model = TabularAutoencoder(input_dim=len(FLOW_FEATURES))
            state = torch.load(pt_path, map_location="cpu", weights_only=True)
            model.load_state_dict(state)
            model.eval()
            self.pt_model = model
            self.backend_name = "pytorch_cpu"

    def _preprocess(self, X: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        X_clean = np.nan_to_num(X.astype(np.float32, copy=False), nan=0.0, posinf=1e12, neginf=-1e12)
        X_log = signed_log1p(X_clean).astype(np.float32)
        if self.scaler is not None:
            X_scaled = np.clip(self.scaler.transform(X_log), -20.0, 20.0).astype(np.float32)
        else:
            X_scaled = np.clip(X_log, -20.0, 20.0).astype(np.float32)
        return X_log, X_scaled

    def _reconstruct_mse(self, X_scaled: np.ndarray) -> np.ndarray:
        if self.ort_session is not None:
            recon = self.ort_session.run(["reconstruction"], {"features": X_scaled})[0]
            return np.mean((recon - X_scaled) ** 2, axis=1)
        if self.pt_model is not None:
            with torch.inference_mode():
                tensor_x = torch.from_numpy(X_scaled)
                recon = self.pt_model(tensor_x).numpy()
            return np.mean((recon - X_scaled) ** 2, axis=1)
        # Fallback if model weights haven't been trained yet
        return np.mean(X_scaled ** 2, axis=1)

    def _compute_causal_psi_series(self, X_log: np.ndarray) -> np.ndarray:
        """
        Compute strictly causal running PSI for each flow i using only flows 0..i.
        Complexity: O(N * K * B) where K=9 tracked features and B=10 bins.
        """
        n = len(X_log)
        psi_out = np.zeros(n, dtype=np.float32)
        if self.bin_edges is None or self.expected_ratios is None or n == 0:
            return psi_out

        n_tracked, n_bins = self.expected_ratios.shape
        cum_counts = np.zeros((n_tracked, n_bins), dtype=np.float64)
        expected = np.clip(self.expected_ratios.astype(np.float64), 1e-4, 1.0)

        for i in range(n):
            row = X_log[i]
            for k, feat_idx in enumerate(self.tracked_indices):
                b = int(np.searchsorted(self.bin_edges[k][1:-1], row[feat_idx], side="right"))
                cum_counts[k, b] += 1.0

            if i + 1 >= 20:
                actual = np.clip(cum_counts / float(i + 1), 1e-4, 1.0)
                psi_per_feat = np.sum((actual - expected) * np.log(actual / expected), axis=1)
                psi_out[i] = float(np.mean(psi_per_feat))

        return psi_out

    def evaluate_batch(self, X: np.ndarray) -> List[Agent6Result]:
        """
        Vectorized reconstruction MSE + strictly causal incremental PSI drift.
        When sustained PSI concept drift is detected on a new network (>= 100 flows),
        adaptively relaxes the upper MSE calibration bound using causal non-extreme history
        so normal baseline shifts do not flood downstream fusion with false positives.
        """
        if len(X) == 0:
            return []

        t0 = time.perf_counter()
        X_log, X_scaled = self._preprocess(X)
        mse_vals = self._reconstruct_mse(X_scaled)
        psi_vals = self._compute_causal_psi_series(X_log)

        ae_thresh = float(AGENT_CONFIG.get("autoencoder_threshold", 0.70))
        psi_thresh = float(AGENT_CONFIG.get("psi_drift_threshold", 0.25))

        eff_p50 = self.mse_p50
        eff_p99 = self.mse_p99
        norm_scores = np.empty(len(X), dtype=np.float32)

        for i in range(len(X)):
            # Re-calibrate causally every 100 flows if sustained PSI drift is active
            if i >= 100 and (i % 100 == 0) and psi_vals[i] >= psi_thresh:
                hist = mse_vals[:i]
                med_h = float(np.median(hist))
                # Exclude extreme outlier tail (> 4x median) when estimating new normal ceiling
                baseline_hist = hist[hist <= max(med_h * 4.0, self.mse_p99)]
                if len(baseline_hist) >= 50:
                    eff_p50 = max(self.mse_p50, float(np.percentile(baseline_hist, 50.0)))
                    eff_p99 = max(self.mse_p99, float(np.percentile(baseline_hist, 98.5)))

            span = max(eff_p99 - eff_p50, 1e-6)
            norm_scores[i] = float(np.clip((mse_vals[i] - eff_p50) / span, 0.0, 1.0))

        total_ms = (time.perf_counter() - t0) * 1000.0
        per_flow_ms = round(max(total_ms / len(X), 0.01), 3)

        results: List[Agent6Result] = []
        for i in range(len(X)):
            rec_score = float(norm_scores[i])
            psi = float(psi_vals[i])
            results.append(
                Agent6Result(
                    reconstruction_error=round(float(mse_vals[i]), 4),
                    reconstruction_score=round(rec_score, 4),
                    is_zero_day_candidate=bool(rec_score >= ae_thresh),
                    drift_psi=round(psi, 4),
                    drift_detected=bool(psi >= psi_thresh),
                    latency_ms=per_flow_ms,
                )
            )
        return results
