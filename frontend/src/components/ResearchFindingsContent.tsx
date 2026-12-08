"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CueComparison } from "./CueComparison";
import { Card } from "./ui/card";
import { modelNames, type ResearchResults } from "@/lib/research-results";

type Bundle = { status: "ready"; data: ResearchResults } | { status: "missing" | "invalid" | "unavailable" | "loading" };

const modelKeys = Object.keys(modelNames) as (keyof typeof modelNames)[];
const fraction = (value?: number) => value === undefined ? "—" : value.toFixed(3);
const points = (value: number | null) => value === null ? "—" : `${(value * 100).toFixed(1)} pp`;
const cell = "px-3 py-2";

const pairLabels: Record<string, string> = {
  "roberta-tagalog__vs__mbert": "RoBERTa-Tagalog vs. mBERT",
  "roberta-tagalog__vs__xlmr": "RoBERTa-Tagalog vs. XLM-RoBERTa",
  "mbert__vs__xlmr": "mBERT vs. XLM-RoBERTa",
};

const keyTakeaways = [
  {
    title: "Domain shift ceiling (~0.60 ROC-AUC)",
    detail:
      "All three models exceed 93% accuracy on formal news (n = 3,798) yet drop to 0.512–0.554 Macro-F1 on Taglish social posts (n = 245), where RoBERTa-Tagalog is statistically undistinguished from a 128-word TF-IDF baseline (Holm p = 0.405).",
  },
  {
    title: "Calibration fails to transfer out-of-domain",
    detail:
      "News-fitted temperature scaling cuts internal ECE-15 in half (0.013–0.017) and eliminates ≥0.99-confidence errors, yet Taglish ECE-15 remains 0.184–0.394—showing why short-post probabilities require explicit caution notes.",
  },
  {
    title: "Faithful phrase drivers (78%–86%)",
    detail:
      "Syntax-grouped Phrase IG beats matched-length control masking in 78.0%–86.1% of Taglish posts, with 67.9%–77.0% of substantive weight on claim and cue phrasing rather than political names (7.3%–12.9%).",
  },
  {
    title: "Negation probes vs. cropping trade-off",
    detail:
      "Counterfactual negation training restores short-assertion flips (0/3 → 2/3–3/3), whereas aggressive 30–90 word lead cropping collapses Taglish credible recall (2.9%–17.1%), confirming Revision v2 as the deployed baseline.",
  },
];
const cohortNames = {
  researcher_final: "Full adjudicated supplementary set",
  taglish: "Taglish",
  non_taglish: "Non-Taglish supplementary subset (Tagalog / English)",
  internal_news: "Internal leakage-free news test set (v2)",
} as const;

function BenchmarkTable({ metrics }: { metrics: ResearchResults["metrics"] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[54rem] text-left text-sm">
        <thead className="border-b border-border"><tr>{["Model or baseline", "Accuracy", "Balanced accuracy", "Macro F1", "Weighted F1", "Credible recall", "Not-credible recall", "ROC-AUC (NC)", "MCC"].map((heading) => <th key={heading} className={cell}>{heading}</th>)}</tr></thead>
        <tbody>{modelKeys.map((key) => {
          const result = metrics[key];
          if (!result) return null;
          return (
            <tr key={key} className="border-b border-border/60">
              <th scope="row" className={cell}>{modelNames[key]}</th>
              <td className={cell}>{fraction(result.accuracy)}</td>
              <td className={cell}>{fraction(result.balanced_accuracy)}</td>
              <td className={cell}>{fraction(result.macro_f1)}</td>
              <td className={cell}>{fraction(result.weighted_f1)}</td>
              <td className={cell}>{fraction(result.credible_recall)}</td>
              <td className={cell}>{fraction(result.not_credible_recall)}</td>
              <td className={cell}>{fraction(result.roc_auc_not_credible)}</td>
              <td className={cell}>{fraction(result.mcc)}</td>
            </tr>
          );
        })}</tbody>
      </table>
    </div>
  );
}

