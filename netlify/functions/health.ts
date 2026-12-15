// GET /api/health
// A tiny real endpoint. The front end calls it to prove Netlify Functions are
// running, and it reports whether AI Gateway and Database settings are present.
// Gateway configuration is not a live AI request, and this endpoint never returns secrets.

export default async () => {
  const env = process.env;

  const geminiGatewayConfigured = Boolean(
    env.NETLIFY_AI_GATEWAY_KEY &&
      (env.NETLIFY_AI_GATEWAY_URL || env.NETLIFY_AI_GATEWAY_BASE_URL),
  );
  const database = Boolean(env.NETLIFY_DB_URL);

  return Response.json(
    {
      ok: true,
      service: "crossed-wires",
      time: new Date().toISOString(),
      runtime: { gemini: geminiGatewayConfigured, database },
    },
    { headers: { "cache-control": "no-store" } },
  );
};
