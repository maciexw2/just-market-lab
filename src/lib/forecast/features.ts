import type { Indicators } from "@/types/market";

export const mean = (values: number[]) => values.reduce((total, value) => total + value, 0) / values.length;
export function deviation(values: number[]) {
  const average = mean(values);
  return Math.sqrt(values.reduce((total, value) => total + (value - average) ** 2, 0) / Math.max(1, values.length - 1));
}

function nextEma(price: number, previous: number, period: number) {
  return previous + (price - previous) * 2 / (period + 1);
}

export function featureSeries(prices: number[]) {
  const returns = [0];
  let fast = prices[0];
  let slow = fast;
  let signal = 0;
  let gains = 0;
  let losses = 0;

  return prices.map((price, i) => {
    const delta = i ? price - prices[i - 1] : 0;
    if (i) returns.push(Math.log(price / prices[i - 1]));
    if (i <= 14) {
      gains += Math.max(delta, 0) / 14;
      losses += Math.max(-delta, 0) / 14;
    } else {
      gains = (13 * gains + Math.max(delta, 0)) / 14;
      losses = (13 * losses + Math.max(-delta, 0)) / 14;
    }
    fast = nextEma(price, fast, 12);
    slow = nextEma(price, slow, 26);
    const macd = fast - slow;
    signal = nextEma(macd, signal, 9);
    const recent = returns.slice(Math.max(0, i - 19), i + 1);
    const sigma = deviation(recent);
    const rsi14 = gains + losses ? 100 * gains / (gains + losses) : 50;
    const sma20 = mean(prices.slice(Math.max(0, i - 19), i + 1));
    const indicators: Indicators = {
      dailyReturn: Math.expm1(returns[i]), sma20, ema12: fast, rsi14,
      macd, macdSignal: signal, volatility: sigma * Math.sqrt(252),
    };
    return {
      indicators, dailySigma: sigma, logReturn: returns[i],
      inputs: [returns[i], mean(recent.slice(-5)), price / sma20 - 1, (rsi14 - 50) / 50, (macd - signal) / price, sigma],
    };
  });
}
