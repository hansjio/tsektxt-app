"use client";

import { useEffect, useState } from "react";
import { FlaskConical, PanelRightClose, PanelRightOpen } from "lucide-react";
import { AnimatedToastStack, type AnimatedToast } from "@/components/beui/animated-toast-stack";
import { Drawer, DrawerClose, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle, DrawerTrigger } from "@/components/beui/drawer";
import { AnalysisProgress } from "@/components/checker/AnalysisProgress";
import { TextAnalysisEditor } from "@/components/checker/TextAnalysisEditor";
import { AnalysisResults } from "@/components/results/AnalysisResults";
import { EmptyState } from "@/components/states/EmptyState";
import { ErrorState } from "@/components/states/ErrorState";
import { Button } from "@/components/ui/button";
import { brand } from "@/config/brand";
import { analyzeText } from "@/lib/api/analysis";
import { cn } from "@/lib/utils";
import type { AnalysisResult } from "@/types/analysis";

function ResearchDemoBanner() {
  return (
    <div className="flex items-start gap-2 rounded-xl border border-caution/30 bg-caution/8 px-4 py-2.5 text-sm text-ink">
      <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-caution" aria-hidden="true" />
      <span className="text-muted">
        <strong className="text-ink">Research prototype, not a fact-checker.</strong> Three models provide separate outputs; none is ranked. Their verdicts reflect patterns in training labels and are not evidence that a claim is true or false. Verify claims with independent sources.
      </span>
    </div>
  );
}

