import { z } from "zod";
import { NEWS_TOPICS } from "@/types/news";
import { querySchema } from "@/lib/market/query";

const number = z.number();
const positive = number.positive();
const nonnegative = number.nonnegative();

export const briefingSchema = querySchema.extend({
  headlines: z.array(z.object({
    title: z.string().min(1).max(220),
    publisher: z.string().min(1).max(80),
    topic: z.enum(NEWS_TOPICS),
  })).max(3).optional(),
  source: z.enum(["yahoo", "cached", "demo"]),
  currency: z.string().regex(/^[A-Za-z]{3,4}$/),
  close: positive,
  estimate: positive,
  lower: positive,
  upper: positive,
  change: number,
  dailyReturn: number,
  sma20: positive,
  ema12: positive,
  rsi14: number.min(0).max(100),
  macd: number,
  macdSignal: number,
  volatility: nonnegative,
  mae: nonnegative,
  rmse: nonnegative,
  baselineMae: nonnegative,
  samples: z.number().int().min(1).max(20),
}).refine((value) => value.lower <= value.estimate && value.estimate <= value.upper);

export type Briefing = z.infer<typeof briefingSchema>;
