// The solo demo scenario. The questions and the simulated teammates' answers are
// fixed and hand-written so the demo is reliable. Everything that happens AFTER the
// answers are in (comparing answers, finding disagreements, proposing options,
// how simulated teammates vote, writing the brief) is done live by Netlify AI Gateway.

export interface DemoTeammate {
  name: string;
  roleLabel: string;
  /** Used only to let the simulated teammate vote on resolution options. */
  persona: { priorities: string; flexibility: string };
  /** One answer per question, in order. */
  answers: string[];
}

export interface DemoScenario {
  title: string;
  request: string;
  questions: { text: string; hint: string }[];
  teammates: DemoTeammate[];
  /** Optional convenience for the person playing the demo (they can edit before submitting). */
  sampleAnswers: string[];
}

export const DEMO_SCENARIO: DemoScenario = {
  title: "Rebuild customer onboarding",
  request:
    "Rebuild the onboarding flow in our project-management app so new customers reach their first real result faster. Right now many people drop off before they create their first project.",
  questions: [
    {
      text: "What does a successful onboarding rebuild look like, and how will we measure it?",
      hint: "Name the number or signal you would check.",
    },
    {
      text: "When does the first version need to be live, and what is driving that date?",
      hint: "Be specific about the date and the reason.",
    },
    {
      text: "What must be in the first release, and what can wait?",
      hint: "List the must-haves and the nice-to-haves.",
    },
    {
      text: "What is the biggest risk to this project, and who should own it?",
      hint: "One risk and one owner.",
    },
    {
      text: "What quality bar must we meet before launch?",
      hint: "Think testing, polish and how we roll it out.",
    },
  ],
  teammates: [
    {
      name: "Priya Nair",
      roleLabel: "Product manager",
      persona: {
        priorities:
          "Hit the January 29 launch event and lift seven-day activation. Prefers a focused first version shipped behind a feature flag, then iterating on real usage.",
        flexibility:
          "Will cut scope to protect the date and can accept a staged rollout, but strongly resists slipping past early February.",
      },
      answers: [
        "Seven-day activation goes from 32% to 45%. Activation means a new account creates a project and invites a teammate.",
        "End of January. We have a customer launch event on January 29 and marketing has already committed to it.",
        "A guided checklist, sample project data and a two-email nudge sequence. Everything else can follow in a second release.",
        "Missing the launch date. I would own that, and I need engineering to flag slips early.",
        "Good enough to ship safely: smoke tests, a feature flag and a 10% rollout first. We can polish once we see real usage.",
      ],
    },
    {
      name: "Marcus Obi",
      roleLabel: "Engineering lead",
      persona: {
        priorities:
          "Protect stability. The legacy signup service is fragile and under-tested, so he wants a smaller, well-tested release and realistic dates.",
        flexibility:
          "Will accept an earlier partial release if scope is cut to the checklist and a staged rollout is guaranteed. Will not ship without QA sign-off.",
      },
      answers: [
        "Time to first project under five minutes, and a 30% drop in setup-related support tickets.",
        "Mid-March at the earliest. Sample project data needs a database migration and the signup service has to be refactored first.",
        "The checklist only. Sample data and email nudges depend on the migration, so they should be a second release.",
        "The legacy signup service. It has very little test coverage, and I would own that risk.",
        "Full automated test coverage on the new flow, QA sign-off and a staged rollout. I will not launch without those.",
      ],
    },
    {
      name: "Lena Fischer",
      roleLabel: "Design lead",
      persona: {
        priorities:
          "Wants evidence the new flow is understandable: user research and usability testing before launch. Skeptical that email nudges fix a confusing product.",
        flexibility:
          "Flexible on the date if two usability rounds fit. Will drop email from scope. Will not ship a flow that tests badly.",
      },
      answers: [
        "New users rate their first-week experience at least 4 out of 5, and usability tests show people finishing setup without help.",
        "Late February. I need two rounds of usability testing, and each round takes about two weeks including recruiting.",
        "The redesigned welcome screens and the checklist. I would skip the email nudges, because they distract from fixing the product itself.",
        "Shipping something confusing that we only discover after launch. Design owns it through the testing rounds.",
        "It has to pass two rounds of usability testing with no critical confusion before launch. Visual polish matters less than clarity.",
      ],
    },
  ],
  sampleAnswers: [
    "Most new customers finish setup in their first session. I would watch how many create their first project in week one.",
    "Ideally around mid-February. Sales keeps asking for it, but there is no hard external deadline.",
    "The checklist and clearer welcome screens. Sample data and emails can wait.",
    "That we ship something half-tested. The product manager should own the plan.",
    "Solid testing and a gradual rollout, with a quick way to switch it off.",
  ],
};
