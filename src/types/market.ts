export const LOOKBACKS = { "3M": 3, "6M": 6, "1Y": 12, "2Y": 24 } as const;
export type Lookback = keyof typeof LOOKBACKS;
export const HORIZONS = [7, 14, 30] as const;
export type Horizon = typeof HORIZONS[number];

export const WATCHLIST = {
  AAPL: "Apple Inc.",
  MSFT: "Microsoft Corp.",
  NVDA: "NVIDIA Corp.",
  TSLA: "Tesla, Inc.",
  SPY: "SPDR S&P 500 ETF",
} as const;

export const isTicker = (symbol: string) => /^[A-Z0-9^][A-Z0-9.^=-]{0,14}$/.test(symbol);

export interface ForecastQuery {
  symbol: string;
  lookback: Lookback;
  horizon: Horizon;
}

export interface Candle {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  adjustedClose?: number;
  volume: number;
}

export type DataSource = "yahoo" | "cached" | "demo";

export interface MarketSeries {
  symbol: string;
  name: string;
  currency: string;
  source: DataSource;
  exchangeTimezone?: string;
  candles: Candle[];
}

export interface Indicators {
  dailyReturn: number;
  sma20: number;
  ema12: number;
  rsi14: number;
  macd: number;
  macdSignal: number;
  volatility: number;
}

export interface Projection {
  date: string;
  estimate: number;
  lower: number;
  upper: number;
}

export interface Backtest {
  mae: number;
  rmse: number;
  baselineMae: number;
  samples: number;
  horizon: Horizon;
}

export interface Analysis extends MarketSeries, ForecastQuery {
  indicators: Indicators;
  projection: Projection[];
  backtest: Backtest;
  change: number;
  level: 95;
}
