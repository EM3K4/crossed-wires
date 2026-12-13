import assert from "node:assert/strict";
import { test } from "node:test";
import {
  assembleBrief,
  clip,
  parseAnalysis,
  parseBrief,
  parseModelJson,
  parseQuestions,
  parseVotes,
  questionsPrompt,
} from "../server/prompts.ts";

test("parseModelJson handles plain JSON, code fences and surrounding prose", () => {
  assert.deepEqual(parseModelJson('{"a":1}'), { a: 1 });
  assert.deepEqual(parseModelJson('```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(parseModelJson('Sure! Here you go:\n{"a":{"b":2}}\nHope that helps.'), { a: { b: 2 } });
  assert.throws(() => parseModelJson("no json here"));
  assert.throws(() => parseModelJson('{"a":'));
});

test("parseModelJson repairs missing commas between adjacent array and object values", () => {
  const malformed = '{"items":[{"id":1}\n    {"id":2}],"labels":["first"\n    "second"]}';
  assert.deepEqual(parseModelJson(malformed), {
    items: [{ id: 1 }, { id: 2 }],
    labels: ["first", "second"],
  });
});

test("parseModelJson repairs missing commas between adjacent values without whitespace", () => {
  assert.deepEqual(
    parseModelJson('{"items":[{"id":1}{"id":2}],"labels":["first""second"]}'),
    {
      items: [{ id: 1 }, { id: 2 }],
      labels: ["first", "second"],
    },
  );
});

test("parseModelJson leaves ordinary string contents unchanged", () => {
  assert.deepEqual(parseModelJson('{"message":"one two","items":[1,2]}'), {
    message: "one two",
    items: [1, 2],
  });
});

test("clip collapses whitespace and shortens with an ellipsis", () => {
  assert.equal(clip("  a   b\n c ", 50), "a b c");
  assert.equal(clip("abcdefghij", 5), "abcd…");
});

const goodQuestions = {
  title: "Onboarding rebuild",
  questions: [1, 2, 3].map((n) => ({ text: `What is question number ${n} about this work?`, hint: "Be specific." })),
};

test("questionsPrompt asks for three concise questions", () => {
  assert.match(questionsPrompt("Plan a product launch").system, /exactly 3 short questions/);
});

test("parseQuestions accepts a valid reply and falls back for a missing title", () => {
  const ok = parseQuestions(goodQuestions, "fallback");
  assert.equal(ok.questions.length, 3);
  assert.equal(ok.title, "Onboarding rebuild");
  const noTitle = parseQuestions({ questions: goodQuestions.questions }, "My fallback title");
  assert.equal(noTitle.title, "My fallback title");
});

test("parseQuestions rejects too few or malformed questions", () => {
  assert.throws(() => parseQuestions({ questions: goodQuestions.questions.slice(0, 2) }, "x"));
  assert.equal(parseQuestions({ questions: [...goodQuestions.questions, { text: "An extra question for this work?", hint: "No." }] }, "x").questions.length, 3);
  assert.throws(() => parseQuestions({ questions: "nope" }, "x"));
  assert.throws(() => parseQuestions({ questions: [{ text: "short" }, {}, {}, {}] }, "x"));
});

const ctx = { questionAliases: ["Q1", "Q2", "Q3"], participantAliases: ["P1", "P2", "P3"] };
const goodAnalysis = {
  summary: "The team agrees on the goal but not the date or scope.",
  alignments: [{ topic: "Goal", statement: "Everyone wants faster onboarding." }],
  disagreements: [
    {
      topic: "Launch date",
      whyItMatters: "Marketing has committed to a date engineering cannot meet.",
      severity: "High",
      questions: ["q2", "Q9"],
      positions: [
        { participants: ["P1"], stance: "Ship by January 29." },
        { participants: ["p2", "P3", "P7"], stance: "Ship in March." },
      ],
      options: [
        { label: "Phase it", decision: "Ship the checklist in January and the rest in March." },
        { label: "Hold the date", decision: "Cut scope until January works." },
        { label: "Move the date", decision: "Launch in March." },
      ],
    },
  ],
};

test("parseAnalysis normalises ids and severity, and drops unknown ids", () => {
  const out = parseAnalysis(goodAnalysis, ctx);
  const d = out.disagreements[0];
  assert.equal(d.severity, "high");
  assert.deepEqual(d.questionAliases, ["Q2"]);
  assert.deepEqual(d.positions[1].participantAliases, ["P2", "P3"]);
  assert.equal(d.options.length, 3);
  assert.equal(out.alignments.length, 1);
});

test("parseAnalysis puts a person in at most one position", () => {
  const raw = structuredClone(goodAnalysis);
  raw.disagreements[0].positions = [
    { participants: ["P1", "P2"], stance: "Ship in January." },
    { participants: ["P2", "P3"], stance: "Ship in March." },
  ];
  const d = parseAnalysis(raw, ctx).disagreements[0];
  assert.deepEqual(d.positions[0].participantAliases, ["P1", "P2"]);
  assert.deepEqual(d.positions[1].participantAliases, ["P3"]);
});

test("parseAnalysis rejects structurally bad disagreements so the caller can retry", () => {
  const onePosition = structuredClone(goodAnalysis);
  onePosition.disagreements[0].positions = [{ participants: ["P1"], stance: "Only me." }];
  assert.throws(() => parseAnalysis(onePosition, ctx), /2 positions/);

  const oneOption = structuredClone(goodAnalysis);
  oneOption.disagreements[0].options = [{ label: "Only", decision: "Only one option here." }];
  assert.throws(() => parseAnalysis(oneOption, ctx), /2 options/);

  const badSeverity = structuredClone(goodAnalysis);
  badSeverity.disagreements[0].severity = "critical";
  assert.throws(() => parseAnalysis(badSeverity, ctx), /severity/);

  assert.throws(() => parseAnalysis({ alignments: [], disagreements: [] }, ctx), /summary/);
});

test("parseAnalysis allows a fully aligned team (no disagreements)", () => {
  const out = parseAnalysis({ summary: "Everyone is aligned on every point.", alignments: [], disagreements: [] }, ctx);
  assert.equal(out.disagreements.length, 0);
});

test("parseAnalysis caps the number of disagreements", () => {
  const raw = structuredClone(goodAnalysis);
  raw.disagreements = Array.from({ length: 9 }, () => structuredClone(goodAnalysis.disagreements[0]));
  assert.equal(parseAnalysis(raw, ctx).disagreements.length, 6);
});

test("parseVotes requires one valid vote per persona and disagreement", () => {
  const vctx = { participantAliases: ["P1", "P2"], optionsByDisagreement: { D1: ["D1.O1", "D1.O2"] } };
  const ok = parseVotes(
    { votes: [
      { participant: "P1", disagreement: "D1", option: "D1.O1" },
      { participant: "p2", disagreement: "d1", option: "d1.o2" },
    ] },
    vctx,
  );
  assert.equal(ok.length, 2);
  assert.throws(() => parseVotes({ votes: [{ participant: "P1", disagreement: "D1", option: "D1.O1" }] }, vctx), /Missing/);
  assert.throws(
    () => parseVotes({ votes: [
      { participant: "P1", disagreement: "D1", option: "D1.O9" },
      { participant: "P2", disagreement: "D1", option: "D1.O1" },
    ] }, vctx),
    /Missing/,
  );
});

test("parseBrief and assembleBrief keep the team's decisions from the database", () => {
  const draft = parseBrief({
    title: "Onboarding rebuild brief",
    summary: "The team will rebuild onboarding in two phases to protect the launch event.",
    objectives: ["Raise activation."],
    inScope: ["Checklist"],
    outOfScope: ["Email nudges"],
    rationales: {
      d1: "It protects the launch date.",
      d2: "It gives the team a clear quality standard.",
    },
    risks: [{ risk: "Signup service is fragile.", mitigation: "Staged rollout." }],
    nextSteps: ["Confirm owners."],
  }, ["D1", "D2"]);
  const brief = assembleBrief(draft, [
    { alias: "D1", topic: "Launch date", decision: "Phase it: checklist in January." },
    { alias: "D2", topic: "Quality bar", decision: "Staged rollout." },
  ]);
  assert.equal(brief.decisions[0].decision, "Phase it: checklist in January.");
  assert.equal(brief.decisions[0].rationale, "It protects the launch date.");
  assert.equal(brief.decisions[1].rationale, "It gives the team a clear quality standard.");
});

test("parseBrief rejects replies missing required sections", () => {
  assert.throws(() => parseBrief({ title: "x y z", summary: "short" }));
});
test("parseBrief rejects missing decision rationales", () => {
  const raw = {
    title: "Onboarding rebuild brief",
    summary: "The team will rebuild onboarding in two phases to protect the launch event.",
    objectives: ["Raise activation."],
    inScope: ["Checklist"],
    rationales: { D1: "It protects the launch date." },
    risks: [],
    nextSteps: ["Confirm owners."],
  };

  assert.throws(() => parseBrief(raw, ["D1", "D2"]), /Missing decision rationales for: D2/);
});

test("parseBrief rejects blank and unexpected decision rationales", () => {
  const base = {
    title: "Onboarding rebuild brief",
    summary: "The team will rebuild onboarding in two phases to protect the launch event.",
    objectives: ["Raise activation."],
    inScope: ["Checklist"],
    risks: [],
    nextSteps: ["Confirm owners."],
  };

  assert.throws(
    () => parseBrief({ ...base, rationales: { D1: " " } }, ["D1"]),
    /too short/,
  );

  assert.throws(
    () => parseBrief({ ...base, rationales: { D1: "Valid rationale.", D9: "Unexpected rationale." } }, ["D1"]),
    /Unexpected decision rationale/,
  );
});