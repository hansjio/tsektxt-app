import Link from "next/link";
import { ArrowRight, BrainCircuit, Languages, SearchCheck, ShieldQuestion } from "lucide-react";
import { Card } from "@/components/ui/card";

const sections = [
  {
    icon: SearchCheck,
    title: "What the checker does",
    text: "Three fine-tuned classifiers label a Taglish election post as credible or not credible. Labels follow the source (fact-checkers and news outlets), so a verdict says how a post resembles what those sources labelled. It does not verify the claim itself.",
  },
  {
    icon: Languages,
    title: "What Taglish means here",
    text: "Filipino-English code-mixed language common in social posts, captions and comment threads.",
  },
  {
    icon: BrainCircuit,
    title: "Three models, not ranked",
    text: "RoBERTa-Tagalog, mBERT and XLM-RoBERTa, fine-tuned across three seeds (42, 43, 44) at 128 tokens on leakage-free v2 news splits. On Taglish-245, RoBERTa-Tagalog was not statistically distinguishable from a 128-word trigram TF-IDF baseline (Holm-adjusted McNemar p = 0.405), so the demo shows all three side by side.",
  },
  {
    icon: ShieldQuestion,
    title: "How the phrase highlights are made",
    text: "Syntax-grouped Phrase Integrated Gradients (Captum) scores multi-word phrases along the not-credible minus credible logit margin, while quarantining isolated function words into diagnostics. It shows what a model relied on, not whether the post is false.",
  },
];

// Implementation details live here, not in the thesis (the paper describes the demo only at a high level).
const howItWorks = [
  "Deterministic plain-text cleaning (v2.0.0-rev2026-12-07) normalizes spacing, strips HTML/OOXML/paired Markdown wrappers, and preserves negation, quotes, hashtags, and URLs identically across training, evaluation, and this live app.",
  "The three Revision v2 models (loaded locally from models/revision_v2_2026-12-07 or pinned Hugging Face releases) run on this computer. No text leaves the computer.",
  "A FastAPI back end runs the models and reuses the thesis's Phrase Integrated Gradients and post-hoc entity mention extractors; this Next.js page shows the results.",
  "Phrase Integrated Gradients groups subword attributions into contiguous spans around attribution verbs, negations, and complements, quarantines isolated function words into diagnostics, and flags wording-sensitive cases when excluded function words exceed 50%. Steps start at 100 and double up to 800 until completeness error is at most 5%.",
  "Percentages: validation temperature scaling (T = 1.5831 RoBERTa-Tagalog, 1.3256 mBERT, 1.5721 XLM-R) halves internal news ECE-15 (0.013–0.017) without changing verdicts. Raw uncalibrated percentages and IG diagnostics live inside the collapsible Technical details toggle.",
  "Posts under 100 words get a low-reliability note, because roughly 90% of training news articles have 100 words or more. Post-hoc entity and source mentions are extracted strictly after scoring for descriptive context only.",
];

const steps = [
  ["Clean & tokenize", "Your paste is cleaned deterministically. Each model reads up to 128 tokens; any truncated tail is shown."],
  ["Three calibrated verdicts", "Each model returns credible / not credible (not credible is class 0) with temperature-scaled and raw probabilities."],
  ["Phrase IG & entities", "Syntax-grouped phrase highlights, excluded function-word diagnostics, and post-hoc entity mentions are shown side by side."],
];

export function MethodologyContent({ compact = false }: { compact?: boolean }) {
  return (
    <>
      <div className={compact ? "grid gap-3 md:grid-cols-2" : "mt-10 grid gap-4 md:grid-cols-2"}>
        {sections.map((section) => {
          const Icon = section.icon;
          return (
            <Card key={section.title} className="p-5">
              <Icon className="h-6 w-6 text-primary" aria-hidden="true" />
              <h2 className="mt-4 text-xl font-semibold">{section.title}</h2>
              <p className="mt-2 text-muted">{section.text}</p>
            </Card>
          );
        })}
      </div>
      <section className="mt-10 rounded-[1.75rem] border border-white/70 bg-white/70 p-6 shadow-sm backdrop-blur">
        <h2 className="text-2xl font-semibold">How a result should be read</h2>
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {steps.map(([title, text], index) => (
            <div key={title} className="rounded-[1.25rem] bg-white/55 p-4">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-ink font-semibold text-white">{index + 1}</span>
              <h3 className="mt-4 font-semibold">{title}</h3>
              <p className="mt-2 text-sm text-muted">{text}</p>
            </div>
          ))}
        </div>
      </section>
      {!compact && (
        <section className="mt-6 rounded-[1.75rem] border border-border bg-white/55 p-6">
          <h2 className="text-xl font-semibold">How the demo works</h2>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted">
            {howItWorks.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </section>
      )}
      <section className="mt-6 rounded-[1.75rem] border border-caution/30 bg-caution/5 p-6">
        <h2 className="text-xl font-semibold">Limits</h2>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted">
          <li>Out-of-domain Taglish macro-F1 remains modest (0.49–0.55 across 3 seeds), with high seed variance for RoBERTa-Tagalog and weak negation sensitivity (0/3 flips on short assertion probes).</li>
          <li>Trained on long news articles (over 92% exceed 128 tokens); short social posts are outside that range, so verdicts can still be confident and wrong.</li>
          <li>Labels come from news publishers (training) vs. researcher claim checks (Taglish benchmark), so models still pick up stylistic cues.</li>
          <li>Validation temperature scaling improves calibration on held-out news articles (ECE-15 0.013–0.017) yet out-of-domain Taglish ECE-15 remains high (0.184–0.394), so high confidence on short social posts is flagged as a weak signal.</li>
        </ul>
        <Link href="/research" className="mt-5 inline-flex min-h-10 items-center rounded-lg bg-white px-4 py-2 text-sm font-semibold text-primary">
          See the study findings and predictor tests <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
        </Link>
      </section>
      <Link href="/checker" className="mt-8 inline-flex min-h-11 items-center rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white">
        Open the checker <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
      </Link>
    </>
  );
}
