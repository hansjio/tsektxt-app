"use client";

import { useCallback, useId, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type { HighlightedSpan } from "@/types/analysis";

interface PopoverPos {
  left: number;
  top: number;
  placeAbove: boolean;
}

type Segment =
  | { kind: "text"; key: string; value: string }
  | { kind: "span"; key: string; span: HighlightedSpan };

export function InlineHighlightedText({
  text,
  spans,
  className,
  onChange,
  modelName = "",
  compact = false,
  truncated = false,
  readText,
}: {
  text: string;
  spans: HighlightedSpan[];
  className?: string;
  onChange?: (value: string) => void;
  modelName?: string;
  compact?: boolean;
  truncated?: boolean;
  readText?: string;
}) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const [popoverPos, setPopoverPos] = useState<PopoverPos>({ left: 8, top: 8, placeAbove: false });
  const hoverCloseTimer = useRef<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const explanationId = useId();
  const activeSpan = useMemo(
    () => spans.find((span) => span.id === (hoveredId ?? pinnedId)) ?? null,
    [hoveredId, pinnedId, spans],
  );

  const cancelHoverClose = useCallback(() => {
    if (hoverCloseTimer.current) window.clearTimeout(hoverCloseTimer.current);
    hoverCloseTimer.current = null;
  }, []);

  const scheduleHoverClose = useCallback(() => {
    cancelHoverClose();
    hoverCloseTimer.current = window.setTimeout(() => setHoveredId(null), 150);
  }, [cancelHoverClose]);

  const positionPopoverFromElement = useCallback((el: HTMLElement) => {
    const container = containerRef.current;
    if (!container) return;
    const cRect = container.getBoundingClientRect();
    const bRect = el.getBoundingClientRect();
    const popW = Math.min(310, Math.max(220, cRect.width - 16));
    const relLeft = bRect.left - cRect.left + container.scrollLeft;
    const clampedLeft = Math.max(8, Math.min(relLeft, cRect.width - popW - 8));
    const spaceBelow = cRect.bottom - bRect.bottom;
    const spaceAbove = bRect.top - cRect.top;
    const placeAbove = spaceBelow < 150 && spaceAbove > spaceBelow;
    const top = placeAbove
      ? bRect.top - cRect.top + container.scrollTop - 8
      : bRect.bottom - cRect.top + container.scrollTop + 8;
    setPopoverPos({ left: clampedLeft, top, placeAbove });
  }, []);

  const cutoffIndex = useMemo(() => {
    if (!truncated || !readText) return null;
    if (text.startsWith(readText) && readText.length < text.length) return readText.length;
    return null;
  }, [readText, text, truncated]);

  const { segments, tailText } = useMemo(() => {
    const limit = cutoffIndex ?? text.length;
    const ordered = [...spans]
      .filter((s) => s.start < limit)
      .sort((a, b) => a.start - b.start);

    const out: Segment[] = [];
    let cursor = 0;
    for (const span of ordered) {
      const end = Math.min(span.end, limit);
      if (span.start < cursor || end <= span.start) continue;
      if (span.start > cursor) {
        out.push({ kind: "text", key: `txt-${cursor}`, value: text.slice(cursor, span.start) });
      }
      out.push({ kind: "span", key: span.id, span });
      cursor = end;
    }
    if (cursor < limit) {
      out.push({ kind: "text", key: `txt-${cursor}`, value: text.slice(cursor, limit) });
    }
    return {
      segments: out,
      tailText: cutoffIndex !== null ? text.slice(cutoffIndex) : "",
    };
  }, [cutoffIndex, spans, text]);

  return (
    <div ref={containerRef} className={cn("relative w-full text-left", className)}>
      <div className={cn("w-full", compact ? "leading-7" : "leading-8")}>
        {segments.map((seg) => {
          if (seg.kind === "text") return <span key={seg.key}>{seg.value}</span>;
          const span = seg.span;
          return (
            <button
              key={seg.key}
              type="button"
              aria-pressed={pinnedId === span.id}
              aria-describedby={activeSpan?.id === span.id ? explanationId : undefined}
              onClick={(event) => {
                positionPopoverFromElement(event.currentTarget);
                setPinnedId((current) => (current === span.id ? null : span.id));
              }}
              onMouseEnter={(event) => {
                cancelHoverClose();
                positionPopoverFromElement(event.currentTarget);
                setHoveredId(span.id);
              }}
              onMouseLeave={scheduleHoverClose}
              onFocus={(event) => {
                cancelHoverClose();
                positionPopoverFromElement(event.currentTarget);
                setHoveredId(span.id);
              }}
              onBlur={scheduleHoverClose}
              onKeyDown={(event) => {
                if (!onChange || (event.key !== "Backspace" && event.key !== "Delete")) return;
                event.preventDefault();
                setPinnedId(null);
                setHoveredId(null);
                onChange(`${text.slice(0, span.start)}${text.slice(span.end)}`);
              }}
              className={cn(
                "rounded border text-left underline decoration-2 underline-offset-4 transition-colors hover:bg-white focus-visible:outline-primary",
                compact ? "mx-0.5 px-1 py-0 text-[13px]" : "mx-0.5 rounded-md px-1.5 py-0.5",
                span.direction === "credible"
                  ? "border-credible/35 bg-credible/10 decoration-credible"
                  : "border-critical/35 bg-critical/10 decoration-critical",
                (pinnedId === span.id || hoveredId === span.id) && "bg-white ring-1 ring-primary/30",
              )}
              aria-label={`${span.text}, ${span.direction === "credible" ? "toward credible" : "toward not credible"}, ${Math.round(span.weight * 100)} percent relative weight`}
            >
              {span.text}
            </button>
          );
        })}
        {tailText ? (
          <>
            <span className="mx-1.5 inline-block rounded border border-caution/40 bg-caution/10 px-1.5 py-0.5 text-[11px] font-medium text-ink align-baseline">
              Not read by this model (128-token limit)
            </span>
            <span className="text-muted/65">{tailText}</span>
          </>
        ) : null}
      </div>
      {activeSpan ? (
        <div
          id={explanationId}
          data-highlight-explanation-card=""
          role="status"
          onMouseEnter={cancelHoverClose}
          onMouseLeave={scheduleHoverClose}
          onFocus={cancelHoverClose}
          onBlur={scheduleHoverClose}
          style={{
            left: `${popoverPos.left}px`,
            top: `${popoverPos.top}px`,
            transform: popoverPos.placeAbove ? "translateY(-100%)" : undefined,
          }}
          className={cn(
            "absolute z-30 w-[min(310px,calc(100%-16px))] rounded-xl border bg-white p-3.5 text-left shadow-soft",
            activeSpan.direction === "credible" ? "border-credible/40" : "border-critical/40",
          )}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="break-words text-sm font-semibold text-ink">{activeSpan.text}</p>
              <p className={cn("mt-0.5 text-xs font-semibold", activeSpan.direction === "credible" ? "text-credible" : "text-critical")}>
                {modelName ? `${modelName} · ` : ""}#{activeSpan.rank} ·{" "}
                {activeSpan.direction === "credible" ? "Credible" : "Not credible"} ({Math.round(activeSpan.weight * 100)}%)
              </p>
            </div>
            {pinnedId === activeSpan.id ? (
              <button
                type="button"
                className="shrink-0 rounded-full px-2 py-0.5 text-xs font-medium text-muted transition-colors hover:bg-canvas hover:text-ink focus-visible:outline-primary"
                onClick={() => setPinnedId(null)}
              >
                Close
              </button>
            ) : null}
          </div>
          <p className="mt-2 text-xs leading-relaxed text-muted">{activeSpan.explanation}</p>
          <p className="mt-1.5 text-[11px] italic text-muted">
            Measured in this exact sentence spot — if the same words appear later in a different context, they can push the model differently.
          </p>
        </div>
      ) : null}
    </div>
  );
}
