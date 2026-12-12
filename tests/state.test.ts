import assert from "node:assert/strict";
import { test } from "node:test";
import { agreedOption, buildRoomState, type RoomData } from "../server/state.ts";

const SECRET_ANA = "ANA-PRIVATE-ANSWER-123";
const SECRET_BEN = "BEN-PRIVATE-ANSWER-456";

function data(status: RoomData["room"]["status"]): RoomData {
  return {
    room: {
      id: "r1",
      code: "ABC234",
      title: "Test",
      request: "Do the thing",
      status,
      isDemo: false,
      createdAt: "2026-12-12T00:00:00.000Z",
      analysis: { summary: "Summary", alignments: [] },
    },
    participants: [
      { id: "ana", name: "Ana", roleLabel: null, isHost: true, isSimulated: false, submitted: true },
      { id: "ben", name: "Ben", roleLabel: null, isHost: false, isSimulated: false, submitted: true },
    ],
    questions: [{ id: "q1", position: 1, text: "Q?", hint: null }],
    // Deliberately includes BOTH people's answers, to prove the builder filters even if a loader slips.
    answers: [
      { questionId: "q1", participantId: "ana", body: SECRET_ANA },
      { questionId: "q1", participantId: "ben", body: SECRET_BEN },
    ],
    disagreements: [
      { id: "d1", position: 1, topic: "T", whyItMatters: "W", severity: "high", questionIds: ["q1"], positions: [] },
    ],
    options: [
      { id: "o1", disagreementId: "d1", label: "A", decision: "Do A", source: "ai", createdBy: null },
      { id: "o2", disagreementId: "d1", label: "B", decision: "Do B", source: "ai", createdBy: null },
    ],
    votes: [],
    brief: null,
  };
}

test("BLIND: before reveal, a participant never receives anyone else's answers", () => {
  for (const status of ["collecting", "analyzing"] as const) {
    const state = buildRoomState(data(status), "ana");
    const wire = JSON.stringify(state);
    assert.ok(wire.includes(SECRET_ANA), "own answer is visible");
    assert.ok(!wire.includes(SECRET_BEN), `other answer leaked while ${status}`);
    assert.equal(state.reveal, null);
    assert.deepEqual(state.myAnswers, { q1: SECRET_ANA });
  }
});

test("BLIND: someone who has not joined sees no questions and no answers", () => {
  const state = buildRoomState(data("collecting"), null);
  const wire = JSON.stringify(state);
  assert.ok(!wire.includes(SECRET_ANA) && !wire.includes(SECRET_BEN));
  assert.equal(state.viewer, null);
  assert.deepEqual(state.questions, []);
});

test("BLIND: an unknown participant id gets the same view as a stranger", () => {
  const state = buildRoomState(data("revealed"), "someone-else");
  assert.equal(state.viewer, null);
  assert.equal(state.reveal, null);
});

test("after reveal, participants see everyone's answers and the analysis", () => {
  const state = buildRoomState(data("revealed"), "ben");
  assert.ok(state.reveal);
  assert.equal(state.reveal!.answers.ana.q1, SECRET_ANA);
  assert.equal(state.reveal!.answers.ben.q1, SECRET_BEN);
  assert.equal(state.reveal!.disagreements.length, 1);
});

test("participants only expose a 'submitted' flag, never answer content, before reveal", () => {
  const state = buildRoomState(data("collecting"), "ana");
  for (const p of state.participants) assert.deepEqual(Object.keys(p).sort(), ["id", "isHost", "isSimulated", "isYou", "name", "roleLabel", "submitted"]);
});

test("agreedOption requires every participant to vote for the same option", () => {
  assert.equal(agreedOption(["a", "b"], { a: "o1", b: "o1" }), "o1");
  assert.equal(agreedOption(["a", "b"], { a: "o1", b: "o2" }), null);
  assert.equal(agreedOption(["a", "b"], { a: "o1" }), null);
  assert.equal(agreedOption([], {}), null);
});

test("a disagreement becomes agreed in room state only when all participants match", () => {
  const split = data("revealed");
  split.votes = [
    { disagreementId: "d1", participantId: "ana", optionId: "o1" },
    { disagreementId: "d1", participantId: "ben", optionId: "o2" },
  ];
  assert.equal(buildRoomState(split, "ana").reveal!.disagreements[0].agreedOptionId, null);

  const agreed = data("revealed");
  agreed.votes = [
    { disagreementId: "d1", participantId: "ana", optionId: "o2" },
    { disagreementId: "d1", participantId: "ben", optionId: "o2" },
  ];
  assert.equal(buildRoomState(agreed, "ana").reveal!.disagreements[0].agreedOptionId, "o2");
});

test("the brief is only shown once finalized", () => {
  const d = data("revealed");
  d.brief = { content: {} as never, markdown: "# secret brief" };
  assert.equal(buildRoomState(d, "ana").brief, null);
  const f = data("finalized");
  f.brief = { content: {} as never, markdown: "# brief" };
  assert.equal(buildRoomState(f, "ana").brief?.markdown, "# brief");
});
