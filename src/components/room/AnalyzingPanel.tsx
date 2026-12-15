import { useEffect, useState } from "react";
import { cardClass, Spinner } from "../ui.tsx";

const STEPS = [
  "Reading every answer",
  "Looking for crossed wires",
  "Weighing which differences matter",
  "Drafting ways to settle them",
];

export default function AnalyzingPanel({ isDemo }: { isDemo: boolean }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setI((n) => Math.min(n + 1, STEPS.length - 1)), 3500);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className={`${cardClass} flex flex-col items-center gap-4 py-12 text-center`} role="status" aria-live="polite">
      <Spinner className="h-8 w-8 text-wire-blue" />
      <h2 className="font-display text-2xl font-semibold">Comparing everyone's answers</h2>
      <ol className="flex w-full max-w-md items-center gap-2" aria-hidden="true">
        {STEPS.map((step, index) => (
          <li
            key={step}
            className={`h-1.5 flex-1 rounded-full transition-colors duration-500 ${index <= i ? "bg-wire-blue" : "bg-rule"}`}
          />
        ))}
      </ol>
      <p className="text-ink-soft">{STEPS[i]}…</p>
      <p className="max-w-md text-sm text-ink-soft">
        This usually takes 10 to 25 seconds.{isDemo ? " Then your simulated teammates will weigh in on the options." : ""}
      </p>
    </div>
  );
}
