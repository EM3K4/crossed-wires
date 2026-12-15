import assert from "node:assert/strict";
import { test } from "node:test";
import { briefFilename, briefToMarkdown } from "../shared/brief.ts";
import { DEMO_SCENARIO } from "../shared/demo.ts";
import { LIMITS } from "../shared/limits.ts";
import { hashToken, newRoomCode, newToken, normalizeRoomCode } from "../server/auth.ts";
import { ApiError, readJson, readString } from "../server/http.ts";
import { matchRoute, normalizePath } from "../server/router.ts";

test("demo scenario is internally consistent", () => {
  const n = DEMO_SCENARIO.questions.length;
  assert.equal(n, 3);
  assert.equal(LIMITS.questionsMin, 3);
  assert.equal(LIMITS.questionsMax, 3);
  assert.equal(DEMO_SCENARIO.sampleAnswers.length, n);
  assert.ok(DEMO_SCENARIO.teammates.length >= 2);
  const names = new Set<string>();
  for (const t of DEMO_SCENARIO.teammates) {
    assert.equal(t.answers.length, n, `${t.name} must answer every question`);
    assert.ok(t.answers.every((a) => a.length > 10 && a.length <= LIMITS.answerMax));
    assert.ok(t.persona.priorities && t.persona.flexibility);
    names.add(t.name.toLowerCase());
  }
  assert.equal(names.size, DEMO_SCENARIO.teammates.length);
  assert.ok(DEMO_SCENARIO.request.length >= LIMITS.requestMin);
  assert.ok(DEMO_SCENARIO.teammates.length + 1 <= LIMITS.participantsMax);
});

test("room codes are 6 safe characters and normalise", () => {
  for (let i = 0; i < 200; i++) assert.match(newRoomCode(), /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/);
  assert.equal(normalizeRoomCode(" abc234 "), "ABC234");
  assert.equal(normalizeRoomCode("abc"), null);
  assert.equal(normalizeRoomCode("ab!234"), null);
});

test("tokens are random and hashing is stable", () => {
  assert.notEqual(newToken(), newToken());
  assert.equal(hashToken("x"), hashToken("x"));
  assert.notEqual(hashToken("x"), hashToken("y"));
  assert.equal(hashToken("x").length, 64);
});

test("path normalisation accepts public and rewritten function URLs", () => {
  assert.equal(normalizePath("/api/rooms"), "/rooms");
  assert.equal(normalizePath("/api/rooms/"), "/rooms");
  assert.equal(normalizePath("/.netlify/functions/api/rooms/ABC234"), "/rooms/ABC234");
  assert.equal(normalizePath("/.netlify/functions/api"), "/");
  assert.equal(normalizePath("/api"), "/");
});

test("router matches methods and paths", () => {
  const id = "123e4567-e89b-12d3-a456-426614174000";
  const m = matchRoute("POST", `/rooms/ABC234/disagreements/${id}/vote`);
  assert.ok(m && m !== "wrong_method");
  assert.deepEqual((m as { params: string[] }).params, ["ABC234", id]);
  assert.equal(matchRoute("GET", "/rooms"), "wrong_method");
  assert.equal(matchRoute("GET", "/nope"), null);
  assert.equal(matchRoute("PUT", "/rooms/ABC234/answers") !== null, true);
  assert.equal(matchRoute("GET", "/rooms/TOOLONGCODE"), null);
});

test("readJson / readString validate input", async () => {
  const req = (body: string) => new Request("https://x.test/", { method: "POST", body });
  assert.deepEqual(await readJson(req("")), {});
  assert.deepEqual(await readJson(req('{"a":1}')), { a: 1 });
  await assert.rejects(readJson(req("[1]")), ApiError);
  await assert.rejects(readJson(req("{bad")), ApiError);
  await assert.rejects(readJson(req("x".repeat(40_000))), ApiError);
  assert.equal(readString({ n: "  Ana " }, "n", { max: 10 }), "Ana");
  assert.throws(() => readString({}, "n", { max: 10 }), ApiError);
  assert.throws(() => readString({ n: "a".repeat(11) }, "n", { max: 10 }), ApiError);
  assert.throws(() => readString({ n: "ab" }, "n", { min: 5, max: 10 }), ApiError);
  assert.equal(readString({}, "n", { max: 10, optional: true }), "");
});

test("brief markdown renders every section, including the all-aligned case", () => {
  const md = briefToMarkdown({
    title: "Rebuild onboarding",
    summary: "We will rebuild onboarding.",
    objectives: ["Raise activation"],
    inScope: ["Checklist"],
    outOfScope: [],
    decisions: [{ topic: "Launch date", decision: "Phase it.", rationale: "Protects the event." }],
    risks: [{ risk: "Fragile signup.", mitigation: "Staged rollout." }],
    nextSteps: ["Confirm owners"],
  });
  for (const part of ["# Rebuild onboarding", "## Objectives", "- Raise activation", "## Out of scope", "- None listed", "### Launch date", "**Decision:** Phase it.", "*Why:* Protects the event.", "Mitigation: Staged rollout.", "## Next steps"]) {
    assert.ok(md.includes(part), `missing: ${part}`);
  }
  const aligned = briefToMarkdown({ title: "T", summary: "S", objectives: [], inScope: [], outOfScope: [], decisions: [], risks: [], nextSteps: [] });
  assert.ok(aligned.includes("answers were aligned"));
  assert.equal(briefFilename("Rebuild: Onboarding (v2)!"), "rebuild-onboarding-v2.md");
  assert.equal(briefFilename("!!!"), "work-brief.md");
});
