import assert from "node:assert/strict";
import { test } from "node:test";
import { maskCues, rawScore, scoreChange } from "../src/lib/comparison";
import { isFinalCohort, researchResults } from "../src/lib/research-results";
import type { ModelResult } from "../src/types/analysis";
import { readFileSync } from "node:fs";

const model = (raw: number) => ({ key: "mbert", prob_not_credible_raw: raw, prob_not_credible: .5 }) as ModelResult;
test("signed change uses raw edited minus original, not scaled confidence", () => {
  assert.ok(Math.abs(scoreChange(model(.8), model(.6)) + 20) < 1e-10);
  assert.ok(Math.abs(scoreChange(model(.6), model(.8)) - 20) < 1e-10);
  assert.equal(scoreChange(model(.8), model(.8)), 0);
  assert.throws(() => rawScore({} as ModelResult));
  assert.throws(() => scoreChange(model(.8), { ...model(.7), key: "xlmr" }));
});
test("masking treats punctuation literally, handles overlap and word boundaries", () => {
  assert.equal(maskCues("Mara Santos, MARA; Maraming a+b.", "Mara\nMara Santos\na+b"), "[MASKED], [MASKED]; Maraming [MASKED].");
  assert.equal(maskCues("Practice only", "missing"), "Practice only");
});
test("final aggregate accepted; old cohorts rejected", () => {
  const data = researchResults.parse(JSON.parse(readFileSync("data/defense_results.json", "utf8")));
  assert.equal(isFinalCohort(data), true);
  for (const n of [152, 260]) assert.equal(isFinalCohort({ ...data, cohort: { n, credible: 70, not_credible: n - 70 } }), false);
  assert.equal(researchResults.safeParse({ ...data, cohort: { n: 245, credible: 70, not_credible: 174 } }).success, false);
});
