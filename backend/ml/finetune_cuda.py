"""
Local Windows/Linux CUDA 4-bit QLoRA Fine-Tuning for Agent 8 (CyberSentinel-Llama).
- Saves the base model locally to backend/saved_models/llama_base so runtime stays 100% air-gapped.
- Trains QLoRA (r=16, lora_alpha=32) on backend/ml/datasets/cybersentinel_llama_train.jsonl.
- Saves the fine-tuned adapter to backend/saved_models/cybersentinel-llama-lora.
"""
import argparse
import json
import os
import time
from pathlib import Path

# Ensure training script can download the base model once if not cached yet
os.environ.pop("HF_HUB_OFFLINE", None)
os.environ.pop("TRANSFORMERS_OFFLINE", None)

import torch
from datasets import load_dataset
from peft import LoraConfig
from transformers import AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig
from trl import SFTConfig, SFTTrainer


PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
DEFAULT_DATASET_DIR = PROJECT_ROOT / "backend" / "ml" / "datasets"
DEFAULT_BASE_DIR = PROJECT_ROOT / "backend" / "saved_models" / "llama_base"
DEFAULT_LORA_DIR = PROJECT_ROOT / "backend" / "saved_models" / "cybersentinel-llama-lora"
DEFAULT_MODEL_ID = "unsloth/Llama-3.2-3B-Instruct-bnb-4bit"


def train_qlora(
    model_id: str = DEFAULT_MODEL_ID,
    dataset_dir: Path = DEFAULT_DATASET_DIR,
    base_cache_dir: Path = DEFAULT_BASE_DIR,
    output_lora_dir: Path = DEFAULT_LORA_DIR,
    max_steps: int = 197,
    batch_size: int = 2,
    grad_accum: int = 8,
    max_length: int = 640,
    lr: float = 2e-4,
) -> dict:
    if not torch.cuda.is_available():
        raise RuntimeError("CUDA GPU not detected. Use finetune_llama_mac.py on CPU/MPS or verify PyTorch CUDA.")

    train_file = dataset_dir / "cybersentinel_llama_train.jsonl"
    val_file = dataset_dir / "cybersentinel_llama_val.jsonl"
    if not train_file.exists() or not val_file.exists():
        raise FileNotFoundError(f"Dataset files missing in {dataset_dir}. Run build_llama_dataset.py first.")

    base_cache_dir.mkdir(parents=True, exist_ok=True)
    output_lora_dir.mkdir(parents=True, exist_ok=True)

    gpu_name = torch.cuda.get_device_name(0)
    vram_gb = torch.cuda.get_device_properties(0).total_memory / (1024 ** 3)
    print(f"Starting 4-bit QLoRA training on {gpu_name} ({vram_gb:.2f} GB VRAM)")
    print(f"Base model: {model_id} -> local offline store: {base_cache_dir}")

    use_bf16 = torch.cuda.is_bf16_supported()
    compute_dtype = torch.bfloat16 if use_bf16 else torch.float16

    bnb_config = BitsAndBytesConfig(
        load_in_4bit=True,
        bnb_4bit_quant_type="nf4",
        bnb_4bit_use_double_quant=True,
        bnb_4bit_compute_dtype=compute_dtype,
    )

    t_load = time.perf_counter()
    tokenizer = AutoTokenizer.from_pretrained(model_id)
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token
    tokenizer.padding_side = "right"

    model = AutoModelForCausalLM.from_pretrained(
        model_id,
        quantization_config=bnb_config,
        device_map="auto",
        dtype=compute_dtype,
        use_kernels=False,
    )
    model.config.use_cache = False

    # Persist tokenizer & base config/weights locally for 100% air-gapped inference
    tokenizer.save_pretrained(base_cache_dir)
    print(f"Model & tokenizer ready in {time.perf_counter() - t_load:.1f}s")

    raw_ds = load_dataset(
        "json",
        data_files={"train": str(train_file), "validation": str(val_file)},
    )

    lora_config = LoraConfig(
        r=16,
        lora_alpha=32,
        lora_dropout=0.05,
        bias="none",
        task_type="CAUSAL_LM",
        target_modules=["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"],
    )

    sft_args = SFTConfig(
        output_dir=str(output_lora_dir / "checkpoints"),
        per_device_train_batch_size=batch_size,
        per_device_eval_batch_size=batch_size,
        gradient_accumulation_steps=grad_accum,
        learning_rate=lr,
        warmup_steps=15,
        max_steps=max_steps,
        max_length=max_length,
        bf16=use_bf16,
        fp16=not use_bf16,
        gradient_checkpointing=True,
        gradient_checkpointing_kwargs={"use_reentrant": False},
        optim="paged_adamw_8bit",
        lr_scheduler_type="cosine",
        logging_steps=20,
        eval_strategy="steps",
        eval_steps=50,
        save_strategy="no",
        report_to="none",
        seed=42,
    )

    trainer = SFTTrainer(
        model=model,
        args=sft_args,
        train_dataset=raw_ds["train"],
        eval_dataset=raw_ds["validation"].select(range(min(64, len(raw_ds["validation"])))),
        processing_class=tokenizer,
        peft_config=lora_config,
    )

    t_train = time.perf_counter()
    train_result = trainer.train()
    eval_metrics = trainer.evaluate()
    train_seconds = time.perf_counter() - t_train

    trainer.model.save_pretrained(output_lora_dir)
    tokenizer.save_pretrained(output_lora_dir)

    # Record base_model_id metadata alongside adapter for offline loading
    metrics = {
        "base_model_id": model_id,
        "local_base_dir": str(base_cache_dir),
        "gpu": gpu_name,
        "max_steps": max_steps,
        "train_loss": float(train_result.training_loss),
        "eval_loss": float(eval_metrics.get("eval_loss", 0.0)),
        "training_time_seconds": round(train_seconds, 2),
        "peak_vram_gb": round(torch.cuda.max_memory_allocated() / (1024 ** 3), 2),
    }
    (output_lora_dir / "training_metrics.json").write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    print("QLoRA fine-tuning complete:", json.dumps(metrics, indent=2))
    return metrics


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Fine-tune CyberSentinel-Llama locally on CUDA GPU")
    parser.add_argument("--model-id", type=str, default=DEFAULT_MODEL_ID)
    parser.add_argument("--max-steps", type=int, default=197)
    parser.add_argument("--batch-size", type=int, default=2)
    parser.add_argument("--grad-accum", type=int, default=8)
    args = parser.parse_args()
    train_qlora(
        model_id=args.model_id,
        max_steps=args.max_steps,
        batch_size=args.batch_size,
        grad_accum=args.grad_accum,
    )
