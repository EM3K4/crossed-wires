import type { ApiErrorBody } from "../shared/types.ts";

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, message: string, code = "error", details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

export function errorResponse(err: unknown): Response {
  if (err instanceof ApiError) {
    const body: ApiErrorBody = { error: err.message, code: err.code };
    if (err.details !== undefined) body.details = err.details;
    return json(body, err.status);
  }
  // Never leak internals to the browser. The full error goes to the function logs.
  console.error("Unhandled error:", err);
  const body: ApiErrorBody = { error: "Something went wrong on our side. Please try again.", code: "internal" };
  return json(body, 500);
}

const MAX_BODY_CHARS = 30_000;

export async function readJson(req: Request): Promise<Record<string, unknown>> {
  const text = await req.text();
  if (text.length > MAX_BODY_CHARS) throw new ApiError(413, "That request is too large.", "too_large");
  if (!text.trim()) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new ApiError(400, "The request body must be valid JSON.", "bad_json");
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new ApiError(400, "The request body must be a JSON object.", "bad_json");
  }
  return parsed as Record<string, unknown>;
}

/** Reads a required or optional trimmed string field with length limits. */
export function readString(
  body: Record<string, unknown>,
  field: string,
  opts: { min?: number; max: number; label?: string; optional?: boolean },
): string {
  const label = opts.label ?? field;
  const raw = body[field];
  if (raw === undefined || raw === null || raw === "") {
    if (opts.optional) return "";
    throw new ApiError(400, `Please enter ${label}.`, "invalid_input");
  }
  if (typeof raw !== "string") throw new ApiError(400, `${label} must be text.`, "invalid_input");
  const value = raw.trim().replace(/\r\n/g, "\n");
  const min = opts.min ?? 1;
  if (value.length < min) {
    throw new ApiError(
      400,
      min <= 1 ? `Please enter ${label}.` : `${label} needs at least ${min} characters.`,
      "invalid_input",
    );
  }
  if (value.length > opts.max) {
    throw new ApiError(400, `${label} must be ${opts.max} characters or fewer.`, "invalid_input");
  }
  return value;
}
