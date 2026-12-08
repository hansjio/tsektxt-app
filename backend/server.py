"""Local demo server for the three TsekTxt models. No mock verdicts; LLM API (if configured) only narrates Stage 1 outputs.

Run from tsektxt-app\\backend:   python -m uvicorn server:app --port 8000   (or double-click start.bat in the app folder)

Self-contained: explain_phrases(), clean_text_with_audit(), and extract_mentions() come from
vendor/src/ (mirrored from tsektxt-model-training/src/ via scripts/sync_vendor.py), so
preprocessing, predictions, and phrase attributions match the thesis scripts identically.
"""
import html
import os
import re
import sys
import threading
import unicodedata
from contextlib import asynccontextmanager
from pathlib import Path

import ftfy
import requests

HERE = Path(__file__).resolve().parent


def _load_dotenv_if_present() -> None:
    env_path = HERE.parent / ".env"
    if not env_path.exists():
        return
    try:
        for line in env_path.read_text(encoding="utf-8").splitlines():
            stripped = line.strip()
            if not stripped or stripped.startswith("#") or "=" not in stripped:
                continue
            key, val = stripped.split("=", 1)
            key = key.strip()
            val = val.strip().strip('"').strip("'")
            if key:
                os.environ.setdefault(key, val)
    except OSError:
        pass


_load_dotenv_if_present()
os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")

_override = os.environ.get("TSEKTXT_TRAINING_DIR")
TRAINING = Path(_override).resolve() if _override else HERE / "vendor"
if not (TRAINING / "src" / "interpret.py").exists():
    raise SystemExit(
        f"Cannot find {TRAINING / 'src' / 'interpret.py'}. "
        + ("TSEKTXT_TRAINING_DIR must point to the training repo folder."
           if _override else "The app download is incomplete: backend\\vendor is missing. Download the app again.")
    )
sys.path.insert(0, str(TRAINING / "src"))
print(f"Using IG/cleaner/calibration code from {TRAINING}", file=sys.stderr)

import interpret  # noqa: E402
import interpret_phrases  # noqa: E402
from calibrate import calibrate_p_credible, load_temperature  # noqa: E402
from entity_mentions import extract_mentions  # noqa: E402
from fastapi import FastAPI, HTTPException  # noqa: E402
from fastapi.middleware.cors import CORSMiddleware  # noqa: E402
from pydantic import BaseModel, Field  # noqa: E402
from text_cleaner import (  # noqa: E402
    BLOCK_HTML_TAG_RE,
    CLEANER_VERSION,
    MD_BOLD_RE,
    OBSERVED_HTML_TAG_RE,
    SOFT_HYPHEN_RE,
    TP_DONATION_EXACT_RE,
    WHITESPACE_RE,
    ZERO_WIDTH_RE,
    _clean_controls_and_pua,
    _decode_ooxml_escapes,
    clean_text_with_audit,
)

DISPLAY = {"roberta-tagalog": "RoBERTa-Tagalog", "mbert": "mBERT", "xlmr": "XLM-RoBERTa"}
MODELS: dict = {}
LOCK = threading.Lock()


@asynccontextmanager
async def lifespan(_: FastAPI):
    for name in interpret.NAMES:
        MODELS[name] = interpret.load(name)
    if not load_temperature(interpret.NAMES[0])[1]:
        print("Note: no results/calibration.json yet, so the page shows raw (uncalibrated) percentages.", file=sys.stderr)
    print("All models loaded. Demo ready.", file=sys.stderr)
    yield


app = FastAPI(title="TsekTxt local demo", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"http://(localhost|127\.0\.0\.1):\d+",
    allow_methods=["*"],
    allow_headers=["*"],
)


class Req(BaseModel):
    text: str = Field(min_length=1, max_length=15000)
    n_steps: int = Field(default=interpret.DEFAULT_STEPS, ge=10, le=interpret.MAX_STEPS)
    compute_masking: bool = Field(default=True)
    apply_cleaning: bool = Field(default=True)


class CleanPreviewReq(BaseModel):
    text: str = Field(default="", max_length=15000)


class ExplainWhyReq(BaseModel):
    raw_text: str = Field(default="", max_length=15000)
    cleaned_text: str = Field(default="", max_length=15000)
    cleaning_applied: bool = True
    clean_log: list[dict] = Field(default_factory=list)
    models: list[dict] = Field(default_factory=list)
    mentions: dict | None = None
    provider: str = Field(default="auto")
    api_key: str | None = Field(default=None)
    model_id: str | None = Field(default=None)


