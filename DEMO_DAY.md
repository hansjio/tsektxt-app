# Presentation checklist

Use synthetic examples. The app is a research prototype; model confidence and highlights do not establish truth.

1. Start online in advance: Windows `start.bat`; macOS `bash start.sh`. Install Python 3.12 and Node LTS if needed. Exact manual setup and troubleshooting are in [README.md](README.md).
2. Wait for `Demo ready` in the backend terminal. Keep the server terminals open and the laptop plugged in. Avoid concurrent experiments.
3. Warm up: Windows `powershell -ExecutionPolicy Bypass -File scripts\warmup.ps1`; macOS `bash start.sh --warmup` when starting, or `.venv/bin/python scripts/check_demo.py --warmup` for an already-running app.
4. Open `/research`. Confirm 245 Taglish records: 175 not credible, 70 credible, within 300 total. Older 152/260 results are different cohorts. Aggregate cue/masking results remain pending the paper session's final review.
5. Run the practice original-versus-masked comparison. It makes two sequential three-model requests. Read raw scores and **masked minus original** change in percentage points. Switch IG tabs and show the reviewer notes if useful; notes remain local to the page.
6. Open `/checker`, load a synthetic example and run it. Show three separate verdicts, raw versus temperature-scaled scores, model tabs, truncation and completeness warnings when present. Labels: 0 not credible, 1 credible. Positive IG favors not credible; negative IG favors credible.
7. Check `/api/health` on backend port 8000 for three loaded models and pinned revisions. Keep screenshots/recording in `demo-assets` available as fallback; older captures may differ from the current UI and are not evidence of a successful current run.

If a request fails, read the displayed error and backend terminal. If another analysis is running, wait and retry. If model loading fails, restore the connection and rerun model preparation. Rehearse on the actual Windows/MacBook before the talk; Linux checks do not verify those machines. Internet access is expected. Keep private records and the workbook out of the demo.
