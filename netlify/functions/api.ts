import type { Context } from "@netlify/functions";
import { handle } from "../../server/router.ts";

// One Netlify Function serves the whole JSON API. netlify.toml rewrites /api/* to it.
// (/api/health is a separate function and is matched first.)
export default async (req: Request, context: Context) => {
  return handle(req, context.ip ?? "unknown");
};
