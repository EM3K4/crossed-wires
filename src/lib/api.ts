import type { ApiErrorBody, JoinResponse, RoomState } from "../../shared/types.ts";

export class ApiRequestError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, message: string, code: string, details?: unknown) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : "Something went wrong. Please try again.";
}

async function request<T>(
  method: string,
  path: string,
  opts: { token?: string | null; body?: unknown } = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (opts.body !== undefined) headers["content-type"] = "application/json";
  if (opts.token) headers["x-participant-token"] = opts.token;

  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw new ApiRequestError(0, "Can't reach the server. Check your connection and try again.", "network");
  }

  const type = res.headers.get("content-type") ?? "";
  if (!type.includes("application/json")) {
    throw new ApiRequestError(
      res.status,
      "The server sent an unexpected response. If you're running locally, start the app with `npm run netlify:dev`.",
      "bad_response",
    );
  }
  const data: unknown = await res.json();
  if (!res.ok) {
    const e = data as Partial<ApiErrorBody>;
    throw new ApiRequestError(res.status, e.error ?? "The request failed.", e.code ?? "error", e.details);
  }
  return data as T;
}

const room = (code: string) => `/rooms/${encodeURIComponent(code)}`;

export const api = {
  createRoom: (body: { name: string; roleLabel?: string; request: string }) =>
    request<JoinResponse>("POST", "/rooms", { body }),
  createDemo: (body: { name?: string }) => request<JoinResponse>("POST", "/demo", { body }),
  getRoom: (code: string, token: string | null) => request<RoomState>("GET", room(code), { token }),
  join: (code: string, body: { name: string; roleLabel?: string }) =>
    request<JoinResponse>("POST", `${room(code)}/join`, { body }),
  saveAnswers: (code: string, token: string, answers: Record<string, string>, submit: boolean) =>
    request<RoomState>("PUT", `${room(code)}/answers`, { token, body: { answers, submit } }),
  reveal: (code: string, token: string, excludePending: boolean) =>
    request<RoomState>("POST", `${room(code)}/reveal`, { token, body: { excludePending } }),
  simVotes: (code: string, token: string) => request<RoomState>("POST", `${room(code)}/sim-votes`, { token, body: {} }),
  vote: (code: string, token: string, disagreementId: string, optionId: string) =>
    request<RoomState>("POST", `${room(code)}/disagreements/${disagreementId}/vote`, { token, body: { optionId } }),
  propose: (code: string, token: string, disagreementId: string, decision: string) =>
    request<RoomState>("POST", `${room(code)}/disagreements/${disagreementId}/options`, { token, body: { decision } }),
  finalize: (code: string, token: string) => request<RoomState>("POST", `${room(code)}/finalize`, { token, body: {} }),
};
