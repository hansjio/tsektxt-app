# TsekTxt App

Web demo and research showcase for **TsekTxt**, a benchmark and interpretability study evaluating **RoBERTa-Tagalog**, **mBERT**, and **XLM-RoBERTa** on Tagalog and Taglish news and social-media credibility assessment.

- **Sibling repositories:**
  - [`tsektxt-model-training`](https://github.com/hansjio/tsektxt-model-training) — dataset preparation, training notebooks, calibration audit, and Stage 7 figure/table generation
  - [`tsektxt-thesis`](https://github.com/hansjio/tsektxt-thesis) — IEEE manuscript (`REVISED_MANUSCRIPT_V2.md`, `outputs/TsekTxt_Manuscript_V2.docx`), panel response matrix, and shared [`HANDOFF.md`](https://github.com/hansjio/tsektxt-thesis/blob/main/docs/HANDOFF.md)

---

## Features

- **Live Checker (`/checker`):** Compares all three fine-tuned `v2` models side by side on pasted Tagalog/Taglish text (`128`-token window per model, matching training truncation).
- **Two-Layer Interpretability:**
  - **Layer 1 (Exact token & phrase attributions):** Captum Layer Integrated Gradients (`Phrase IG`) aggregated over grammatical phrases, shown as green (pushes toward *credible*) and red (pushes toward *not credible*) highlights with an anchored hover/click popover and an inline `Not read by this model (128-token limit)` marker when input exceeds 128 subword tokens.
  - **Layer 2 (Deterministic summary + optional LLM narrator):** Always-available deterministic plain-language explanation from calibrated probabilities and top phrase attributions, optionally enriched by a user-supplied Gemini or OpenAI-compatible API key.
- **Corpus-Aligned Cleaning Preview:** *Before* / *After* view showing Unicode normalization (`ftfy`) and URL/mention/email masking (`[URL]`, `@user`, `[EMAIL]`) applied identically to training.
- **Research & Methodology Pages (`/`, `/research`, `/methodology`, `/dashboard`, `/dashboard/settings`, `/privacy`):** Live metrics and calibration tables synchronized from the Stage 7 training bundle (`frontend/data/defense_results.json`).

---

## Prerequisites

- **Python:** **3.11, 3.12, or 3.13** (Python **3.12** recommended; Python `3.14`/`3.15` lack prebuilt wheels for dependencies like `pyyaml` and `sentencepiece`)
- **Node.js:** **20+** (with `npm`)
- **macOS Tip (Apple Silicon & Intel):** Install tested versions via Homebrew:
  ```bash
  brew install python@3.12 node
  ```
- **Disk & Network:** First startup downloads the three pinned `v2` checkpoints from Hugging Face Hub (~1.5–2.5 GB total, cached locally in `~/.cache/huggingface/hub/` or `%USERPROFILE%\.cache\huggingface\hub\`) unless local checkpoints are already present. On macOS and Windows CPU machines, models run reliably on CPU.

---

## Quick Start

### Windows

From the `tsektxt-app` root, double-click or run:

```bat
start.bat
```

### macOS (Apple Silicon / Intel) & Linux

From Terminal inside `tsektxt-app`:

```bash
chmod +x start.sh
./start.sh
```

Both `scripts/start.ps1` (Windows) and `start.sh` (macOS/Linux) automatically check Python (`3.12` / `3.11` / `3.13`) and Node.js (`>=20`), create `.venv`, install `backend/requirements.txt` and `frontend/node_modules`, pre-cache the pinned Hugging Face checkpoints, and launch:

- **Frontend:** http://localhost:3000 (Live Checker at http://localhost:3000/checker)
- **Backend API:** http://localhost:8000

Optional macOS/Linux flags: `./start.sh --warmup` (runs one sample post before opening the browser), `./start.sh --prod` (Next.js production build), `./start.sh --no-browser`. Stop both servers with `Ctrl+C`.

---

## Manual Setup (Cross-Platform)

### 1. Clone and create virtual environment

```bash
git clone https://github.com/hansjio/tsektxt-app.git
cd tsektxt-app
python3.12 -m venv .venv
```

Activate `.venv`:
- **Windows PowerShell:** `.venv\Scripts\Activate.ps1`
- **macOS / Linux:** `source .venv/bin/activate`

### 2. Install backend dependencies

```bash
pip install --upgrade pip
pip install -r backend/requirements.txt
```

### 3. Install frontend dependencies & configure environment

```bash
cd frontend
npm install
cp .env.example .env.local
```

Default `frontend/.env.local`:

```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
```

> **Optional LLM Narrator:** To enable the optional Layer 2 plain-language rewrite on the backend, create `tsektxt-app/.env` with `GEMINI_API_KEY=...` (or `OPENAI_API_KEY=...`, with optional `OPENAI_BASE_URL` and `TSEKTXT_LLM_MODEL`). Users can also supply a per-browser-tab API key in `/dashboard/settings` (`sessionStorage`). Without any key, the app uses the deterministic explanation path.

### 4. Model weights (automatic download vs. local override)

By default, `backend/server.py` and the vendored training inference module load weights from `../tsektxt-model-training/models/revision_v2_2026-12-07/` if present locally, and otherwise download the exact pinned revisions from Hugging Face Hub automatically on first startup:

| Model Key | Base Architecture | Pinned Hugging Face Repo & Commit |
| :--- | :--- | :--- |
| `roberta-tagalog` | `jcblaise/roberta-tagalog-base` | [`hansjio/tsektxt-roberta-tagalog`](https://huggingface.co/hansjio/tsektxt-roberta-tagalog) @ `b0ae851645fa55bdaea983d9cdca2a3e1c80660e` |
| `mbert` | `bert-base-multilingual-cased` | [`hansjio/tsektxt-mbert`](https://huggingface.co/hansjio/tsektxt-mbert) @ `f9b77fe071f908e89066148e25f35e9a2b38174e` |
| `xlmr` | `xlm-roberta-base` | [`hansjio/tsektxt-xlmr`](https://huggingface.co/hansjio/tsektxt-xlmr) @ `f31062124cb8754b52899dd180b1af3eca3f3958` |

You can override the training-repo path with the `TSEKTXT_TRAINING_DIR` environment variable if `tsektxt-model-training` is cloned elsewhere; standalone clones without `tsektxt-model-training` run cleanly using `backend/vendor/` and Hugging Face Hub.

### 5. Run backend & frontend

Terminal 1 (backend):

```bash
cd backend
# macOS / Linux:
../.venv/bin/python -m uvicorn server:app --port 8000
# Windows:
../.venv/Scripts/python.exe -m uvicorn server:app --port 8000
```

Terminal 2 (frontend — dev or production):

```bash
cd frontend
npm run dev -- --port 3000
# or for production build:
npm run build
npx next start --port 3000
```

---

## Verification & Maintenance Scripts

Run from `tsektxt-app`:

```bash
# Verify mirrored inference/cleaning modules match sibling tsektxt-model-training (requires sibling repo)
python scripts/sync_vendor.py --check

# Frontend checks (from frontend/)
npm run typecheck
npm run lint
npm run build
```

Archive note: Pre-revision defense instructions are preserved in [`archive/pre_revision_2026-12-06/README.md`](archive/pre_revision_2026-12-06/README.md). Current project state is tracked in [`tsektxt-thesis/docs/HANDOFF.md`](https://github.com/hansjio/tsektxt-thesis/blob/main/docs/HANDOFF.md).
