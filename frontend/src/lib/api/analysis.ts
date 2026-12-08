import type {
  AnalysisResult,
  AnalysisStatus,
  CleanChange,
  CleanPreviewPayload,
  CleanStep,
  FeedbackPayload,
  HighlightedSpan,
  MentionsPayload,
  ModelResult,
  WhyExplanation,
} from "@/types/analysis";

// Real models only: the local FastAPI backend (backend/server.py). Any optional LLM API is post-hoc narration only.
const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";
const STORAGE_KEY = "tsektxt_analyses_v2"; // history lives only in this browser
const SESSION_LLM_KEY = "tsektxt_session_llm_v1"; // optional tab-only key, never persisted to disk
const SPANS_PER_MODEL = 8;
const MIN_RELATIVE_WEIGHT = 0.15;

export interface SessionLlmConfig {
  provider: "auto" | "gemini" | "openai";
  apiKey: string;
}

export interface ServerHealthInfo {
  ok?: boolean;
  models_loaded: string[];
  max_length: number;
  device: string;
  llm_narrator_configured?: boolean;
  llm_provider?: string | null;
  llm_model?: string | null;
}

export function getSessionLlmConfig(): SessionLlmConfig | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_LLM_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SessionLlmConfig>;
    const apiKey = (parsed.apiKey ?? "").trim();
    if (!apiKey) return null;
    const provider = parsed.provider === "gemini" || parsed.provider === "openai" ? parsed.provider : "auto";
    return { provider, apiKey };
  } catch {
    return null;
  }
}

export function setSessionLlmConfig(config: SessionLlmConfig | null): void {
  if (typeof window === "undefined") return;
  try {
    if (!config || !config.apiKey.trim()) {
      window.sessionStorage.removeItem(SESSION_LLM_KEY);
      return;
    }
    window.sessionStorage.setItem(
      SESSION_LLM_KEY,
      JSON.stringify({ provider: config.provider, apiKey: config.apiKey.trim() }),
    );
  } catch {
    // ignore sessionStorage errors
  }
}

export async function getServerHealth(): Promise<ServerHealthInfo> {
  const response = await fetch(`${baseUrl}/api/health`);
  if (!response.ok) throw new Error(`Health check failed (${response.status}).`);
  return (await response.json()) as ServerHealthInfo;
}

interface BackendResponse {
  text: string;
  raw_text?: string;
  cleaned_text?: string;
  cleaning_applied?: boolean;
  cleaner_version?: string;
  clean_log?: CleanChange[];
  clean_steps?: CleanStep[];
  mentions?: MentionsPayload;
  max_length: number;
  n_steps: number;
  models: ModelResult[];
}

function readAll(): AnalysisResult[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AnalysisResult[]) : [];
  } catch {
    return [];
  }
}

