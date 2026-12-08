// "uncertain" = the three models do not all agree. There is no combined score and no "best" model.
export type AnalysisStatus = "credible" | "not_credible" | "uncertain";

/** One word of the post with its Integrated Gradients score (positive = pushes toward NOT credible). */
export interface WordScore {
  word: string;
  start: number;
  end: number;
  attr: number | null; // null = cut off by the 128-token limit
}

/** Descriptive phrase attribution span produced by phrase-level IG grouping. */
export interface PhraseAttribution {
  phrase: string;
  char_start: number;
  char_end: number;
  signed_attr: number;
  abs_attr: number;
  direction: "credible" | "not_credible";
  word_count: number;
  role_tags?: string[];
  entity_types?: string[];
}

export interface CleanChange {
  rule: string;
  detail: string;
}

export interface CleanStep {
  step: number;
  rule: string;
  title: string;
  description: string;
  changed: boolean;
  before: string;
  after: string;
}

export interface CleanPreviewPayload {
  raw_text: string;
  cleaned_text: string;
  cleaner_version: string;
  modified: boolean;
  clean_log: CleanChange[];
  clean_steps: CleanStep[];
}

export interface WhyExplanation {
  mode: "llm_api" | "deterministic_fallback";
  provider: string;
  model_id: string;
  overview: string;
  model_reasons: string[];
  caveats: string[];
  weights_guide: string;
  llm_narrative?: string;
  error_note?: string;
}

export interface MentionsPayload {
  disclaimer: string;
  categories: Record<string, string[]>;
  counts?: Record<string, number>;
}

export interface MaskingFaithfulness {
  top_phrase: string;
  top_phrase_signed_attr: number;
  target_score_orig: number;
  target_score_after_top_mask: number;
  top_span_abs_drop: number;
  control_phrase?: string | null;
  control_span_abs_drop?: number | null;
  faithfulness_margin?: number | null;
}

/** What one fine-tuned model returned (raw from the backend). */
export interface ModelResult {
  key: string;
  name: string;
  source?: string;
  revision?: string | null;
  label: "credible" | "not_credible";
  prob_credible: number;
  prob_not_credible: number;
  prob_credible_raw?: number; // raw softmax, before temperature scaling
  prob_not_credible_raw?: number;
  calibrated?: boolean; // true when results/calibration.json was found (temperature scaling applied)
  temperature?: number;
  truncated: boolean;
  read_text?: string;
  truncated_tail?: string;
  words: WordScore[];
  phrases?: PhraseAttribution[];
  toward_not_credible?: PhraseAttribution[];
  toward_credible?: PhraseAttribution[];
  diagnostic_isolated_function_words?: Array<{ word: string; attr: number }>;
  excluded_attribution_share?: number;
  mainly_sensitive_to_wording_or_formatting?: boolean;
  masking_faithfulness?: MaskingFaithfulness | null;
  completeness_rel_error: number;
  ig_steps: number; // steps actually used (adaptive)
}

export interface ModelScore {
  model: string;
  credibleProbability: number;
  notCredibleProbability: number;
}

/** A highlighted span (phrase or word fallback) for ONE model, built from its IG scores. */
export interface HighlightedSpan {
  id: string;
  model: string; // model key, e.g. "xlmr"
  start: number;
  end: number;
  text: string;
  direction: "credible" | "not_credible";
  weight: number; // |IG| relative to this model's largest |IG| (0..1)
  attribution: number; // raw IG score
  rank: number; // 1 = strongest span for this model
  isPhrase?: boolean;
  entityTypes?: string[];
  explanation: string;
}

export interface AnalysisResult {
  id: string;
  createdAt: string;
  title: string;
  sourceText: string;
  rawText?: string;
  cleanedText?: string;
  cleaningApplied?: boolean;
  cleanerVersion?: string;
  cleanLog?: CleanChange[];
  cleanSteps?: CleanStep[];
  mentions?: MentionsPayload;
  status: AnalysisStatus;
  /** How many of the 3 models say NOT credible (0-3). A vote count, not a score. */
  notCredibleVotes: number;
  modelScores: ModelScore[];
  models: ModelResult[];
  highlightedSpans: HighlightedSpan[];
  igSteps: number;
  maxLength: number;
  saved?: boolean;
  helpful?: boolean;
  correctedLabel?: AnalysisStatus;
  note?: string;
}

/** Stored only in this browser; never sent anywhere. */
export interface FeedbackPayload {
  helpful?: boolean;
  correctedLabel?: AnalysisStatus;
  note?: string;
}
