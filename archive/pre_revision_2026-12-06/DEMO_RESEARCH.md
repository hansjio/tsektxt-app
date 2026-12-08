# Research demo and second-device handoff

This guide is for reproducing the live TsekTxt demo on the presentation computer, with separate Windows and macOS steps. It assumes the computer is separate from the development machine and may not have any study files or model cache.

## What the app demonstrates

- Three fine-tuned classifiers score text and show Integrated Gradients word attributions.
- `/research` presents the validated aggregate benchmark and compares original and cue-masked model outputs with Integrated Gradients.
- After a comparison, use **Review the original claim** to record the claim, an evidence link, and your assessment. The review starts at **Insufficient evidence** and stays on the page until you rerun or close it.
- `/methodology` explains the intended workflow. The checker is a model-behavior demonstration, not a fact-checking service.
- Engagement counts are descriptive only. They are never used to create labels or as model inputs.

## Prepare the presentation computer

1. Download or clone the complete `tsektxt-app` repository and extract it to a short local path such as `C:\tsektxt-app`. Keep the full folder structure; do not run it from inside the ZIP or from a USB drive.
2. On a computer with internet, run `start.bat` and accept the prompts to install Python 3.12 and Node.js LTS if needed. The first run installs packages and downloads about 1.5–2.5 GB of model files. Allow 15–25 minutes and keep the computer awake.
3. Wait for **READY**. Confirm that `http://localhost:3000/research` and `http://localhost:3000/checker` both open.
4. On `/checker`, run a built-in example once. Confirm that all three models return a result and word highlights. The prediction percentages are confidence scores, not guarantees.
5. For an offline venue, keep the same computer and model cache. If the venue computer must be different, complete steps 1–4 on that computer before the event; copying only the repository does not copy the multi-gigabyte model cache. For a computer that cannot connect to the internet, copy the three complete Hugging Face model cache folders from `%USERPROFILE%\.cache\huggingface\hub\models--hansjio--tsektxt-*` into the same location on that computer before starting.
6. Run `powershell -ExecutionPolicy Bypass -File .\scripts\warmup.ps1` the night before and again on presentation day. Confirm it reports **READY**. Keep the two TsekTxt PowerShell windows open while presenting.

The app pins these model revisions so another machine does not silently load newer weights:

| Model | Hugging Face revision |
|---|---|
| RoBERTa-Tagalog | `3fcc2128c9a63a566356353264e632945ffc97cc` |
| mBERT | `c57a9116e62d7644d26464d5275ef95a9719baef` |
| XLM-R | `d33a2cd5f78c2efd242edf32126b7da7e70a3178` |

The startup script checks for the exact snapshots, downloads a missing pinned snapshot, then starts the local API and web app. The `/api/health` response lists the loaded model revisions and whether the displayed probabilities use the saved temperature scaling.

## Suggested demonstration sequence


1. Copy the reviewed aggregate defense_results.json to the app’s frontend/data/ folder. Open **Study findings** and review the cohort counts, frozen-model metrics, and any available aggregate cue analyses. The page reports a missing or invalid bundle when the export cannot be loaded.
2. Explain that corpus associations summarize reference-label rates in the selected sample. Model masking quantifies score sensitivity to an edit. Report the support counts and available uncertainty intervals alongside each result.
3. Run the prefilled practice instruction. Compare each model’s raw not-credible score across the original and masked text, then switch between the Integrated Gradients tabs.
4. If you have an approved public example, enter its text and cue phrases in the form. Keep the claim’s evidence and reference label available for the discussion.

## Colab backup

Upload the model-training repository’s notebooks/colab_present.ipynb using **File → Upload notebook**. Start a runtime, preferably T4. Upload the reviewed aggregate defense_results.json to /content via the Files panel. Run the setup and results cells, then load the pinned checkpoints and run the side-by-side comparison. The first model download requires internet. The default comparison uses the same practice instruction as the app.

## What must travel separately

Bring the reviewed aggregate export alongside the app and notebook. Keep row-level post text, source-page captures and the annotation workbook in approved project storage. To rerun the study, authorized researchers also need the matching private inputs and exact analysis scripts in the model-training project.

## Rehearsal checklist

- [ ] `start.bat` reaches **READY** on the actual presentation computer.
- [ ] `/research`, `/methodology`, and `/checker` load.
- [ ] `/api/health` reports all three expected revision hashes.
- [ ] A live example returns three labels, probabilities, and word attributions.
- [ ] The computer remains awake and plugged in; there is enough free disk space for models and packages.
- [ ] The 32-second fallback recording and screenshots in `demo-assets/` are available locally and on a USB drive.
- [ ] The presenter can explain the benchmark cohort, the effects of domain shift, and how to read the cue association and model sensitivity tables.
## macOS rehearsal

Use Python 3.12 and Node.js 20 or newer. Start from a fresh clone of this repository. Keep both terminal processes running during the demo.

```bash
git clone https://github.com/hansjio/tsektxt-app.git
cd tsektxt-app
python3.12 -m venv .venv
.venv/bin/python -m pip install -r backend/requirements.txt
cd backend
../.venv/bin/python -m uvicorn server:app --host 127.0.0.1 --port 8000
```

In a second terminal, from the clone root:

```bash
cd frontend
cp .env.example .env.local
npm ci
npm run build
npx --no-install next start --port 3000
```

Open `http://localhost:3000/research`. Confirm the findings show 245 Taglish records, then run the original-versus-masked example once with internet available to cache all three pinned checkpoints. Check that each model returns both scores and Integrated Gradients highlights. Restart both processes and repeat with the network disconnected if the presentation will be offline. The [Colab presentation notebook](https://github.com/hansjio/tsektxt-model-training/blob/master/notebooks/colab_present.ipynb) is the backup if a local dependency or model download fails. These commands follow the repository’s manual launch sequence. The final MacBook rehearsal is still pending.
