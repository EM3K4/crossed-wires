import { useState } from "react";
import type { ParticipantView } from "../../../shared/types.ts";
import { Avatar, Badge, Button, cardClass, copyText } from "../ui.tsx";

export function PeopleList({ people, showStatus }: { people: ParticipantView[]; showStatus: boolean }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {people.map((p) => (
        <li key={p.id} className="flex items-center gap-3 rounded-xl border border-rule bg-white px-4 py-3">
          <Avatar name={p.name} simulated={p.isSimulated} className="h-10 w-10 text-sm" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">
              {p.name}
              {p.isYou && <span className="font-normal text-ink-soft"> (you)</span>}
            </p>
            <p className="truncate text-sm text-ink-soft">{p.roleLabel ?? (p.isHost ? "Host" : "Teammate")}</p>
          </div>
          <div className="flex flex-col items-end gap-1">
            {p.isSimulated && <Badge tone="blue">Simulated</Badge>}
            {showStatus && (p.submitted ? <Badge tone="ink">Answered</Badge> : <Badge>Writing…</Badge>)}
          </div>
        </li>
      ))}
    </ul>
  );
}

export function InviteBox({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const link = `${window.location.origin}/r/${code}`;

  const copy = async () => {
    const ok = await copyText(link);
    setCopied(ok);
    if (ok) window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={`${cardClass} flex flex-col gap-3`}>
      <div>
        <h3 className="font-display text-xl font-semibold">Invite your team</h3>
        <p className="mt-1 text-ink-soft">
          Anyone with this link can join and answer. No account needed. Answers stay private until you reveal them.
        </p>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          readOnly
          value={link}
          aria-label="Invite link"
          onFocus={(e) => e.currentTarget.select()}
          className="w-full rounded-xl border border-rule bg-paper px-4 py-3 text-base"
        />
        <Button variant="secondary" onClick={() => void copy()} className="shrink-0">
          {copied ? "Copied" : "Copy link"}
        </Button>
      </div>
    </div>
  );
}
