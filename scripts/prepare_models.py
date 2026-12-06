"""Download (or verify cached) released checkpoints without loading model weights."""
import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
from model_registry import model_specs


def main():
    from huggingface_hub import snapshot_download
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--offline", action="store_true", help="verify only complete cached snapshots")
    args = parser.parse_args()
    for name, spec in model_specs().items():
        path = Path(snapshot_download(**spec, local_files_only=args.offline,
                                    allow_patterns=["*.json", "*.txt", "*.model", "*.safetensors"],
                                    max_workers=2))
        # A snapshot directory alone can exist after an interrupted download.
        required = ("config.json", "tokenizer_config.json")
        if not all((path / item).is_file() for item in required) or not any(path.glob("*.safetensors")):
            raise SystemExit(f"Incomplete checkpoint for {name}: rerun online without --offline")
        from transformers import AutoConfig, AutoTokenizer
        from model_registry import validate_labels
        from types import SimpleNamespace
        validate_labels(SimpleNamespace(config=AutoConfig.from_pretrained(path, local_files_only=True)))
        if not AutoTokenizer.from_pretrained(path, local_files_only=True).is_fast:
            raise SystemExit(f"{name}: fast tokenizer unavailable")
        print(f"OK {name} @ {spec['revision']}", flush=True)


if __name__ == "__main__":
    main()
