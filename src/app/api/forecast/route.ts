import { NextResponse } from "next/server";
import { analyze } from "@/lib/forecast/service";
import { getMarketSeries, InsufficientHistory, SymbolNotFound } from "@/lib/market/service";
import { querySchema } from "@/lib/market/query";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const parsed = querySchema.safeParse({
    symbol: params.get("symbol") ?? "AAPL",
    lookback: params.get("lookback") ?? "6M",
    horizon: Number(params.get("horizon") ?? "14"),
  });
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  try {
    const series = await getMarketSeries(parsed.data);
    return NextResponse.json(analyze(series, parsed.data), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof SymbolNotFound || error instanceof InsufficientHistory) {
      return NextResponse.json({ error: error.message }, { status: error instanceof SymbolNotFound ? 404 : 422 });
    }
    return NextResponse.json({ error: "Analysis is temporarily unavailable. Please try again." }, { status: 500 });
  }
}