export function CheckerWorkspace({ initialText = "" }: { initialText?: string }) {
  const SESSION_KEY = "tsektxt_active_checker_v2";
  const [text, setText] = useState(initialText);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [resultsOpen, setResultsOpen] = useState(true);
  const [resultDrawerOpen, setResultDrawerOpen] = useState(false);
  const [applyCleaning, setApplyCleaning] = useState(true);
  const [sampleIndex, setSampleIndex] = useState(0);
  const [toasts, setToasts] = useState<AnimatedToast[]>([]);

  useEffect(() => {
    if (initialText) return;
    const timer = window.setTimeout(() => {
      try {
        const saved = window.sessionStorage.getItem(SESSION_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as { text?: string; result?: AnalysisResult | null; applyCleaning?: boolean };
          if (parsed.text) setText(parsed.text);
          if (parsed.result) setResult(parsed.result);
          if (typeof parsed.applyCleaning === "boolean") setApplyCleaning(parsed.applyCleaning);
        }
      } catch {
        // ignore storage errors
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [initialText]);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(SESSION_KEY, JSON.stringify({ text, result, applyCleaning }));
    } catch {
      // ignore storage errors
    }
  }, [text, result, applyCleaning]);

  useEffect(() => {
    function handleDashboardDrawerOpen(event: Event) {
      const detail = (event as CustomEvent<{ drawer: string }>).detail;
      if (detail?.drawer !== "results") setResultDrawerOpen(false);
    }
    window.addEventListener("tsek:dashboard-drawer-open", handleDashboardDrawerOpen);
    return () => window.removeEventListener("tsek:dashboard-drawer-open", handleDashboardDrawerOpen);
  }, []);

  function updateResultDrawerOpen(open: boolean) {
    setResultDrawerOpen(open);
    if (open) window.dispatchEvent(new CustomEvent("tsek:dashboard-drawer-open", { detail: { drawer: "results" } }));
  }

  async function runAnalysis(overrideCleaning?: boolean, overrideText?: string) {
    const cleanFlag = typeof overrideCleaning === "boolean" ? overrideCleaning : applyCleaning;
    const inputToScore = typeof overrideText === "string" ? overrideText : text;
    if (typeof overrideCleaning === "boolean") setApplyCleaning(overrideCleaning);
    setError("");
    if (!inputToScore.trim()) {
      const message = "Paste a post first (or click Load sample).";
      setError(message);
      setToasts([{ id: "analysis-empty", title: "Nothing to check", description: message, status: "error", duration: 4200 }]);
      return;
    }
    setLoading(true);
    setToasts([{
      id: "analysis-loading",
      title: cleanFlag ? "Cleaning & running 3 models" : "Running 3 models on raw text",
      description: "Predictions plus Integrated Gradients + live masking. This can take a moment on a CPU.",
      status: "loading",
      duration: 0,
    }]);
    try {
      const next = await analyzeText(inputToScore, { applyCleaning: cleanFlag });
      setText(next.sourceText); // keep inline highlight offsets aligned with what the models actually read
      setResult(next);
      setToasts([{ id: `analysis-ready-${next.id}`, title: "Results ready", description: "Saved to History in this browser.", status: "success", duration: 4200 }]);
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "Analysis failed.";
      setError(message);
      setToasts([{ id: "analysis-error", title: "Analysis failed", description: message, status: "error", duration: 5200 }]);
    } finally {
      setLoading(false);
    }
  }

  function loadSample() {
    setText(brand.samples[sampleIndex % brand.samples.length]);
    setResult(null);
    setError("");
    setToasts([{ id: "sample-loaded", title: "Synthetic example loaded", description: "Demonstration text, not a real post or study record.", status: "success", duration: 3500 }]);
    setResultsOpen(true);
    setSampleIndex((i) => i + 1);
  }

  function updateText(nextText: string) {
    setText(nextText);
    setResult(null);
    setError("");
  }

  return (
    <div className={cn("relative grid gap-5", resultsOpen ? "xl:grid-cols-[minmax(560px,1fr)_440px]" : "xl:grid-cols-1")}>
      <AnimatedToastStack toasts={toasts} onDismiss={(id) => setToasts((items) => items.filter((t) => t.id !== id))} />
      <div className="absolute right-0 top-0 z-10 hidden xl:block">
        <Button
          variant="secondary"
          onClick={() => setResultsOpen((v) => !v)}
          aria-expanded={resultsOpen}
          aria-controls="analysis-result-sidebar"
          aria-label={resultsOpen ? "Hide result panel" : "Show result panel"}
          className="min-h-10 w-10 px-0"
          title={resultsOpen ? "Hide result panel" : "Show result panel"}
        >
          {resultsOpen ? <PanelRightClose className="h-4 w-4" /> : <PanelRightOpen className="h-4 w-4" />}
        </Button>
      </div>
      <div className="absolute -top-3 right-0 z-10 xl:hidden">
        <Drawer open={resultDrawerOpen} onOpenChange={updateResultDrawerOpen}>
          <DrawerTrigger asChild>
            <Button variant="secondary" aria-label="Show results" className="min-h-10 gap-2 px-3" title="Show results">
              <PanelRightOpen className="h-4 w-4" aria-hidden="true" />
              <span className="text-xs font-semibold">Results</span>
              {result ? (
                <span className="absolute -right-1 -top-1 flex h-3 w-3" aria-label="New results available">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-critical/50" />
                  <span className="relative inline-flex h-3 w-3 rounded-full bg-critical" />
                </span>
              ) : null}
            </Button>
          </DrawerTrigger>
          <DrawerContent side="right" size="min(92vw,32rem)" className="z-[90] px-4">
            <DrawerHeader className="flex items-start justify-between gap-3">
              <div>
                <DrawerTitle>Analysis results</DrawerTitle>
                <DrawerDescription>Three verdicts, highlights and explanations</DrawerDescription>
              </div>
              <DrawerClose aria-label="Close results" />
            </DrawerHeader>
            <div className="result-scrollbar min-h-0 flex-1 overflow-y-auto py-4">
              <ResultPanelContent loading={loading} error={error} result={result} onRerunWithCleaning={(flag, raw) => void runAnalysis(flag, raw)} />
            </div>
          </DrawerContent>
        </Drawer>
      </div>
      <div className="mx-auto w-full max-w-3xl space-y-4 pt-10 xl:pt-0">
        <ResearchDemoBanner />
        <TextAnalysisEditor
          value={text}
          onChange={updateText}
          onAnalyze={() => void runAnalysis()}
          onLoadSample={loadSample}
          applyCleaning={applyCleaning}
          onToggleCleaning={setApplyCleaning}
          loading={loading}
          result={result}
        />
      </div>
      {resultsOpen ? (
        <aside
          id="analysis-result-sidebar"
          className="result-scrollbar hidden space-y-4 xl:-my-6 xl:sticky xl:top-0 xl:block xl:h-[calc(100vh+3rem)] xl:overflow-auto xl:border-l xl:border-border/70 xl:bg-white xl:px-4 xl:py-5"
          aria-label="Result panel"
        >
          <ResultPanelContent loading={loading} error={error} result={result} onRerunWithCleaning={(flag, raw) => void runAnalysis(flag, raw)} />
        </aside>
      ) : null}
    </div>
  );
}

function ResultPanelContent({
  loading,
  error,
  result,
  onRerunWithCleaning,
}: {
  loading: boolean;
  error: string;
  result: AnalysisResult | null;
  onRerunWithCleaning: (applyCleaning: boolean, rawText: string) => void;
}) {
  return (
    <div className="space-y-4">
      {loading ? <AnalysisProgress /> : null}
      {error ? <ErrorState title="Analysis could not finish" description={error} /> : null}
      {!loading && !error && result ? (
        <AnalysisResults result={result} onRerunWithCleaning={onRerunWithCleaning} cleaningBusy={loading} />
      ) : !loading && !error ? (
        <EmptyState title="Add a post to see results" description="Paste a Taglish election post (or load a dummy one), then run the check to see all three verdicts and highlighted words." />
      ) : null}
    </div>
  );
}
