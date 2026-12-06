import type { AnalysisResult, AnalysisStatus, FeedbackPayload, HighlightedSpan, ModelResult } from "@/types/analysis";
import { z } from "zod";

// Real models only: the local FastAPI backend (backend/server.py). No mock mode, no LLM.
const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";
const STORAGE_KEY = "tsektxt_analyses_v2"; // history lives only in this browser
const SPANS_PER_MODEL = 8;
const MIN_RELATIVE_WEIGHT = 0.15;

const probability = z.number().min(0).max(1);
const backendResponse = z.object({
  text: z.string().min(1), max_length: z.number().int().positive(), n_steps: z.number().int().positive(),
  models: z.array(z.object({
    key: z.enum(["roberta-tagalog", "mbert", "xlmr"]), name: z.string(),
    label: z.enum(["credible", "not_credible"]),
    prob_credible: probability, prob_not_credible: probability,
    prob_credible_raw: probability, prob_not_credible_raw: probability,
    calibrated: z.boolean(), temperature: z.number().positive(), truncated: z.boolean(),
    completeness_rel_error: z.number().nonnegative(), ig_steps: z.number().int().positive(),
    words: z.array(z.object({ word: z.string(), start: z.number().int().nonnegative(), end: z.number().int().nonnegative(), attr: z.number().nullable() })),
  })).length(3).refine((models) => new Set(models.map((m) => m.key)).size === 3),
});
type BackendResponse = z.infer<typeof backendResponse>;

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

/** Top IG words per model, as clickable spans. Explanations state only what IG measured. */
function spansFor(model: ModelResult, offsets: number[]): HighlightedSpan[] {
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
        explanation: `For ${model.name}, this word ranks #${i + 1} by Integrated Gradients (score ${w.attr >= 0 ? "+" : ""}${w.attr.toFixed(3)}). It pushed this model toward "${direction === "not_credible" ? "not credible" : "credible"}". This shows what the model relied on, not whether the claim is true.`,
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
    status,
    notCredibleVotes: votes,
    modelScores: data.models.map((m) => ({ model: m.name, credibleProbability: m.prob_credible, notCredibleProbability: m.prob_not_credible })),
    models: data.models,
    highlightedSpans: data.models.flatMap((model) => spansFor(model, offsets)),
    igSteps: data.n_steps,
    maxLength: data.max_length,
  };
}

export async function analyzeText(sourceText: string, { saveHistory = true } = {}): Promise<AnalysisResult> {
  if (!sourceText.trim()) throw new Error("Paste a post first.");
  if (Array.from(sourceText).length > 5000) throw new Error("Use at most 5,000 characters per check.");
  let response: Response;
  try {
    response = await fetch(`${baseUrl}/api/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: sourceText }),
    });
  } catch {
    throw new Error("Cannot reach the model server. Start the backend and wait for 'Demo ready' in its terminal, then retry.");
  }
  if (!response.ok) {
    const failure = await response.json().catch(() => null);
    throw new Error(typeof failure?.detail === "string" ? failure.detail : `The model server returned an error (${response.status}). Check its terminal and retry.`);
  }
  // The backend strips the text, so offsets refer to the trimmed text.
  const parsed = backendResponse.safeParse(await response.json());
  if (!parsed.success) throw new Error("The model server returned incomplete results. Restart the backend with the current app code.");
  const result = toResult(parsed.data);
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
