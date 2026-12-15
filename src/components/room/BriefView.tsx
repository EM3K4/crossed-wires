import { useState } from "react";
import { briefFilename } from "../../../shared/brief.ts";
import type { RoomState } from "../../../shared/types.ts";
import { Button, cardClass, copyText } from "../ui.tsx";

function List({ items }: { items: string[] }) {
  if (items.length === 0) return <p className="text-ink-soft">None listed.</p>;
  return (
    <ul className="flex flex-col gap-2">
      {items.map((item, i) => (
        <li key={i} className="flex gap-3">
          <span aria-hidden="true" className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-ink" />
          <span className="leading-relaxed">{item}</span>
        </li>
      ))}
    </ul>
  );
}

export default function BriefView({ state }: { state: RoomState }) {
  const [copied, setCopied] = useState(false);
  const brief = state.brief!;
  const b = brief.content;

  const copy = async () => {
    const ok = await copyText(brief.markdown);
    setCopied(ok);
    if (ok) window.setTimeout(() => setCopied(false), 2000);
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([brief.markdown], { type: "text/markdown;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = briefFilename(b.title);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <article className={`brief-document ${cardClass} flex flex-col gap-6`} aria-labelledby="brief-title">
      <header className="flex flex-col gap-3">
        <p className="text-sm font-semibold uppercase tracking-wide text-wire-blue">Agreed work brief</p>
        <h2 id="brief-title" className="font-display text-3xl font-semibold leading-tight sm:text-4xl">
          {b.title}
        </h2>
        <p className="text-lg leading-relaxed text-ink-soft">{b.summary}</p>
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => void copy()}>{copied ? "Copied" : "Copy as Markdown"}</Button>
          <Button variant="secondary" onClick={download}>
            Download .md
          </Button>
        </div>
      </header>

      <section>
        <h3 className="mb-2 font-display text-xl font-semibold">Objectives</h3>
        <List items={b.objectives} />
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        <section>
          <h3 className="mb-2 font-display text-xl font-semibold">In scope</h3>
          <List items={b.inScope} />
        </section>
        <section>
          <h3 className="mb-2 font-display text-xl font-semibold">Out of scope</h3>
          <List items={b.outOfScope} />
        </section>
      </div>

      <section>
        <h3 className="mb-3 font-display text-xl font-semibold">Decisions the team agreed</h3>
        {b.decisions.length === 0 ? (
          <p className="text-ink-soft">The team's answers were aligned, so no disagreements needed settling.</p>
        ) : (
          <ul className="flex flex-col gap-4">
            {b.decisions.map((d, i) => (
              <li key={i} className="rounded-xl border border-rule bg-paper p-4">
                <p className="font-semibold">{d.topic}</p>
                <p className="mt-1 leading-relaxed">{d.decision}</p>
                {d.rationale && <p className="mt-1 text-ink-soft">Why: {d.rationale}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h3 className="mb-3 font-display text-xl font-semibold">Risks</h3>
        {b.risks.length === 0 ? (
          <p className="text-ink-soft">None listed.</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {b.risks.map((r, i) => (
              <li key={i}>
                <p className="font-semibold">{r.risk}</p>
                <p className="text-ink-soft">Mitigation: {r.mitigation}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h3 className="mb-2 font-display text-xl font-semibold">Next steps</h3>
        <List items={b.nextSteps} />
      </section>
    </article>
  );
}