def build_cleaning_steps(raw_text: str) -> list[dict]:
    """Trace every deterministic preprocessing stage in exact execution order."""
    cur = str(raw_text or "")
    steps: list[dict] = []

    s1 = _decode_ooxml_escapes(cur)
    steps.append({
        "step": 1,
        "rule": "ooxml_escape",
        "title": "Decode OOXML spreadsheet escapes",
        "description": "Converts literal _x000D_ / _x000A_ / control escape tokens into normal characters.",
        "changed": s1 != cur,
        "before": cur,
        "after": s1,
    })
    cur = s1

    s2 = unicodedata.normalize("NFC", ftfy.fix_text(cur))
    steps.append({
        "step": 2,
        "rule": "encoding_nfc",
        "title": "Repair mojibake & normalize Unicode (NFC)",
        "description": "Fixes garbled UTF-8 punctuation (e.g., â€™) and canonicalizes accents.",
        "changed": s2 != cur,
        "before": cur,
        "after": s2,
    })
    cur = s2

    if OBSERVED_HTML_TAG_RE.search(cur):
        s3 = BLOCK_HTML_TAG_RE.sub(" ", cur)
        s3 = OBSERVED_HTML_TAG_RE.sub(" ", s3)
        s3 = html.unescape(s3)
    else:
        s3 = cur
    steps.append({
        "step": 3,
        "rule": "html_tags",
        "title": "Strip HTML markup & unescape entities",
        "description": "Removes <p>, <div>, <br>, and embed tags while keeping visible link words & text.",
        "changed": s3 != cur,
        "before": cur,
        "after": s3,
    })
    cur = s3

    s4 = ZERO_WIDTH_RE.sub("", cur)
    s4 = SOFT_HYPHEN_RE.sub("", s4)
    s4 = _clean_controls_and_pua(s4)
    steps.append({
        "step": 4,
        "rule": "zero_width_and_controls",
        "title": "Strip zero-width, soft-hyphen & control chars",
        "description": "Removes invisible zero-width joiners, soft hyphens, C1 controls, and private-use glyphs.",
        "changed": s4 != cur,
        "before": cur,
        "after": s4,
    })
    cur = s4

    s5 = MD_BOLD_RE.sub(r"\1", cur)
    s5 = TP_DONATION_EXACT_RE.sub(" ", s5)
    steps.append({
        "step": 5,
        "rule": "markdown_and_banners",
        "title": "Strip Markdown ** wrappers & donation banners",
        "description": "Removes paired **bold** wrappers and exact publisher solicitation templates.",
        "changed": s5 != cur,
        "before": cur,
        "after": s5,
    })
    cur = s5

    s6 = WHITESPACE_RE.sub(" ", cur).strip()
    steps.append({
        "step": 6,
        "rule": "whitespace",
        "title": "Collapse repeated whitespace & trim",
        "description": "Turns tabs, line breaks, and double spaces into single spaces for clean tokenization.",
        "changed": s6 != cur,
        "before": cur,
        "after": s6,
    })
    return steps


def _configured_llm_info(provider: str = "auto", api_key: str | None = None, model_id: str | None = None) -> tuple[str | None, str | None, str | None]:
    explicit_key = (api_key or "").strip() or None
    req_provider = (provider or "auto").lower().strip()
    if req_provider in {"gemini", "auto"}:
        g_key = explicit_key if (req_provider == "gemini" and explicit_key) else os.environ.get("GEMINI_API_KEY")
        if g_key:
            return "gemini", g_key, model_id or os.environ.get("TSEKTXT_LLM_MODEL") or "gemini-2.5-flash"
    if req_provider in {"openai", "auto"}:
        o_key = explicit_key if (req_provider == "openai" and explicit_key) else os.environ.get("OPENAI_API_KEY")
        if o_key:
            return "openai", o_key, model_id or os.environ.get("TSEKTXT_LLM_MODEL") or "gpt-4o-mini"
    if explicit_key and req_provider == "auto":
        if explicit_key.startswith("AIza"):
            return "gemini", explicit_key, model_id or "gemini-2.5-flash"
        return "openai", explicit_key, model_id or "gpt-4o-mini"
    return None, None, None


