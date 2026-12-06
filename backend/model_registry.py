"""Released demo checkpoints, shared by startup and cache preparation.

The vendored config is the authority; a training-code override never selects
unreleased local weights for the demo.
"""
import re
from pathlib import Path

import yaml

CONFIG = Path(__file__).resolve().parent / "vendor" / "configs" / "config.yaml"


def model_specs():
    with CONFIG.open(encoding="utf-8") as stream:
        cfg = yaml.safe_load(stream)
    specs = {}
    for name in ("roberta-tagalog", "mbert", "xlmr"):
        revision = cfg["hub"]["revisions"][name]
        if not re.fullmatch(r"[0-9a-f]{40}", revision):
            raise ValueError(f"{name}: a full released commit hash is required")
        specs[name] = {"repo_id": f"{cfg['hub']['user']}/{cfg['hub']['repo_names'][name]}",
                       "revision": revision}
    return specs


def validate_labels(model):
    labels = {int(k): str(v).lower().replace(" ", "_")
              for k, v in (model.config.id2label or {}).items()}
    if labels != {0: "not_credible", 1: "credible"}:
        raise ValueError(f"Released demo requires 0=not_credible, 1=credible; received {labels}")


def load_released(name, device):
    from transformers import AutoModelForSequenceClassification, AutoTokenizer
    spec = model_specs()[name]
    tok = AutoTokenizer.from_pretrained(spec["repo_id"], revision=spec["revision"])
    if not tok.is_fast:
        raise ValueError(f"{name}: a fast tokenizer is required for word offsets")
    model = AutoModelForSequenceClassification.from_pretrained(
        spec["repo_id"], revision=spec["revision"], use_safetensors=True).eval()
    validate_labels(model)
    return tok, model.to(device), spec["repo_id"]
