import { useState } from "react";
import type { FormEvent } from "react";
import { LIMITS } from "../../shared/limits.ts";
import { api, errorMessage } from "../lib/api.ts";
import { navigate } from "../lib/router.ts";
import { saveCredentials } from "../lib/session.ts";
import { Button, cardClass, ErrorNote, inputClass } from "./ui.tsx";

/** Creates a demo room (prepared scenario, simulated teammates) and opens it. */
export function useDemoStarter() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = async (name: string) => {
    setBusy(true);
    setError(null);
    try {
      const res = await api.createDemo({ name: name.trim() || undefined });
      saveCredentials(res.credentials);
      navigate(`/r/${res.credentials.code}`);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };
  return { start, busy, error };
}

const EXAMPLES = [
  "Launch a referral program for our subscription app before the holiday season.",
  "Move our team's documentation from a wiki to a new knowledge base without losing anything important.",
];

function CreateRoomCard() {
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [request, setRequest] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api.createRoom({ name, roleLabel: role || undefined, request });
      saveCredentials(res.credentials);
      navigate(`/r/${res.credentials.code}`);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className={`start-card create-room-card ${cardClass} flex flex-col gap-4`}>
      <div className="start-card-heading">
        <span className="start-number">01 <i /> HOST A ROOM</span>
        <h3 className="font-display text-2xl font-semibold">Start a room</h3>
        <p className="mt-1 text-ink-soft">
          Describe the work. We write the questions, then you invite your team with a link.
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
          <input
            className={inputClass}
            value={role}
            onChange={(e) => setRole(e.target.value)}
            maxLength={LIMITS.roleMax}
            placeholder="e.g. Product manager"
          />
        </label>
      </div>

      <label className="flex flex-col gap-1.5 font-medium">
        The work request
        <textarea
          className={`${inputClass} min-h-32`}
          value={request}
          onChange={(e) => setRequest(e.target.value)}
          maxLength={LIMITS.requestMax}
          minLength={LIMITS.requestMin}
          required
          placeholder="What is the team about to build, launch or decide?"
        />
        <span className="flex flex-wrap items-center justify-between gap-2 text-sm font-normal text-ink-soft">
          <span className="example-prompts">
            Quick start:{" "}
            {EXAMPLES.map((ex, i) => (
              <button
                key={ex}
                type="button"
                onClick={() => setRequest(ex)}
                className="example-chip mr-2 underline underline-offset-4 hover:text-ink"
              >
                {i === 0 ? "referral program" : "docs migration"}
              </button>
            ))}
          </span>
          <span>
            {request.length}/{LIMITS.requestMax}
          </span>
        </span>
      </label>

      <ErrorNote message={error} />
      <Button type="submit" busy={busy} className="create-room-cta self-start">
        {busy ? "Writing your questions…" : "Create room"}
      </Button>
      {busy && <p className="text-sm text-ink-soft">The AI is reading your request and writing questions. This takes a few seconds.</p>}
    </form>
  );
}

function DemoCard() {
  const [name, setName] = useState("");
  const { start, busy, error } = useDemoStarter();

  return (
    <div className={`start-card demo-room-card ${cardClass} flex flex-col gap-4`}>
      <div className="start-card-heading">
        <span className="start-number">02 <i /> STEP INTO A DEMO</span>
        <h3 className="font-display text-2xl font-semibold">Try the demo alone</h3>
        <p className="mt-1 text-ink-soft">
          No teammates needed. You play the host in a prepared scenario. Three simulated teammates have already
          answered, and they are always labelled as simulated.
        </p>
      </div>
      <p className="text-ink-soft">
        Their answers are scripted so the demo is reliable. After you answer, everything else is live: the AI compares
        everyone's answers, finds the disagreements, proposes options, votes as the simulated teammates would, and
        writes your brief.
      </p>
      <label className="flex flex-col gap-1.5 font-medium">
        <span>
          Your name <span className="font-normal text-ink-soft">(optional)</span>
        </span>
        <input
          className={inputClass}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={LIMITS.nameMax}
          placeholder="You"
        />
      </label>
      <ErrorNote message={error} />
      <Button busy={busy} onClick={() => void start(name)} className="demo-cta self-start">
        Start the demo
      </Button>
    </div>
  );
}

export default function StartPanel() {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <CreateRoomCard />
      <DemoCard />
    </div>
  );
}
