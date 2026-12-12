import ApiStatus from "./ApiStatus.tsx";
import HeroWires from "./HeroWires.tsx";
import StartPanel, { useDemoStarter } from "./StartPanel.tsx";
import { Button, ErrorNote } from "./ui.tsx";

const steps = [
  {
    title: "Set the goal",
    body: "Describe what your team is about to build or decide. The AI writes the questions that bring hidden assumptions out.",
  },
  {
    title: "Answer privately",
    body: "Everyone answers on their own. Nobody sees another person's answers until the host reveals them.",
  },
  {
    title: "See what's crossed",
    body: "The AI compares the answers and shows every place where people disagree, side by side.",
  },
  {
    title: "Agree on one brief",
    body: "Vote on how to settle each disagreement. Once everyone agrees, the decisions become a single work brief.",
  },
];

export default function Landing() {
  const demo = useDemoStarter();

  return (
    <>
      <section className="grid items-center gap-10 py-10 sm:py-16 lg:grid-cols-2 lg:gap-16">
        <div>
          <h1 className="font-display text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
            Find out where your team disagrees before the work starts.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-soft">
            Everyone answers the same questions in private. Crossed Wires shows where the answers don't match, then
            helps you settle on one agreed work brief.
          </p>
          <div className="mt-8 flex flex-col items-start gap-3">
            <div className="flex flex-wrap gap-3">
              <Button busy={demo.busy} onClick={() => void demo.start("")} className="text-lg">
                Try the demo
              </Button>
              <a
                href="#start"
                className="inline-flex items-center rounded-xl border border-ink px-5 py-3 text-lg font-semibold transition-colors hover:bg-ink hover:text-white"
              >
                Start a room
              </a>
            </div>
            <p className="text-sm text-ink-soft">The demo needs no sign-up and no teammates.</p>
            <ErrorNote message={demo.error} />
          </div>
        </div>
        <HeroWires />
      </section>

      <section id="start" aria-labelledby="start-heading" className="scroll-mt-6 border-t border-rule py-14">
        <h2 id="start-heading" className="font-display text-3xl font-semibold tracking-tight">
          Get started
        </h2>
        <div className="mt-8">
          <StartPanel />
        </div>
      </section>

      <section aria-labelledby="how-heading" className="border-t border-rule py-14">
        <h2 id="how-heading" className="font-display text-3xl font-semibold tracking-tight">
          How it works
        </h2>
        <ol className="mt-10 grid gap-10 md:grid-cols-4 md:gap-8">
          {steps.map((step) => (
            <li
              key={step.title}
              className="relative border-l-2 border-rule pl-6 md:border-l-0 md:border-t-2 md:pl-0 md:pt-6"
            >
              <span
                aria-hidden="true"
                className="absolute -left-[9px] top-0 h-4 w-4 rounded-full border-2 border-ink bg-paper md:-top-[9px] md:left-0"
              />
              <h3 className="font-display text-xl font-semibold">{step.title}</h3>
              <p className="mt-2 leading-relaxed text-ink-soft">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section
        aria-labelledby="platform-heading"
        className="grid gap-8 border-t border-rule py-14 lg:grid-cols-2 lg:gap-16"
      >
        <div>
          <h2 id="platform-heading" className="font-display text-3xl font-semibold tracking-tight">
            Built on Netlify
          </h2>
          <p className="mt-3 max-w-md leading-relaxed text-ink-soft">
            Netlify Functions run the API. Netlify Database stores rooms, answers, votes and briefs. Netlify AI Gateway
            writes the questions, compares the answers and drafts the brief. This panel checks that each is reachable
            right now.
          </p>
        </div>
        <ApiStatus />
      </section>
    </>
  );
}
