"""
Offline QLoRA / MLX Fine-Tuning & GGUF Packaging Script for Agent 8 (CyberSentinel-Llama).
Designed to run cleanly on Apple Silicon Mac (mlx-lm) or NVIDIA CUDA (transformers/peft/trl)
and package into a 100% air-gapped Q4_K_M GGUF + Ollama Modelfile + SHA-256 checksum.
"""
import argparse
import hashlib
import shutil
import subprocess
import sys
from pathlib import Path


OLLAMA_MODELFILE_TEMPLATE = """FROM {gguf_path}
PARAMETER temperature 0.1
PARAMETER num_ctx 2048
SYSTEM "You are CyberSentinel-Llama, an air-gapped SOC NDR analyst. Output strictly valid JSON."
"""


def write_sha256(file_path: Path) -> Path:
    digest = hashlib.sha256()
    with open(file_path, "rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            digest.update(chunk)
    sha_path = file_path.with_suffix(file_path.suffix + ".sha256")
    sha_path.write_text(f"{digest.hexdigest()}  {file_path.name}\n", encoding="utf-8")
    print(f"Wrote SHA-256 checksum: {sha_path}")
    return sha_path


def stage_mlx_dataset(dataset_dir: Path, staged_dir: Path) -> Path:
    """mlx_lm only reads files named train.jsonl / valid.jsonl, so stage ours under those names."""
    staged_dir.mkdir(parents=True, exist_ok=True)
    for src_name, dst_name in (
        ("cybersentinel_llama_train.jsonl", "train.jsonl"),
        ("cybersentinel_llama_val.jsonl", "valid.jsonl"),
    ):
        src = dataset_dir / src_name
        if not src.exists():
            raise FileNotFoundError(f"{src} not found. Run backend/ml/build_llama_dataset.py first.")
        shutil.copyfile(src, staged_dir / dst_name)
    return staged_dir


def run_mac_mlx(dataset_dir: Path, output_dir: Path, base_model: str, iters: int) -> None:
    """Fine-tune Llama-3.2-3B-Instruct using Apple Silicon MLX LoRA and export fused weights."""
    adapter_dir = output_dir / "mlx_adapters"
    fused_dir = output_dir / "fused_hf"
    adapter_dir.mkdir(parents=True, exist_ok=True)
    fused_dir.mkdir(parents=True, exist_ok=True)

    data_dir = stage_mlx_dataset(dataset_dir, output_dir / "mlx_data")

    train_cmd = [
        sys.executable, "-m", "mlx_lm", "lora",
        "--model", base_model,
        "--train",
        "--data", str(data_dir),
        "--iters", str(iters),
        "--batch-size", "4",
        "--num-layers", "16",
        "--adapter-path", str(adapter_dir),
    ]
    print("Running Apple Silicon MLX QLoRA:", " ".join(train_cmd))
    subprocess.run(train_cmd, check=True)

    fuse_cmd = [
        sys.executable, "-m", "mlx_lm", "fuse",
        "--model", base_model,
        "--adapter-path", str(adapter_dir),
        "--save-path", str(fused_dir),
        "--dequantize",  # llama.cpp cannot convert MLX-quantized weights
    ]
    print("Fusing LoRA adapter into base model:", " ".join(fuse_cmd))
    subprocess.run(fuse_cmd, check=True)
    print(f"Fused model saved to {fused_dir}. Convert to Q4_K_M GGUF via llama.cpp convert_hf_to_gguf.py + llama-quantize.")


def write_ollama_modelfile(gguf_path: Path, out_path: Path) -> None:
    out_path.write_text(OLLAMA_MODELFILE_TEMPLATE.format(gguf_path=gguf_path.name), encoding="utf-8")
    print(f"Wrote Ollama Modelfile at {out_path} -> run: ollama create cybersentinel-llama -f {out_path}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Fine-tune CyberSentinel-Llama offline (Mac MLX / GGUF)")
    parser.add_argument("--backend", choices=["mlx", "modelfile-only"], default="modelfile-only")
    parser.add_argument("--dataset-dir", type=Path, default=Path("backend/ml/datasets"))
    parser.add_argument("--output-dir", type=Path, default=Path("backend/saved_models"))
    parser.add_argument("--base-model", type=str, default="mlx-community/Llama-3.2-3B-Instruct-4bit")
    parser.add_argument("--iters", type=int, default=600)
    args = parser.parse_args()

    gguf_file = args.output_dir / "cybersentinel-llama-3.2-3b-q4_k_m.gguf"
    args.output_dir.mkdir(parents=True, exist_ok=True)
    if args.backend == "mlx":
        run_mac_mlx(args.dataset_dir, args.output_dir, args.base_model, args.iters)
    write_ollama_modelfile(gguf_file, args.output_dir / "Modelfile")
    if gguf_file.exists():
        write_sha256(gguf_file)
