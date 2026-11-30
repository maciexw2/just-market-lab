"use client";

import { useState } from "react";
import { Box, SlidersHorizontal } from "lucide-react";
import { money, percent } from "@/lib/format";
import type { Analysis, Projection } from "@/types/market";

type Lane = "lower" | "estimate" | "upper";
const lanes: Lane[] = ["lower", "estimate", "upper"];

function ScenarioSurface({ projection, close, currency }: {
  projection: Projection[]; close: number; currency: string;
}) {
  const [rotation, setRotation] = useState(-28);
  const radians = rotation * Math.PI / 180;
  const min = Math.min(close, ...projection.map((point) => point.lower));
  const max = Math.max(close, ...projection.map((point) => point.upper));
  const span = Math.max(max - min, close * 0.001);
  const rows = [{ lower: close, estimate: close, upper: close }, ...projection];
  const project = (session: number, lane: number, price: number) => {
    const x = (session / projection.length - 0.5) * 295;
    const z = (lane - 1) * 55;
    const y = (price - min) / span * 109;
    return [
      250 + x * Math.cos(radians) + z * Math.sin(radians),
      170 + (z * Math.cos(radians) - x * Math.sin(radians)) * 0.44 - y,
    ];
  };
  const path = (points: number[][]) => points.map((point) => point.join(",")).join(" ");
  const final = projection.at(-1)!;
  const ticks = [...new Set([0, ...[1, 2, 3].map((step) => Math.round(projection.length * step / 3))])];

  return <div className="scenario">
    <svg viewBox="0 0 500 285" role="img" aria-label="Three-dimensional forecast range. Horizontal axis is trading sessions, vertical axis is price, depth separates the lower bound, estimate, and upper bound.">
      {ticks.map((session) => <g key={session}>
        <polyline className="scenario-grid" points={path([project(session, 0, min), project(session, 2, min)])} />
        {(() => {
          const [x, y] = project(session, 0, min);
          return <text x={x} y={y + 17} textAnchor="middle">{session === 0 ? "Start" : `+${session}`}</text>;
        })()}
      </g>)}
      {[0, 1, 2].map((lane) => <polyline key={lane} className="scenario-grid" points={path([project(0, lane, min), project(projection.length, lane, min)])} />)}
      {[min, min + span / 2, max].map((price) => {
        const [x, y] = project(0, 2, price);
        return <g key={price}>
          <polyline className="scenario-grid price-grid" points={path([project(0, 0, price), project(0, 2, price), project(projection.length, 2, price)])} />
          <text x={x - 7} y={y + 4} textAnchor="end">{money(price, currency)}</text>
        </g>;
      })}
      <polygon className="scenario-surface" points={path([
        ...rows.map((row, i) => project(i, 0, row.lower)),
        ...rows.map((row, i) => project(i, 2, row.upper)).reverse(),
      ])} />
      {rows.filter((_, i) => i % 2 === 0).map((row, i) => <polyline key={i} className="scenario-mesh" points={path(lanes.map((lane, index) => project(i * 2, index, row[lane])))} />)}
      {lanes.map((lane, index) => <polyline key={lane} className={`scenario-line ${lane}`} points={path(rows.map((row, i) => project(i, index, row[lane])))} />)}
      <text x="250" y="270" textAnchor="middle">Trading sessions</text>
    </svg>
    <div className="scenario-legend">{lanes.map((lane) => <span className={lane} key={lane}><i />{lane === "estimate" ? "Estimate" : lane === "lower" ? "95% lower" : "95% upper"} <b>{money(final[lane], currency)}</b></span>)}</div>
    <label className="scenario-control">Rotate view <input type="range" min={-62} max={42} value={rotation} onChange={(event) => setRotation(Number(event.target.value))} /><output>{rotation}°</output></label>
  </div>;
}

export function ModelInspector({ analysis }: { analysis: Analysis }) {
  const { candles, indicators, backtest, projection, currency, horizon, change } = analysis;
  const close = candles.at(-1)!.close;
  const final = projection.at(-1)!;

  return <section className="glass model-card" id="model-inspector" aria-labelledby="model-title">
    <header className="section-header"><div className="section-title"><SlidersHorizontal size={17} /><h2 id="model-title">Model inspection</h2></div><span className="pill">Ridge regression</span></header>
    <div className="model-grid">
      <div className="model-method">
        <h3>How the forecast is built</h3>
        <dl>
          <div><dt>Inputs</dt><dd>{candles.length} daily closes inform lagged returns, moving averages, RSI, MACD and volatility. Latest RSI is {indicators.rsi14.toFixed(1)} and annualized volatility is {percent(indicators.volatility, false, 1)}.</dd></div>
          <div><dt>Projection</dt><dd>The model estimates the next log return and feeds each projected close into the next step. After {horizon} sessions, the estimate is {money(final.estimate, currency)} ({percent(change, true)}).</dd></div>
          <div><dt>Uncertainty</dt><dd>The range grows with the square root of the horizon. Its width uses the larger of recent volatility and historical one-step forecast error, with a small minimum. The range is approximate.</dd></div>
          <div><dt>Validation</dt><dd>In {backtest.samples} rolling test windows, horizon-end MAE was {money(backtest.mae, currency)} versus {money(backtest.baselineMae, currency)} for the last-close baseline.</dd></div>
        </dl>
      </div>
      <div className="model-visual"><h3><Box size={15} /> Forecast range in 3D</h3><ScenarioSurface projection={projection} close={close} currency={currency} /></div>
    </div>
  </section>;
}
