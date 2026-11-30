"use client";

import { useId, useMemo, useState } from "react";
import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Layers3, Newspaper, SlidersHorizontal } from "lucide-react";
import { money, percent } from "@/lib/format";
import type { Analysis } from "@/types/market";

const shortDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
export const formatDay = (day: string) => shortDate.format(new Date(day));
const compactPrice = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const tickPrice = (value: number, span: number) => value >= 1_000
  ? compactPrice.format(value)
  : value.toFixed(span >= 10 ? 0 : span >= 1 ? 1 : span >= 0.1 ? 2 : 3);

export function PriceChart({ analysis }: { analysis: Analysis }) {
  const [showBand, setShowBand] = useState(true);
  const gradient = useId();
  const close = analysis.candles.at(-1)!;
  const { rows, ticks, domain } = useMemo(() => {
    const historical = analysis.candles.map(({ date, close }) => ({ date, close, estimate: null as number | null, band: null as [number, number] | null }));
    historical[historical.length - 1].estimate = close.close;
    historical[historical.length - 1].band = [close.close, close.close];
    const rows = [...historical, ...analysis.projection.map(({ date, estimate, lower, upper }) => ({ date, estimate, close: null, band: [lower, upper] as [number, number] }))];
    const tickIndices = Array.from({ length: 6 }, (_, index) => Math.round(index * (rows.length - 1) / 5));
    const prices = rows.flatMap((row) => [row.close, row.estimate, ...(showBand ? row.band ?? [] : [])].filter((value): value is number => value != null));
    const min = Math.min(...prices);
    const max = Math.max(...prices);
    const padding = Math.max((max - min) * 0.1, max * 0.002);
    return { rows, ticks: tickIndices.map((i) => rows[i].date), domain: [Math.max(0, min - padding), max + padding] };
  }, [analysis, close.close, showBand]);

  return <section className="glass chart-card" aria-labelledby="chart-title">
    <header className="section-header">
      <div className="section-title"><h2 id="chart-title">Price outlook</h2><span className="chart-period">1D · {analysis.currency}</span></div>
      <div className="chart-actions"><a className="outline-button" href="#ticker-news"><Newspaper size={14} /> News</a><a className="outline-button" href="#model-inspector"><SlidersHorizontal size={14} /> Model</a><button type="button" className="outline-button band-toggle" aria-pressed={showBand} title="Toggle the approximate 95% model range" onClick={() => setShowBand(!showBand)}><Layers3 size={15} /> <span>95% range</span></button></div>
    </header>
    <div className="chart-summary">
      <div><p className="eyebrow">Latest close <span className="summary-separator">/</span> {analysis.currency}</p><p className="chart-price">{money(close.close, analysis.currency)}</p></div>
      <div className={`change-tag ${analysis.indicators.dailyReturn < 0 ? "negative" : ""}`}>{percent(analysis.indicators.dailyReturn, true)} <span>1D</span></div>
    </div>
    <dl className="ohlc-strip">{([["O", "open"], ["H", "high"], ["L", "low"], ["C", "close"]] as const).map(([label, key]) =>
      <div key={key}><dt title={key}>{label}</dt><dd>{money(close[key], analysis.currency)}</dd></div>)}</dl>
    <div className="chart-box">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <ComposedChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: 13 }} accessibilityLayer>
          <defs><linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#bcb1c7" stopOpacity={0.28} /><stop offset="100%" stopColor="#aa9eb7" stopOpacity={0.08} /></linearGradient></defs>
          <CartesianGrid vertical={false} stroke="#b9bbc2" strokeOpacity={0.12} strokeDasharray="3 5" />
          <XAxis dataKey="date" ticks={ticks} tickFormatter={formatDay} tickLine={false} axisLine={false} tickMargin={12} minTickGap={20} interval="preserveStartEnd" tick={{ fill: "#a2a3aa", fontSize: 11, fontFamily: "var(--mono)" }} />
          <YAxis domain={domain} orientation="right" tickFormatter={(value) => tickPrice(value, domain[1] - domain[0])} tickLine={false} axisLine={false} tickMargin={8} width={47} tick={{ fill: "#a2a3aa", fontSize: 11, fontFamily: "var(--mono)" }} />
          <Tooltip cursor={{ stroke: "#b6b7bf", strokeOpacity: 0.4, strokeDasharray: "4 4" }} content={({ active, payload, label }) => {
            const row = payload?.[0]?.payload as typeof rows[number] | undefined;
            if (!active || !row) return null;
            return <div className="chart-tooltip">
              <strong>{formatDay(String(label))}</strong>
              {row.close != null ? <span>Close <b>{money(row.close, analysis.currency)}</b></span> : <>
                <span>Estimate <b>{money(row.estimate!, analysis.currency)}</b></span>
                {showBand && row.band && <span>Range <b>{row.band.map((price) => money(price, analysis.currency)).join(" – ")}</b></span>}
              </>}
            </div>;
          }} />
          {showBand && <Area type="linear" dataKey="band" stroke="#bcb1c7" strokeOpacity={0.27} strokeWidth={1} fill={`url(#${gradient})`} isAnimationActive={false} />}
          <ReferenceLine x={close.date} stroke="#a6a0ad" strokeOpacity={0.42} strokeDasharray="4 5" />
          <Line type="linear" dataKey="close" stroke="#a7d8cb" strokeWidth={2.25} dot={false} activeDot={{ r: 4, strokeWidth: 0 }} isAnimationActive={false} />
          <Line type="linear" dataKey="estimate" stroke="#c3bbc9" strokeWidth={2.2} strokeDasharray="5 5" dot={false} activeDot={{ r: 4, strokeWidth: 0 }} isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
    <footer className="chart-legend">
      <span><i className="legend-line" /> Historical close</span><span><i className="legend-line projection-line" /> Model estimate</span>
      {showBand && <span><i className="legend-area" /> 95% model range</span>}
    </footer>
  </section>;
}
