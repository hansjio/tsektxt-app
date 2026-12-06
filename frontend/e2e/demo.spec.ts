import { expect, test } from "@playwright/test";

function response(text: string, raw = .8) {
  return { text, n_steps: 100, max_length: 128, models: ["roberta-tagalog", "mbert", "xlmr"].map((key, index) => ({
    key, name: ["RoBERTa-Tagalog", "mBERT", "XLM-RoBERTa"][index], label: raw >= .5 ? "not_credible" : "credible",
    prob_not_credible: .6, prob_credible: .4, prob_not_credible_raw: raw, prob_credible_raw: 1 - raw,
    calibrated: true, temperature: 2, truncated: true, completeness_rel_error: .01, ig_steps: 100,
    words: Array.from(text.matchAll(/\S+/gu)).map((match, i) => ({ word: match[0], start: Array.from(text.slice(0, match.index)).length,
      end: Array.from(text.slice(0, match.index + match[0].length)).length, attr: i === 0 ? 1 : -.5 })),
  })) };
}

test("checker handles errors, loading, all models, raw scores, Unicode highlights and truncation", async ({ page }) => {
  await page.goto("/checker");
  const editor = page.getByRole("textbox", { name: "Post text" });
  await editor.fill("🧪 Practice only");
  await page.route("**/api/analyze", (route) => route.fulfill({ status: 503, json: { detail: "Another analysis is running. Wait and retry." } }));
  await page.getByRole("button", { name: "Check with all three models" }).click();
  await expect(page.getByText("Another analysis is running. Wait and retry.").first()).toBeVisible();
  await page.unroute("**/api/analyze");
  let release!: () => void;
  const pending = new Promise<void>((resolve) => { release = resolve; });
  await page.route("**/api/analyze", async (route) => { await pending; await route.fulfill({ json: response("🧪 Practice only") }); });
  await page.getByRole("button", { name: "Check with all three models" }).click();
  await expect(editor).toBeDisabled();
  release();
  await expect(page.getByText("Temperature-scaled; raw P(not credible) 80.0%").first()).toBeVisible();
  await expect(page.getByText("Input truncated to 128 tokens; the remaining text was not scored.").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "🧪, toward not credible, 100 percent relative weight" }).first()).toBeVisible();
});

test("research loads final aggregates and compares signed raw changes without saving history", async ({ page }) => {
  await page.goto("/research");
  await expect(page.getByText("245 held-out records · 70 credible · 175 not credible")).toBeVisible();
  await expect(page.getByText(/Aggregate cue and masking findings are pending/)).toBeVisible();
  let calls = 0;
  await page.route("**/api/analyze", async (route) => {
    const text = route.request().postDataJSON().text as string;
    await route.fulfill({ json: response(text, calls++ === 0 ? .8 : .6) });
  });
  await page.getByRole("button", { name: "Run both versions on all three models" }).click();
  await expect(page.getByRole("cell", { name: "-20.00 pp", exact: true })).toHaveCount(3);
  await expect(page.getByText("Review the original claim", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("tsektxt_analyses_v2"))).toBeNull();
  expect(calls).toBe(2);
});
