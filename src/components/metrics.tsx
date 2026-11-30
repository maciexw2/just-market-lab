import { Activity, Gauge, Target } from "lucide-react";
import { money, percent } from "@/lib/format";
import type { Analysis } from "@/types/market";
import { formatDay } from "./price-chart";

export function ForecastMetrics({ analysis }: { analysis: Analysis }) {
  const { currency, backtest, indicators, horizon, change } = analysis;
  const endpoint = analysis.projection.at(-1)!;
  const price = (value: number) => money(value, currency);
  const matched = backtest.mae === backtest.baselineMae;

  return <div className="metrics-stack">
    <section className="glass metrics-card" aria-labelledby="projection-title">
      <header className="section-header">
        <div className="section-title"><span className="icon-tile violet"><Target size={17} /></span><h2 id="projection-title">Forecast snapshot</h2></div>
        <span className="pill violet-pill">{horizon} sessions</span>
      </header>
      <div className="forecast-value">
        <p className="eyebrow">Projected close · {formatDay(endpoint.date)}</p>
        <p>{price(endpoint.estimate)}</p>
        <span className={`change-tag ${change < 0 ? "negative" : ""}`}>{percent(change, true)} <span>vs. last close</span></span>
      </div>
      <dl className="metric-list">
        <div><dt>95% model range</dt><dd>{price(endpoint.lower)} – {price(endpoint.upper)}</dd></div>
        <div><dt>Annualized volatility</dt><dd>{percent(indicators.volatility, false, 1)}</dd></div>
      </dl>
    </section>
    <section className="glass metrics-card backtest" aria-labelledby="backtest-title">
      <header className="section-header">
        <div className="section-title"><span className="icon-tile blue"><Gauge size={17} /></span><h2 id="backtest-title">Model backtest</h2></div>
        <span className="pill">{backtest.samples} windows</span>
      </header>
      <dl className="error-metrics">
        <div><dt><abbr title="Mean absolute error">MAE</abbr></dt><dd>{price(backtest.mae)}</dd></div>
        <div><dt><abbr title="Root mean squared error">RMSE</abbr></dt><dd>{price(backtest.rmse)}</dd></div>
      </dl>
      <p className="baseline"><span>Last-close MAE</span><strong>{price(backtest.baselineMae)}</strong><span className={`baseline-result ${backtest.mae > backtest.baselineMae ? "negative" : ""}`}>{matched ? "Matched baseline" : backtest.mae < backtest.baselineMae ? "Model lower" : "Baseline lower"}</span></p>
    </section>
  </div>;
}

export function TechnicalIndicators({ analysis }: { analysis: Analysis }) {
  const { indicators: data, currency } = analysis;
  const price = (value: number) => money(value, currency);
  const metrics = [
    ["20-session SMA", price(data.sma20)],
    ["12-session EMA", price(data.ema12)],
    ["RSI (14)", data.rsi14.toFixed(1)],
    ["MACD (12, 26)", price(data.macd)],
    ["MACD signal (9)", price(data.macdSignal)],
    ["Daily return", percent(data.dailyReturn, true)],
  ];
  return <section className="glass lower-card" aria-labelledby="indicators-title">
    <header className="section-header"><div className="section-title"><span className="icon-tile"><Activity size={17} /></span><h2 id="indicators-title">Technical indicators</h2></div></header>
    <dl className="metric-list indicators-list">{metrics.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
  </section>;
}