function AggregateTables({ data }: { data: ResearchResults }) {
  const cohorts = data.cohorts;
  return (
    <div className="space-y-5">
      <p className="text-sm text-muted">
        {data.cohort.n} held-out records · {data.cohort.credible} credible · {data.cohort.not_credible} not credible
      </p>
      <BenchmarkTable metrics={data.metrics} />
      {cohorts && (Object.keys(cohortNames) as (keyof typeof cohortNames)[]).map((key) => {
        const cohort = cohorts[key];
        if (!cohort || key === "taglish") return null;
        return (
          <details key={key}>
            <summary className="cursor-pointer text-sm font-semibold">{cohortNames[key]} (n = {cohort.n})</summary>
            <p className="mt-2 text-sm text-muted">{cohort.credible} credible · {cohort.not_credible} not credible</p>
            <BenchmarkTable metrics={cohort.metrics} />
          </details>
        );
      })}
      {data.ablations_v2 && data.ablations_v2.length > 0 && (
        <section>
          <h3 className="font-semibold">Robustness ablations (3-seed stability, 256-token window, boilerplate stripping)</h3>
          <p className="my-2 text-sm text-muted">Tested on identical leakage-free v2 split IDs across seeds 42/43/44, max_length=256, and boilerplate-stripped news text.</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[46rem] text-left text-sm">
              <thead className="border-b border-border"><tr>{["Model", "Internal Acc (3 seeds)", "Taglish Macro-F1 (3 seeds)", "len=256 Int Acc", "len=256 Taglish MF1", "No-Boilerplate Int Acc", "No-Boilerplate Taglish MF1"].map((heading) => <th key={heading} className={cell}>{heading}</th>)}</tr></thead>
              <tbody>{data.ablations_v2.map((row) => (
                <tr key={row.model} className="border-b border-border/60">
                  <th scope="row" className={cell}>{modelNames[row.model]}</th>
                  <td className={cell}>{row.internal_acc_3seed}</td>
                  <td className={cell}>{row.taglish_macro_f1_3seed}</td>
                  <td className={cell}>{fraction(row.len256_internal_acc)}</td>
                  <td className={cell}>{fraction(row.len256_taglish_macro_f1)}</td>
                  <td className={cell}>{fraction(row.no_boilerplate_internal_acc)}</td>
                  <td className={cell}>{fraction(row.no_boilerplate_taglish_macro_f1)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </section>
      )}
      {data.phrase_ig_v2 && data.phrase_ig_v2.length > 0 && (
        <section>
          <h3 className="font-semibold">Corpus-wide Phrase IG faithfulness, entity share & calibration (Taglish n = 245)</h3>
          <p className="my-2 text-sm text-muted">Top-IG phrase masking vs. matched-length controls, post-hoc entity attribution shares, internal news ECE-15 (before → after temperature scaling), and out-of-domain Taglish ECE-15 under those frozen temperatures.</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[56rem] text-left text-sm">
              <thead className="border-b border-border"><tr>{["Model", "Masking Faithfulness", "Fixed 2-Word", "Wording-Only", "Non-Entity Claim", "Person", "Inst. + Outlet", "Temp (T)", "News ECE-15", "Taglish ECE-15 (Err ≥0.90)"].map((heading) => <th key={heading} className={cell}>{heading}</th>)}</tr></thead>
              <tbody>{data.phrase_ig_v2.map((row) => (
                <tr key={row.model} className="border-b border-border/60">
                  <th scope="row" className={cell}>{modelNames[row.model]}</th>
                  <td className={cell}>{(row.faithfulness_top_gt_control * 100).toFixed(1)}% (+{row.mean_faithfulness_margin.toFixed(2)})</td>
                  <td className={cell}>{(row.fixed_bigram_top_gt_control * 100).toFixed(1)}%</td>
                  <td className={cell}>{(row.wording_only_share * 100).toFixed(1)}%</td>
                  <td className={cell}>{(row.non_entity_claim_share * 100).toFixed(1)}%</td>
                  <td className={cell}>{(row.person_share * 100).toFixed(1)}%</td>
                  <td className={cell}>{(row.institution_outlet_share * 100).toFixed(1)}%</td>
                  <td className={cell}>{row.cal_temp.toFixed(3)}</td>
                  <td className={cell}>{row.ece_before.toFixed(4)} → {row.ece_after.toFixed(4)}</td>
                  <td className={cell}>
                    {row.taglish_ece_before !== undefined && row.taglish_ece_after !== undefined
                      ? `${row.taglish_ece_before.toFixed(4)} → ${row.taglish_ece_after.toFixed(4)} (${row.taglish_errors_ge90_after ?? "—"})`
                      : "—"}
                  </td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </section>
      )}
      {data.v3_probe && data.v3_probe.length > 0 && (
        <section>
          <h3 className="font-semibold">Follow-up counterfactual negation &amp; short-window cropping probe (Revision v3)</h3>
          <p className="my-2 text-sm text-muted">Retraining on v2 train.csv with counterfactual negation pairs, political-entity invariance swaps, and 30–90 word dateline-free cropping restores short-assertion negation flips (0/3 → 2/3–3/3) while confirming the ~0.60 Taglish ROC-AUC ceiling and isolating why Revision v2 remains the deployed baseline.</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[54rem] text-left text-sm">
              <thead className="border-b border-border"><tr>{["Variant", "Model", "Int Acc", "Taglish Acc", "Taglish MF1", "Credible Recall", "Taglish ROC-AUC", "Negation Flips", "Max Name Spread"].map((heading) => <th key={heading} className={cell}>{heading}</th>)}</tr></thead>
              <tbody>{data.v3_probe.map((row) => (
                <tr key={`${row.variant}-${row.model}`} className="border-b border-border/60">
                  <td className={cell}>{row.variant_label}</td>
                  <th scope="row" className={cell}>{modelNames[row.model]}</th>
                  <td className={cell}>{fraction(row.internal_acc)}</td>
                  <td className={cell}>{fraction(row.taglish_acc)}</td>
                  <td className={cell}>{fraction(row.taglish_macro_f1)}</td>
                  <td className={cell}>{(row.taglish_credible_recall * 100).toFixed(1)}%</td>
                  <td className={cell}>{row.taglish_roc_auc !== null ? fraction(row.taglish_roc_auc) : "—"}</td>
                  <td className={cell}>{row.negation_flips}/{row.negation_total}</td>
                  <td className={cell}>{fraction(row.max_name_spread)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </section>
      )}
      {data.diagnostics_v2 && data.diagnostics_v2.length > 0 && (
        <section>
          <h3 className="font-semibold">Behavioral stress diagnostics (formatting, negation, &amp; political-name swaps)</h3>
          <p className="my-2 text-sm text-muted">Deterministic cleaning yields 0.0 probability shift across formatting variants; short negated assertions fail to flip baseline models (0/3), and political-name sensitivity varies sharply across templates.</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[48rem] text-left text-sm">
              <thead className="border-b border-border"><tr>{["Model", "Cleaned fmt shift", "Negation flips", "Name spread (T0)", "Name spread (T1)", "<20w Taglish MF1", "100+w Taglish MF1"].map((heading) => <th key={heading} className={cell}>{heading}</th>)}</tr></thead>
              <tbody>{data.diagnostics_v2.map((row) => (
                <tr key={row.model} className="border-b border-border/60">
                  <th scope="row" className={cell}>{modelNames[row.model]}</th>
                  <td className={cell}>{fraction(row.formatting_max_shift)}</td>
                  <td className={cell}>{row.negation_flips}/{row.negation_total}</td>
                  <td className={cell}>{fraction(row.name_spread_t0)}</td>
                  <td className={cell}>{fraction(row.name_spread_t1)}</td>
                  <td className={cell}>{fraction(row.under20w_mf1)}</td>
                  <td className={cell}>{fraction(row.over100w_mf1)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </section>
      )}
      {data.ig_agreement && data.ig_agreement.length > 0 && (
        <section>
          <h3 className="font-semibold">Cross-model Top-3 Phrase IG agreement (Taglish n = 245)</h3>
          <p className="my-2 text-sm text-muted">Mean signed Top-3 phrase Jaccard overlap across all posts vs. label-agreeing and label-disagreeing subsets.</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[38rem] text-left text-sm">
              <thead className="border-b border-border"><tr>{["Model pair", "All 245 posts", "When labels agree", "When labels disagree"].map((heading) => <th key={heading} className={cell}>{heading}</th>)}</tr></thead>
              <tbody>{data.ig_agreement.map((row) => (
                <tr key={row.pair} className="border-b border-border/60">
                  <th scope="row" className={cell}>{pairLabels[row.pair] ?? row.pair}</th>
                  <td className={cell}>{fraction(row.all_posts_jaccard)}</td>
                  <td className={cell}>{fraction(row.agree_jaccard)} (n = {row.agree_n})</td>
                  <td className={cell}>{fraction(row.disagree_jaccard)} (n = {row.disagree_n})</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </section>
      )}
      {data.cue_associations && data.cue_associations.length > 0 && (
        <section>
          <h3 className="font-semibold">Corpus cue associations</h3>
          <p className="my-2 text-sm text-muted">Risk difference is the difference in not-credible label rates with and without the cue. An em dash indicates an unavailable estimate.</p>
          {data.cue_method && <p className="mb-2 text-sm text-muted">{data.cue_method.adjustment} Intervals use {data.cue_method.cluster_bootstrap_resamples.toLocaleString("en-US")} bootstrap resamples of {data.cue_method.evidence_or_post_url_clusters} evidence or post clusters.</p>}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[42rem] text-left text-sm">
              <thead className="border-b border-border"><tr>{["Cue", "Present (NC / total)", "Absent (NC / total)", "Risk difference", "Adjusted difference", "Bootstrap interval"].map((heading) => <th key={heading} className={cell}>{heading}</th>)}</tr></thead>
              <tbody>{data.cue_associations.map((row) => (
                <tr key={row.cue} className="border-b border-border/60">
                  <th scope="row" className={cell}>{row.cue}</th>
                  <td className={cell}>{row.not_credible_present} / {row.n_present}</td>
                  <td className={cell}>{row.not_credible_absent} / {row.n_absent}</td>
                  <td className={cell}>{points(row.risk_difference)}</td>
                  <td className={cell}>{points(row.adjusted_risk_difference)}</td>
                  <td className={cell}>{row.bootstrap_ci ? row.bootstrap_ci.map(points).join(" to ") : "—"}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </section>
      )}
      {data.masking && data.masking.length > 0 && (
        <section>
          <h3 className="font-semibold">Model sensitivity to masking</h3>
          <p className="my-2 text-sm text-muted">Mean absolute changes use each model’s not-credible score. An em dash indicates an unavailable estimate.</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead className="border-b border-border"><tr>{["Cue", "Model", "Pairs", "Score change", "Control change", "Label flips"].map((heading) => <th key={heading} className={cell}>{heading}</th>)}</tr></thead>
              <tbody>{data.masking.map((row) => (
                <tr key={row.cue + row.model} className="border-b border-border/60">
                  <th scope="row" className={cell}>{row.cue}</th>
                  <td className={cell}>{modelNames[row.model]}</td>
                  <td className={cell}>{row.n}</td>
                  <td className={cell}>{points(row.mean_abs_score_change)}</td>
                  <td className={cell}>{points(row.mean_abs_control_change)}</td>
                  <td className={cell}>{row.flips ?? "—"}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </section>
      )}
      <details className="text-sm text-muted">
        <summary className="cursor-pointer font-semibold">Aggregate sources</summary>
        <ul className="mt-2 list-inside list-disc space-y-1 break-words">
          {data.sources.map((source) => <li key={source}><code>{source}</code></li>)}
        </ul>
      </details>
    </div>
  );
}
export function ResearchFindingsContent() {
  const [bundle, setBundle] = useState<Bundle>({ status: "loading" });
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/research-results", { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("Study results request failed.");
        return response.json() as Promise<Bundle>;
      })
      .then(setBundle)
      .catch(() => {
        if (!controller.signal.aborted) setBundle({ status: "unavailable" });
      });
    return () => controller.abort();
  }, []);

  const stateText = {
    loading: "Loading the aggregate results…",
    missing: "The final aggregate results bundle is missing. The live comparison below is available when the model server is running.",
    invalid: "The aggregate results bundle could not be validated. Check that it is the reviewed defense_results.json export.",
    unavailable: "Could not load the aggregate results. Reload the page to retry.",
  };
  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <header>
        <h1 className="text-4xl font-black tracking-tight sm:text-5xl">Study findings (Revision v2)</h1>
        <p className="mt-3 max-w-4xl text-lg text-muted">Three models fine-tuned on leakage-free, source-labeled Philippine news (25,339 articles) were evaluated on an internal test split (n = 3,798) and a held-out 2022 election-post benchmark (n = 245 Taglish, n = 300 full), alongside a TF-IDF baseline, 3-seed/length/boilerplate ablations, external calibration audits, and corpus-wide Phrase Integrated Gradients.</p>
      </header>
      <section className="grid gap-3 md:grid-cols-2" aria-label="Key study takeaways">
        {keyTakeaways.map((item) => (
          <Card key={item.title} className="p-4">
            <h2 className="text-base font-semibold text-ink">{item.title}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">{item.detail}</p>
          </Card>
        ))}
      </section>
      <Card className="space-y-3 p-5">
        <h2 className="text-2xl font-bold">Held-out Taglish benchmark</h2>
        {bundle.status === "ready" ? <AggregateTables data={bundle.data} /> : <p role="status" className="text-sm text-muted">{stateText[bundle.status]}</p>}
      </Card>
      <CueComparison />
      <Link href="/methodology" className="inline-flex min-h-10 items-center rounded-lg bg-white px-4 text-sm font-semibold text-primary">Read methods</Link>
    </div>
  );
}
