import { z } from "zod";
import { HORIZONS, LOOKBACKS, isTicker, type ForecastQuery, type Lookback } from "@/types/market";

export const querySchema = z.object({
  symbol: z.string().trim().toUpperCase().refine(isTicker, "Enter a valid ticker, such as AAPL or BRK-B."),
  lookback: z.custom<Lookback>((value) => typeof value === "string" && Object.hasOwn(LOOKBACKS, value), "Choose a supported lookback."),
  horizon: z.union([z.literal(HORIZONS[0]), z.literal(HORIZONS[1]), z.literal(HORIZONS[2])], { error: "Choose a 7-, 14-, or 30-session horizon." }),
});

export function queryString(query: ForecastQuery) {
  return new URLSearchParams({ symbol: query.symbol, lookback: query.lookback, horizon: String(query.horizon) });
}
