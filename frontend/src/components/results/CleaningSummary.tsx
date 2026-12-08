"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { CleanChange, CleanStep } from "@/types/analysis";

const STAGE_TITLES: Record<string, string> = {
  ooxml_escape: "Spreadsheet escapes",
  encoding_nfc: "Unicode & smart quotes",
  html_tags: "HTML markup",
  zero_width_and_controls: "Invisible characters",
  markdown_and_banners: "Markdown & banners",
  whitespace: "Spacing",
};

const FALLBACK_STAGES = [
  "Spreadsheet escapes",
  "Unicode & smart quotes",
  "HTML markup",
  "Invisible characters",
  "Markdown & banners",
  "Spacing",
];

/** Makes deterministic preprocessing transparent as a calm typographic stepper with raw-scoring toggle. */
export function CleaningSummary({
  cleanLog = [],
  cleanSteps = [],
  cleaningApplied = true,
  rawText,
  cleanedText,
  onRerunWithCleaning,
  busy = false,
}: {
  cleanLog?: CleanChange[];
  cleanSteps?: CleanStep[];
  cleanerVersion?: string;
  cleaningApplied?: boolean;
  rawText?: string;
  cleanedText?: string;
  onRerunWithCleaning?: (applyCleaning: boolean, textToScore: string) => void;
  busy?: boolean;
}) {
  const [textView, setTextView] = useState<"scored" | "original">("scored");
  const canonicalCleaned = cleanedText ?? "";
  const modified = cleanLog.length > 0 || (Boolean(rawText) && Boolean(canonicalCleaned) && rawText !== canonicalCleaned);
  const changedCount = cleanSteps.filter((s) => s.changed).length || cleanLog.length;
  const canToggleSensitivity = Boolean(onRerunWithCleaning && rawText && (modified || !cleaningApplied));

  return (
    <div className="w-full space-y-4 text-left text-sm">
      <div className="space-y-1">
        <p className="font-medium text-ink">
          {!cleaningApplied
            ? "Cleaning skipped — the models scored your original paste as entered."
            : modified
              ? `Normalized ${changedCount} formatting ${changedCount === 1 ? "stage" : "stages"} before scoring.`
              : "No formatting changes needed before scoring."}
        </p>
        {!cleaningApplied ? (
          <p className="text-xs leading-relaxed text-caution">
            Formatting tags, spreadsheet escapes, or invisible characters stayed intact for sensitivity testing. Benchmark runs always apply standard cleaning.
          </p>
        ) : null}
      </div>

      {cleanSteps.length > 0 ? (
        <ol className="divide-y divide-border/70 border-y border-border/70 text-xs">
          {cleanSteps.map((step) => {
            const label = STAGE_TITLES[step.rule] ?? step.title;
            const statusText = !cleaningApplied && step.changed ? "Skipped" : step.changed ? "Updated" : "Clean";
            const statusClass = !cleaningApplied && step.changed
              ? "font-medium text-critical"
              : step.changed
                ? "font-medium text-caution"
                : "text-muted";

            return (
              <li key={step.step} className="py-2">
                <div className="flex items-baseline justify-between gap-3">
                  <span className={step.changed ? "font-medium text-ink" : "text-muted"}>
                    {step.step}. {label}
                  </span>
                  <span className={`shrink-0 ${statusClass}`}>{statusText}</span>
                </div>
                {step.changed ? (
                  <p className="mt-1 break-words text-[11px] leading-relaxed text-muted">
                    <span className="text-ink/75">{step.before}</span>
                    {" → "}
                    <span className="text-ink">{step.after}</span>
                  </p>
                ) : null}
              </li>
            );
          })}
        </ol>
      ) : (
        <ol className="divide-y divide-border/70 border-y border-border/70 text-xs text-muted">
          {FALLBACK_STAGES.map((label, idx) => (
            <li key={label} className="flex items-baseline justify-between gap-3 py-2">
              <span>
                {idx + 1}. {label}
              </span>
              <span>Standard pass</span>
            </li>
          ))}
        </ol>
      )}

      {modified && rawText && canonicalCleaned && rawText !== canonicalCleaned ? (
        <div className="space-y-2">
          <div className="flex items-center gap-4 border-b border-border/70 text-xs">
            <button
              type="button"
              onClick={() => setTextView("scored")}
              className={`border-b-2 pb-1.5 transition-colors ${
                textView === "scored" ? "border-primary font-semibold text-ink" : "border-transparent text-muted hover:text-ink"
              }`}
            >
              {cleaningApplied ? "Scored text" : "Cleaned preview"}
            </button>
            <button
              type="button"
              onClick={() => setTextView("original")}
              className={`border-b-2 pb-1.5 transition-colors ${
                textView === "original" ? "border-primary font-semibold text-ink" : "border-transparent text-muted hover:text-ink"
              }`}
            >
              Original paste
            </button>
          </div>
          <p className="whitespace-pre-wrap break-words border-l-2 border-border pl-3 py-0.5 text-xs leading-relaxed text-ink">
            {textView === "scored" ? canonicalCleaned : rawText}
          </p>
        </div>
      ) : null}

      <div className="space-y-2.5 pt-1 text-xs text-muted">
        <p className="leading-relaxed">
          Markup and encoding escapes are normalized to prevent formatting shortcuts; substantive links, hashtags, and negations stay intact.
        </p>
        {canToggleSensitivity ? (
          <Button
            type="button"
            variant="secondary"
            disabled={busy}
            className="min-h-8 px-3 py-1 text-xs"
            onClick={() => onRerunWithCleaning?.(!cleaningApplied, rawText!)}
          >
            {cleaningApplied ? "Score raw paste instead" : "Apply standard cleaning"}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
