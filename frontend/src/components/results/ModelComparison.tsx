import { igColor } from "@/lib/presentation";
import type { HighlightedSpan, ModelResult } from "@/types/analysis";
import { InlineHighlightedText } from "./InlineHighlightedText";

/**
 * Side-by-side detail for the three models:
 * - Default layer: plain-English verdict + Phrase IG highlights (quarantining isolated function words).
 * - Collapsible "Technical details": calibrated vs raw probabilities, T, IG completeness, excluded function-word diagnostics, and raw word IG.
 */
export function ModelComparison({
  models,
  igSteps,
  maxLength,
  text = "",
  spans = [],
}: {
  models: ModelResult[];
  igSteps: number;
  maxLength: number;
  text?: string;
  spans?: HighlightedSpan[];
}) {
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        All three AI models are shown side by side (none is treated as the single best judge). Colored highlights show the main phrases each model relied on after hiding minor grammar words; open &ldquo;Technical details&rdquo; below any model for raw math, calibration, and token diagnostics.
      </p>
      {models.map((m) => {
        const ownSpans = spans.filter((s) => s.model === m.key);
        const maxAbs = Math.max(0, ...m.words.map((w) => Math.abs(w.attr ?? 0)));
        const verdictText = m.label === "not_credible" ? "Not credible" : "Credible";
        const verdictPct = m.label === "not_credible" ? m.prob_not_credible * 100 : m.prob_credible * 100;
        const verdictTone = m.label === "not_credible" ? "text-critical" : "text-credible";

        return (
          <article key={m.key} className="rounded-xl border border-border bg-white p-3.5 sm:p-4">
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="font-semibold text-ink">{m.name}</span>
              <span className={`font-semibold ${verdictTone}`}>
                {verdictText} · {verdictPct.toFixed(1)}%
              </span>
            </div>
            <div className="flex h-1.5 overflow-hidden rounded-full bg-border" aria-hidden="true">
              <div className="bg-credible" style={{ width: `${m.prob_credible * 100}%` }} />
              <div className="bg-critical" style={{ width: `${m.prob_not_credible * 100}%` }} />
            </div>

            {text && ownSpans.length > 0 ? (
              <InlineHighlightedText
                text={text}
                spans={ownSpans}
                modelName={m.name}
                compact
                truncated={m.truncated}
                readText={m.read_text}
                className="mt-3 rounded-lg bg-canvas p-3 text-sm"
              />
            ) : (m.phrases?.length ?? 0) > 0 ? (
              <p className="mt-3 rounded-lg bg-canvas p-3 text-xs leading-relaxed text-muted">
                Top phrases:{" "}
                {m.phrases!.slice(0, 5).map((p, idx) => (
                  <span key={`${p.phrase}-${idx}`}>
                    {idx > 0 ? ", " : ""}
                    <span className={p.direction === "not_credible" ? "font-medium text-critical" : "font-medium text-credible"}>
                      {p.phrase}
                    </span>
                  </span>
                ))}
              </p>
            ) : (
              <p className="mt-3 rounded-lg bg-canvas p-3 text-xs text-muted">
                No substantive multi-word phrase stood out above the threshold for this model.
              </p>
            )}

            {m.mainly_sensitive_to_wording_or_formatting ? (
              <p className="mt-2 text-xs italic text-caution">
                Notice: more than half of this model&apos;s focus went to small filler words or formatting rather than a main claim phrase.
              </p>
            ) : null}

            {m.truncated ? (
              <div className="mt-2 rounded-lg border border-caution/30 bg-caution/10 p-2 text-xs text-caution">
                <p>Longer than {maxLength} tokens: the tail below was cut off and not scored.</p>
                {m.truncated_tail ? <p className="mt-1 break-words text-ink/80">Cut tail: {m.truncated_tail}</p> : null}
              </div>
            ) : null}

            <details className="mt-3 border-t border-border/60 pt-2.5 text-xs text-muted">
              <summary className="cursor-pointer font-medium text-ink hover:text-primary">
                Technical details (calibration, IG convergence, &amp; raw tokens)
              </summary>
              <div className="mt-2.5 space-y-2.5">
                <p>
                  <strong className="text-ink">Probabilities:</strong> P(credible) {(m.prob_credible * 100).toFixed(1)}% · P(not credible){" "}
                  {(m.prob_not_credible * 100).toFixed(1)}%
                  {m.calibrated && m.prob_credible_raw !== undefined
                    ? ` (temperature-scaled T = ${m.temperature?.toFixed(3) ?? "—"}; raw ${(m.prob_credible_raw * 100).toFixed(1)}% / ${((m.prob_not_credible_raw ?? 1 - m.prob_credible_raw) * 100).toFixed(1)}%)`
                    : " (raw uncalibrated)"}
                </p>

                <p className={m.completeness_rel_error > 0.05 ? "text-caution" : "text-muted"}>
                  <strong className="text-ink">IG convergence:</strong> completeness error {(m.completeness_rel_error * 100).toFixed(1)}% ({m.ig_steps} steps)
                  {m.completeness_rel_error > 0.05 ? " (above 5%: treat highlights as approximate)" : ""}
                  {m.source ? ` · checkpoint: ${m.source.includes("revision_v2") ? "local v2" : m.source}` : ""}
                </p>

                {(m.diagnostic_isolated_function_words && m.diagnostic_isolated_function_words.length > 0) || m.excluded_attribution_share !== undefined ? (
                  <div>
                    <p>
                      <strong className="text-ink">Excluded function-word share:</strong>{" "}
                      {((m.excluded_attribution_share ?? 0) * 100).toFixed(1)}% of IG weight
                    </p>
                    {m.diagnostic_isolated_function_words && m.diagnostic_isolated_function_words.length > 0 ? (
                      <p className="mt-0.5">
                        Quarantined tokens:{" "}
                        {m.diagnostic_isolated_function_words
                          .slice(0, 12)
                          .map((w) => `${w.word} (→ ${w.attr >= 0 ? "not credible" : "credible"} ${Math.abs(w.attr).toFixed(3)})`)
                          .join(", ")}
                      </p>
                    ) : null}
                  </div>
                ) : null}

                <div>
                  <p className="mb-1 font-medium text-ink">
                    Unfiltered token-level IG (includes function words excluded above):
                  </p>
                  <p className="rounded-lg border border-border/60 bg-canvas p-2 text-xs leading-6 text-ink">
                    {m.words.map((w, i) => (
                      <span key={i}>
                        <span
                          className="rounded px-0.5"
                          style={{ backgroundColor: igColor(w.attr, maxAbs) }}
                          title={w.attr === null ? `cut off (over ${maxLength} tokens)` : `Raw IG ${w.attr.toFixed(3)}`}
                        >
                          {w.word}
                        </span>{" "}
                      </span>
                    ))}
                  </p>
                </div>
              </div>
            </details>
          </article>
        );
      })}
      <p className="text-xs italic leading-relaxed text-muted">
        Red = pushes toward not credible, teal = toward credible. Captum Phrase Integrated Gradients starts at {igSteps} steps and doubles up to 800 until completeness error is at most 5%; max length {maxLength} tokens.
      </p>
    </div>
  );
}
