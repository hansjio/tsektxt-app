"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CueComparison } from "./CueComparison";
import { Card } from "./ui/card";
import { modelNames, type ResearchResults } from "@/lib/research-results";

type Bundle = { status: "ready"; data: ResearchResults } | { status: "missing" | "invalid" | "wrong_cohort" | "unavailable" | "loading" };

const modelKeys = Object.keys(modelNames) as (keyof typeof modelNames)[];
const fraction = (value?: number) => value === undefined ? "—" : value.toFixed(3);
const points = (value: number | null) => value === null ? "—" : `${(value * 100).toFixed(1)} pp`;
const cell = "px-3 py-2";
// Enable only after the paper session completes final-cohort cue/IG review.
const cueAnalysesReviewed = false;

const cohortNames = {
  researcher_final: "Full adjudicated set",
  taglish: "Taglish",
  taglish_evidence_url: "Taglish with a recorded evidence URL and checkable in-window claim",
  taglish_original_posts: "Original Taglish posts",
} as const;

function BenchmarkTable({ metrics }: { metrics: ResearchResults["metrics"] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[48rem] text-left text-sm">
        <thead className="border-b border-border"><tr>{["Model or baseline", "Accuracy", "Balanced accuracy", "Macro F1", "Weighted F1", "Credible recall", "Not-credible recall"].map((heading) => <th key={heading} className={cell}>{heading}</th>)}</tr></thead>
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
      <p className="text-sm text-muted">Aggregate cue and masking findings are pending final-cohort review. The synthetic live comparison below remains available.</p>
      {cueAnalysesReviewed && data.cue_associations && data.cue_associations.length > 0 && (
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
      {cueAnalysesReviewed && data.masking && data.masking.length > 0 && (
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
    wrong_cohort: "This export belongs to another cohort. Use the final 300-record export with 245 Taglish records (175 not credible, 70 credible).",
    unavailable: "Could not load the aggregate results. Reload the page to retry.",
  };
  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <header>
        <h1 className="text-4xl font-black tracking-tight sm:text-5xl">Study findings</h1>
        <p className="mt-3 max-w-4xl text-lg text-muted">Three models trained on source-labeled Philippine news were evaluated on a held-out election-post benchmark. Corpus cue associations describe the selected sample. The live comparison shows how the frozen models respond to an edit.</p>
      </header>
      <Card className="space-y-3 p-5">
        <h2 className="text-2xl font-bold">Held-out Taglish benchmark</h2>
        {bundle.status === "ready" ? <AggregateTables data={bundle.data} /> : <p role="status" className="text-sm text-muted">{stateText[bundle.status]}</p>}
      </Card>
      <CueComparison />
      <Link href="/methodology" className="inline-flex min-h-10 items-center rounded-lg bg-white px-4 text-sm font-semibold text-primary">Read methods</Link>
    </div>
  );
}
