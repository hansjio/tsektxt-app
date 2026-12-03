import Link from "next/link";
import { AlertTriangle, ArrowRight, CheckCircle2, FlaskConical, Microscope, ShieldAlert } from "lucide-react";
import { Card } from "@/components/ui/card";

const dataCards = [
  ["260", "AI-labeled rows in the current test file"],
  ["207", "with text copied from a social-media post"],
  ["9", "AI-labeled not-credible rows in those 207 posts"],
  ["300–500", "planned test-set size; not yet reached"],
];

const skippedReasons = [
  ["Opinion or no checkable claim", "288"],
  ["Unsure", "123"],
  ["Evidence not opened", "13"],
  ["Fully English", "8"],
  ["Post gone or text differs", "7"],
  ["Too short after cleaning", "5"],
  ["Other language", "4"],
  ["Outside the date window", "4"],
  ["Text differs", "2"],
  ["Off topic", "2"],
];

const predictorChecks = [
  {
    title: "Post text only",
    result: "ROC AUC 0.597; label-shuffle p = 0.0619",
    interpretation: "The content feature set did not show reliable separation from chance at the stated test threshold. The highest-ranked proxies were Tagalog-function-word ratio, question mark, and URL presence, but their importance intervals include zero. They are exploratory associations, not dependable warning signs.",
  },
  {
    title: "Remove URL presence",
    result: "ROC AUC 0.577; label-shuffle p = 0.1149",
    interpretation: "Removing has_url did not uncover a stronger content signal. This sensitivity check also remains compatible with chance.",
  },
  {
    title: "Post text plus source metadata",
    result: "ROC AUC 0.844; label-shuffle p = 0.001",
    interpretation: "Source type was the strongest feature (permutation AUC drop 0.217; 95% bootstrap interval 0.135–0.383), but this is not a credible predictor result. The source/collection route is entangled with which items received which AI labels, so the score can reflect selection rather than post credibility.",
  },
  {
    title: "Text origin by itself",
    result: "ROC AUC 0.835 (95% CI 0.765–0.901)",
    interpretation: "31 of the 42 AI not-credible labels occur in the 46 rows quoting fact-check articles. This is a collection/text-origin artifact. Those quotations are secondary evidence material, not original user-post text, and must not be described as a telltale post cue.",
  },
];

const stressTests = [
  {
    title: "Name replacement and masking",
    result: "First batch only: 83 of 152 posts had a usable name match. XLM-R changed its label on 16.9% overall and 29.7% of 37 Robredo posts; the other two models changed less often overall.",
    note: "This is a sensitivity test: changing a candidate name can change a model output. It does not show which output is correct or establish unfair treatment. It has not been rerun on the current 260-row file.",
  },
  {
    title: "Integrated Gradients attribution checks",
    result: "Attributions were computed for the first 152-row batch only, with a completeness tolerance of 5%.",
    note: "Highlights show which tokens affected a model score. They do not explain whether a claim is true. No final-batch Taglish attribution run is available yet.",
  },
  {
    title: "Confidence under domain shift",
    result: "On the mixed 260-row file, median raw confidence on wrong predictions was 0.993–0.999 across the three models. After news-set temperature scaling it was still 0.962–0.974.",
    note: "Calibration was fitted on internal news validation data. It does not make confidence calibrated for Taglish posts; the high confidence on errors is a reason not to treat percentages as certainty.",
  },
];

