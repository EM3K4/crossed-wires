import ApiStatus from "./components/ApiStatus";
import HeroWires from "./components/HeroWires";
import Logo from "./components/Logo";

const steps = [
  {
    title: "Set the goal",
    body: "Describe what your team is about to build or decide. Crossed Wires writes the questions that bring hidden assumptions out.",
  },
  {
    title: "Answer privately",
    body: "Everyone answers on their own. Nobody sees another person's answers until all of them are in.",
  },
  {
    title: "See what's crossed",
    body: "The answers are compared, and every place where people disagree is shown side by side.",
  },
  {
    title: "Agree on one brief",
    body: "Vote on how to settle each disagreement. The agreed decisions become a single work brief.",
  },
];

export default function App() {
  return (
    <div className="isolate flex min-h-screen flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
        <a href="/" className="flex items-center gap-2.5">
          <Logo />
          <span className="font-display text-xl font-semibold tracking-tight">
            Crossed Wires
          </span>
        </a>
        <span className="text-sm text-ink-soft">Built on Netlify</span>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-5 sm:px-8">
        <section className="grid items-center gap-10 py-10 sm:py-16 lg:grid-cols-2 lg:gap-16">
          <div>
            <h1 className="font-display text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl lg:text-6xl">
              Find out where your team disagrees before the work starts.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-soft">
              Everyone answers the same questions in private. Crossed Wires shows where
              the answers don't match, then helps you settle on one agreed work brief.
            </p>
            <div className="mt-8 flex flex-col items-start gap-3">
              <button
                type="button"
                disabled
                className="rounded-xl bg-ink px-6 py-3 text-lg font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40"
              >
                Start a room
              </button>
              <p className="text-sm text-ink-soft">
                Rooms open in the next build step.
              </p>
            </div>
          </div>
          <HeroWires />
        </section>

        <section aria-labelledby="how-heading" className="border-t border-rule py-14">
          <h2
            id="how-heading"
            className="font-display text-3xl font-semibold tracking-tight"
          >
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
          aria-labelledby="check-heading"
          className="grid gap-8 border-t border-rule py-14 lg:grid-cols-2 lg:gap-16"
        >
          <div>
            <h2
              id="check-heading"
              className="font-display text-3xl font-semibold tracking-tight"
            >
              Deployment check
            </h2>
            <p className="mt-3 max-w-md leading-relaxed text-ink-soft">
              A live test that this site can reach its Netlify Functions, and whether
              the AI Gateway and Database settings are present. This panel is for the
              build phase and will be removed later.
            </p>
          </div>
          <ApiStatus />
        </section>
      </main>

      <footer className="mx-auto w-full max-w-6xl px-5 py-8 text-sm text-ink-soft sm:px-8">
        Crossed Wires is a hackathon project built on Netlify.
      </footer>
    </div>
  );
}
