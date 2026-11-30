import { ruleBased, type Briefing, type Provider } from "./briefing";

export interface BriefingResult {
  text: string;
  provider: Provider;
  reason?: string;
  latencyMs: number;
}

export type BriefingProgress = { phase: "checking" | "generating" } | { phase: "loading"; percent: number };

type WorkerEvent =
  | { type: "progress"; progress: number }
  | { type: "generating" }
  | { type: "result"; text: string }
  | { type: "error"; reason: string };

export async function generateBriefing(
  provider: Provider,
  input: Briefing,
  signal: AbortSignal,
  onProgress: (progress: BriefingProgress) => void,
): Promise<BriefingResult> {
  const started = performance.now();
  const elapsed = () => Math.round(performance.now() - started);
  const fallback = (reason?: string): BriefingResult => ({ text: ruleBased(input), provider: "rule-based", reason, latencyMs: elapsed() });
  if (provider === "rule-based") return fallback();
  if (provider === "openrouter-free") {
    try {
      onProgress({ phase: "generating" });
      const response = await fetch("/api/ai-summary", {
        method: "POST", signal, headers: { "Content-Type": "application/json" }, body: JSON.stringify(input),
      });
      if (!response.ok) return fallback("The briefing service is unavailable.");
      return await response.json() as BriefingResult;
    } catch (error) {
      if (signal.aborted) throw error;
      return fallback("The briefing service could not be reached.");
    }
  }

  onProgress({ phase: "checking" });
  try {
    const device = navigator as Navigator & { gpu?: { requestAdapter: () => Promise<object | null> } };
    if (!device.gpu || !await device.gpu.requestAdapter()) return fallback("WebGPU is unavailable on this device.");
    signal.throwIfAborted();
    onProgress({ phase: "loading", percent: 0 });
    return await new Promise<BriefingResult>((resolve, reject) => {
      const worker = new Worker(new URL("./local.worker.ts", import.meta.url), { type: "module" });
      const timeout = window.setTimeout(() => finish(fallback("The browser model timed out.")), 300_000);
      const cleanup = () => {
        worker.terminate();
        window.clearTimeout(timeout);
        signal.removeEventListener("abort", cancel);
      };
      const finish = (result: BriefingResult) => { cleanup(); resolve(result); };
      const cancel = () => { cleanup(); reject(signal.reason); };
      signal.addEventListener("abort", cancel, { once: true });
      worker.onmessage = ({ data }: MessageEvent<WorkerEvent>) => {
        if (data.type === "progress") onProgress({ phase: "loading", percent: Math.min(100, Math.round(data.progress * 100)) });
        if (data.type === "generating") onProgress({ phase: "generating" });
        if (data.type === "result") finish({ text: data.text, provider, latencyMs: elapsed() });
        if (data.type === "error") finish(fallback(data.reason));
      };
      worker.onerror = () => finish(fallback("The browser model could not be loaded."));
      worker.postMessage(input);
    });
  } catch (error) {
    if (signal.aborted) throw error;
    return fallback("WebGPU could not initialize.");
  }
}
