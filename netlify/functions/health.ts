// GET /api/health
// A tiny real endpoint. The front end calls it to prove Netlify Functions are
// running, and it reports whether the AI Gateway and Database settings that
// Netlify injects at runtime are present. It never returns the secret values.

export default async () => {
  const env = process.env;

  const aiGateway = Boolean(
    env.NETLIFY_AI_GATEWAY_KEY &&
      (env.NETLIFY_AI_GATEWAY_URL || env.NETLIFY_AI_GATEWAY_BASE_URL),
  );
  const database = Boolean(env.NETLIFY_DB_URL);

  return Response.json(
    {
      ok: true,
      service: "crossed-wires",
      time: new Date().toISOString(),
      runtime: { aiGateway, database },
    },
    { headers: { "cache-control": "no-store" } },
  );
};
