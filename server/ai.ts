import { GoogleGenAI } from "@google/genai";
import { LIMITS } from "../shared/limits.ts";
import { query } from "./db.ts";
import { ApiError } from "./http.ts";
import { parseModelJson, type Prompt } from "./prompts.ts";

// The browser never calls the AI. Netlify injects Gateway credentials at runtime.

export const MODEL = process.env.CROSSED_WIRES_MODEL || "gemini-3.8-flash";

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

function client(): GoogleGenAI {
  return new GoogleGenAI({ httpOptions: { timeout: 13_000 } });
}

function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  const status = typeof err === "object" && err !== null && "status" in err ? Number((err as { status: unknown }).status) : 0;
  // Never log provider error objects: they may contain request details or credentials.
  if (status === 401 || status === 403) {
    return new ApiError(503, "The AI service rejected its Gateway credentials or request. Please try again later.", "ai_unavailable");
  }
  if (status === 429) {
    return new ApiError(429, "The AI service is busy or its free-tier quota is temporarily exhausted. Please try again later.", "ai_rate_limited");
  }
  return new ApiError(502, "The AI service didn't respond. Please try again.", "ai_failed");
}

interface CallOptions<T> {
  prompt: Prompt;
  maxTokens: number;
  parse: (raw: unknown) => T;
  responseSchema: Record<string, unknown>;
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
    let responseDetails = { candidateCount: 0, finishReason: "unknown", blockReason: "none" };
    try {
      const res = await ai.models.generateContent({
        model: MODEL,
        contents: messages.map(({ role, content }) => ({ role: role === "assistant" ? "model" : "user", parts: [{ text: content }] })),
        config: {
          systemInstruction: opts.prompt.system,
          maxOutputTokens: opts.maxTokens,
          responseMimeType: "application/json",
          ...(attempt === 1 ? { responseJsonSchema: opts.responseSchema } : {}),
        },
      });
      text = res.text ?? "";
      responseDetails = {
        candidateCount: res.candidates?.length ?? 0,
        finishReason: res.candidates?.[0]?.finishReason ?? "unknown",
        blockReason: res.promptFeedback?.blockReason ?? "none",
      };
      runs.push({
        model: MODEL,
        ok: true,
        latencyMs: Date.now() - t0,
        inputTokens: res.usageMetadata?.promptTokenCount ?? null,
        outputTokens: res.usageMetadata?.candidatesTokenCount ?? null,
      });
    } catch (err) {
      runs.push({ model: MODEL, ok: false, latencyMs: Date.now() - t0, inputTokens: null, outputTokens: null });
      throw Object.assign(toApiError(err), { runs });
    }

    let validationKind = "application_schema";
    try {
      return { value: opts.parse(parseModelJson(text)), runs };
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      if (message === "The reply was not valid JSON") {
        validationKind = "invalid_json";
        lastProblem = "The reply was not valid JSON.";
      } else if (message === "The reply did not contain a JSON object") {
        validationKind = "non_object_json";
        lastProblem = "The reply must be one JSON object.";
      } else {
        lastProblem = "The JSON object did not match the required response shape.";
      }
      console.warn("AI reply failed validation", {
        attempt: attempt + 1,
        model: MODEL,
        validation: validationKind,
        responseChars: text.length,
        ...responseDetails,
      });
      runs[runs.length - 1].ok = false;
      // Keep two bounded requests inside the function's approximately 30s execution window.
      if (attempt === 1 || Date.now() - startedAt > 25_000) break;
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
