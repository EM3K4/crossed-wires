import { useEffect, useRef, useState } from "react";
import { DEMO_SCENARIO } from "../../../shared/demo.ts";
import { LIMITS } from "../../../shared/limits.ts";
import { Button, cardClass, inputClass } from "../ui.tsx";
import type { PanelProps } from "./types.ts";

type SaveState = "idle" | "saving" | "saved" | "error";

const saveLabel: Record<SaveState, string> = {
  idle: "Your answers are saved as you type.",
  saving: "Saving…",
  saved: "Saved.",
  error: "Couldn't save just now. We'll keep trying as you type.",
};

export default function AnswerForm({ state, actions, busy }: PanelProps) {
  const questions = state.questions;
  const [drafts, setDrafts] = useState<Record<string, string>>(() => ({ ...state.myAnswers }));
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const lastSaved = useRef<Record<string, string>>({ ...state.myAnswers });

  // Autosave drafts shortly after the person stops typing.
  useEffect(() => {
    const changed: Record<string, string> = {};
    for (const q of questions) {
      const current = drafts[q.id] ?? "";
      if (current !== (lastSaved.current[q.id] ?? "")) changed[q.id] = current;
    }
    if (Object.keys(changed).length === 0) return;

    const timer = window.setTimeout(async () => {
      setSaveState("saving");
      try {
        await actions.saveDraft(changed);
        lastSaved.current = { ...lastSaved.current, ...changed };
        setSaveState("saved");
      } catch {
        setSaveState("error");
      }
    }, 900);
    return () => window.clearTimeout(timer);
  }, [drafts, questions, actions]);

  const allAnswered = questions.every((q) => (drafts[q.id] ?? "").trim().length > 0);
  const answeredCount = questions.filter((q) => (drafts[q.id] ?? "").trim().length > 0).length;

  const fillSamples = () => {
    const next: Record<string, string> = {};
    questions.forEach((q, i) => {
      next[q.id] = DEMO_SCENARIO.sampleAnswers[i] ?? "";
    });
    setDrafts(next);
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-semibold">Your private answers</h2>
          <p className="mt-1 text-ink-soft">
            Answer in your own words. Nobody else sees these until the reveal.
          </p>
        </div>
        {state.room.isDemo && (
          <Button variant="ghost" onClick={fillSamples}>
            Fill with sample answers
          </Button>
        )}
      </div>

      {questions.map((q, i) => (
        <div key={q.id} className={`answer-card ${cardClass}`}>
          <label htmlFor={`q-${q.id}`} className="block font-display text-xl font-semibold leading-snug">
            <span className="mr-2 text-wire-blue">{i + 1}.</span>
            {q.text}
          </label>
          {q.hint && (
            <p id={`hint-${q.id}`} className="mt-1 text-ink-soft">
              {q.hint}
            </p>
          )}
          <textarea
            id={`q-${q.id}`}
            aria-describedby={q.hint ? `hint-${q.id}` : undefined}
            className={`${inputClass} mt-3 min-h-28`}
            value={drafts[q.id] ?? ""}
            maxLength={LIMITS.answerMax}
            onChange={(e) => setDrafts((d) => ({ ...d, [q.id]: e.target.value }))}
          />
        </div>
      ))}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-ink-soft" role="status" aria-live="polite">
          {answeredCount} of {questions.length} answered. {saveLabel[saveState]}
        </p>
        <Button busy={busy === "submit"} disabled={!allAnswered} onClick={() => void actions.submit(drafts)}>
          Submit my answers
        </Button>
      </div>
    </div>
  );
}
