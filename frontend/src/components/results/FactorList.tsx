import type { HighlightedSpan, ModelResult } from "@/types/analysis";

/** Strongest Integrated Gradients phrases per model in clean ranked hairline rows with masking check. */
export function FactorList({ spans, models }: { spans: HighlightedSpan[]; models: ModelResult[] }) {
  return (
    <div className="w-full space-y-5 text-left">
      {models.map((m) => {
        const own = spans.filter((s) => s.model === m.key);
        const mf = m.masking_faithfulness;
        const excludedPct =
          m.excluded_attribution_share !== undefined ? (m.excluded_attribution_share * 100).toFixed(1) : null;

        return (
          <section key={m.key} aria-label={`Top phrases for ${m.name}`} className="space-y-2">
            <h3 className="text-sm font-semibold text-ink">{m.name}</h3>

            {m.mainly_sensitive_to_wording_or_formatting ? (
              <p className="text-xs italic text-caution">
                Notice: most of this model&apos;s focus fell on small filler words or punctuation rather than a main claim phrase.
              </p>
            ) : null}

            {own.length === 0 ? (
              <p className="text-xs text-muted">No substantive phrase stood out.</p>
            ) : (
              <ol className="divide-y divide-border/70 border-y border-border/70">
                {own.map((s) => {
                  const isNc = s.direction === "not_credible";
                  const dirLabel = isNc ? "Not credible" : "Credible";
                  const pct = Math.round(s.weight * 100);
                  return (
                    <li
                      key={s.id}
                      className="flex items-center justify-between gap-3 py-2 text-xs"
                      title={`${s.explanation} (Raw IG log-odds delta: ${s.attribution >= 0 ? "+" : ""}${s.attribution.toFixed(2)})`}
                    >
                      <span className="min-w-0 font-medium text-ink">
                        <span className="text-muted">#{s.rank}</span> {s.text}
                      </span>
                      <span className="flex shrink-0 items-center gap-2">
                        <span className="hidden h-1 w-12 overflow-hidden rounded-full bg-border sm:inline-block" aria-hidden="true">
                          <span
                            className={`block h-full ${isNc ? "bg-critical" : "bg-credible"}`}
                            style={{ width: `${pct}%` }}
                          />
                        </span>
                        <span className={`font-semibold tabular-nums ${isNc ? "text-critical" : "text-credible"}`}>
                          {dirLabel} · {pct}%
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}

            {(mf && mf.top_phrase) || excludedPct !== null ? (
              <p className="text-xs leading-relaxed text-muted">
                {mf && mf.top_phrase ? (
                  <>
                    Hide-phrase check: hiding &ldquo;{mf.top_phrase}&rdquo; shifted the score by{" "}
                    {mf.top_span_abs_drop.toFixed(2)}
                    {mf.control_span_abs_drop != null ? (
                      <>
                        {" "}
                        (vs. {mf.control_span_abs_drop.toFixed(2)} when hiding a neutral filler phrase of the same size —{" "}
                        {mf.top_span_abs_drop > mf.control_span_abs_drop * 1.25 && mf.top_span_abs_drop >= 0.05
                          ? "confirms this phrase drove the result"
                          : "similar to a neutral phrase, so other wording also contributed"}
                        )
                      </>
                    ) : null}
                    {excludedPct !== null
                      ? `. ${excludedPct}% of focus went to minor grammar words not shown above.`
                      : "."}
                  </>
                ) : (
                  <>{excludedPct}% of the model&apos;s focus went to minor grammar words not shown above.</>
                )}
              </p>
            ) : null}
          </section>
        );
      })}

      <p className="text-xs italic leading-relaxed text-muted">
        Percentages compare how strongly each phrase pushed this model&apos;s score (100% = its strongest clue). Hover any row for the raw math score. Highlighted clues reflect what moved the AI, not factual truth.
      </p>
    </div>
  );
}
