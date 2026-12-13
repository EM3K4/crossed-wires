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
    { text: "What does success look like, and how will we measure it?", hint: "Name the outcome and one useful measure." },
    { text: "When should the first version launch, and what must it include?", hint: "Give a target date and first-release essentials." },
    { text: "What is the biggest risk, who owns it, and what quality bar must we meet?", hint: "Name one risk, its owner and minimum launch checks." },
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
        "End of January. We have a customer launch event on January 29 and marketing has already committed to it. The first release needs a guided checklist.",
        "Missing the launch date is my biggest risk, and I own it. Smoke tests, a feature flag and a 10% rollout are the minimum quality bar."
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
        "Mid-March at the earliest. The checklist should come first; sample data and email nudges can wait.",
        "The legacy signup service is the biggest risk, and I own it. QA sign-off and automated tests are required before launch."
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
        "Late February. The first release needs redesigned welcome screens and a checklist; email nudges can wait.",
        "Shipping a confusing flow is the biggest risk, and Design owns testing. Two usability rounds with no critical confusion are required."
      ],
    },
  ],
  sampleAnswers: [
    "Most new customers create their first project in their first session. I would track first-week project creation.",
    "Ideally around mid-February. The checklist and clearer welcome screens should be in the first release.",
    "The biggest risk is shipping something half-tested. The product manager should own the plan, with testing and a gradual rollout.",
  ],
};
