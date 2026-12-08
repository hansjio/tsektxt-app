"""Keep backend/vendor/ identical to the training repo (tsektxt-model-training).

    python scripts\\sync_vendor.py           # copy the files below from the training repo into backend\\vendor
    python scripts\\sync_vendor.py --check   # exit 1 if any vendored copy differs from the training repo (drift test)

The training repo is ..\\tsektxt-model-training next to this app, or TSEKTXT_TRAINING_DIR, or --training PATH.
results/calibration.json is optional: copied when it exists (after notebooks/colab_extra.ipynb); until then the app shows
raw percentages. Standard library only, so any Python works.
"""
import argparse, os, shutil, sys
from pathlib import Path

APP = Path(__file__).resolve().parents[1]
VENDOR = APP / "backend" / "vendor"
FILES = [
    "src/interpret.py",
    "src/interpret_phrases.py",
    "src/text_cleaner.py",
    "src/entity_mentions.py",
    "src/calibrate.py",
    "src/eval_metrics.py",
    "configs/config.yaml",
]
OPTIONAL = [("results/revision_v2_2026-12-07/calibration.json", "results/calibration.json"), "results/calibration.json"]


def _same(a, b):
    """Byte-equal after normalising line endings (git on Windows may check files out with CRLF)."""
    def norm(p):
        return p.read_bytes().replace(b"\r\n", b"\n")
    return b.exists() and norm(a) == norm(b)


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true", help="only compare; exit 1 on drift")
    ap.add_argument("--training", default=os.environ.get("TSEKTXT_TRAINING_DIR", str(APP.parent / "tsektxt-model-training")))
    a = ap.parse_args(argv)
    src = Path(a.training).resolve()
    if not (src / FILES[0]).exists():
        sys.exit(f"Training repo not found at {src} (use --training PATH or TSEKTXT_TRAINING_DIR).")
    drift = []
    seen_dests = set()
    pairs = [(r, r) for r in FILES]
    for item in OPTIONAL:
        s_rel, d_rel = item if isinstance(item, tuple) else (item, item)
        if d_rel in seen_dests:
            continue
        if (src / s_rel).exists():
            pairs.append((s_rel, d_rel))
            seen_dests.add(d_rel)
    if "results/calibration.json" not in seen_dests:
        pairs.append(("results/calibration.json", "results/calibration.json"))
    for s_rel, d_rel in pairs:
        s, d = src / s_rel, VENDOR / d_rel
        if not s.exists():
            if d_rel == "results/calibration.json":
                if d.exists():
                    drift.append(f"{d_rel}: in vendor but not in the training repo")
                else:
                    print(f"skip  {d_rel} (not in the training repo yet)")
                continue
            sys.exit(f"Missing in training repo: {s}")
        same = _same(s, d)
        if same:
            print(f"ok    {d_rel}")
        elif a.check:
            drift.append(f"{d_rel}: differs from {s}")
        else:
            d.parent.mkdir(parents=True, exist_ok=True); shutil.copy2(s, d); print(f"copy  {d_rel}")
    if drift:
        print("DRIFT: backend/vendor is out of date. Run  python scripts\\sync_vendor.py  and commit.", file=sys.stderr)
        for x in drift:
            print("  " + x, file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
