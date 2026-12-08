"use client";

import { useEffect, useState } from "react";
import { explainWhy, getServerHealth, getSessionLlmConfig, type SessionLlmConfig } from "@/lib/api/analysis";
import type { AnalysisResult, WhyExplanation } from "@/types/analysis";

/** Renders calm editorial context explaining why the three classifiers leaned as they did. */
export function ExplainWhyCard({ result }: { result: AnalysisResult }) {
  const [explanation, setExplanation] = useState<WhyExplanation | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [serverLlmConfigured, setServerLlmConfigured] = useState(false);
  const [sessionLlm, setSessionLlm] = useState<SessionLlmConfig | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSessionLlm(getSessionLlmConfig());
    }, 0);
    void getServerHealth()
      .then((h) => setServerLlmConfigured(Boolean(h.llm_narrator_configured)))
      .catch(() => setServerLlmConfigured(false));
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setLoading(true);
      setError("");
      void explainWhy(result)
        .then((payload) => {
          if (!cancelled) setExplanation(payload);
        })
        .catch((caught) => {
          if (!cancelled) setError(caught instanceof Error ? caught.message : "Could not generate explanation.");
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [result]);

  async function requestLlmNarrative() {
    const activeSession = getSessionLlmConfig();
    setSessionLlm(activeSession);
    setLoading(true);
    setError("");
    try {
      const payload = await explainWhy(result, {
        provider: activeSession?.provider ?? "auto",
        apiKey: activeSession?.apiKey || undefined,
      });
      setExplanation(payload);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "LLM request failed.");
    } finally {
      setLoading(false);
    }
  }

  const hasLlmConfigured = Boolean(sessionLlm?.apiKey) || serverLlmConfigured;

  return (
    <div className="w-full space-y-3 text-left text-sm text-ink">
      {loading && !explanation ? (
        <p className="text-xs italic text-muted">Summarizing model patterns...</p>
      ) : null}

      {error ? <p className="text-xs text-critical">{error}</p> : null}

      {explanation ? (
        <div className="space-y-3">
          <p className="leading-relaxed text-ink">{explanation.overview}</p>

          {explanation.llm_narrative ? (
            <div className="space-y-1 border-l-2 border-primary/40 py-0.5 pl-3.5">
              <p className="text-xs font-medium text-muted">
                Optional LLM summary ({explanation.provider})
              </p>
              <p className="whitespace-pre-line leading-relaxed text-ink">{explanation.llm_narrative}</p>
            </div>
          ) : null}

          {explanation.error_note ? (
            <p className="text-xs text-caution">{explanation.error_note}</p>
          ) : null}

          <ul className="divide-y divide-border/70 border-y border-border/70">
            {explanation.model_reasons.map((reason, idx) => (
              <li key={idx} className="py-2.5 leading-relaxed text-ink">
                {reason}
              </li>
            ))}
          </ul>

          <p className="text-xs italic leading-relaxed text-muted">
            100% = top phrase for that model; percentage reflects influence share, not factual truth.
          </p>
        </div>
      ) : null}

      <div className="space-y-1 text-xs text-muted">
        {hasLlmConfigured && explanation ? (
          <p>
            <button
              type="button"
              disabled={loading}
              onClick={() => void requestLlmNarrative()}
              className="text-ink underline decoration-border underline-offset-4 transition-colors hover:text-primary hover:decoration-primary disabled:opacity-50"
            >
              {loading
                ? "Generating LLM summary..."
                : explanation.mode === "llm_api"
                  ? "Refresh LLM explanation"
                  : "Enhance explanation with LLM"}
            </button>
          </p>
        ) : null}
        <p>Written purely from the three models&apos; scores and wording clues above; never changes any verdict.</p>
      </div>
    </div>
  );
}
