import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { GET } from "../src/app/api/research-results/route";

test("aggregate route handles missing, invalid, old-cohort and BOM-prefixed final files", async () => {
  const directory = await mkdtemp(join(tmpdir(), "tsektxt-aggregate-test-"));
  const previous = process.env.TSEKTXT_DEFENSE_RESULTS;
  const file = join(directory, "synthetic.json");
  process.env.TSEKTXT_DEFENSE_RESULTS = file;
  try {
    assert.equal((await (await GET()).json()).status, "missing");
    await writeFile(file, "{invalid");
    assert.equal((await (await GET()).json()).status, "invalid");
    const metrics = { "roberta-tagalog": { accuracy: .5 }, mbert: { accuracy: .5 }, xlmr: { accuracy: .5 } };
    const data = { schema_version: 1, cohort: { n: 152, credible: 70, not_credible: 82 }, metrics, sources: ["synthetic fixture"],
      cohorts: { researcher_final: { n: 300, credible: 94, not_credible: 206, metrics } } };
    await writeFile(file, JSON.stringify(data));
    assert.equal((await (await GET()).json()).status, "wrong_cohort");
    data.cohort = { n: 245, credible: 70, not_credible: 175 };
    await writeFile(file, "\uFEFF" + JSON.stringify(data));
    assert.equal((await (await GET()).json()).status, "ready");
  } finally {
    if (previous === undefined) delete process.env.TSEKTXT_DEFENSE_RESULTS;
    else process.env.TSEKTXT_DEFENSE_RESULTS = previous;
    await rm(directory, { recursive: true });
  }
});
