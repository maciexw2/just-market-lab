import { deviation, featureSeries, mean } from "./features";

const warmup = 20;
const penalty = 12;
const maxTrainingRows = 252;
type Feature = ReturnType<typeof featureSeries>[number];

function solve(matrix: number[][], target: number[]) {
  const size = target.length;
  const rows = matrix.map((row, i) => [...row, target[i]]);
  for (let i = 0; i < size; i++) {
    const pivot = rows[i][i];
    for (let j = i; j <= size; j++) rows[i][j] /= pivot;
    for (let k = 0; k < size; k++) {
      if (k === i) continue;
      const scale = rows[k][i];
      for (let j = i; j <= size; j++) rows[k][j] -= scale * rows[i][j];
    }
  }
  return rows.map((row) => row[size]);
}

export function fit(features: Feature[], end: number) {
  const start = Math.max(warmup, end - maxTrainingRows);
  const rows = features.slice(start, end);
  const target = rows.map((_, i) => features[start + i + 1].logReturn);
  const drift = mean(features.slice(Math.max(1, end - 59), end + 1).map((row) => row.logReturn));
  if (rows.length < 8) return () => drift * 0.35;
  const columns = rows[0].inputs.map((_, i) => rows.map((row) => row.inputs[i]));
  const centers = columns.map(mean);
  const scales = columns.map((col) => Math.max(deviation(col), 1e-8));
  const standardize = (values: number[]) => values.map((value, i) => (value - centers[i]) / scales[i]);
  const design = rows.map((row) => standardize(row.inputs));
  const intercept = mean(target);
  const covariance = columns.map((_, i) =>
    columns.map((__, j) => design.reduce((sum, row) => sum + row[i] * row[j], i === j ? penalty : 0)));
  const response = columns.map((_, i) =>
    design.reduce((sum, row, r) => sum + row[i] * (target[r] - intercept), 0));
  const weights = solve(covariance, response);

  return (input: number[]) => {
    const ridge = standardize(input).reduce((sum, value, i) => sum + value * weights[i], intercept);
    const blended = 0.55 * ridge + 0.25 * drift;
    const limit = Math.max(0.001, features[end].dailySigma * 0.65);
    return Math.max(-limit, Math.min(limit, blended));
  };
}

export function simulate(prices: number[], origin: number, steps: number, predict: ReturnType<typeof fit>) {
  const trail = prices.slice(Math.max(0, origin - 119), origin + 1);
  const result: number[] = [];
  for (let step = 0; step < steps; step++) {
    const feature = featureSeries(trail).at(-1)!;
    const next = trail.at(-1)! * Math.exp(predict(feature.inputs));
    trail.push(next);
    result.push(next);
  }
  return result;
}
