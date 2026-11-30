"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, Sparkles, Square } from "lucide-react";
import { briefingInput, PROVIDERS, ruleBased, type Provider } from "@/lib/llm/briefing";
import { generateBriefing, type BriefingProgress, type BriefingResult } from "@/lib/llm/client";
import type { NewsHeadline } from "@/types/news";
import type { Analysis } from "@/types/market";

export function MarketBriefing({ analysis, headlines, provider, setProvider }: {
  analysis: Analysis;
  headlines: NewsHeadline[];
  provider: Provider;
  setProvider: (provider: Provider) => void;
}) {
  const [result, setResult] = useState<BriefingResult>();
  const [progress, setProgress] = useState<BriefingProgress>();
  const [cancelled, setCancelled] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const current = useRef<AbortController | null>(null);
  const input = briefingInput(analysis, headlines);

  useEffect(() => {
    if (provider === "rule-based") return;
    const controller = new AbortController();
    current.current = controller;
    void generateBriefing(provider, briefingInput(analysis, headlines), controller.signal, setProgress)
      .then((response) => { if (!controller.signal.aborted) setResult(response); })
      .catch(() => {})
      .finally(() => {
        if (current.current === controller) current.current = null;
        if (!controller.signal.aborted) setProgress(undefined);
      });
    return () => controller.abort();
  }, [analysis, headlines, provider, attempt]);

  const busy = provider !== "rule-based" && !result && !cancelled;
  const status = busy ? progress?.phase === "loading" ? `Loading model · ${progress.percent}%` : progress?.phase === "checking" ? "Checking WebGPU…" : "Generating briefing…"
    : cancelled ? "Generation stopped" : (result?.reason ? `Fallback · ${result.reason}` : undefined) ?? (result ? `Completed in ${result.latencyMs.toLocaleString("en-US")} ms` : headlines.length ? "Generated from metrics and headlines" : "Generated from computed metrics");

  return <section className="glass lower-card briefing-card" aria-labelledby="briefing-title">
    <header className="section-header briefing-header">
      <div className="section-title"><span className="icon-tile violet"><Sparkles size={17} /></span><h2 id="briefing-title">AI Market Briefing</h2></div>
      <label className="select-shell">
        <span className="sr-only">Briefing provider</span>
        <select value={provider} onChange={(event) => {
          setResult(undefined);
          setProgress(undefined);
          setCancelled(false);
          setProvider(event.target.value as Provider);
        }}>
          {Object.entries(PROVIDERS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select><ChevronDown size={14} />
      </label>
    </header>
    <div className="briefing-content">
      <p>{result?.text ?? ruleBased(input)}</p>
      {headlines.length > 0 && <p className="provider-note"><a className="news-source-link" href="#ticker-news">View news sources</a></p>}
      <div className="briefing-footer">
        <div className="briefing-status" role="status"><span className={`status-dot ${busy ? "busy-dot" : ""}`} />{status}</div>
        {busy && <button className="outline-button stop-button" type="button" onClick={() => { current.current?.abort(); setCancelled(true); setProgress(undefined); }}><Square size={12} /> Stop</button>}
        {!busy && provider !== "rule-based" && (cancelled || result?.reason) && <button className="outline-button stop-button" type="button" onClick={() => {
          setCancelled(false);
          setResult(undefined);
          setProgress(undefined);
          setAttempt((value) => value + 1);
        }}>Retry</button>}
      </div>
      {busy && progress?.phase === "loading" && <progress className="load-progress" value={progress.percent} max={100} aria-label="Browser model loading progress" />}
      {provider === "browser-local" && <p className="provider-note">Runs on this device. The first run downloads model files.</p>}
      {provider === "openrouter-free" && <p className="provider-note">Sends market metrics and up to three headlines to OpenRouter.</p>}
    </div>
  </section>;
}
