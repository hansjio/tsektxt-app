# Demo verification — 6 December 2026

Scope: application/demo only. No thesis DOCX, supplementary workbook, consolidated-thesis output, training code, model weights or research aggregate was edited. Nothing was pushed, deployed or published. Later user direction prioritized demonstration behavior on Windows/MacBook, deferred machine-specific installation rehearsal, and stopped model preparation on this laptop.

## Passed on this Linux laptop

- Fresh frontend dependency install: `npm ci --no-audit --no-fund` completed. Test tooling was then added with pinned versions and the lock updated.
- Fresh Python 3.12.14 virtual environment: all 52 test/runtime packages installed from `backend/requirements-test.txt`, including the locked CPU PyTorch 2.6.0 and transformers 4.57.6. Installation used `uv pip install --index-strategy unsafe-best-match --python .venv/bin/python -r backend/requirements-test.txt` (the lock provides both PyPI and CPU wheel indexes).
- `npm run test`: **4 passed**. Signed raw score changes in both directions and zero; model mismatch/missing raw score rejection; literal cue matching, overlap and boundaries; final versus old cohort detection; aggregate route missing, invalid, wrong-cohort and BOM-prefixed valid files.
- `(cd backend && ../.venv/bin/python -m unittest -v test_server)`: **4 passed**. Fixed labels/revision checks; whitespace/oversize/busy/unready request states; three-model response mapping, temperature scaling and Unicode offsets; token truncation inside the last word. Actual Captum IG on a tiny synthetic network confirmed positive/negative directions, class-0 prediction and completeness error below 0.001%. No released checkpoint inference was used in these tests.
- `npm run typecheck`, `npm run lint`, `npm run build`: passed. Production build generated `/checker` and `/research`; `/api/research-results` remains dynamic.
- `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/opt/google/chrome/chrome npm run test:e2e`: **2 passed**, against the production frontend with synthetic API fixtures. Verified backend-error display/retry, loading locks, all three model results, raw versus scaled percentages, Unicode highlights, truncation warnings, actual bundled 245/175/70 aggregate loading, pending cue findings, three signed −20.00 pp changes, reviewer form, and no comparison history persistence.
- `python3 scripts/sync_vendor.py --check`: all four vendored files match the training checkout. No changes to vendored IG/calibration/config or fitted temperatures.
- `bash -n start.sh`, Python syntax compilation, and `git diff --check`: passed. PowerShell line-ending normalization warning is informational.
- Frontend source/public scan found no remaining AI-use/disclosure wording after removing the two visible references from Privacy and Settings. Model descriptions and research limitations remain.

## Important behavior changes

- Download preparation and inference share the vendored model registry. Both tokenizer and classifier use full released commit hashes. Local unpublished weights cannot silently replace them. Startup rejects anything other than 0=not_credible, 1=credible; weights use safetensors.
- Backend readiness requires all three models. Concurrent analyses receive a retryable error. CPU threads default to two. The server detects token truncation even when the final whitespace word is only partly included.
- Frontend rejects incomplete three-model responses, shows explicit raw/temperature-scaled scores and truncation notices, and locks checker editing while a request runs. Cue comparisons require raw scores and retain the edited-minus-original sign.
- Older cohort bundles cannot appear as the final benchmark. The bundled aggregate stays unchanged: 300 full records and 245 Taglish (175 not credible, 70 credible). Aggregate cue/masking tables are withheld pending the paper session's final-cohort review; no new findings were generated.
- Windows uses the locked packages, `npm ci`, shared checkpoint preparation and configured backend port. A macOS/Linux launcher and verification/warm-up commands are provided. These launcher changes were reviewed/syntax-checked where available, not executed end to end on Windows/macOS.

## Remaining verification on the demonstration machines

- **Real released-checkpoint inference:** not completed here. Online checkpoint preparation was started and stopped on request; no background preparation job remains. The existing local cache check reported an incomplete RoBERTa-Tagalog checkpoint. Therefore real three-model scores, full-model IG convergence/timing, memory use, and live backend-to-browser integration remain unverified. Synthetic contracts/browser fixtures are not substitutes for those checks.
- **Windows and MacBook:** actual first install, PowerShell behavior, Apple Silicon/Intel wheel branches, certificate setup, launcher readiness and warm-up need rehearsal there. This laptop's fresh dependency installs and build do not establish that a full fresh checkout runs on those systems.
- **Offline:** a complete model cache was unavailable; disconnected backend/frontend operation was not verified. Internet is the expected presentation path. Google fonts are fetched at frontend compilation.
- Tests emitted a Starlette/httpx deprecation notice and an existing vendored calibration file-handle ResourceWarning; tests still passed. The vendor files were left synchronized with the training checkout.

Follow [README.md](README.md) and [DEMO_DAY.md](DEMO_DAY.md) on the presentation machine: install, prepare models, start, check health and final cohort counts, then run one synthetic checker text and the original/masked comparison. Confirm each actual change equals 100 × (masked raw score − original raw score). Keep the research review pending until the other session supplies its final-cohort results.