function writeAll(list: AnalysisResult[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch (e) {
    console.error("Could not save history in this browser:", e);
  }
}

function update(id: string, patch: Partial<AnalysisResult>) {
  writeAll(readAll().map((item) => (item.id === id ? { ...item, ...patch } : item)));
}

/** Top IG phrases (or word fallback) per model, as clickable spans. Explanations state only what IG measured. */
function spansFor(model: ModelResult, offsets: number[]): HighlightedSpan[] {
  const phraseList = model.phrases ?? [];
  if (phraseList.length > 0) {
    const valid = phraseList.filter(
      (p) => p.char_start >= 0 && p.char_end < offsets.length && p.char_end > p.char_start,
    );
    const maxAbs = Math.max(0, ...valid.map((p) => Math.abs(p.signed_attr)));
    if (maxAbs === 0) return [];
    return [...valid]
      .sort((a, b) => Math.abs(b.signed_attr) - Math.abs(a.signed_attr))
      .slice(0, SPANS_PER_MODEL)
      .filter((p) => Math.abs(p.signed_attr) / maxAbs >= MIN_RELATIVE_WEIGHT)
      .map((p, i) => {
        const direction = p.signed_attr > 0 ? "not_credible" : "credible";
        return {
          id: `${model.key}-p-${p.char_start}`,
          model: model.key,
          start: offsets[p.char_start],
          end: offsets[p.char_end],
          text: p.phrase,
          direction,
          weight: Math.abs(p.signed_attr) / maxAbs,
          attribution: p.signed_attr,
          rank: i + 1,
          isPhrase: true,
          entityTypes: p.entity_types ?? [],
          explanation: `Clue #${i + 1} for ${model.name} (${Math.round((Math.abs(p.signed_attr) / maxAbs) * 100)}% as strong as its top clue): pushed the score toward "${direction === "not_credible" ? "not credible" : "credible"}". This reflects wording the AI noticed, not whether the claim is true.`,
        } satisfies HighlightedSpan;
      });
  }

  const scored = model.words.filter((w) => w.attr !== null) as (ModelResult["words"][number] & { attr: number })[];
  const maxAbs = Math.max(0, ...scored.map((w) => Math.abs(w.attr)));
  if (maxAbs === 0) return [];
  return [...scored]
    .sort((a, b) => Math.abs(b.attr) - Math.abs(a.attr))
    .slice(0, SPANS_PER_MODEL)
    .filter((w) => Math.abs(w.attr) / maxAbs >= MIN_RELATIVE_WEIGHT)
    .map((w, i) => {
      const direction = w.attr > 0 ? "not_credible" : "credible";
      return {
        id: `${model.key}-${w.start}`,
        model: model.key,
        start: offsets[w.start],
        end: offsets[w.end],
        text: w.word,
        direction,
        weight: Math.abs(w.attr) / maxAbs,
        attribution: w.attr,
        rank: i + 1,
        explanation: `Clue #${i + 1} for ${model.name} (${Math.round((Math.abs(w.attr) / maxAbs) * 100)}% as strong as its top clue): pushed the score toward "${direction === "not_credible" ? "not credible" : "credible"}". This reflects wording the AI noticed, not whether the claim is true.`,
      } satisfies HighlightedSpan;
    });
}

function toResult(data: BackendResponse): AnalysisResult {
  // Python reports Unicode code-point offsets. Browser strings use UTF-16 indices.
  const offsets = [0];
  let end = 0;
  for (const character of data.text) {
    end += character.length;
    offsets.push(end);
  }
  const votes = data.models.filter((m) => m.label === "not_credible").length;
  const status: AnalysisStatus = votes === data.models.length ? "not_credible" : votes === 0 ? "credible" : "uncertain";
  const title = data.text.length > 60 ? `${data.text.slice(0, 60).trim()}...` : data.text;
  return {
    id: typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now()),
    createdAt: new Date().toISOString(),
    title,
    sourceText: data.text,
    rawText: data.raw_text,
    cleanedText: data.cleaned_text,
    cleaningApplied: data.cleaning_applied ?? true,
    cleanerVersion: data.cleaner_version,
    cleanLog: data.clean_log,
    cleanSteps: data.clean_steps,
    mentions: data.mentions,
    status,
    notCredibleVotes: votes,
    modelScores: data.models.map((m) => ({ model: m.name, credibleProbability: m.prob_credible, notCredibleProbability: m.prob_not_credible })),
    models: data.models,
    highlightedSpans: data.models.flatMap((model) => spansFor(model, offsets)),
    igSteps: data.n_steps,
    maxLength: data.max_length,
  };
}

export async function previewCleaning(text: string): Promise<CleanPreviewPayload> {
  const response = await fetch(`${baseUrl}/api/clean-preview`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
  if (!response.ok) throw new Error(`Clean preview failed (${response.status}).`);
  return (await response.json()) as CleanPreviewPayload;
}

export async function explainWhy(
  result: AnalysisResult,
  options: { provider?: string; apiKey?: string; modelId?: string } = {},
): Promise<WhyExplanation> {
  const response = await fetch(`${baseUrl}/api/explain-why`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      raw_text: result.rawText ?? result.sourceText,
      cleaned_text: result.sourceText,
      cleaning_applied: result.cleaningApplied ?? true,
      clean_log: result.cleanLog ?? [],
      models: result.models,
      mentions: result.mentions ?? null,
      provider: options.provider ?? "auto",
      api_key: options.apiKey || null,
      model_id: options.modelId || null,
    }),
  });
  if (!response.ok) throw new Error(`Context explanation failed (${response.status}).`);
  return (await response.json()) as WhyExplanation;
}

export async function analyzeText(
  sourceText: string,
  { saveHistory = true, applyCleaning = true }: { saveHistory?: boolean; applyCleaning?: boolean } = {},
): Promise<AnalysisResult> {
  let response: Response;
  try {
    response = await fetch(`${baseUrl}/api/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: sourceText, apply_cleaning: applyCleaning }),
    });
  } catch {
    throw new Error("Cannot reach the model server. Is the backend window still running? (README, step 3)");
  }
  if (!response.ok) throw new Error(`The model server returned an error (${response.status}).`);
  // The backend strips the text, so offsets refer to the trimmed text.
  const result = toResult((await response.json()) as BackendResponse);
  if (saveHistory) writeAll([result, ...readAll()]);
  return result;
}

export async function getAnalyses(): Promise<AnalysisResult[]> {
  return readAll();
}

export async function getAnalysis(id: string): Promise<AnalysisResult> {
  const found = readAll().find((a) => a.id === id);
  if (!found) throw new Error("Analysis not found in this browser's history.");
  return found;
}

export async function sendFeedback(id: string, payload: FeedbackPayload): Promise<{ ok: true }> {
  update(id, payload);
  return { ok: true };
}

export async function deleteAnalysis(id: string): Promise<{ ok: true }> {
  writeAll(readAll().filter((a) => a.id !== id));
  return { ok: true };
}

export async function renameAnalysis(id: string, title: string): Promise<{ ok: true }> {
  update(id, { title });
  return { ok: true };
}

export async function setSaved(id: string, saved: boolean): Promise<{ ok: true }> {
  update(id, { saved });
  return { ok: true };
}
