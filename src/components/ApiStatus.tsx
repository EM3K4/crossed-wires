import { useCallback, useEffect, useState } from "react";

type Health = {
  ok: boolean;
  time: string;
  runtime: { aiGateway: boolean; database: boolean };
};

type Status =
  | { state: "checking" }
  | { state: "online"; ms: number; health: Health }
  | { state: "offline"; reason: string };

type Tone = "ok" | "warn" | "bad" | "idle";

const dotClass: Record<Tone, string> = {
  ok: "bg-emerald-600",
  warn: "bg-amber-500",
  bad: "bg-wire-red",
  idle: "bg-slate-300",
};

function Row({ label, tone, text }: { label: string; tone: Tone; text: string }) {
  return (
    <li className="flex items-start justify-between gap-4 py-3">
      <span className="font-medium">{label}</span>
      <span className="flex max-w-[65%] items-start gap-2 text-right text-ink-soft">
        <span>{text}</span>
        <span
          aria-hidden="true"
          className={`mt-2 h-2.5 w-2.5 shrink-0 rounded-full ${dotClass[tone]}`}
        />
      </span>
    </li>
  );
}

export default function ApiStatus() {
  const [status, setStatus] = useState<Status>({ state: "checking" });

  const check = useCallback(async () => {
    setStatus({ state: "checking" });
    const started = performance.now();
    try {
      const res = await fetch("/api/health");
      const type = res.headers.get("content-type") ?? "";
      if (!res.ok || !type.includes("application/json")) {
        throw new Error("API not reachable. Run the app with `npm run netlify:dev`.");
      }
      const health = (await res.json()) as Health;
      if (!health.ok) throw new Error("Unexpected response from the API.");
      setStatus({ state: "online", ms: Math.round(performance.now() - started), health });
    } catch (err) {
      setStatus({
        state: "offline",
        reason: err instanceof Error ? err.message : "Unknown error",
      });
    }
  }, []);

  useEffect(() => {
    void check();
  }, [check]);

  let functionsRow: { tone: Tone; text: string };
  let gatewayRow: { tone: Tone; text: string };
  let databaseRow: { tone: Tone; text: string };

  if (status.state === "online") {
    functionsRow = { tone: "ok", text: `Responding in ${status.ms} ms` };
    gatewayRow = status.health.runtime.aiGateway
      ? { tone: "ok", text: "Credentials detected" }
      : { tone: "warn", text: "Not detected yet. Needs one production deploy." };
    databaseRow = status.health.runtime.database
      ? { tone: "ok", text: "Connection setting detected" }
      : { tone: "warn", text: "Not detected. Check that the migration deployed." };
  } else if (status.state === "offline") {
    functionsRow = { tone: "bad", text: status.reason };
    gatewayRow = { tone: "idle", text: "Unknown" };
    databaseRow = { tone: "idle", text: "Unknown" };
  } else {
    functionsRow = { tone: "idle", text: "Checking..." };
    gatewayRow = { tone: "idle", text: "Checking..." };
    databaseRow = { tone: "idle", text: "Checking..." };
  }

  return (
    <div className="rounded-2xl border border-rule bg-white p-5 sm:p-6">
      <ul className="divide-y divide-rule" role="status" aria-live="polite">
        <Row label="Netlify Functions" {...functionsRow} />
        <Row label="AI Gateway" {...gatewayRow} />
        <Row label="Netlify Database" {...databaseRow} />
      </ul>
      <button
        type="button"
        onClick={() => void check()}
        disabled={status.state === "checking"}
        className="mt-4 rounded-lg border border-ink px-4 py-2 font-medium transition-colors hover:bg-ink hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
      >
        Check again
      </button>
    </div>
  );
}
