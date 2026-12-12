import { Button, cardClass } from "../ui.tsx";
import AnswerBlock from "./AnswerBlock.tsx";
import DisagreementCard from "./DisagreementCard.tsx";
import type { PanelProps } from "./types.ts";

export default function ResolvePanel({ state, actions, busy }: PanelProps) {
  const reveal = state.reveal!;
  const viewer = state.viewer!;
  const total = reveal.disagreements.length;
  const settled = reveal.disagreements.filter((d) => d.agreedOptionId !== null).length;
  const remaining = total - settled;
  const writingBrief = state.room.status === "finalizing" || busy === "finalize";

  const simsWaiting =
    state.room.isDemo &&
    state.participants.some((p) => p.isSimulated && reveal.disagreements.some((d) => !d.votes[p.id]));

  return (
    <div className="flex flex-col gap-6">
      <div className={`${cardClass} flex flex-col gap-3`}>
        <h2 className="font-display text-2xl font-semibold">What the comparison found</h2>
        <p className="text-lg leading-relaxed">{reveal.analysis.summary}</p>
        {total > 0 && (
          <div className="mt-1">
            <div className="h-2 overflow-hidden rounded-full bg-rule" aria-hidden="true">
              <div className="h-full rounded-full bg-ink transition-all" style={{ width: `${(settled / total) * 100}%` }} />
            </div>
            <p className="mt-2 text-sm font-semibold" role="status" aria-live="polite">
              {settled} of {total} crossed wire{total === 1 ? "" : "s"} settled
            </p>
          </div>
        )}
      </div>

      {reveal.analysis.alignments.length > 0 && (
        <div className={cardClass}>
          <h3 className="font-display text-xl font-semibold">Already on the same page</h3>
          <ul className="mt-3 flex flex-col gap-3">
            {reveal.analysis.alignments.map((a, i) => (
              <li key={i} className="flex gap-3">
                <span aria-hidden="true" className="mt-2 h-2.5 w-2.5 shrink-0 rounded-full bg-wire-blue" />
                <p>
                  <span className="font-semibold">{a.topic}.</span> <span className="text-ink-soft">{a.statement}</span>
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {total === 0 ? (
        <div className={cardClass}>
          <h3 className="font-display text-xl font-semibold">No crossed wires</h3>
          <p className="mt-1 text-ink-soft">Your answers were compatible, so there is nothing to settle. You can create the brief now.</p>
        </div>
      ) : (
        <>
          {simsWaiting && (
            <div className={`${cardClass} flex flex-col gap-3`}>
              <p>The simulated teammates haven't voted yet.</p>
              <Button busy={busy === "simvotes"} onClick={() => void actions.simVotes()} className="self-start">
                Ask the simulated teammates to vote
              </Button>
            </div>
          )}
          {reveal.disagreements.map((d, i) => (
            <DisagreementCard key={d.id} d={d} index={i} state={state} actions={actions} busy={busy} />
          ))}
        </>
      )}

      <div className={`${cardClass} flex flex-col gap-3`}>
        <h3 className="font-display text-xl font-semibold">Create the work brief</h3>
        {viewer.isHost ? (
          <>
            <p className="text-ink-soft">
              {remaining > 0
                ? `Settle ${remaining} more crossed wire${remaining === 1 ? "" : "s"} first. Everyone needs to pick the same option for each one.`
                : "Everything is settled. The AI will write the brief using the decisions your team agreed."}
            </p>
            <Button busy={writingBrief} disabled={remaining > 0} onClick={() => void actions.finalize()} className="self-start">
              {writingBrief ? "Writing the brief…" : "Create the work brief"}
            </Button>
          </>
        ) : (
          <p className="text-ink-soft">
            {remaining > 0
              ? `${remaining} crossed wire${remaining === 1 ? " is" : "s are"} still open. Vote on each one so the host can create the brief.`
              : "Everything is settled. Waiting for the host to create the brief."}
          </p>
        )}
      </div>

      <details className={cardClass}>
        <summary className="cursor-pointer font-display text-xl font-semibold">Everyone's answers, question by question</summary>
        <div className="mt-5 flex flex-col gap-8">
          {state.questions.map((q) => (
            <AnswerBlock key={q.id} question={q} number={q.position} participants={state.participants} answers={reveal.answers} />
          ))}
        </div>
      </details>
    </div>
  );
}
