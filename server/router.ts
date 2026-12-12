import { errorResponse, json, ApiError } from "./http.ts";
import {
  addOption,
  castVote,
  createDemo,
  createRoom,
  finalizeRoom,
  getRoom,
  joinRoom,
  revealRoom,
  saveAnswers,
  simVotesRoute,
  type Ctx,
} from "./rooms.ts";

type Handler = (req: Request, ctx: Ctx) => Promise<Response>;

interface Route {
  method: string;
  pattern: RegExp;
  handler: Handler;
}

const CODE = "([A-Za-z0-9]{6})";
const ID = "([0-9a-fA-F-]{36})";

export const routes: Route[] = [
  { method: "POST", pattern: /^\/rooms$/, handler: createRoom },
  { method: "POST", pattern: /^\/demo$/, handler: createDemo },
  { method: "GET", pattern: new RegExp(`^/rooms/${CODE}$`), handler: getRoom },
  { method: "POST", pattern: new RegExp(`^/rooms/${CODE}/join$`), handler: joinRoom },
  { method: "PUT", pattern: new RegExp(`^/rooms/${CODE}/answers$`), handler: saveAnswers },
  { method: "POST", pattern: new RegExp(`^/rooms/${CODE}/reveal$`), handler: revealRoom },
  { method: "POST", pattern: new RegExp(`^/rooms/${CODE}/sim-votes$`), handler: simVotesRoute },
  { method: "POST", pattern: new RegExp(`^/rooms/${CODE}/disagreements/${ID}/vote$`), handler: castVote },
  { method: "POST", pattern: new RegExp(`^/rooms/${CODE}/disagreements/${ID}/options$`), handler: addOption },
  { method: "POST", pattern: new RegExp(`^/rooms/${CODE}/finalize$`), handler: finalizeRoom },
];

/**
 * Netlify may hand the function either the public URL (/api/...) or the rewritten one
 * (/.netlify/functions/api/...). Accept both so routing never depends on that detail.
 */
export function normalizePath(pathname: string): string {
  const stripped = pathname.replace(/^\/\.netlify\/functions\/api(?=\/|$)/, "").replace(/^\/api(?=\/|$)/, "");
  const trimmed = stripped.length > 1 ? stripped.replace(/\/+$/, "") : stripped;
  return trimmed === "" ? "/" : trimmed;
}

export function matchRoute(method: string, path: string): { route: Route; params: string[] } | "wrong_method" | null {
  let pathMatched = false;
  for (const route of routes) {
    const m = route.pattern.exec(path);
    if (!m) continue;
    pathMatched = true;
    if (route.method === method) return { route, params: m.slice(1) };
  }
  return pathMatched ? "wrong_method" : null;
}

export async function handle(req: Request, ip: string): Promise<Response> {
  try {
    const path = normalizePath(new URL(req.url).pathname);
    const match = matchRoute(req.method.toUpperCase(), path);
    if (match === null) throw new ApiError(404, "Not found.", "not_found");
    if (match === "wrong_method") throw new ApiError(405, "Method not allowed.", "method_not_allowed");
    return await match.route.handler(req, { params: match.params, ip });
  } catch (err) {
    return errorResponse(err);
  }
}

export { json };