def _build_deterministic_why(req: ExplainWhyReq) -> dict:
    scored_text = req.cleaned_text or req.raw_text
    word_count = len(re.findall(r"\S+", scored_text))
    n_models = len(req.models)
    nc_models = [m for m in req.models if m.get("label") == "not_credible"]
    cr_models = [m for m in req.models if m.get("label") != "not_credible"]
    nc_votes = len(nc_models)

    def _top_driver(m_dict: dict) -> tuple[str | None, float]:
        phs = sorted(m_dict.get("phrases") or [], key=lambda p: abs(float(p.get("signed_attr", 0.0))), reverse=True)
        want_nc = m_dict.get("label") == "not_credible"
        aligned = [p for p in phs if (float(p.get("signed_attr", 0.0)) > 0) == want_nc]
        pick = aligned[0] if aligned else (phs[0] if phs else None)
        return (str(pick.get("phrase")), float(pick.get("signed_attr", 0.0))) if pick else (None, 0.0)

    if nc_votes == n_models and n_models > 0:
        verdict_summary = f"All {n_models} classifiers labeled this text Not credible."
    elif nc_votes == 0 and n_models > 0:
        verdict_summary = f"All {n_models} classifiers labeled this text Credible."
    else:
        nc_desc = ", ".join(
            f'{m.get("name")} ("{_top_driver(m)[0]}")' if _top_driver(m)[0] else str(m.get("name"))
            for m in nc_models
        )
        cr_desc = ", ".join(
            f'{m.get("name")} ("{_top_driver(m)[0]}")' if _top_driver(m)[0] else str(m.get("name"))
            for m in cr_models
        )
        verdict_summary = (
            f"The models disagreed ({nc_votes} of {n_models} said Not credible): {nc_desc} flagged Not credible, "
            f"while {cr_desc} leaned Credible — showing each AI model picked up on different wording clues."
        )

    model_notes: list[str] = []
    for m in req.models:
        name = m.get("name") or m.get("key") or "Model"
        label = "Not credible" if m.get("label") == "not_credible" else "Credible"
        pred_pct = (
            float(m.get("prob_not_credible", 0.0)) * 100
            if m.get("label") == "not_credible"
            else float(m.get("prob_credible", 0.0)) * 100
        )
        phrases = sorted(m.get("phrases") or [], key=lambda p: abs(float(p.get("signed_attr", 0.0))), reverse=True)
        top_nc = [p for p in phrases if float(p.get("signed_attr", 0.0)) > 0][:1]
        top_cr = [p for p in phrases if float(p.get("signed_attr", 0.0)) < 0][:1]
        max_abs = max((abs(float(p.get("signed_attr", 0.0))) for p in phrases), default=0.0) or 1.0
        mask = m.get("masking_faithfulness") or {}

        mask_clause = ""
        if mask and mask.get("top_span_abs_drop") is not None:
            top_drop = float(mask["top_span_abs_drop"])
            ctrl_drop = mask.get("control_span_abs_drop")
            if ctrl_drop is not None:
                ctrl_val = float(ctrl_drop)
                if top_drop > ctrl_val * 1.25 and top_drop >= 0.05:
                    verdict_tag = "confirming this phrase actively drove the verdict"
                else:
                    verdict_tag = "similar to hiding a neutral phrase, so no single phrase controlled the result alone"
                mask_clause = f" (hiding this phrase changed the score by {top_drop:.2f} vs. {ctrl_val:.2f} when hiding a neutral phrase — {verdict_tag})"
            else:
                mask_clause = f" (hiding this phrase changed the score by {top_drop:.2f})"

        primary = top_nc[0] if (m.get("label") == "not_credible" and top_nc) or not top_cr else top_cr[0] if top_cr else (top_nc[0] if top_nc else None)
        secondary = top_cr[0] if primary is (top_nc[0] if top_nc else None) and top_cr else (top_nc[0] if primary is (top_cr[0] if top_cr else None) and top_nc else None)

        if primary:
            prim_pct = round(abs(float(primary["signed_attr"])) / max_abs * 100)
            prim_dir = "Not credible" if float(primary["signed_attr"]) > 0 else "Credible"
            sentence = (
                f'{name} leaned {label} ({pred_pct:.1f}%), led by "{primary["phrase"]}" '
                f'({prim_pct}% influence toward {prim_dir}){mask_clause}'
            )
            if secondary:
                sec_pct = round(abs(float(secondary["signed_attr"])) / max_abs * 100)
                sec_dir = "Not credible" if float(secondary["signed_attr"]) > 0 else "Credible"
                sentence += f', while "{secondary["phrase"]}" ({sec_pct}%) pulled toward {sec_dir}.'
            else:
                sentence += "."
        else:
            sentence = f"{name} leaned {label} ({pred_pct:.1f}%), with no single phrase dominating its decision."
        if m.get("mainly_sensitive_to_wording_or_formatting"):
            sentence += " Notice: this model reacted mostly to small filler words or punctuation rather than the main claim."
        if m.get("truncated"):
            sentence += " Only the first 128 tokens (roughly 90–100 words) were read."
        model_notes.append(sentence)

    caveats: list[str] = []
    if not req.cleaning_applied:
        caveats.append("Cleaning was skipped, so formatting tags, escapes, or invisible characters remained visible to the tokenizers.")
    elif req.clean_log:
        caveats.append(f"Before scoring, {len(req.clean_log)} formatting normalization rule(s) cleaned markup and encoding artifacts.")
    if word_count < 100:
        caveats.append(f"At {word_count} words, this post is shorter than the 100+ word 2016–2019 news articles used for training, making probabilities weak signals.")
    low = scored_text.lower()
    if any(k in low for k in ("hindi totoo", "fact-check", "fact check", "walang katotohanan")):
        caveats.append("Fact-check and debunking wording often co-occurred with not-credible labels during training, which can pull refutations toward Not credible.")
    if any(k in low for k in ("hindi kumpirmado", "walang kumpirmasyon", "hindi opisyal", "di kumpirmado")):
        caveats.append("Short negated verification phrases may not reverse a credible lean when paired with institutional names.")

    overview = (
        f"{verdict_summary} Because these AI models were trained on 2016–2019 Philippine news articles rather than live fact-checking databases, "
        "their verdicts reflect writing-style clues from that dataset rather than whether a claim is actually true."
    )
    return {
        "mode": "deterministic_fallback",
        "provider": "local-rule-narrator",
        "model_id": "tsektxt-grounded-v1",
        "overview": overview,
        "model_reasons": model_notes,
        "caveats": caveats,
        "weights_guide": (
            "100% equals the single strongest phrase clue for that model; percentages compare relative influence share, not factual truth."
        ),
    }


