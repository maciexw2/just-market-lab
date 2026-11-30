import type { Analysis, ForecastQuery, MarketSeries } from "@/types/market";
import { weekdaysAfter } from "@/lib/market/dates";
import { featureSeries, mean } from "./features";
import { fit, simulate } from "./model";

export function analyze(series: MarketSeries, query: ForecastQuery): Analysis {
  const end = series.candles.length - 1;
  const close = series.candles[end].close;
  const allAdjusted = series.candles.every((candle) => candle.adjustedClose != null);
  const adjustment = allAdjusted ? close / series.candles[end].adjustedClose! : 1;
  const prices = series.candles.map((candle) => allAdjusted ? candle.adjustedClose! * adjustment : candle.close);
  const features = featureSeries(prices);
  const latest = features[end];
  const estimates = simulate(prices, end, query.horizon, fit(features, end));
  const errors: number[] = [];
  const baseline: number[] = [];
  const oneStep: number[] = [];
  const lastOrigin = end - query.horizon;

  for (let origin = Math.max(24, lastOrigin - 19); origin <= lastOrigin; origin++) {
    const estimate = simulate(prices, origin, query.horizon, fit(features, origin)).at(-1)!;
    const actual = prices[origin + query.horizon];
    errors.push(actual - estimate);
    baseline.push(Math.abs(actual - prices[origin]));
  }
  for (let origin = Math.max(28, end - 30); origin < end; origin++) {
    oneStep.push(features[origin + 1].logReturn - fit(features, origin)(features[origin].inputs));
  }

  const sigma = Math.max(0.001, latest.dailySigma, Math.sqrt(mean(oneStep.map((error) => error ** 2))));
  const dates = weekdaysAfter(series.candles[end].date, query.horizon);
  const projection = estimates.map((estimate, i) => {
    const width = 1.96 * sigma * Math.sqrt(i + 1);
    return { date: dates[i], estimate, lower: estimate * Math.exp(-width), upper: estimate * Math.exp(width) };
  });

  return {
    ...series, ...query, indicators: latest.indicators, projection, level: 95,
    change: estimates.at(-1)! / close - 1,
    backtest: {
      mae: mean(errors.map(Math.abs)),
      rmse: Math.sqrt(mean(errors.map((error) => error ** 2))),
      baselineMae: mean(baseline),
      samples: errors.length, horizon: query.horizon,
    },
  };
}
