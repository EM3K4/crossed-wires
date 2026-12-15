import { useState } from "react";
import { LIMITS } from "../../../shared/limits.ts";
import type { DisagreementView, RoomState } from "../../../shared/types.ts";
import { Avatar, Badge, Button, inputClass } from "../ui.tsx";
import AnswerBlock from "./AnswerBlock.tsx";
import type { RoomActions } from "./types.ts";

const severityLabel = { high: "High impact", medium: "Medium impact", low: "Low impact" } as const;

export default function DisagreementCard({
  d,
  index,
  state,
  actions,
  busy,
}: {
  d: DisagreementView;
  index: number;
  state: RoomState;
  actions: RoomActions;
  busy: string | null;
}) {
  const [proposing, setProposing] = useState(false);
  const [text, setText] = useState("");

  const people = new Map(state.participants.map((p) => [p.id, p]));
  const viewerId = state.viewer!.participantId;
  const myVote = d.votes[viewerId];
  const locked = state.room.status !== "revealed";
  const agreed = d.agreedOptionId !== null;
  const voted = Object.keys(d.votes).length;
  const answers = state.reveal!.answers;
  const related = state.questions.filter((q) => d.questionIds.includes(q.id));

  const propose = async () => {
    const ok = await actions.propose(d.id, text);
    if (ok) {
      setText("");
      setProposing(false);
    }
  };

  return (
    <article
      className={`disagreement-card rounded-2xl border-2 bg-white p-5 sm:p-6 ${agreed ? "border-ink" : "border-wire-red/50"}`}
      aria-labelledby={`dis-${d.id}`}
    >
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="red">Crossed wire {index + 1}</Badge>
          <Badge>{severityLabel[d.severity]}</Badge>
          {agreed ? <Badge tone="ink">Agreed</Badge> : <Badge>{voted} of {state.participants.length} voted</Badge>}
        </div>
        <h3 id={`dis-${d.id}`} className="font-display text-2xl font-semibold leading-snug">
          {d.topic}
        </h3>
        <p className="text-ink-soft">{d.whyItMatters}</p>
      </header>

      <section className="mt-5" aria-label="Where people stand">
        <h4 className="mb-2 text-sm font-semibold uppercase tracking-wide text-ink-soft">Where people stand</h4>
        <ul className="grid gap-3 md:grid-cols-2">
          {d.positions.map((p, i) => (
            <li key={i} className="rounded-xl border border-rule bg-paper p-4">
              <div className="mb-2 flex flex-wrap gap-2">
                {p.participantIds.map((id) => {
                  const person = people.get(id);
                  return person ? (
                    <span key={id} className="inline-flex items-center gap-1.5 text-sm font-semibold">
                      <Avatar name={person.name} simulated={person.isSimulated} className="h-6 w-6 text-[10px]" />
                      {person.name}
                    </span>
                  ) : null;
                })}
              </div>
              <p className="leading-relaxed">{p.stance}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-6" aria-label="Ways to settle it">
        <h4 className="mb-2 text-sm font-semibold uppercase tracking-wide text-ink-soft">
          Pick the option you can all live with
        </h4>
        <ul className="flex flex-col gap-3">
          {d.options.map((o) => {
            const selected = myVote === o.id;
            const chosen = d.agreedOptionId === o.id;
            const voters = state.participants.filter((p) => d.votes[p.id] === o.id);
            const author = o.createdBy ? people.get(o.createdBy) : undefined;
            return (
              <li key={o.id}>
                <button
                  type="button"
                  aria-pressed={selected}
                  disabled={locked || busy !== null}
                  onClick={() => void actions.vote(d.id, o.id)}
                  className={`resolution-option flex w-full gap-3 rounded-xl border-2 p-4 text-left transition-colors disabled:cursor-not-allowed ${
                    chosen
                      ? "border-ink bg-ink/5"
                      : selected
                        ? "border-wire-blue bg-wire-blue/5"
                        : "border-rule hover:border-ink-soft"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`mt-1 h-5 w-5 shrink-0 rounded-full border-2 ${
                      selected ? "border-wire-blue bg-wire-blue" : "border-ink-soft"
                    }`}
                  />
                  <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{o.label}</span>
                      <span className="text-xs text-ink-soft">
                        {o.source === "ai" ? "AI suggestion" : `Proposed by ${author?.name ?? "a teammate"}`}
                      </span>
                      {selected && <Badge tone="blue">Your vote</Badge>}
                    </span>
                    <span className="leading-relaxed text-ink-soft">{o.decision}</span>
                    {voters.length > 0 && (
                      <span className="mt-1 flex flex-wrap items-center gap-1.5">
                        {voters.map((v) => (
                          <Avatar key={v.id} name={v.name} simulated={v.isSimulated} className="h-6 w-6 text-[10px]" />
                        ))}
                        <span className="text-xs text-ink-soft">{voters.map((v) => v.name.split(" ")[0]).join(", ")}</span>
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        {!locked && d.options.length < LIMITS.optionsPerDisagreementMax && (
          <div className="mt-4">
            {!proposing ? (
              <Button variant="ghost" onClick={() => setProposing(true)}>
                None of these? Suggest another way
              </Button>
            ) : (
              <div className="flex flex-col gap-3">
                <label className="flex flex-col gap-1.5 font-medium" htmlFor={`prop-${d.id}`}>
                  Your proposal
                </label>
                <textarea
                  id={`prop-${d.id}`}
                  className={`${inputClass} min-h-24`}
                  value={text}
                  maxLength={LIMITS.optionMax}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Describe the decision you would be happy with."
                />
                <div className="flex flex-wrap gap-3">
                  <Button
                    busy={busy === `propose:${d.id}`}
                    disabled={text.trim().length < LIMITS.optionMin}
                    onClick={() => void propose()}
                  >
                    Propose and vote for it
                  </Button>
                  <Button variant="secondary" onClick={() => setProposing(false)}>
                    Cancel
                  </Button>
                </div>
                {state.room.isDemo && (
                  <p className="text-sm text-ink-soft">
                    The simulated teammates will react to your proposal, which takes a few seconds.
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {related.length > 0 && (
        <details className="mt-5 rounded-xl border border-rule p-4">
          <summary className="cursor-pointer font-semibold">See the answers behind this</summary>
          <div className="mt-4 flex flex-col gap-6">
            {related.map((q) => (
              <AnswerBlock
                key={q.id}
                question={q}
                number={q.position}
                participants={state.participants}
                answers={answers}
              />
            ))}
          </div>
        </details>
      )}
    </article>
  );
}
