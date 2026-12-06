import type { ModelResult } from "../types/analysis";

export function maskCues(text: string, terms: string) {
  const cues = terms.split("\n").map((cue) => cue.trim()).filter(Boolean);
  if (cues.length === 0) return text;
  const escaped = cues.sort((a, b) => b.length - a.length).map((cue) => cue.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}_])(?:${escaped.join("|")})(?![\\p{L}\\p{N}_])`, "giu");
  return text.replace(pattern, "[MASKED]");
}

export function rawScore(model: ModelResult): number {
  if (model.prob_not_credible_raw === undefined) throw new Error("The backend did not return a raw score. Restart it with the current app code.");
  return model.prob_not_credible_raw;
}

/** Edited minus original P(not credible), in percentage points. */
export function scoreChange(original: ModelResult, edited: ModelResult): number {
  if (original.key !== edited.key) throw new Error("Cannot compare different models.");
  return 100 * (rawScore(edited) - rawScore(original));
}
