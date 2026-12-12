import { useState } from "react";
import { Button, cardClass } from "../ui.tsx";
import { InviteBox, PeopleList } from "./People.tsx";
import type { PanelProps } from "./types.ts";

export default function WaitingPanel({ state, actions, busy }: PanelProps) {
  const [confirmSkip, setConfirmSkip] = useState(false);
  const viewer = state.viewer!;
  const host = state.participants.find((p) => p.isHost);
  const pending = state.participants.filter((p) => !p.submitted);
  const readyCount = state.participants.length - pending.length;
  const pendingNames = pending.map((p) => p.name).join(", ");

  return (
    <div className="flex flex-col gap-6">
      <div className={cardClass}>
        <h2 className="font-display text-2xl font-semibold">Your answers are in</h2>
        <p className="mt-1 text-ink-soft">
          They're locked and private. Nobody, including the host, can read them until the reveal.
        </p>
      </div>

      <div>
        <h3 className="mb-3 font-display text-xl font-semibold">
          {readyCount} of {state.participants.length} have answered
        </h3>
        <PeopleList people={state.participants} showStatus />
      </div>

      {!state.room.isDemo && viewer.isHost && <InviteBox code={state.room.code} />}

      <div className={`${cardClass} flex flex-col gap-3`}>
        {viewer.isHost ? (
          <>
            <h3 className="font-display text-xl font-semibold">Reveal and compare</h3>
            {readyCount < 2 ? (
              <p className="text-ink-soft">Invite at least one teammate. You need two or more people to compare answers.</p>
            ) : pending.length === 0 ? (
              <p className="text-ink-soft">
                Everyone has answered. Revealing shows all answers to the whole team and the AI compares them. It takes
                about 15 seconds.
              </p>
            ) : (
              <p className="text-ink-soft">Still waiting on {pendingNames}.</p>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <Button
                busy={busy === "reveal"}
                disabled={readyCount < 2 || pending.length > 0}
                onClick={() => void actions.reveal(false)}
              >
                Reveal and compare answers
              </Button>
              {pending.length > 0 && readyCount >= 2 && !confirmSkip && (
                <Button variant="ghost" onClick={() => setConfirmSkip(true)}>
                  Reveal without them
                </Button>
              )}
            </div>

            {confirmSkip && pending.length > 0 && (
              <div className="rounded-xl border border-wire-red/40 bg-wire-red/5 p-4">
                <p>
                  Leave out {pendingNames} and continue? They will be removed from this room and can't join again.
                </p>
                <div className="mt-3 flex flex-wrap gap-3">
                  <Button busy={busy === "reveal"} onClick={() => void actions.reveal(true)}>
                    Yes, reveal now
                  </Button>
                  <Button variant="secondary" onClick={() => setConfirmSkip(false)}>
                    Keep waiting
                  </Button>
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            <h3 className="font-display text-xl font-semibold">Waiting for the reveal</h3>
            <p className="text-ink-soft">
              {host?.name ?? "The host"} will reveal everyone's answers once the whole team has finished. This page
              updates by itself.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
