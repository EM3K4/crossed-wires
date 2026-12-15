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
      <section className="hero-stage">
        <div className="hero-layout">
          <div className="hero-copy-column">
            <p className="eyebrow">A decision workspace for teams</p>
            <h1 className="hero-title font-display font-semibold">
              Get on the same page <span>before</span> the work begins.
            </h1>
            <p className="hero-copy leading-relaxed">
              Surface the assumptions hiding between people. Then turn the hard conversations into a plan everyone can move on.
            </p>
            <div className="hero-actions">
              <Button busy={demo.busy} onClick={() => void demo.start("")} className="hero-primary">
                Explore the demo <span aria-hidden="true">↗</span>
              </Button>
              <a href="#start" className="hero-secondary">Create your room <span aria-hidden="true">↓</span></a>
            </div>
            <div className="hero-assurance">
              <span className="assurance-mark" aria-hidden="true">✓</span>
              <p>Private answers. Clear decisions. One shared brief.</p>
            </div>
            <ErrorNote message={demo.error} />
          </div>
          <div className="hero-artboard">
            <div className="artboard-topline">
              <div><span className="live-dot" /> ALIGNMENT MAP <span className="artboard-divider">/</span> PREVIEW</div>
              <span className="artboard-index">CW—001</span>
            </div>
            <div className="artboard-title-row">
              <div>
                <p className="artboard-label">TEAM SIGNALS</p>
                <h2>One goal.<br />Different assumptions.</h2>
              </div>
              <span className="artboard-cross" aria-hidden="true">×</span>
            </div>
            <div className="hero-visual"><HeroWires /></div>
            <div className="artboard-bottom">
              <div><span className="signal-dot signal-blue" /><span><b>2</b><small>perspectives</small></span></div>
              <div><span className="signal-dot signal-red" /><span><b>1</b><small>shared direction</small></span></div>
              <span className="artboard-footnote">CLARITY, BUILT TOGETHER</span>
            </div>
          </div>
        </div>
        <div className="hero-index" aria-hidden="true"><span>01</span> / ALIGNMENT</div>
      </section>

      <div className="value-rail" aria-label="Product principles">
        <span>BUILT FOR BETTER DECISIONS</span><i />
        <span>PRIVATE BY DESIGN</span><i />
        <span>AGREEMENT YOU CAN ACT ON</span><i />
        <span>NO ACCOUNTS NEEDED</span>
      </div>

      <section id="start" aria-labelledby="start-heading" className="start-section scroll-mt-6">
        <div className="section-intro">
          <div><p className="section-kicker">Make space for alignment</p>
            <h2 id="start-heading" className="section-heading mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
              Start with the work<br className="hidden sm:block" /> you need to do.
            </h2>
          </div>
          <p className="section-intro-copy">Bring the team in early. Crossed Wires gives everyone a private moment to think, then helps the group find its way forward.</p>
        </div>
        <div className="mt-9">
          <StartPanel />
        </div>
      </section>

      <section id="how-it-works" aria-labelledby="how-heading" className="process-section">
        <div className="process-heading">
          <div><p className="section-kicker">A simple, thoughtful process</p>
            <h2 id="how-heading" className="section-heading mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">From crossed wires<br className="hidden sm:block" /> to clear direction.</h2>
          </div>
          <span className="process-stamp">FOUR STEPS<br /><b>ONE SHARED PLAN</b></span>
        </div>
        <ol className="steps-grid mt-10 grid gap-4 md:grid-cols-4">
          {steps.map((step, i) => (
            <li key={step.title} className={`process-card process-card-${i + 1}`}>
              <span className="step-number">0{i + 1}</span>
              <span className="step-wire" aria-hidden="true" />
              <h3 className="font-display text-xl font-semibold">{step.title}</h3>
              <p className="mt-2 leading-relaxed text-ink-soft">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section
        aria-labelledby="platform-heading"
        className="platform-section grid gap-8 lg:grid-cols-2 lg:gap-16"
      >
        <div>
          <p className="section-kicker">Live system status</p>
          <h2 id="platform-heading" className="section-heading mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            Built on Netlify
          </h2>
          <p className="mt-3 max-w-md leading-relaxed text-ink-soft">
            Netlify Functions run the API. Netlify Database stores rooms, answers, votes and briefs. Gemini Developer API
            writes the questions, compares the answers and drafts the brief. This panel checks that each is configured
            right now.
          </p>
        </div>
        <div className="platform-panel"><ApiStatus /></div>
      </section>
    </>
  );
}
