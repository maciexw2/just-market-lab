import { NextResponse } from "next/server";
import { getTickerNews } from "@/lib/market/news";
import { isTicker } from "@/types/market";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const symbol = new URL(request.url).searchParams.get("symbol")?.trim().toUpperCase() ?? "";
  if (!isTicker(symbol)) return NextResponse.json({ error: "Enter a valid ticker." }, { status: 400 });
  try {
    return NextResponse.json({ articles: await getTickerNews(symbol) });
  } catch {
    return NextResponse.json({ error: "News is temporarily unavailable." }, { status: 503 });
  }
}
