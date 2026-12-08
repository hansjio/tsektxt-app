import { CleaningSummary } from "@/components/results/CleaningSummary";
import { ExplainWhyCard } from "@/components/results/ExplainWhyCard";
import { ExportResultActions } from "@/components/results/ExportResultActions";
import { FactorList } from "@/components/results/FactorList";
import { FeedbackDialog } from "@/components/results/FeedbackDialog";
import { HighlightedText } from "@/components/results/HighlightedText";
import { MentionsSummary } from "@/components/results/MentionsSummary";
import { ModelComparison } from "@/components/results/ModelComparison";
import { ResponsibleUseNotice } from "@/components/results/ResponsibleUseNotice";
import { ResultSummaryCard } from "@/components/results/ResultSummaryCard";
import { ResultAccordion } from "@/components/results/ResultAccordion";
import { VerifyNextSteps } from "@/components/results/VerifyNextSteps";
import type { AnalysisResult } from "@/types/analysis";

export function AnalysisResults({
  result,
  summaryVariant = "default",
  onRerunWithCleaning,
  cleaningBusy = false,
}: {
  result: AnalysisResult;
  summaryVariant?: "default" | "plain";
  onRerunWithCleaning?: (applyCleaning: boolean, rawText: string) => void;
  cleaningBusy?: boolean;
}) {
  const cleaningModified =
    (result.cleanLog?.length ?? 0) > 0 ||
    Boolean(result.rawText && (result.cleanedText ?? result.sourceText) && result.rawText !== (result.cleanedText ?? result.sourceText));
  const openCleaningByDefault = result.cleaningApplied === false || cleaningModified;

  return (
    <section className="space-y-4" aria-label="Analysis results">
      <ResultSummaryCard result={result} variant={summaryVariant} />
      <ResultAccordion
        key={`why-${result.id}`}
        title="Why did the models lean this way?"
        description="Plain-language context from the three classifiers' outputs"
        defaultOpen
      >
        <ExplainWhyCard result={result} />
      </ResultAccordion>
      <ResultAccordion
        key={`factors-${result.id}`}
        title="Key phrases & hide-phrase check"
        description="Strongest wording clues per model and how the score shifts when the top phrase is hidden"
        defaultOpen
      >
        <FactorList spans={result.highlightedSpans} models={result.models} />
      </ResultAccordion>
      <ResultAccordion
        key={`highlights-${result.id}`}
        title="Highlighted source text"
        description="See which phrases pushed each model toward Credible or Not credible"
        defaultOpen
      >
        <HighlightedText text={result.sourceText} spans={result.highlightedSpans} models={result.models} />
      </ResultAccordion>
      <ResultAccordion
        key={`cleaning-${result.id}`}
        title="Text cleaning & preprocessing"
        description="Deterministic normalization before model scoring"
        defaultOpen={openCleaningByDefault}
      >
        <CleaningSummary
          cleanLog={result.cleanLog}
          cleanSteps={result.cleanSteps}
          cleanerVersion={result.cleanerVersion}
          cleaningApplied={result.cleaningApplied ?? true}
          rawText={result.rawText}
          cleanedText={result.cleanedText ?? result.sourceText}
          onRerunWithCleaning={onRerunWithCleaning}
          busy={cleaningBusy}
        />
      </ResultAccordion>
      {result.mentions ? (
        <ResultAccordion title="Named entities & source mentions" description="Descriptive context only — does not score credibility">
          <MentionsSummary mentions={result.mentions} />
        </ResultAccordion>
      ) : null}
      <ResultAccordion title="Three-model comparison" description="Side-by-side phrase clues, plus calibration & raw token metrics for reviewers">
        <ModelComparison
          models={result.models}
          igSteps={result.igSteps}
          maxLength={result.maxLength}
          text={result.sourceText}
          spans={result.highlightedSpans}
        />
      </ResultAccordion>
      <ResultAccordion title="Responsible use" description="What this research demo can and cannot do">
        <ResponsibleUseNotice />
      </ResultAccordion>
      <ResultAccordion title="Verify next steps" description="Actions to take before sharing">
        <VerifyNextSteps mentions={result.mentions} />
      </ResultAccordion>
      <ResultAccordion title="Feedback" description="Your notes, saved only in this browser">
        <FeedbackDialog analysisId={result.id} />
      </ResultAccordion>
      <ExportResultActions result={result} />
    </section>
  );
}
