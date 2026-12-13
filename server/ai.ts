import Anthropic from "@anthropic-ai/sdk";
import { LIMITS } from "../shared/limits.ts";
import { query } from "./db.ts";
import { ApiError } from "./http.ts";
import { parseModelJson, type Prompt } from "./prompts.ts";

// All AI work goes through Netlify AI Gateway. Netlify injects ANTHROPIC_API_KEY and
// ANTHROPIC_BASE_URL into Functions, so the official SDK works with no configuration.
// The browser never calls the AI. Only this server code does.

export const MODEL = process.env.CROSSED_WIRES_MODEL || "claude-haiku-5-5";

export interface AiRun {
  model: string;
  ok: boolean;
  latencyMs: number;
  inputTokens: number | null;
  outputTokens: number | null;
}

export interface AiResult<T> {
  value: T;
  runs: AiRun[];
}

function gatewayActive(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY && process.env.ANTHROPIC_BASE_URL);
}

function client(): Anthropic {
  if (!gatewayActive()) {
    throw new ApiError(
      503,
      "The AI service isn't active yet. Netlify AI Gateway turns on after the site's first production deploy, on a credit-based plan.",
      "ai_unavailable",
    );
  }
  return new Anthropic({ timeout: 28_000, maxRetries: 0 });
}

function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  const status = typeof err === "object" && err !== null && "status" in err ? Number((err as { status: unknown }).status) : 0;
  console.error("AI Gateway call failed:", err);
  if (status === 401 || status === 403) {
    return new ApiError(503, "The AI service rejected the request. Check that AI Gateway is enabled for this Netlify team.", "ai_unavailable");
  }
  if (status === 429) {
    return new ApiError(429, "The AI service is busy or out of credits right now. Please wait a minute and try again.", "ai_rate_limited");
  }
  return new ApiError(502, "The AI service didn't respond. Please try again.", "ai_failed");
}

interface CallOptions<T> {
  prompt: Prompt;
  maxTokens: number;
  parse: (raw: unknown) => T;
}

/**
 * Asks the model for a JSON object and validates it. If the reply doesn't match the
 * expected shape, asks once more, telling the model what was wrong.
 */
export async function callJson<T>(opts: CallOptions<T>): Promise<AiResult<T>> {
  const ai = client();
  const runs: AiRun[] = [];
  const startedAt = Date.now();
  const messages: { role: "user" | "assistant"; content: string }[] = [{ role: "user", content: opts.prompt.user }];
  let lastProblem = "";

  for (let attempt = 0; attempt < 2; attempt++) {
    const t0 = Date.now();
    let text = "";
    try {
      const res = await ai.messages.create({
        model: MODEL,
        max_tokens: opts.maxTokens,
        system: opts.prompt.system,
        messages,
      });
      console.info("AI Gateway response:", {
  model: MODEL,
  attempt: attempt + 1,
  stopReason: res.stop_reason,
  outputTokens: res.usage?.output_tokens ?? null,
  maxTokens: opts.maxTokens,
});
      text = res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
      runs.push({
        model: MODEL,
        ok: true,
        latencyMs: Date.now() - t0,
        inputTokens: res.usage?.input_tokens ?? null,
        outputTokens: res.usage?.output_tokens ?? null,
      });
    } catch (err) {
      runs.push({ model: MODEL, ok: false, latencyMs: Date.now() - t0, inputTokens: null, outputTokens: null });
      throw Object.assign(toApiError(err), { runs });
    }

    try {
      return { value: opts.parse(parseModelJson(text)), runs };
    } catch (err) {
      lastProblem = err instanceof Error ? err.message : String(err);
      console.warn(`AI reply failed validation (attempt ${attempt + 1}): ${lastProblem}`);
      runs[runs.length - 1].ok = false;
      // Only retry if there is comfortably enough time left inside the 60s function limit.
      if (attempt === 1 || Date.now() - startedAt > 28_000) break;
      if (text.trim()) messages.push({ role: "assistant", content: text });
      messages.push({
        role: "user",
        content: `Your reply was not valid: ${lastProblem}. Reply again with ONLY the corrected JSON object.`,
      });
    }
  }

  throw Object.assign(new ApiError(502, "The AI gave an unusable answer. Please try again.", "ai_invalid"), { runs });
}

/** Runs recorded by callJson, even when it failed. */
export function runsFromError(err: unknown): AiRun[] {
  if (typeof err === "object" && err !== null && "runs" in err && Array.isArray((err as { runs: unknown }).runs)) {
    return (err as { runs: AiRun[] }).runs;
  }
  return [];
}

export async function recordRuns(roomId: string | null, kind: string, runs: AiRun[]): Promise<void> {
  try {
    for (const r of runs) {
      await query(
        `INSERT INTO ai_runs (room_id, kind, model, ok, latency_ms, input_tokens, output_tokens)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [roomId, kind, r.model, r.ok, r.latencyMs, r.inputTokens, r.outputTokens],
      );
    }
  } catch (err) {
    console.error("Could not record AI run:", err);
  }
}

/** Keeps one room from burning unlimited AI credits. */
export async function assertAiBudget(roomId: string): Promise<void> {
  const rows = await query<{ n: number }>(`SELECT count(*)::int AS n FROM ai_runs WHERE room_id = $1`, [roomId]);
  if ((rows[0]?.n ?? 0) >= LIMITS.aiRunsPerRoom) {
    throw new ApiError(429, "This room has used up its AI allowance. Start a new room to keep going.", "ai_budget");
  }
}