def _call_external_llm(provider: str, api_key: str, model_id: str, req: ExplainWhyReq, base: dict) -> str:
    payload_summary = {
        "scored_text": (req.cleaned_text or req.raw_text)[:1200],
        "cleaning_applied": req.cleaning_applied,
        "clean_log": req.clean_log,
        "models": [
            {
                "name": m.get("name"),
                "label": m.get("label"),
                "prob_not_credible": round(float(m.get("prob_not_credible", 0.0)), 4),
                "top_phrases": [
                    {
                        "phrase": p.get("phrase"),
                        "direction": p.get("direction"),
                        "signed_attr": round(float(p.get("signed_attr", 0.0)), 3),
                    }
                    for p in sorted(m.get("phrases") or [], key=lambda x: abs(float(x.get("signed_attr", 0.0))), reverse=True)[:5]
                ],
                "masking_faithfulness": m.get("masking_faithfulness"),
            }
            for m in req.models
        ],
        "caveats": base["caveats"],
    }
    system_prompt = (
        "You are an academic explainability narrator for the TsekTxt Taglish credibility prototype. "
        "STRICT RULE: You must NEVER perform classification, fact-check the claim independently, or override the 3 fine-tuned models' verdicts. "
        "Your ONLY job is to explain in 3 concise, clear bullet points or short paragraphs WHY the 2016-2019 news-trained classifiers assigned those verdicts and what the Integrated Gradients phrase weights and masking drops mean, citing the exact phrases and numbers provided."
    )
    user_prompt = f"Explain these already-computed Stage 1 outputs for a user/panelist:\n{payload_summary}"

    if provider == "gemini":
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_id}:generateContent?key={api_key}"
        resp = requests.post(
            url,
            json={
                "system_instruction": {"parts": [{"text": system_prompt}]},
                "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
                "generationConfig": {"temperature": 0.2, "maxOutputTokens": 450},
            },
            timeout=20,
        )
        resp.raise_for_status()
        data = resp.json()
        return data["candidates"][0]["content"]["parts"][0]["text"].strip()

    base_url = os.environ.get("OPENAI_BASE_URL", "https://api.openai.com/v1").rstrip("/")
    resp = requests.post(
        f"{base_url}/chat/completions",
        headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
        json={
            "model": model_id,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            "temperature": 0.2,
            "max_tokens": 450,
        },
        timeout=20,
    )
    resp.raise_for_status()
    data = resp.json()
    return data["choices"][0]["message"]["content"].strip()


def aligned_words(text: str, words: list[dict]) -> list[dict]:
    """Every whitespace word of the cleaned post, in order, with its IG score (None if truncated)."""
    out, p = [], 0
    for m in re.finditer(r"\S+", text):
        w = {"word": m.group(), "start": m.start(), "end": m.end(), "attr": None}
        if p < len(words) and words[p]["word"] == m.group():
            w["attr"] = words[p]["attr"]
            p += 1
        out.append(w)
    return out


