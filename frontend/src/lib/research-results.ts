import { z } from "zod";

export const modelNames = {
  "roberta-tagalog": "RoBERTa-Tagalog",
  mbert: "mBERT",
  xlmr: "XLM-RoBERTa",
  "always-not-credible": "Always predict not credible",
  tfidf: "TF-IDF baseline",
} as const;

const count = z.number().int().nonnegative();
const probability = z.number().min(0).max(1);
const difference = z.number().min(-1).max(1);
const cueName = z.string().trim().min(1).max(100);
const matrixRow = z.tuple([count, count]);
const modelMetrics = z.strictObject({
  accuracy: probability,
  balanced_accuracy: probability.optional(),
  macro_f1: probability.optional(),
  weighted_f1: probability.optional(),
  mcc: difference.optional(),
  not_credible_recall: probability.optional(),
  credible_recall: probability.optional(),
  roc_auc_not_credible: probability.optional(),
  average_precision_not_credible: probability.optional(),
  confusion_0_1: z.tuple([matrixRow, matrixRow]).optional(),
});
const modelTable = z.strictObject({
  "roberta-tagalog": modelMetrics,
  mbert: modelMetrics,
  xlmr: modelMetrics,
  "always-not-credible": modelMetrics.optional(),
  tfidf: modelMetrics.optional(),
});
const counts = z.strictObject({ n: count.min(1), credible: count, not_credible: count });
const validCounts = (row: z.infer<typeof counts>) => row.credible + row.not_credible === row.n;
const group = counts.extend({ metrics: modelTable }).refine(validCounts);
const errorGroup = counts.extend({ metrics: modelTable, category: cueName }).refine(validCounts);
const supportedGroups = z.array(errorGroup).max(30).optional();

const cue = z.strictObject({
  cue: cueName,
  n_present: count,
  n_absent: count,
  not_credible_present: count,
  not_credible_absent: count,
  risk_difference: difference,
  adjusted_risk_difference: difference.nullable(),
  bootstrap_ci: z.tuple([difference, difference]).nullable(),
  overlap_batches: count.optional(),
  overlap_n: count.optional(),
}).refine((row) =>
  row.not_credible_present <= row.n_present &&
  row.not_credible_absent <= row.n_absent &&
  (!row.bootstrap_ci || row.bootstrap_ci[0] <= row.bootstrap_ci[1]),
);

const masking = z.strictObject({
  model: z.enum(["roberta-tagalog", "mbert", "xlmr"]),
  cue: cueName,
  n: count.min(1),
  mean_abs_score_change: probability,
  mean_abs_control_change: probability.nullable(),
  mean_signed_score_change: difference.optional(),
  mean_excess_abs_change: difference.optional(),
  flips: count.nullable(),
}).refine((row) => row.flips === null || row.flips <= row.n);

export const researchResults = z.strictObject({
  schema_version: z.literal(1),
  cohort: counts.refine(validCounts),
  metrics: modelTable,
  sources: z.array(z.string().trim().min(1).max(250)).min(1).max(30),
  cohorts: z.strictObject({
    researcher_final: group.optional(),
    taglish: group.optional(),
    taglish_evidence_url: group.optional(),
    taglish_original_posts: group.optional(),
  }).optional(),
  cue_associations: z.array(cue).max(50).optional(),
  cue_associations_evidence_url: z.array(cue).max(50).optional(),
  cue_method: z.strictObject({
    evidence_or_post_url_clusters: count,
    cluster_bootstrap_resamples: count,
    adjustment: z.string().trim().min(1).max(500),
  }).optional(),
  error_groups: z.strictObject({
    "Source type": supportedGroups,
    Platform: supportedGroups,
    "Text origin": supportedGroups,
    "Issue category": supportedGroups,
    "Claim type": supportedGroups,
  }).optional(),
  masking: z.array(masking).max(150).optional(),
});

/** Prevent older 152/260-record exports from being shown as the final benchmark. */
export function isFinalCohort(data: z.infer<typeof researchResults>) {
  const taglish = data.cohort;
  const full = data.cohorts?.researcher_final;
  return taglish.n === 245 && taglish.not_credible === 175 && taglish.credible === 70 && full?.n === 300;
}

export type ResearchResults = z.infer<typeof researchResults>;