function MetricBar({ label, value, max = 1, detail }: { label: string; value: number; max?: number; detail: string }) {
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
        <span className="font-medium">{label}</span>
        <span className="tabular-nums text-muted">{detail}</span>
      </div>
      <div className="h-3 overflow-hidden rounded-full bg-canvas" role="img" aria-label={`${label}: ${detail}`}>
        <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(0, Math.min(100, (value / max) * 100))}%` }} />
      </div>
    </div>
  );
}

export function ResearchFindingsContent() {
  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <header>
        <p className="flex items-center gap-2 text-sm font-semibold text-primary"><Microscope className="h-4 w-4" aria-hidden="true" /> Study findings</p>
        <h1 className="mt-3 text-4xl font-black tracking-tight sm:text-5xl">What the evidence supports</h1>
        <p className="mt-4 max-w-4xl text-lg text-muted">
          The study tests whether models trained on source-labeled Philippine news transfer to short election posts in Taglish. This page records the current supplementary analysis and the limits that matter for interpreting it.
        </p>
        <p className="mt-2 text-xs text-muted">Snapshot: 260-row dataset and model results from 2026-12-02; predictor checks rerun on 2026-12-04 with engagement excluded. Replace these values when the expanded 300–500-row set is frozen.</p>
      </header>

      <section className="rounded-2xl border border-caution/40 bg-caution/10 p-5" aria-labelledby="status-heading">
        <h2 id="status-heading" className="flex items-center gap-2 text-xl font-bold"><AlertTriangle className="h-5 w-5" aria-hidden="true" /> Current status: exploratory</h2>
        <p className="mt-2 text-sm leading-6 text-muted">
          The current file has AI-assigned labels supported by opened evidence links and short quotes; researchers have not independently verified them. Its labels describe the claim in a social-media post, while fact-check and news pages serve as evidence. The planned 300–500 post set is not complete. Do not use the checker verdict as a fact-check.
        </p>
      </section>

      <section aria-labelledby="internal-heading">
        <div className="mb-4">
          <h2 id="internal-heading" className="text-2xl font-bold">Internal news results and transfer checks</h2>
          <p className="mt-1 text-sm text-muted">This is a separate test of source-labeled news articles. Its scores measure agreement with publisher-based labels, not claim verification.</p>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="p-5">
            <h3 className="font-semibold">Internal test set (n = 3,803)</h3>
            <div className="mt-4 space-y-4">
              <MetricBar label="RoBERTa-Tagalog" value={0.9450} detail="accuracy 0.945" />
              <MetricBar label="mBERT" value={0.9301} detail="accuracy 0.930" />
              <MetricBar label="XLM-RoBERTa" value={0.9427} detail="accuracy 0.943" />
              <MetricBar label="TF-IDF baseline" value={0.9258} detail="accuracy 0.926" />
            </div>
            <p className="mt-3 text-sm text-muted">RoBERTa-Tagalog and XLM-RoBERTa are statistically tied (McNemar p = 0.550). Holm-adjusted tests find both transformers differ from mBERT; this does not make any model a truth detector.</p>
          </Card>
          <Card className="p-5">
            <h3 className="font-semibold">Internal style and short-text checks</h3>
            <ul className="mt-3 space-y-3 text-sm leading-6 text-muted">
              <li><strong className="text-ink">Short inputs:</strong> keeping the first 15 words of internal news reduced accuracy to 0.688–0.713; first 30 words gave 0.826–0.860. This is a controlled truncation test on news, not proof that length alone causes poor social-post results.</li>
              <li><strong className="text-ink">Source-style shortcut:</strong> a TF-IDF model using only the last 12 words reached 0.831 accuracy, compared with 0.948 on full text. This shows that publisher wording can carry the source label.</li>
              <li><strong className="text-ink">Interpretation:</strong> strong internal scores can coexist with poor performance on the separate short-post set.</li>
            </ul>
          </Card>
        </div>
      </section>

      <section aria-labelledby="data-heading">
        <div className="mb-4">
          <h2 id="data-heading" className="text-2xl font-bold">What is in the current file</h2>
          <p className="mt-1 text-sm text-muted">Counts below describe the available file, not all election discussion online.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {dataCards.map(([value, label]) => (
            <Card key={value} className="p-5">
              <p className="text-3xl font-black tabular-nums">{value}</p>
              <p className="mt-2 text-sm text-muted">{label}</p>
            </Card>
          ))}
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <Card className="p-5">
            <h3 className="font-semibold">Text origin and provisional labels</h3>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[26rem] text-left text-sm">
                <thead><tr className="border-b border-border text-muted"><th className="py-2 pr-3">Rows</th><th className="py-2 pr-3">Credible (AI)</th><th className="py-2 pr-3">Not credible (AI)</th><th className="py-2">Use</th></tr></thead>
                <tbody>
                  <tr className="border-b border-border/70"><td className="py-2 pr-3">207 post-origin</td><td className="py-2 pr-3">198</td><td className="py-2 pr-3">9</td><td className="py-2">Primary post-text set</td></tr>
                  <tr className="border-b border-border/70"><td className="py-2 pr-3">46 fact-check quotes</td><td className="py-2 pr-3">15</td><td className="py-2 pr-3">31</td><td className="py-2">Secondary only</td></tr>
                  <tr><td className="py-2 pr-3">7 unclear/embed</td><td className="py-2 pr-3">5</td><td className="py-2 pr-3">2</td><td className="py-2">Resolve origin</td></tr>
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-sm text-muted">The 207-row core has only 9 AI not-credible labels, so class-specific conclusions are unstable. The 46 fact-check quotations cannot stand in for the original user post.</p>
          </Card>
          <Card className="p-5">
            <h3 className="font-semibold">Model performance on the mixed 260 rows</h3>
            <p className="mt-1 text-sm text-muted">Models were trained on long news articles. On this short-post file they mostly flag posts as not credible, including many AI-labeled credible posts.</p>
            <div className="mt-4 space-y-4">
              <MetricBar label="RoBERTa-Tagalog accuracy" value={0.2269} detail="0.227" />
              <MetricBar label="mBERT accuracy" value={0.1692} detail="0.169" />
              <MetricBar label="XLM-RoBERTa accuracy" value={0.2038} detail="0.204" />
              <MetricBar label="Always predict credible" value={0.8385} detail="0.838 majority baseline" />
            </div>
            <p className="mt-3 text-sm text-muted">These compare model outputs with provisional AI labels. They do not estimate truth detection. Strict post-origin accuracy is 0.077–0.140 versus a 0.957 majority baseline, but its 9-item minority class is too small for stable inference.</p>
          </Card>
        </div>
        <details className="mt-4 rounded-xl border border-border bg-white/60 p-5">
          <summary className="cursor-pointer font-semibold">Where did the other candidates go?</summary>
          <p className="mt-2 text-sm text-muted">Across batches 1 and 2, 716 unique candidate IDs yielded 260 AI labels and 456 skipped or unlabeled candidates. The older 448 eligible / 152 labeled / 291 skipped counts describe batch 1 only.</p>
          <div className="mt-3 grid gap-x-8 gap-y-1 text-sm sm:grid-cols-2">
            {skippedReasons.map(([reason, count]) => <div key={reason} className="flex justify-between gap-3 border-b border-border/60 py-1"><span>{reason}</span><span className="font-semibold tabular-nums">{count}</span></div>)}
          </div>
          <p className="mt-3 text-xs text-muted">These are screening/AI skip reasons for review; they are not human exclusion decisions. The funnel and rationale source is `results/taglish_final2/diagnostics_a.json`.</p>
        </details>
      </section>

      <section aria-labelledby="predictors-heading">
        <div className="mb-4">
          <h2 id="predictors-heading" className="text-2xl font-bold">Top predictors: what was tested and what we learned</h2>
          <p className="mt-1 max-w-4xl text-sm text-muted">“Top predictor” means a feature associated with the provisional labels in this selected file. It does not mean a sign that a user post is actually false.</p>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          {predictorChecks.map((check) => (
            <Card key={check.title} className="p-5">
              <h3 className="text-lg font-semibold">{check.title}</h3>
              <p className="mt-2 font-semibold text-primary">{check.result}</p>
              <p className="mt-3 text-sm leading-6 text-muted">{check.interpretation}</p>
            </Card>
          ))}
        </div>
        <Card className="mt-4 border-caution/40 bg-caution/5 p-5">
          <h3 className="font-semibold">Resolution of the “top predictors” question</h3>
          <p className="mt-2 text-sm leading-6 text-muted">
            No stable, generalizable telltale word or source has been established. The content-only model is weak; the strong source/text-origin associations are entangled with collection and quotation route. Engagement counts are descriptive only and are not used as labels or model inputs. The honest defense answer is that the study tested candidate cues and found the current data cannot support a reliable predictor claim.
          </p>
        </Card>
        <Card className="mt-4 p-5">
          <h3 className="font-semibold">Collection route explains much of the source signal</h3>
          <p className="mt-2 text-sm leading-6 text-muted">
            Of 86 rows collected through a fact-check link, 37 (43.0%) received an AI not-credible label. Among 174 rows without that link route, 5 (2.9%) did. Source metadata predicts the fact-check-link route with ROC AUC 0.910. Within-route content models failed the minimum class-count rule, so the data cannot separate a source effect from the collection path. A missing link or particular outlet is not evidence that an individual post is false.
          </p>
        </Card>
      </section>

      <section aria-labelledby="stress-heading">
        <div className="mb-4">
          <h2 id="stress-heading" className="text-2xl font-bold">Other checks and experiments</h2>
          <p className="mt-1 text-sm text-muted">These help explain model behavior. None independently verifies a post’s claim.</p>
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          {stressTests.map((test) => (
            <Card key={test.title} className="p-5">
              <h3 className="font-semibold">{test.title}</h3>
              <p className="mt-2 text-sm font-medium">{test.result}</p>
              <p className="mt-3 text-sm leading-6 text-muted">{test.note}</p>
            </Card>
          ))}
        </div>
      </section>

      <section aria-labelledby="next-heading" className="grid gap-4 md:grid-cols-2">
        <Card className="p-5">
          <h2 id="next-heading" className="flex items-center gap-2 text-xl font-bold"><ShieldAlert className="h-5 w-5 text-caution" aria-hidden="true" /> Open gaps before submission</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            <li className="flex gap-2"><span aria-hidden="true">•</span><span>Expand beyond 260 rows to the planned 300–500, keeping original-post text separate from quoted fact-check text.</span></li>
            <li className="flex gap-2"><span aria-hidden="true">•</span><span>Resolve the 7 blank/embed-derived origins and preserve a direct post URL and evidence trail per item.</span></li>
            <li className="flex gap-2"><span aria-hidden="true">•</span><span>Re-run final-set predictor, model, name-sensitivity and attribution analyses after the set is frozen; current name and IG results are first-batch only.</span></li>
            <li className="flex gap-2"><span aria-hidden="true">•</span><span>Account for repeated evidence pages: 50 posts share a page with another post across 21 reused pages. Group by claim/evidence page in a sensitivity analysis.</span></li>
            <li className="flex gap-2"><span aria-hidden="true">•</span><span>Keep all engagement counts descriptive. Do not use them to create labels or as predictors.</span></li>
          </ul>
        </Card>
        <Card className="p-5">
          <h2 className="flex items-center gap-2 text-xl font-bold"><CheckCircle2 className="h-5 w-5 text-credible" aria-hidden="true" /> Defense-ready wording</h2>
          <blockquote className="mt-3 border-l-4 border-primary/40 pl-4 text-sm leading-6 text-muted">
            “The models scored well on source-labeled news, but that did not transfer to the current short-post test file. Our content-only analysis did not identify a reliable telltale cue. A source-based signal was stronger, but it tracks how posts entered the sample and whether text was quoted from a fact-check. We therefore do not claim a misinformation detector or a general predictor. The supplementary labels are AI-assisted and still provisional.”
          </blockquote>
          <p className="mt-3 text-xs text-muted">Before the final defense, replace “current” and the sample counts with results from the frozen, expanded set.</p>
        </Card>
      </section>

      <section className="rounded-2xl border border-border bg-white/60 p-5">
        <h2 className="flex items-center gap-2 text-xl font-bold"><FlaskConical className="h-5 w-5 text-primary" aria-hidden="true" /> Reproducibility trail</h2>
        <p className="mt-2 text-sm leading-6 text-muted">The 260-row summaries come from the supplementary-set report, saved prediction files, predictor ranking, route checks and sensitivity analysis in the training repository: <code>results/taglish_final2/</code>. First-batch name and Integrated Gradients checks are under <code>results/taglish/</code>. The participant-level workbook stays private and is not part of this app.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href="/methodology" className="inline-flex min-h-10 items-center rounded-lg bg-white px-4 py-2 text-sm font-semibold text-primary">Read methods <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" /></Link>
          <Link href="/checker" className="inline-flex min-h-10 items-center rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white">Open research demo <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" /></Link>
        </div>
      </section>
    </div>
  );
}
