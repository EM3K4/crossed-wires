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
      text: "What outcome would make onboarding successful, how should we measure it, and what quality bar must the flow meet before launch?",
      hint: "Name a success signal and the evidence needed before launch.",
    },
    {
      text: "When should the first version ship, what drives that timing, and what must be included versus deferred?",
      hint: "Give the timing and separate first-release needs from later work.",
    },
    {
      text: "What is the biggest risk to this plan, who should own it, and how should the team reduce it?",
      hint: "Name one risk, its owner, and a practical mitigation.",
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
        "Seven-day activation should rise from 32% to 45%, measured by a new account creating a project and inviting a teammate. Ship safely with smoke tests, a feature flag and a 10% rollout; polish can follow.",
        "Ship by the January 29 customer event. The first release needs a guided checklist, sample project data and two onboarding emails; other improvements can follow.",
        "Missing the committed launch date is the biggest risk. I would own the schedule and need engineering to flag slips early.",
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
        "Success means getting to a first project in under five minutes and cutting setup support tickets by 30%. Require automated tests, QA sign-off and a staged rollout before launch.",
        "Mid-March at the earliest: the signup service needs refactoring. Ship the checklist first; sample data and email nudges depend on the migration and can wait.",
        "The fragile, under-tested signup service is the biggest risk. Engineering should own it and address its test coverage before rollout.",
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
        "Success means a first-week experience rating of at least 4 out of 5 and users finishing setup without help. The flow must pass two usability rounds with no critical confusion.",
        "Late February allows for two usability rounds. The first release should include redesigned welcome screens and the checklist; email nudges can wait.",
        "Shipping a confusing flow is the biggest risk. Design should own it through research and usability testing before launch.",
      ],
    },
  ],
  sampleAnswers: [
    "Most new customers should create their first project in week one. I would track first-project completion and use a staged rollout with a quick rollback.",
    "Mid-February would be ideal, but there is no hard external date. The checklist and clearer welcome screens are must-haves; sample data and emails can wait.",
    "The biggest risk is shipping a half-tested flow. The product manager should own the plan, with usability checks and a gradual rollout to reduce the risk.",
  ],
};
