import { LOOKBACKS, WATCHLIST, type ForecastQuery, type MarketSeries } from "@/types/market";
import { monthsBefore, isoDay } from "./dates";

const profiles: Record<keyof typeof WATCHLIST, [number, number, number]> = {
  AAPL: [170, 0.0008, 0.011],
  MSFT: [320, 0.00065, 0.012],
  NVDA: [83, 0.0014, 0.026],
  TSLA: [190, 0.00035, 0.025],
  SPY: [475, 0.00065, 0.007],
};

export function demoSeries({ symbol, lookback }: ForecastQuery, today = new Date()): MarketSeries {
  let seed = 0;
  for (const char of symbol) seed = (Math.imul(seed, 31) + char.charCodeAt(0)) >>> 0;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const key = symbol as keyof typeof WATCHLIST;
  const [base, drift, noise] = Object.hasOwn(profiles, symbol) ? profiles[key] : [125, 0.00035, 0.016];
  const end = new Date(isoDay(today));
  const first = monthsBefore(end, 24);
  const visibleFrom = isoDay(monthsBefore(end, LOOKBACKS[lookback]));
  const candles: MarketSeries["candles"] = [];
  let close = base;
  let index = 0;
  for (const date = new Date(first); date < end; date.setUTCDate(date.getUTCDate() + 1)) {
    if (date.getUTCDay() % 6 === 0) continue;
    const open = close * (1 + (random() - 0.5) * noise * 0.45);
    const cycle = Math.sin(index / 8) * noise * 0.19 + Math.sin(index / 24) * noise * 0.27;
    close = open * Math.exp(drift + cycle + (random() - 0.5) * noise * 2.8);
    const high = Math.max(open, close) * (1 + random() * noise);
    const low = Math.min(open, close) * (1 - random() * noise);
    const volume = Math.round(12_000_000 + random() * 51_000_000);
    const day = isoDay(date);
    index++;
    if (day >= visibleFrom) candles.push({ date: day, open, high, low, close, volume });
  }
  return { symbol, name: Object.hasOwn(WATCHLIST, symbol) ? WATCHLIST[key] : symbol, currency: "USD", source: "demo", candles };
}
