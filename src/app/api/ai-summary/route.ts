import { NextResponse } from "next/server";
import { briefingMessages, resolveBriefing, ruleBased } from "@/lib/llm/briefing";

import { briefingSchema } from "@/lib/llm/schema";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let payload: unknown;
  const reader = request.body?.getReader();
  if (!reader) return NextResponse.json({ error: "Metrics are required." }, { status: 400 });
  try {
    const decoder = new TextDecoder();
    let text = "";
    let bytes = 0;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 4096) {
        void reader.cancel();
        return NextResponse.json({ error: "Metrics payload is too large." }, { status: 413 });
      }
      text += decoder.decode(value, { stream: true });
    }
    payload = JSON.parse(text + decoder.decode());
  } catch {
    return NextResponse.json({ error: "Send valid JSON metrics." }, { status: 400 });
  }

  const parsed = briefingSchema.safeParse(payload);
  if (!parsed.success) return NextResponse.json({ error: "Send valid analysis metrics." }, { status: 400 });
  const data = parsed.data;
  const started = Date.now();
  const fallback = (reason: string) => NextResponse.json({ text: ruleBased(data), provider: "rule-based", reason, latencyMs: Date.now() - started });
  const key = process.env.OPENROUTER_API_KEY?.trim();
  const model = process.env.OPENROUTER_FREE_MODEL?.trim() || "openrouter/free";
  if (!key) return fallback("OpenRouter API key is missing.");
  if (model !== "openrouter/free" && !/^[\w.-]+\/[\w.-]+:free$/.test(model)) return fallback("Choose a free OpenRouter model.");

  try {
    const headers: Record<string, string> = { Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
    if (process.env.OPENROUTER_HTTP_REFERER) headers["HTTP-Referer"] = process.env.OPENROUTER_HTTP_REFERER;
    if (process.env.OPENROUTER_APP_TITLE) headers["X-Title"] = process.env.OPENROUTER_APP_TITLE;
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST", headers,
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(12_000)]),
      body: JSON.stringify({ model, messages: briefingMessages(data), temperature: 0.2, max_tokens: 180 }),
    });
    if (response.status === 429) return fallback("OpenRouter is rate-limited.");
    if (!response.ok) return fallback("OpenRouter is unavailable.");
    const result = await response.json();
    const text = resolveBriefing(result.choices?.[0]?.message?.content, data);
    if (!text) return fallback("OpenRouter did not return a usable briefing.");
    return NextResponse.json({ text, provider: "openrouter-free", latencyMs: Date.now() - started });
  } catch {
    return fallback("OpenRouter could not be reached.");
  }
}
