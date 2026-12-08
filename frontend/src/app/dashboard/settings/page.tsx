"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  getServerHealth,
  getSessionLlmConfig,
  setSessionLlmConfig,
  type ServerHealthInfo,
  type SessionLlmConfig,
} from "@/lib/api/analysis";

export default function SettingsPage() {
  const [health, setHealth] = useState<ServerHealthInfo | null>(null);
  const [healthError, setHealthError] = useState(false);
  const [notice, setNotice] = useState("");
  const [provider, setProvider] = useState<SessionLlmConfig["provider"]>("auto");
  const [apiKey, setApiKey] = useState("");
  const [sessionSaved, setSessionSaved] = useState(false);
  const [llmNotice, setLlmNotice] = useState("");

  useEffect(() => {
    getServerHealth()
      .then(setHealth)
      .catch(() => setHealthError(true));

    const timer = window.setTimeout(() => {
      const saved = getSessionLlmConfig();
      if (saved) {
        setProvider(saved.provider);
        setApiKey(saved.apiKey);
        setSessionSaved(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  function deleteHistory() {
    try {
      localStorage.removeItem("tsektxt_analyses_v2");
      setNotice("History deleted from this browser.");
    } catch {
      setNotice("Could not delete history in this browser.");
    }
  }

  function saveSessionLlm(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = apiKey.trim();
    if (!trimmed) {
      setSessionLlmConfig(null);
      setSessionSaved(false);
      setLlmNotice("Session key cleared.");
      return;
    }
    setSessionLlmConfig({ provider, apiKey: trimmed });
    setSessionSaved(true);
    setLlmNotice("Saved for this browser tab only. An 'Enhance explanation with LLM' link will appear below the checker explanation.");
  }

  function clearSessionLlm() {
    setSessionLlmConfig(null);
    setApiKey("");
    setSessionSaved(false);
    setLlmNotice("Session key cleared.");
  }

  return (
    <div className="mx-auto w-full space-y-5 lg:w-1/2">
      <div>
        <h1 className="text-4xl font-black tracking-[0.015em]">Settings</h1>
        <p className="mt-2 text-muted">Model server status, optional narration key, and your local history.</p>
      </div>
      <Card className="p-5">
        <h2 className="text-xl font-semibold">Model server</h2>
        {health ? (
          <dl className="mt-3 grid gap-2 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-muted">Status</dt><dd className="font-semibold text-credible">Running</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">Models loaded</dt><dd>{health.models_loaded.join(", ")}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">Max length</dt><dd>{health.max_length} tokens</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">Device</dt><dd>{health.device}</dd></div>
          </dl>
        ) : (
          <p className="mt-2 text-sm text-muted">{healthError ? "Not reachable. Start the backend (README, step 3)." : "Checking..."}</p>
        )}
      </Card>
      <Card className="p-5">
        <h2 className="text-xl font-semibold">Optional explanation narrator</h2>
        <p className="mt-2 text-sm text-muted">
          By default, explanations are built locally from the three classifiers&apos; phrase weights and masking shifts. If you supply a Gemini or OpenAI API key—either in the backend <code className="rounded bg-canvas px-1">.env</code> or below for this browser tab only—it only rewrites those existing outputs into prose and never scores claims or changes verdicts.
        </p>
        {health?.llm_narrator_configured ? (
          <p className="mt-2 text-xs text-credible">
            Backend environment key active ({health.llm_provider ?? "configured"}{health.llm_model ? `: ${health.llm_model}` : ""}).
          </p>
        ) : null}
        <form onSubmit={saveSessionLlm} className="mt-4 space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <select
              aria-label="LLM provider"
              value={provider}
              onChange={(e) => setProvider(e.target.value as SessionLlmConfig["provider"])}
              className="rounded-xl border border-border bg-white px-3 py-2 text-sm text-ink"
            >
              <option value="auto">Auto (Gemini / OpenAI)</option>
              <option value="gemini">Google Gemini API</option>
              <option value="openai">OpenAI-compatible API</option>
            </select>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="Optional key (kept in this tab's sessionStorage only)"
              aria-label="Optional session LLM API key"
              className="min-w-0 flex-1 rounded-xl border border-border bg-white px-3 py-2 text-sm text-ink placeholder:text-muted"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="submit" variant="secondary" className="min-h-9 px-4 py-1.5 text-sm">
              Save for this tab
            </Button>
            {sessionSaved ? (
              <Button type="button" variant="ghost" onClick={clearSessionLlm} className="min-h-9 px-3 py-1.5 text-sm">
                Clear key
              </Button>
            ) : null}
          </div>
          {llmNotice ? <p className="text-xs text-credible" role="status">{llmNotice}</p> : null}
        </form>
      </Card>
      <Card className="border-critical/30 p-5">
        <h2 className="text-xl font-semibold">History and data</h2>
        <p className="mt-2 text-muted">History, saved checks and feedback notes are stored only in this browser. Nothing is uploaded.</p>
        <Button className="mt-4" variant="danger" onClick={deleteHistory}>Delete history</Button>
        {notice ? <p className="mt-3 text-sm text-credible" role="status">{notice}</p> : null}
      </Card>
      <Card className="p-5">
        <h2 className="text-xl font-semibold">About this demo</h2>
        <p className="mt-2 text-sm text-muted">
          Research demo for the TsekTxt thesis. Models: hansjio/tsektxt-roberta-tagalog, hansjio/tsektxt-mbert, hansjio/tsektxt-xlmr. Explanations: Captum Integrated Gradients. No accounts, no external AI service by default.
        </p>
      </Card>
    </div>
  );
}
