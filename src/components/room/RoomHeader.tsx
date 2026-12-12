import type { RoomState } from "../../../shared/types.ts";
import { Badge } from "../ui.tsx";

const PHASES = ["Answer", "Compare", "Resolve", "Brief"];

function phaseIndex(status: RoomState["room"]["status"]): number {
  switch (status) {
    case "collecting":
      return 0;
    case "analyzing":
      return 1;
    case "revealed":
    case "finalizing":
      return 2;
    case "finalized":
      return 3;
  }
}

export default function RoomHeader({ state }: { state: RoomState }) {
  const current = phaseIndex(state.room.status);
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="ink">Room {state.room.code}</Badge>
        {state.room.isDemo && <Badge tone="blue">Demo room</Badge>}
      </div>
      <h1 className="font-display text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
        {state.room.title}
      </h1>
      <p className="max-w-3xl text-lg leading-relaxed text-ink-soft">{state.room.request}</p>

      <ol className="grid grid-cols-4 gap-2" aria-label="Progress">
        {PHASES.map((label, i) => {
          const done = i < current;
          const active = i === current;
          return (
            <li key={label} aria-current={active ? "step" : undefined} className="flex flex-col gap-2">
              <span
                className={`h-1.5 rounded-full ${done ? "bg-ink" : active ? "bg-wire-blue" : "bg-rule"}`}
                aria-hidden="true"
              />
              <span className={`text-sm ${active ? "font-semibold text-ink" : "text-ink-soft"}`}>{label}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
