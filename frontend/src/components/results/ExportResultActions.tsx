"use client";

import { useState } from "react";
import { Check, Copy, Download } from "lucide-react";
import { getPresentation } from "@/lib/presentation";
import type { AnalysisResult } from "@/types/analysis";

function buildPlainReport(result: AnalysisResult): string {
  const presentation = getPresentation(result);
  const verdictLines = result.models.map((m) => {
    const label = m.label === "not_credible" ? "Not credible" : "Credible";
    const pct = ((m.label === "not_credible" ? m.prob_not_credible : m.prob_credible) * 100).toFixed(1);
    const trunc = m.truncated ? ` [truncated at ${result.maxLength} tokens]` : "";
    return `- ${m.name}: ${label} (${pct}%)${trunc}`;
  });
  const topLines = result.models.map((m) => {
    const cues = result.highlightedSpans
      .filter((s) => s.model === m.key && (s.isPhrase ?? true))
      .sort((a, b) => a.rank - b.rank)
      .slice(0, 3)
      .map((s) => `"${s.text}" (${s.direction === "credible" ? "toward credible" : "toward not credible"})`);
    return cues.length > 0 ? `- ${m.name}: ${cues.join(", ")}` : `- ${m.name}: no substantive cue phrases`;
  });
  return [
    `TsekTxt Analysis Report (${result.id.slice(0, 8)})`,
    `Verdict summary: ${presentation.label} (${result.notCredibleVotes}/${result.models.length} Not credible)`,
    "",
    "Model probabilities (news-calibrated):",
    ...verdictLines,
    "",
    "Top Phrase IG drivers:",
    ...topLines,
    "",
    "Scored text:",
    result.sourceText,
  ].join("\n");
}

export function ExportResultActions({ result }: { result: AnalysisResult }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildPlainReport(result));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tsektxt-${result.id.slice(0, 8)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-white px-4 py-3 text-xs text-muted">
      <span>Save this result for notes or verification</span>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 font-medium text-ink underline decoration-border underline-offset-4 hover:decoration-ink"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-credible" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
          {copied ? "Copied summary" : "Copy summary"}
        </button>
        <button
          type="button"
          onClick={handleDownloadJson}
          className="inline-flex items-center gap-1.5 font-medium text-ink underline decoration-border underline-offset-4 hover:decoration-ink"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Download JSON
        </button>
      </div>
    </div>
  );
}
