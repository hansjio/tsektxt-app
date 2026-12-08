# Current demo work

This application serves the **Revision v2** TsekTxt models (`roberta-tagalog`, `mbert`, `xlmr`), deterministic text cleaning (`v2.0.0-rev2026-12-07`), calibrated news probabilities, Phrase Integrated Gradients with function-word quarantine, and post-hoc entity mentions. Pre-revision defense instructions and screenshots are preserved under `archive/pre_revision_2026-12-06/`.

Read the [current revision handoff](../tsektxt-thesis/docs/HANDOFF.md) before modifying inference logic, vendor modules, or bundled research metrics (`frontend/data/defense_results.json`). Keep `backend/vendor/` in parity with `../tsektxt-model-training` via `python scripts/sync_vendor.py --check`.
