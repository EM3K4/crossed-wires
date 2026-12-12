import type { ParticipantView, QuestionView } from "../../../shared/types.ts";
import { Avatar } from "../ui.tsx";

/** One question with everyone's revealed answer underneath. */
export default function AnswerBlock({
  question,
  number,
  participants,
  answers,
}: {
  question: QuestionView;
  number: number;
  participants: ParticipantView[];
  answers: Record<string, Record<string, string>>;
}) {
  return (
    <div className="flex flex-col gap-3">
      <p className="font-display text-lg font-semibold leading-snug">
        <span className="mr-2 text-wire-blue">{number}.</span>
        {question.text}
      </p>
      <ul className="flex flex-col gap-3">
        {participants.map((p) => (
          <li key={p.id} className="flex gap-3">
            <Avatar name={p.name} simulated={p.isSimulated} />
            <div className="min-w-0">
              <p className="text-sm font-semibold">
                {p.name}
                {p.isSimulated && <span className="font-normal text-wire-blue"> · simulated</span>}
              </p>
              <p className="whitespace-pre-wrap leading-relaxed text-ink-soft">
                {answers[p.id]?.[question.id] ?? "No answer"}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
