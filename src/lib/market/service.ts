import YahooFinance from "yahoo-finance2";
import { LOOKBACKS, WATCHLIST, type Candle, type ForecastQuery, type MarketSeries } from "@/types/market";
import { demoSeries } from "./demo";
import { isoDay, monthsBefore } from "./dates";

const yahoo = new YahooFinance({ suppressNotices: ["yahooSurvey"] });
const cache = new Map<string, { series: MarketSeries; expires: number }>();
const pending = new Map<string, Promise<MarketSeries>>();
const ttl = 15 * 60_000;
const staleLifetime = 7 * 86_400_000;

export class SymbolNotFound extends Error {}
export class InsufficientHistory extends Error {}

async function load(query: ForecastQuery): Promise<MarketSeries> {
  const { symbol, lookback } = query;
  const today = new Date();
  const result = await yahoo.chart(symbol, {
    period1: monthsBefore(today, LOOKBACKS[lookback]),
    interval: "1d",
  }, { fetchOptions: { signal: AbortSignal.timeout(6000) } });

  const timezone = result.meta.exchangeTimezoneName;
  const exchangeDate = timezone && new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit",
  });
  const candles = new Map<string, Candle>();
  for (const row of result.quotes) {
    const { open, high, low, close, volume, adjclose } = row;
    if (open == null || high == null || low == null || close == null) continue;
    if (![open, high, low, close].every((price) => Number.isFinite(price) && price > 0) ||
        low > Math.min(open, close) || high < Math.max(open, close)) continue;
    const date = exchangeDate ? exchangeDate.format(row.date) : isoDay(row.date);
    const regular = result.meta.currentTradingPeriod?.regular;
    if (exchangeDate && date === exchangeDate.format(today) && regular && today < regular.end) continue;
    candles.set(date, { date, open, high, low, close, volume: Math.max(0, volume ?? 0),
      adjustedClose: adjclose != null && Number.isFinite(adjclose) && adjclose > 0 ? adjclose : undefined });
  }
  if (candles.size < 55) throw new InsufficientHistory("This symbol needs at least 55 usable sessions. Try a longer lookback.");
  return {
    symbol, name: result.meta.longName ?? result.meta.shortName ?? (Object.hasOwn(WATCHLIST, symbol) ? WATCHLIST[symbol as keyof typeof WATCHLIST] : symbol),
    currency: result.meta.currency ?? "USD", exchangeTimezone: timezone, source: "yahoo",
    candles: [...candles.values()].sort((a, b) => a.date.localeCompare(b.date)),
  };
}

export async function getMarketSeries(query: ForecastQuery): Promise<MarketSeries> {
  if (process.env.MARKET_DEMO_MODE === "true") return demoSeries(query);
  const key = `${query.symbol}:${query.lookback}`;
  const previous = cache.get(key);
  if (previous && previous.expires > Date.now()) return previous.series;
  const active = pending.get(key);
  if (active) return active;

  const request = load(query).then((series) => {
    if (cache.size >= 100) cache.delete(cache.keys().next().value!);
    cache.set(key, { series, expires: Date.now() + ttl });
    return series;
  }).catch((error: unknown) => {
    if (error instanceof InsufficientHistory) throw error;
    if (error instanceof Error && (/no data found|symbol may be delisted|not found/i.test(error.message) ||
        ("code" in error && error.code === "Not Found"))) {
      throw new SymbolNotFound("No market history was found for this ticker.");
    }
    if (previous && previous.expires + staleLifetime > Date.now()) return { ...previous.series, source: "cached" as const };
    return demoSeries(query);
  }).finally(() => pending.delete(key));

  pending.set(key, request);
  return request;
}
