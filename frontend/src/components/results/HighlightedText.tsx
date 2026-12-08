"use client";

import { useState } from "react";
import { ListChecks } from "lucide-react";
import { Tabs, TabsList, TabsTrigger } from "@/components/beui/tabs";
import { Button } from "@/components/ui/button";
import type { HighlightedSpan, ModelResult } from "@/types/analysis";
import { HighlightLegend } from "./HighlightLegend";
import { InlineHighlightedText } from "./InlineHighlightedText";

export function HighlightedText({ text, spans, models }: { text: string; spans: HighlightedSpan[]; models: ModelResult[] }) {
  const [showAll, setShowAll] = useState(false);
  const [modelKey, setModelKey] = useState(models[0]?.key ?? "");
  const current = models.find((m) => m.key === modelKey);
  const own = spans.filter((s) => s.model === modelKey);

  return (
    <div className="w-full text-left">
      <Tabs value={modelKey} onValueChange={setModelKey}>
        <TabsList aria-label="Model whose highlights are shown" className="mb-3 flex-wrap">
          {models.map((m) => (
            <TabsTrigger key={m.key} value={m.key} className="min-h-9 px-3 text-xs">
              {m.name}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <InlineHighlightedText
        text={text}
        spans={own}
        modelName={current?.name}
        truncated={current?.truncated}
        readText={current?.read_text}
        className="w-full rounded-xl border border-border/70 bg-canvas p-4 text-left"
      />
      <div className="mt-4 flex w-full flex-col items-start gap-3">
        <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <p className="text-sm text-muted">Hover or click any highlighted phrase to see why the model noticed it and which way it pushed the score.</p>
          <Button type="button" variant="secondary" className="min-h-9 shrink-0 px-3 py-1.5 text-xs" onClick={() => setShowAll((v) => !v)} aria-expanded={showAll}>
            <ListChecks className="mr-2 h-4 w-4" aria-hidden="true" />
            {showAll ? "Hide all highlights" : "See all highlights"}
          </Button>
        </div>
        {current?.mainly_sensitive_to_wording_or_formatting ? (
          <p className="border-l-2 border-caution pl-3 text-xs text-ink">
            Notice: for {current.name}, most of the focus fell on small grammar/filler words or punctuation rather than a main claim phrase.
          </p>
        ) : null}
        <HighlightLegend />
      </div>
      {showAll ? (
        <div className="mt-4 divide-y divide-border/70 border-y border-border/70" aria-label="All highlighted phrases">
          {own.map((span) => {
            const isNc = span.direction === "not_credible";
            return (
              <article key={span.id} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-ink">#{span.rank} {span.text}</h3>
                  <span className={`text-xs font-semibold ${isNc ? "text-critical" : "text-credible"}`}>
                    {isNc ? "Not credible" : "Credible"} · {Math.round(span.weight * 100)}%
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-muted">{span.explanation}</p>
              </article>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
