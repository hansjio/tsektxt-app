# Demo handoff

Use [README.md](README.md) for exact Windows and macOS setup, model preparation, startup, warm-up and troubleshooting. Windows and MacBook are the presentation targets; their agents can finish machine-specific installation and rehearsal. See [VERIFICATION.md](VERIFICATION.md) for what was actually tested on Linux.

The app includes its IG/calibration code and the aggregate-only `frontend/data/defense_results.json`. No training checkout, workbook or row-level post file is needed. Do not regenerate aggregates during setup. The final cohort has 300 records, including 245 Taglish (175 not credible / 70 credible). The 152- and 260-record results refer to other cohorts.

For presentation, use `/research` for aggregate counts and the synthetic cue comparison, then `/checker` for separate predictions and IG highlights. The comparison reports masked minus original **raw** P(not credible), in percentage points. It does not store inputs in checker history. Reviewer notes last only until rerunning or leaving the page. Aggregate cue/masking findings remain pending the paper session's final-cohort review; do not substitute a new research claim based on one live example.

Model commits are defined once in `backend/vendor/configs/config.yaml` and used by both preparation and inference. Use `scripts/prepare_models.py` with the app's venv Python to resume downloads and validate the files. `/api/health` reports revisions. The optional `TSEKTXT_TRAINING_DIR` code override does not select local unpublished weights.

Keep internet available. If using another computer, it needs its own Python/Node packages and checkpoint cache; copying the app alone is insufficient. Colab's `tsektxt-model-training/notebooks/colab_present.ipynb` remains a separate backup that requires its own rehearsal and reviewed aggregate. Keep screenshots/recording available locally, and keep private study inputs in approved storage.
