"use client";

import { useState } from "react";
import { Table2 } from "lucide-react";
import { money } from "@/lib/format";
import type { Analysis } from "@/types/market";
import { formatDay } from "./price-chart";

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const historicalHeaders = ["Date", "Open", "High", "Low", "Close", "Volume"];
const outlookHeaders = ["Date", "Estimate", "95% lower", "95% upper"];

export function SessionTable({ analysis }: { analysis: Analysis }) {
  const [view, setView] = useState<"historical" | "forecast">("historical");
  const [expanded, setExpanded] = useState(false);
  const price = (value: number) => money(value, analysis.currency);
  const historical = view === "historical";
  const available = historical ? analysis.candles.length : analysis.projection.length;
  const count = expanded ? available : 6;
  const headers = historical ? historicalHeaders : outlookHeaders;

  return <section className="glass table-card" aria-labelledby="table-title">
    <header className="section-header">
      <div className="section-title"><span className="icon-tile blue"><Table2 size={17} /></span><h2 id="table-title">Session data</h2></div>
      <div className="segmented" role="group" aria-label="Session data view">
        <button type="button" aria-pressed={historical} onClick={() => { setView("historical"); setExpanded(false); }}>Historical</button>
        <button type="button" aria-pressed={!historical} onClick={() => { setView("forecast"); setExpanded(false); }}>Forecast</button>
      </div>
    </header>
    <div className="table-scroll" tabIndex={0} role="region" aria-label={historical ? "Historical session prices" : "Projected session prices"}>
      <table>
        <caption className="sr-only">{historical ? "Daily OHLCV history" : "Session estimates and model ranges"} in {analysis.currency}</caption>
        <thead><tr>{headers.map((header) => <th scope="col" key={header}>{header}</th>)}</tr></thead>
        <tbody>
          {historical ? analysis.candles.slice(-count).reverse().map((row) => <tr key={row.date}>
            <th scope="row"><time dateTime={row.date}>{formatDay(row.date)}, {row.date.slice(0, 4)}</time></th>
            <td>{price(row.open)}</td><td>{price(row.high)}</td><td>{price(row.low)}</td><td className="table-focus">{price(row.close)}</td><td>{compact.format(row.volume)}</td>
          </tr>) : analysis.projection.slice(0, count).map((row) => <tr key={row.date}>
            <th scope="row"><time dateTime={row.date}>{formatDay(row.date)}, {row.date.slice(0, 4)}</time></th>
            <td className="table-focus">{price(row.estimate)}</td><td>{price(row.lower)}</td><td>{price(row.upper)}</td>
          </tr>)}
        </tbody>
      </table>
    </div>
    {available > 6 && <button className="outline-button table-more" type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
      {expanded ? "Show fewer sessions" : `Show all ${available} sessions`}
    </button>}
  </section>;
}
