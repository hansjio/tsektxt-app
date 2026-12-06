"""Local demo server for the three TsekTxt models. No mock mode, no LLM verdicts.

Run from tsektxt-app\\backend:   python -m uvicorn server:app --port 8000   (or double-click start.bat in the app folder)

Self-contained: explain() comes from vendor/src/interpret.py, a verbatim copy of tsektxt-model-training/src/interpret.py
(Integrated Gradients via Captum only), so predictions and highlights are exactly what the thesis scripts produce.
vendor/ mirrors the training repo layout (src/, configs/config.yaml, results/calibration.json); refresh or check it with
scripts/sync_vendor.py. Set TSEKTXT_TRAINING_DIR to use a training repo folder instead of the vendored copy.
Models come from hansjio/tsektxt-* on Hugging Face (or models/<name>/ in the training repo, if present).
Labels are read from model.config.id2label (1 = credible, 0 = not credible).
Probabilities are temperature-scaled with results/calibration.json (src/calibrate.py, fitted on the internal validation
split) when that file exists; the raw softmax values are returned too. Temperature scaling never changes the label.
Without the file the raw softmax values are shown and the response says so ("calibrated": false).
"""
import os
import re
import sys
import threading
from contextlib import asynccontextmanager
from pathlib import Path

HERE = Path(__file__).resolve().parent
_override = os.environ.get("TSEKTXT_TRAINING_DIR")
TRAINING = Path(_override).resolve() if _override else HERE / "vendor"
if not (TRAINING / "src" / "interpret.py").exists():
    raise SystemExit(f"Cannot find {TRAINING / 'src' / 'interpret.py'}. "
                     + ("TSEKTXT_TRAINING_DIR must point to the training repo folder." if _override
                        else "The app download is incomplete: backend\\vendor is missing. Download the app again."))
sys.path.insert(0, str(TRAINING / "src"))
print(f"Using IG/calibration code from {TRAINING}", file=sys.stderr)

import interpret  # noqa: E402  (vendor/src/interpret.py = tsektxt-model-training/src/interpret.py)
from calibrate import calibrate_p_credible, load_temperature  # noqa: E402  (vendor/src/calibrate.py)
from fastapi import FastAPI, HTTPException  # noqa: E402
from fastapi.middleware.cors import CORSMiddleware  # noqa: E402
from pydantic import BaseModel, Field  # noqa: E402
from model_registry import load_released, model_specs  # noqa: E402

DISPLAY = {"roberta-tagalog": "RoBERTa-Tagalog", "mbert": "mBERT", "xlmr": "XLM-RoBERTa"}
MODELS: dict = {}
LOCK = threading.Lock()  # one analysis at a time keeps CPU/RAM predictable


@asynccontextmanager
async def lifespan(_: FastAPI):
    # Keep the laptop responsive; explicit CPU also avoids incidental GPU contention.
    interpret.DEV = "cpu"
    interpret.torch.set_num_threads(int(os.environ.get("TSEKTXT_CPU_THREADS", "2")))
    for name in interpret.NAMES:
        MODELS[name] = load_released(name, interpret.DEV)
    if not load_temperature(interpret.NAMES[0])[1]:
        print("Note: no results/calibration.json yet, so the page shows raw (uncalibrated) percentages.", file=sys.stderr)
    print("All models loaded. Demo ready.", file=sys.stderr)
    try:
        yield
    finally:
        MODELS.clear()


app = FastAPI(title="TsekTxt local demo", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origin_regex=r"http://(localhost|127\.0\.0\.1):\d+",
                   allow_methods=["*"], allow_headers=["*"])


class Req(BaseModel):
    text: str = Field(min_length=1, max_length=5000)
    n_steps: int = Field(default=interpret.DEFAULT_STEPS, ge=10, le=interpret.MAX_STEPS)  # starting steps; explain() doubles until error <= 5%


def aligned_words(text: str, words: list[dict]) -> list[dict]:
    """Every whitespace word of the post, in order, with its IG score (None if cut off by max_length)."""
    out, p = [], 0
    for m in re.finditer(r"\S+", text):
        w = {"word": m.group(), "start": m.start(), "end": m.end(), "attr": None}
        if p < len(words) and words[p]["word"] == m.group():
            w["attr"] = words[p]["attr"]; p += 1
        out.append(w)
    return out


@app.get("/api/health")
def health():
    ready = set(MODELS) == set(model_specs())
    return {"ok": ready, "models_loaded": list(MODELS), "max_length": interpret.MAXLEN, "device": interpret.DEV,
            "code_from": "TSEKTXT_TRAINING_DIR" if _override else "vendor",
            "model_revisions": {name: spec["revision"] for name, spec in model_specs().items()},
            "calibrated": all(load_temperature(name)[1] for name in interpret.NAMES)}


@app.post("/api/analyze")
def analyze(req: Req):
    text = req.text.strip()
    if not text:
        raise HTTPException(400, "Empty text")
    if set(MODELS) != set(model_specs()):
        raise HTTPException(503, "Models are not ready. Check the backend terminal.")
    results = []
    if not LOCK.acquire(blocking=False):
        raise HTTPException(503, "Another analysis is running. Wait for it to finish and retry.")
    try:
        for name, (tok, model, path) in MODELS.items():
            r = interpret.explain(tok, model, text, n_steps=req.n_steps)  # IG attributions are not affected by T
            T, calibrated = load_temperature(name)
            p_cr = calibrate_p_credible(r["prob_credible"], T) if calibrated else r["prob_credible"]
            results.append({
                "key": name,
                "name": DISPLAY.get(name, name),
                "source": path,
                "revision": model_specs()[name]["revision"],
                "label": "not_credible" if r["prob_not_credible"] >= r["prob_credible"] else "credible",
                "prob_credible": p_cr,
                "prob_not_credible": 1 - p_cr,
                "prob_credible_raw": r["prob_credible"],
                "prob_not_credible_raw": r["prob_not_credible"],
                "calibrated": calibrated,
                "temperature": T,
                # Counting covered words misses truncation inside the final word.
                "truncated": len(tok(text, truncation=False)["input_ids"]) > interpret.MAXLEN,
                "words": aligned_words(text, r["words"]),
                "completeness_rel_error": r["completeness"]["rel_error"],
                "ig_steps": r["completeness"]["n_steps"],
                "id2label": {str(k): v for k, v in (model.config.id2label or {}).items()},
            })
    finally:
        LOCK.release()
    return {"text": text, "max_length": interpret.MAXLEN, "n_steps": req.n_steps, "notes": interpret.NOTES, "models": results}
