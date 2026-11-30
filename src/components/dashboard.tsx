"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { AlertCircle, ChevronRight, Clock3, Database, MessageCircle, Search } from "lucide-react";
import { queryString } from "@/lib/market/query";
import { HORIZONS, LOOKBACKS, WATCHLIST, isTicker, type Analysis, type ForecastQuery, type Lookback } from "@/types/market";
import { formatDay, PriceChart } from "./price-chart";
import { ForecastMetrics, TechnicalIndicators } from "./metrics";
import { MarketBriefing } from "./market-briefing";
import type { Provider } from "@/lib/llm/briefing";
import { ModelInspector } from "./model-inspector";
import { SessionTable } from "./session-table";
import { TickerNews, briefingHeadlines, useTickerNews } from "./ticker-news";
import { TickerIcon } from "./ticker-icon";

const initialQuery: ForecastQuery = { symbol: "AAPL", lookback: "6M", horizon: 14 };
const sourceLabels = { yahoo: "Yahoo Finance", cached: "Cached market data", demo: "Simulated data" };
type RequestState = { status: "loading" } | { status: "success"; analysis: Analysis } | { status: "error"; message: string };

export function Dashboard() {
  const [query, setQuery] = useState<ForecastQuery>(initialQuery);
  const [ticker, setTicker] = useState(initialQuery.symbol);
  const [validation, setValidation] = useState("");
  const [provider, setProvider] = useState<Provider>("rule-based");
  const [request, setRequest] = useState<RequestState>({ status: "loading" });
  const [revision, setRevision] = useState(0);
  const search = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(`/api/forecast?${queryString(query)}`, { signal: controller.signal });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Could not load market history.");
        if (!controller.signal.aborted) setRequest({ status: "success", analysis: result as Analysis });
      } catch (error) {
        if (!controller.signal.aborted) setRequest({ status: "error", message: error instanceof Error && error.name === "Error" ? error.message : "The analysis server could not be reached." });
      }
    })();
    return () => controller.abort();
  }, [query, revision]);

  function update(patch: Partial<ForecastQuery>) {
    const next = { ...query, ...patch };
    const unchanged = next.symbol === query.symbol && next.lookback === query.lookback && next.horizon === query.horizon;
    if (unchanged && request.status !== "error") return;
    setRequest({ status: "loading" });
    if (unchanged) setRevision((value) => value + 1);
    else setQuery(next);
  }

  function selectSymbol(symbol: string) {
    setTicker(symbol);
    setValidation("");
    update({ symbol });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const symbol = ticker.trim().toUpperCase();
    if (!isTicker(symbol)) {
      setValidation("Enter a ticker such as AAPL or BRK-B.");
      search.current?.focus();
      return;
    }
    selectSymbol(symbol);
  }

  const news = useTickerNews(query.symbol);
  const headlines = useMemo(() => briefingHeadlines(news.articles), [news.articles]);
  const analysis = request.status === "success" ? request.analysis : undefined;
  const company = analysis?.name ?? WATCHLIST[query.symbol as keyof typeof WATCHLIST] ?? query.symbol;

  return <>
    <main className="shell workspace">
      <header className="workspace-heading">
        <a className="brand" href="/" aria-label="Just Market Lab home">
          <span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>
        </a>
        <h1 className="sr-only">Market workspace</h1>
      </header>
      <section className="glass controls" aria-label="Forecast settings">
        <div className="symbol-controls">
          <form onSubmit={submit} className="search-form">
            <Search size={16} /><input type="text" aria-label="Ticker symbol" aria-invalid={Boolean(validation)} aria-describedby={validation ? "ticker-error" : undefined} ref={search} value={ticker} maxLength={15} autoComplete="off" autoCapitalize="characters" spellCheck={false} placeholder="Search ticker" onChange={(event) => {
              setTicker(event.target.value.toUpperCase());
              setValidation("");
            }} />
            <button type="submit" aria-label="Run ticker analysis" title="Run ticker analysis"><ChevronRight size={17} /></button>
          </form>
          <div className="quick-picks" role="group" aria-label="Quick tickers">
            {Object.keys(WATCHLIST).map((symbol) => <button key={symbol} type="button" aria-pressed={query.symbol === symbol} onClick={() => selectSymbol(symbol)}><TickerIcon symbol={symbol} />{symbol}</button>)}
          </div>
          {validation && <p id="ticker-error" className="validation" role="alert">{validation}</p>}
        </div>
        <div className="window-controls">
          <div className="window-group"><span className="control-label">Lookback</span><div className="segmented" role="group" aria-label="Lookback">
            {(Object.keys(LOOKBACKS) as Lookback[]).map((lookback) => <button key={lookback} type="button" aria-pressed={query.lookback === lookback} onClick={() => update({ lookback })}>{lookback}</button>)}
          </div></div>
          <div className="window-group"><span className="control-label">Horizon</span><div className="segmented horizon" role="group" aria-label="Forecast horizon in sessions">
            {HORIZONS.map((horizon) => <button key={horizon} type="button" aria-pressed={query.horizon === horizon} aria-label={`${horizon} sessions`} onClick={() => update({ horizon })}>{horizon}D</button>)}
          </div></div>
        </div>
      </section>

      <div className="instrument">
        <div className="instrument-identity"><TickerIcon symbol={query.symbol} large /><div><h2>{query.symbol}</h2><p>{company}</p></div></div>
        {analysis && <div className="feed-meta">
          <span className={`source-pill ${analysis.source === "yahoo" ? "live" : ""}`}><Database size={14} />{sourceLabels[analysis.source]}</span>
          <span className="as-of"><Clock3 size={13} /> Last close {formatDay(analysis.candles.at(-1)!.date)}</span>
        </div>}
      </div>

      {request.status === "loading" && <div className="hero-grid" role="status" aria-label={`Loading analysis for ${query.symbol}`}>
        <div className="glass chart-card skeleton-card" aria-hidden="true"><div className="skeleton skeleton-heading" /><div className="skeleton skeleton-price" /><div className="skeleton skeleton-chart" /></div>
        <div className="metrics-stack" aria-hidden="true">
          <div className="glass metrics-card skeleton-card"><div className="skeleton skeleton-heading" /><div className="skeleton skeleton-price" /><div className="skeleton skeleton-line" /><div className="skeleton skeleton-line" /></div>
          <div className="glass metrics-card skeleton-card"><div className="skeleton skeleton-heading" /><div className="skeleton skeleton-price" /></div>
        </div>
      </div>}
      {request.status === "error" && <section className="glass error-state" role="alert">
        <span className="icon-tile violet"><AlertCircle size={20} /></span><h2>Analysis unavailable</h2><p>{request.message}</p>
        <button type="button" className="outline-button" onClick={() => { setRequest({ status: "loading" }); setRevision((value) => value + 1); }}>Retry analysis</button>
      </section>}
      {analysis && <>
        <div className="hero-grid"><PriceChart analysis={analysis} /><ForecastMetrics analysis={analysis} /></div>
        <ModelInspector analysis={analysis} />
        <div className="detail-grid">
          <div className="detail-stack"><TickerNews news={news} /><SessionTable analysis={analysis} /></div>
          <div className="detail-stack">
            <MarketBriefing key={JSON.stringify(headlines)} analysis={analysis} headlines={headlines} provider={provider} setProvider={setProvider} />
            <TechnicalIndicators analysis={analysis} />
          </div>
        </div>
      </>}
      <footer className="workspace-footer">
        <span>JustServices™</span>
        <p>For educational and research use. Not financial advice.</p>
        <a className="outline-button" href="https://discord.gg/MMbjtFnTEr" target="_blank" rel="noopener noreferrer" aria-label="Support on Discord (opens in a new tab)">
          <MessageCircle size={15} aria-hidden="true" /> Support
        </a>
      </footer>
    </main>
  </>;
}
