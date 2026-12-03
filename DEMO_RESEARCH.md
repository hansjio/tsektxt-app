# Research demo and second-device handoff

This guide is for reproducing the live TsekTxt demo on a Windows presentation computer. It assumes the computer is separate from the development machine and may not have any study files or model cache.

## What the app demonstrates

- Three fine-tuned classifiers score text and show Integrated Gradients word attributions.
- `/research` presents the study snapshot, predictor checks, collection-route confounding, name-swap and attribution limits, and remaining research gaps.
- `/methodology` explains the intended workflow. The checker is a model-behavior demonstration, not a fact-checking service.
- Engagement counts are descriptive only. They are never used to create labels or as model inputs.
- The current supplementary labels are provisional AI labels. The app does not ship participant-level posts, the working spreadsheet, or the private research corpus.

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

1. Open **Study findings** first. Explain the snapshot counts and that labels are provisional AI assignments awaiting researcher verification.
2. Explain why the current 260-row set is not the final promised 300–500 set: it has 207 post-origin rows, only 9 of which are AI-labeled not credible; many of the other not-credible labels come from text quoted by fact-check pages.
3. Show the predictor result: content-only ROC AUC is 0.597 (`p = 0.0619`); removing URL presence lowers it to 0.577 (`p = 0.1149`). No stable, generalizable telltale word or source has been established.
4. Show the source result (AUC 0.844) alongside the route analysis: 37/86 rows with a fact-check link are AI-labeled not credible, versus 5/174 without one. Explain that this reflects the collection and evidence route, so it is not evidence that a particular outlet or missing citation makes a post false.
5. Show the first-batch name-swap test and Integrated Gradients result only as stress tests of model sensitivity and attribution. They do not establish truth, bias, or causal explanations, and they have not yet been rerun on the final expanded set.
6. Open the checker and submit an approved example or a clearly invented sentence. Describe highlights as features the model used, not proof. Mention that short social posts differ from the long news articles used to train the models, and that high confidence can still be wrong under this shift.
7. Finish on the open-gaps section: expand and freeze the 300–500 set, resolve text-origin and repeat-evidence leakage, perform researcher verification, and rerun final-set analyses.

## What must travel separately

The app repository is enough to recreate the live demo interface and model predictions. It does not contain the private corpus, source-page captures, AI annotation workbook, or full researcher recheck workbook. Keep those in the approved private project storage and transfer them separately only to authorized researchers. The static findings page can be demonstrated without those private files.

To reproduce the study analyses, the authorized researcher also needs the matching private inputs referenced by `tsektxt-model-training/data/external/` and the exact analysis scripts/results in the training repository. Do not put private post-level data or workbook exports in a public repository. After the final set is verified and frozen, rerun the analysis scripts against that version and update the aggregate paper/app numbers together.

## Rehearsal checklist

- [ ] `start.bat` reaches **READY** on the actual presentation computer.
- [ ] `/research`, `/methodology`, and `/checker` load.
- [ ] `/api/health` reports all three expected revision hashes.
- [ ] A live example returns three labels, probabilities, and word attributions.
- [ ] The computer remains awake and plugged in; there is enough free disk space for models and packages.
- [ ] The 32-second fallback recording and screenshots in `demo-assets/` are available locally and on a USB drive.
- [ ] The presenter can state the AI-label, domain-shift, small minority-class, source-route, and not-yet-human-verified limitations without presenting scores as ground truth.
