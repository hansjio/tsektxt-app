"use client";

import { useState } from "react";
import { analyzeText } from "@/lib/api/analysis";
import type { AnalysisResult, ModelResult } from "@/types/analysis";
import { Button } from "./ui/button";
import { HighlightedText } from "./results/HighlightedText";

const example = "Basahin ang public profiles nina Leni Robredo at Ferdinand Marcos Jr. bago ihambing ang kanilang mga plataporma.";
const exampleCues = "Leni Robredo\nFerdinand Marcos Jr.";
const inputClass = "w-full rounded-xl border border-border bg-white p-3 text-sm text-ink disabled:opacity-70";
const percentage = (score: number) => (100 * score).toFixed(1);
const calibratedNc = (model: ModelResult) => model.prob_not_credible;
const rawNc = (model: ModelResult) => model.prob_not_credible_raw ?? model.prob_not_credible;
const label = (model: ModelResult) => (model.label === "credible" ? "Credible" : "Not credible");

function maskCues(text: string, terms: string) {
  const cues = terms.split("\n").map((cue) => cue.trim()).filter(Boolean);
  if (cues.length === 0) return text;
  const escaped = cues.sort((a, b) => b.length - a.length).map((cue) => cue.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}_])(?:${escaped.join("|")})(?![\\p{L}\\p{N}_])`, "giu");
  return text.replace(pattern, "[MASKED]");
}

function Attribution({ title, result }: { title: string; result: AnalysisResult }) {
  return (
    <section className="min-w-0 space-y-2">
      <h3 className="font-semibold">{title}</h3>
      <HighlightedText text={result.sourceText} spans={result.highlightedSpans} models={result.models} />
      <ul className="space-y-1 text-xs text-muted">
        {result.models.map((model) => (
          <li key={model.key}>
            {model.name} · {model.ig_steps} IG steps · {percentage(model.completeness_rel_error)}% completeness error
            {model.completeness_rel_error > 0.05 && " (above the 5% target)"}
            {model.truncated && " · input truncated"}
          </li>
        ))}
      </ul>
    </section>
  );
}

function EvidenceReview() {
  return (
    <fieldset className="space-y-3 rounded-xl border border-border p-4">
      <legend className="px-1 font-semibold">Review the original claim</legend>
      <p className="text-sm text-muted">Use the original text and phrase highlights above to identify the claim. Check the source or parent thread for context. Record your own evidence notes here; they stay in this tab until you rerun or leave the page.</p>
      <label className="block space-y-1 text-sm font-semibold">
        <span>Claim to verify</span>
        <textarea className={inputClass} rows={2} maxLength={1500} />
      </label>
      <label className="block space-y-1 text-sm font-semibold">
        <span>Evidence link</span>
        <input className={inputClass} type="url" maxLength={2048} />
      </label>
      <label className="block space-y-1 text-sm font-semibold">
        <span>Reviewer assessment</span>
        <select className={inputClass} defaultValue="insufficient">
          <option value="insufficient">Insufficient evidence</option>
          <option value="supports">Evidence supports the claim</option>
          <option value="contradicts">Evidence contradicts the claim</option>
        </select>
      </label>
      <p className="text-xs text-muted">The model scores above stay the same. The app never opens external links or judges claims.</p>
    </fieldset>
  );
}

export function CueComparison() {
  const [text, setText] = useState(example);
  const [terms, setTerms] = useState(exampleCues);
  const [results, setResults] = useState<[AnalysisResult, AnalysisResult] | null>(null);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const original = text.trim();
  const masked = maskCues(original, terms);
  const runnable = original && original !== masked && masked.length <= 5000;

  async function compare() {
    setError("");
    setResults(null);
    setProgress("Scoring the original text and computing Phrase Integrated Gradients…");
    try {
      const originalResult = await analyzeText(original, { saveHistory: false });
      setProgress("Scoring the masked text and computing Phrase Integrated Gradients…");
      const maskedResult = await analyzeText(masked, { saveHistory: false });
      setResults([originalResult, maskedResult]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The model server could not complete the comparison.");
    } finally {
      setProgress("");
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-border bg-white/60 p-5" aria-labelledby="cue-comparison">
      <div>
        <h2 id="cue-comparison" className="text-2xl font-bold">Compare original and cue-masked text</h2>
        <p className="mt-2 text-sm text-muted">Test how masking specific names or phrases shifts each model&apos;s calibrated verdict and Phrase IG highlights. Replace the sample below with any text; matched terms are replaced with <code>[MASKED]</code>.</p>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <label className="space-y-2 text-sm font-semibold">
          <span>Original text</span>
          <textarea className={inputClass} rows={4} maxLength={5000} disabled={Boolean(progress)} value={text}
            onChange={(event) => { setText(event.target.value); setResults(null); setError(""); }} />
        </label>
        <label className="space-y-2 text-sm font-semibold">
          <span>Names or cues to mask (one per line)</span>
          <textarea className={inputClass} rows={4} maxLength={1000} disabled={Boolean(progress)} value={terms}
            onChange={(event) => { setTerms(event.target.value); setResults(null); setError(""); }} />
        </label>
      </div>
      <div>
        <h3 className="text-sm font-semibold">Masked preview</h3>
        <p className="mt-2 whitespace-pre-wrap break-words rounded-xl bg-canvas p-3 text-sm">{masked || "Enter text to preview the mask."}</p>
        {original && original === masked && <p className="mt-2 text-sm text-muted">Enter a name or cue that appears in the original text.</p>}
        {masked.length > 5000 && <p className="mt-2 text-sm text-muted">Shorten the text so the masked version fits within 5,000 characters.</p>}
      </div>
      <Button type="button" disabled={!runnable || Boolean(progress)} onClick={compare}>Run both versions on all three models</Button>
      {progress && <p className="text-sm text-muted" role="status">{progress}</p>}
      {error && <p className="text-sm text-critical" role="alert">{error}</p>}
      {results && (
        <div className="space-y-4">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[34rem] text-left text-sm">
              <caption className="mb-2 text-left text-sm text-muted">Calibrated not-credible scores (hover a cell for raw uncalibrated percentages). Change equals masked minus original.</caption>
              <thead className="border-b border-border"><tr><th className="p-2">Model</th><th className="p-2">Original</th><th className="p-2">Masked</th><th className="p-2">Change</th></tr></thead>
              <tbody>
                {results[0].models.map((model) => {
                  const after = results[1].models.find((candidate) => candidate.key === model.key);
                  if (!after) return null;
                  const delta = calibratedNc(after) - calibratedNc(model);
                  return (
                    <tr key={model.key} className="border-b border-border/60">
                      <th scope="row" className="p-2">{model.name}</th>
                      <td className="p-2" title={`Raw uncalibrated: ${percentage(rawNc(model))}%`}>{label(model)} · {percentage(calibratedNc(model))}%</td>
                      <td className="p-2" title={`Raw uncalibrated: ${percentage(rawNc(after))}%`}>{label(after)} · {percentage(calibratedNc(after))}%</td>
                      <td className="p-2 tabular-nums">{delta > 0 ? "+" : ""}{percentage(delta)} pp</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-sm text-muted">Masking replaces the chosen tokens with <code>[MASKED]</code> to measure score sensitivity. Phrase highlights show which multi-word spans moved each model&apos;s decision margin relative to a padding baseline (standalone grammar words excluded).</p>
          <div className="grid gap-4 lg:grid-cols-2">
            <Attribution key={results[0].id} title="Original highlights" result={results[0]} />
            <Attribution key={results[1].id} title="Masked highlights" result={results[1]} />
          </div>
          <EvidenceReview />
        </div>
      )}
    </section>
  );
}
