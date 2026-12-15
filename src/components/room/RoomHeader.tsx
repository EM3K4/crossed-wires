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
    <div className="room-overview flex flex-col gap-5">
      <div className="room-meta flex flex-wrap items-center gap-2">
        <span className="room-code"><Badge tone="ink">Room {state.room.code}</Badge></span>
        {state.room.isDemo && <Badge tone="blue">Demo room</Badge>}
        <span className="room-phase-chip">PHASE 0{current + 1} <i /> 04</span>
      </div>
      <h1 className="room-title font-display text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
        {state.room.title}
      </h1>
      <p className="room-request max-w-3xl text-lg leading-relaxed">{state.room.request}</p>

      <ol className="room-progress grid grid-cols-4 gap-2" aria-label="Progress">
        {PHASES.map((label, i) => {
          const done = i < current;
          const active = i === current;
          return (
            <li key={label} aria-current={active ? "step" : undefined} className="flex flex-col gap-2">
              <span
                className={`phase-track h-1.5 rounded-full ${done ? "phase-done" : active ? "phase-active" : "phase-pending"}`}
                aria-hidden="true"
              />
              <span className={`phase-label text-sm ${active ? "font-semibold text-ink" : "text-ink-soft"}`}>{label}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
