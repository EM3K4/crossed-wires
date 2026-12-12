import { useState } from "react";
import type { FormEvent } from "react";
import { LIMITS } from "../../../shared/limits.ts";
import type { Credentials, RoomState } from "../../../shared/types.ts";
import { api, errorMessage } from "../../lib/api.ts";
import { Button, cardClass, ErrorNote, inputClass } from "../ui.tsx";
import { PeopleList } from "./People.tsx";

export default function JoinPanel({
  state,
  onJoined,
}: {
  state: RoomState;
  onJoined: (creds: Credentials, next: RoomState) => void;
}) {
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const closed = state.room.status !== "collecting";

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api.join(state.room.code, { name, roleLabel: role || undefined });
      onJoined(res.credentials, res.state);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  if (closed) {
    return (
      <div className={cardClass}>
        <h2 className="font-display text-2xl font-semibold">This room has moved on</h2>
        <p className="mt-2 text-ink-soft">
          The answers have already been revealed, so new people can't join. If you were part of this room, open the link
          in the browser you joined from.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={submit} className={`${cardClass} flex flex-col gap-4`}>
        <div>
          <h2 className="font-display text-2xl font-semibold">Join this room</h2>
          <p className="mt-1 text-ink-soft">
            You'll answer a few questions privately. Nobody sees your answers until the host reveals everyone's at once.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5 font-medium">
            Your name
            <input
              className={inputClass}
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={LIMITS.nameMax}
              required
              autoComplete="given-name"
            />
          </label>
          <label className="flex flex-col gap-1.5 font-medium">
            <span>
              Your role <span className="font-normal text-ink-soft">(optional)</span>
            </span>
            <input className={inputClass} value={role} onChange={(e) => setRole(e.target.value)} maxLength={LIMITS.roleMax} />
          </label>
        </div>
        <ErrorNote message={error} />
        <Button type="submit" busy={busy} className="self-start">
          Join and start answering
        </Button>
      </form>

      <div>
        <h3 className="mb-3 font-display text-xl font-semibold">Already in the room</h3>
        <PeopleList people={state.participants} showStatus={false} />
      </div>
    </div>
  );
}
