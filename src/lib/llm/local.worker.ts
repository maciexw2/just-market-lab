import { CreateMLCEngine } from "@mlc-ai/web-llm";
import { briefingMessages, resolveBriefing, type Briefing } from "./briefing";

const model = "SmolLM2-360M-Instruct-q4f32_1-MLC";

const selectionGrammar = String.raw`
root ::= "[" (trend "," context "," risk | trend "," risk "," context | context "," trend "," risk | context "," risk "," trend | risk "," trend "," context | risk "," context "," trend) "]"
trend ::= "\"trendA\"" | "\"trendB\""
context ::= "\"contextA\"" | "\"contextB\""
risk ::= "\"riskA\"" | "\"riskB\""
`;

self.onmessage = async (event: MessageEvent<Briefing>) => {
  try {
    const engine = await CreateMLCEngine(model, {
      initProgressCallback: ({ progress }) => self.postMessage({ type: "progress", progress }),
    }, { context_window_size: 2048 });
    self.postMessage({ type: "generating" });
    try {
      const result = await engine.chat.completions.create({
        messages: briefingMessages(event.data), max_tokens: 64, temperature: 0.1,
        response_format: { type: "grammar", grammar: selectionGrammar },
      });
      const text = resolveBriefing(result.choices[0]?.message.content, event.data);
      self.postMessage(text ? { type: "result", text } : { type: "error", reason: "The browser model did not return a usable briefing." });
    } finally {
      await engine.unload();
    }
  } catch {
    self.postMessage({ type: "error", reason: "The browser model could not start or complete." });
  }
};
