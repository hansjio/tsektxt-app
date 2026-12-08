// About 90% of the training articles had 100+ words (tsektxt-model-training THESIS_INPUTS section 2).
// Posts shorter than this are outside what the models were trained on, so their verdicts are flagged as low reliability.
// This is a display rule only: it never changes a model's prediction.
export const SHORT_POST_WORDS = 100;

export function countPostWords(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

export function isLowReliability(text: string): boolean {
  const n = countPostWords(text);
  return n > 0 && n < SHORT_POST_WORDS;
}

// Display-only check: fact-checkers debunking false claims often quote sensational wording or use markers
// such as "fact-check" / "hindi totoo", which news-trained models can flag as "not credible".
// This never changes a model's prediction.
const DEBUNK_CUE_REGEX =
  /\b(?:fact[- ]?check(?:er|ed|ing)?|totoo\s+o\s+hindi|fake\s+news|hoax|debunk(?:ed|ing)?|hindi\s+totoo|walang\s+katotohanan|mapanlinlang|misleading|false\s+claim)\b/gi;

export function findDebunkFramingCues(text: string): string[] {
  const matches = text.match(DEBUNK_CUE_REGEX);
  if (!matches) return [];
  const seen = new Set<string>();
  for (const m of matches) {
    const norm = m.trim().toLowerCase();
    if (norm) seen.add(norm);
  }
  return Array.from(seen);
}

// Display-only check: behavioral stress probes (diagnostics_v2) showed v2 classifiers flipped 0/3
// short assertions when negated ("hindi kumpirmado", "not confirmed"). This never alters model output.
// Excludes "hindi totoo" when already covered by debunk framing so two redundant banners do not stack.
const NEGATION_VERIFICATION_REGEX =
  /\b(?:hindi\s+(?:pa\s+|raw\s+|daw\s+)?(?:kumpirmado|kinumpirma|nakumpirma|beripikado|opisyal|aprubado|tama|wasto)|(?:have|has|is|are|was|were)\s+not\s+(?:confirmed|verified|official|approved|true|accurate)|not\s+(?:confirmed|verified|official|true|accurate))\b/gi;

export function findNegationVerificationCues(text: string): string[] {
  const matches = text.match(NEGATION_VERIFICATION_REGEX);
  if (!matches) return [];
  const seen = new Set<string>();
  for (const m of matches) {
    const norm = m.trim().toLowerCase();
    if (norm) seen.add(norm);
  }
  return Array.from(seen);
}