@app.get("/api/health")
def health():
    llm_provider, _, llm_model = _configured_llm_info()
    return {
        "ok": True,
        "models_loaded": list(MODELS),
        "max_length": interpret.MAXLEN,
        "device": interpret.DEV,
        "cleaner_version": CLEANER_VERSION,
        "code_from": "TSEKTXT_TRAINING_DIR" if _override else "vendor",
        "model_sources": {k: v[2] for k, v in MODELS.items()},
        "model_revisions": interpret.CFG.get("hub", {}).get("revisions", {}),
        "calibrated": load_temperature(interpret.NAMES[0])[1],
        "llm_narrator_configured": llm_provider is not None,
        "llm_provider": llm_provider,
        "llm_model": llm_model,
    }


@app.post("/api/clean-preview")
def clean_preview(req: CleanPreviewReq):
    raw_text = req.text
    cleaned, clean_changes = clean_text_with_audit(raw_text)
    steps = build_cleaning_steps(raw_text)
    return {
        "raw_text": raw_text,
        "cleaned_text": cleaned,
        "cleaner_version": CLEANER_VERSION,
        "modified": bool(clean_changes) or (raw_text != cleaned),
        "clean_log": [{"rule": c.rule, "detail": c.detail} for c in clean_changes],
        "clean_steps": steps,
    }


@app.post("/api/explain-why")
def explain_why(req: ExplainWhyReq):
    base = _build_deterministic_why(req)
    provider, key, model_id = _configured_llm_info(req.provider, req.api_key, req.model_id)
    if provider and key and model_id:
        try:
            llm_text = _call_external_llm(provider, key, model_id, req, base)
            return {
                **base,
                "mode": "llm_api",
                "provider": provider,
                "model_id": model_id,
                "llm_narrative": llm_text,
            }
        except Exception as exc:
            return {
                **base,
                "error_note": f"External LLM API unavailable ({type(exc).__name__}); showing local deterministic context.",
            }
    return base


@app.post("/api/analyze")
def analyze(req: Req):
    raw_text = req.text
    cleaned, clean_changes = clean_text_with_audit(raw_text)
    clean_steps = build_cleaning_steps(raw_text)
    scored_text = cleaned if req.apply_cleaning else raw_text.strip()
    if not scored_text:
        raise HTTPException(400, "Text is empty after cleaning")

    mentions = extract_mentions(scored_text)
    results = []
    with LOCK:
        for name, (tok, model, path) in MODELS.items():
            r = interpret_phrases.explain_phrases(
                tok,
                model,
                scored_text,
                n_steps=req.n_steps,
                compute_masking=req.compute_masking,
                apply_cleaning=req.apply_cleaning,
            )
            T, calibrated = load_temperature(name)
            p_cr = calibrate_p_credible(r["prob_credible"], T) if calibrated else r["prob_credible"]
            results.append({
                "key": name,
                "name": DISPLAY.get(name, name),
                "source": path,
                "revision": None if Path(path).exists() else interpret.CFG.get("hub", {}).get("revisions", {}).get(name),
                "label": r["pred_name"],
                "prob_credible": p_cr,
                "prob_not_credible": 1 - p_cr,
                "prob_credible_raw": r["prob_credible"],
                "prob_not_credible_raw": r["prob_not_credible"],
                "calibrated": calibrated,
                "temperature": T,
                "truncated": r["truncated"],
                "read_text": r["read_text"],
                "truncated_tail": r["truncated_tail"],
                "words": aligned_words(scored_text, r["words"]),
                "phrases": r["phrases"],
                "toward_not_credible": r["toward_not_credible"],
                "toward_credible": r["toward_credible"],
                "diagnostic_isolated_function_words": r["diagnostic_isolated_function_words"],
                "excluded_attribution_share": r["excluded_attribution_share"],
                "mainly_sensitive_to_wording_or_formatting": r["mainly_sensitive_to_wording_or_formatting"],
                "masking_faithfulness": r["masking_faithfulness"],
                "completeness_rel_error": r["completeness"]["rel_error"],
                "ig_steps": r["completeness"]["n_steps"],
                "id2label": {str(k): v for k, v in (model.config.id2label or {}).items()},
            })
    return {
        "text": scored_text,
        "raw_text": raw_text,
        "cleaned_text": cleaned,
        "cleaning_applied": req.apply_cleaning,
        "cleaner_version": CLEANER_VERSION,
        "clean_log": [{"rule": c.rule, "detail": c.detail} for c in clean_changes],
        "clean_steps": clean_steps,
        "mentions": mentions,
        "max_length": interpret.MAXLEN,
        "n_steps": req.n_steps,
        "notes": interpret.NOTES,
        "models": results,
    }
