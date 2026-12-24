"""
Agent 6 Training Pipeline: Benign-Only Tabular Autoencoder + PSI Drift Reference.
Supports CUDA (Windows/Linux), Apple Silicon MPS (Mac), and CPU.
"""
import time
from pathlib import Path
from typing import Dict, Any, Tuple
import joblib
import numpy as np
import torch
import torch.nn as nn
from torch.utils.data import DataLoader, TensorDataset

from backend.app.config import (
    TRAIN_PARQUET_PATH,
    EVAL_PARQUET_PATH,
    SAVED_MODELS_DIR,
    FLOW_FEATURES,
    CLASS_TO_IDX,
)
from backend.app.engine.trainer import load_and_preprocess, signed_log1p


# Features monitored for Population Stability Index (PSI) concept drift
PSI_TRACKED_INDICES = [
    0,   # Destination Port
    1,   # Flow Duration
    2,   # Total Fwd Packets
    14,  # Flow Bytes/s
    15,  # Flow Packets/s
    40,  # Packet Length Mean
    44,  # SYN Flag Count
    52,  # Average Packet Size
    66,  # Init_Win_bytes_forward
]


class TabularAutoencoder(nn.Module):
    """Symmetric bottleneck autoencoder for 78-feature CIC-IDS benign flow reconstruction."""
    def __init__(self, input_dim: int = len(FLOW_FEATURES)):
        super().__init__()
        self.encoder = nn.Sequential(
            nn.Linear(input_dim, 48),
            nn.LayerNorm(48),
            nn.SiLU(),
            nn.Linear(48, 24),
            nn.LayerNorm(24),
            nn.SiLU(),
            nn.Linear(24, 12),
        )
        self.decoder = nn.Sequential(
            nn.Linear(12, 24),
            nn.LayerNorm(24),
            nn.SiLU(),
            nn.Linear(24, 48),
            nn.LayerNorm(48),
            nn.SiLU(),
            nn.Linear(48, input_dim),
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return self.decoder(self.encoder(x))


def select_device() -> torch.device:
    if torch.cuda.is_available():
        return torch.device("cuda")
    if getattr(torch.backends, "mps", None) is not None and torch.backends.mps.is_available():
        return torch.device("mps")
    return torch.device("cpu")


def _compute_psi_reference(X_benign_log: np.ndarray, n_bins: int = 10) -> Tuple[np.ndarray, np.ndarray]:
    """Compute quantile bin edges and expected bin ratios for tracked features."""
    n_tracked = len(PSI_TRACKED_INDICES)
    bin_edges = np.zeros((n_tracked, n_bins + 1), dtype=np.float32)
    expected_ratios = np.zeros((n_tracked, n_bins), dtype=np.float32)

    quantiles = np.linspace(0.0, 1.0, n_bins + 1)
    for k, feat_idx in enumerate(PSI_TRACKED_INDICES):
        col = X_benign_log[:, feat_idx]
        edges = np.quantile(col, quantiles).astype(np.float32)
        # Ensure strictly increasing edges even for sparse/zero-heavy features
        for b in range(1, len(edges)):
            if edges[b] <= edges[b - 1]:
                edges[b] = edges[b - 1] + 1e-4
        edges[0] = -1e9
        edges[-1] = 1e9
        counts, _ = np.histogram(col, bins=edges)
        ratios = np.clip(counts / max(len(col), 1), 1e-4, 1.0)
        ratios = ratios / ratios.sum()
        bin_edges[k] = edges
        expected_ratios[k] = ratios.astype(np.float32)

    return bin_edges, expected_ratios


def train_autoencoder(epochs: int = 12, batch_size: int = 1024, lr: float = 2e-3) -> Dict[str, Any]:
    """
    Train Agent 6 TabularAutoencoder strictly on BENIGN flows using the shared RobustScaler.
    """
    scaler_path = SAVED_MODELS_DIR / "robust_scaler.joblib"
    if not scaler_path.exists():
        raise FileNotFoundError("robust_scaler.joblib not found. Run trainer.py first.")

    robust_scaler = joblib.load(scaler_path)
    device = select_device()
    print(f"Training Agent 6 Autoencoder on device: {device}")

    X_train, y_train, _ = load_and_preprocess(TRAIN_PARQUET_PATH)
    X_benign = X_train[y_train == CLASS_TO_IDX["BENIGN"]]
    X_benign_log = signed_log1p(X_benign).astype(np.float32)
    X_benign_scaled = np.clip(robust_scaler.transform(X_benign_log), -20.0, 20.0).astype(np.float32)

    dataset = TensorDataset(torch.from_numpy(X_benign_scaled))
    loader = DataLoader(dataset, batch_size=batch_size, shuffle=True, drop_last=False)

    torch.manual_seed(42)
    model = TabularAutoencoder(input_dim=len(FLOW_FEATURES)).to(device)
    optimizer = torch.optim.AdamW(model.parameters(), lr=lr, weight_decay=1e-4)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=epochs)
    criterion = nn.SmoothL1Loss(beta=1.0)

    t0 = time.perf_counter()
    final_loss = 0.0
    model.train()
    for epoch in range(1, epochs + 1):
        epoch_loss = 0.0
        n_batches = 0
        for (batch_x,) in loader:
            batch_x = batch_x.to(device)
            optimizer.zero_grad(set_to_none=True)
            recon = model(batch_x)
            loss = criterion(recon, batch_x)
            loss.backward()
            optimizer.step()
            epoch_loss += float(loss.item())
            n_batches += 1
        scheduler.step()
        final_loss = epoch_loss / max(n_batches, 1)
        if epoch in (1, epochs // 2, epochs):
            print(f"  Epoch {epoch:02d}/{epochs} - SmoothL1 Loss: {final_loss:.5f}")

    train_time = time.perf_counter() - t0

    # Calibrate MSE percentiles on held-out eval benign flows vs attack flows
    model.eval()
    X_eval, y_eval, _ = load_and_preprocess(EVAL_PARQUET_PATH)
    X_eval_log = signed_log1p(X_eval).astype(np.float32)
    X_eval_scaled = np.clip(robust_scaler.transform(X_eval_log), -20.0, 20.0).astype(np.float32)

    mse_list = []
    with torch.inference_mode():
        for start in range(0, len(X_eval_scaled), 4096):
            chunk = torch.from_numpy(X_eval_scaled[start : start + 4096]).to(device)
            recon = model(chunk)
            mse = torch.mean((recon - chunk) ** 2, dim=1).cpu().numpy()
            mse_list.append(mse)
    eval_mse = np.concatenate(mse_list, axis=0)

    benign_eval_mse = eval_mse[y_eval == CLASS_TO_IDX["BENIGN"]]
    attack_eval_mse = eval_mse[y_eval != CLASS_TO_IDX["BENIGN"]]
    mse_p50 = float(np.percentile(benign_eval_mse, 50))
    mse_p99 = float(np.percentile(benign_eval_mse, 99.5))
    if mse_p99 <= mse_p50:
        mse_p99 = mse_p50 + 1.0

    print(
        f"Eval Benign MSE p50={mse_p50:.4f}, p99.5={mse_p99:.4f} | "
        f"Eval Attack MSE median={float(np.median(attack_eval_mse)):.4f}"
    )

    # Save PyTorch weights (portable CPU/CUDA/MPS)
    model_cpu = model.to("cpu")
    pt_path = SAVED_MODELS_DIR / "autoencoder.pt"
    torch.save(model_cpu.state_dict(), pt_path)

    # Export ONNX if onnx package is available
    onnx_exported = False
    onnx_path = SAVED_MODELS_DIR / "autoencoder.onnx"
    try:
        import onnx  # noqa: F401
        dummy = torch.zeros((1, len(FLOW_FEATURES)), dtype=torch.float32)
        torch.onnx.export(
            model_cpu,
            dummy,
            str(onnx_path),
            input_names=["features"],
            output_names=["reconstruction"],
            dynamic_axes={"features": {0: "batch"}, "reconstruction": {0: "batch"}},
            opset_version=17,
        )
        onnx_exported = True
        print(f"Exported ONNX autoencoder to {onnx_path}")
    except ImportError:
        print("Optional 'onnx' package not installed; saved PyTorch checkpoint autoencoder.pt.")

    bin_edges, expected_ratios = _compute_psi_reference(X_benign_log)
    meta = {
        "input_dim": len(FLOW_FEATURES),
        "mse_p50": mse_p50,
        "mse_p99": mse_p99,
        "benign_eval_mse_mean": float(np.mean(benign_eval_mse)),
        "attack_eval_mse_median": float(np.median(attack_eval_mse)),
        "psi_tracked_indices": PSI_TRACKED_INDICES,
        "psi_bin_edges": bin_edges,
        "psi_expected_ratios": expected_ratios,
        "training_time_seconds": round(train_time, 2),
        "final_loss": round(final_loss, 6),
        "onnx_exported": onnx_exported,
    }
    joblib.dump(meta, SAVED_MODELS_DIR / "autoencoder_meta.joblib")
    print(f"Saved Agent 6 autoencoder + PSI reference in {train_time:.2f}s!")
    return meta


if __name__ == "__main__":
    train_autoencoder()
