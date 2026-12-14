import { briefToMarkdown } from "../shared/brief.ts";
import { DEMO_SCENARIO } from "../shared/demo.ts";
import { LIMITS } from "../shared/limits.ts";
import type { Brief, JoinResponse, Position, RoomState, RoomStatus, Severity } from "../shared/types.ts";
import { assertAiBudget, callJson, recordRuns, runsFromError } from "./ai.ts";
import { hashToken, hashVisitor, newRoomCode, newToken, normalizeRoomCode } from "./auth.ts";
import { query, tx } from "./db.ts";
import { ApiError, json, readJson, readString } from "./http.ts";
import {
  analysisPrompt,
  assembleBrief,
  briefPrompt,
  parseAnalysis,
  parseBrief,
  parseQuestions,
  parseVotes,
  questionsPrompt,
  votesPrompt,
} from "./prompts.ts";
import { buildRoomState, type RoomData } from "./state.ts";

export interface Ctx {
  params: string[];
  ip: string;
}

// ------------------------------------------------------------------ loading

interface RoomRow {
  id: string;
  code: string;
  title: string;
  request: string;
  status: RoomStatus;
  is_demo: boolean;
  analysis: { summary: string; alignments: { topic: string; statement: string }[] } | null;
  created_at: Date;
  busy_stale: boolean;
}

interface ViewerRow {
  id: string;
  name: string;
  is_host: boolean;
  submitted: boolean;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function assertUuid(value: string | undefined, label: string): string {
  if (!value || !UUID.test(value)) throw new ApiError(404, `${label} not found.`, "not_found");
  return value;
}

async function getRoomRow(codeRaw: string | undefined): Promise<RoomRow> {
  const code = normalizeRoomCode(codeRaw ?? "");
  if (!code) throw new ApiError(404, "Room not found. Check the code or link.", "not_found");
  const rows = await query<RoomRow>(
    `SELECT id, code, title, request, status, is_demo, analysis, created_at,
            (busy_since IS NOT NULL AND busy_since < now() - ($2::int * interval '1 second')) AS busy_stale
       FROM rooms
      WHERE code = $1 AND expires_at > now()`,
    [code, LIMITS.busyTimeoutSeconds],
  );
  const row = rows[0];
  if (!row) throw new ApiError(404, "Room not found. It may have expired.", "not_found");
  // A step that has been "busy" too long almost certainly crashed. Let people retry it.
  if (row.status === "analyzing" && row.busy_stale) row.status = "collecting";
  if (row.status === "finalizing" && row.busy_stale) row.status = "revealed";
  return row;
}

async function findViewer(req: Request, roomId: string): Promise<ViewerRow | null> {
  const token = req.headers.get("x-participant-token");
  if (!token) return null;
  const rows = await query<ViewerRow>(
    `SELECT id, name, is_host, (submitted_at IS NOT NULL) AS submitted
       FROM participants
      WHERE room_id = $1 AND token_hash = $2`,
    [roomId, hashToken(token)],
  );
  return rows[0] ?? null;
}

async function requireViewer(req: Request, room: RoomRow): Promise<ViewerRow> {
  const viewer = await findViewer(req, room.id);
  if (!viewer) throw new ApiError(401, "Join this room first.", "not_joined");
  return viewer;
}

async function loadRoomData(room: RoomRow, viewerId: string | null): Promise<RoomData> {
  const revealed = room.status === "revealed" || room.status === "finalizing" || room.status === "finalized";

  const participantsP = query<{
    id: string;
    name: string;
    role_label: string | null;
    is_host: boolean;
    is_simulated: boolean;
    submitted: boolean;
  }>(
    `SELECT id, name, role_label, is_host, is_simulated, (submitted_at IS NOT NULL) AS submitted
       FROM participants
      WHERE room_id = $1
      ORDER BY is_host DESC, is_simulated, created_at, id`,
    [room.id],
  );
  const questionsP = query<{ id: string; position: number; text: string; hint: string | null }>(
    `SELECT id, position, text, hint FROM questions WHERE room_id = $1 ORDER BY position`,
    [room.id],
  );

  // Other people's answers are only fetched after reveal. Before that, only the viewer's own.
  const answersP: Promise<{ question_id: string; participant_id: string; body: string }[]> = revealed
    ? query(
        `SELECT a.question_id, a.participant_id, a.body
           FROM answers a JOIN questions q ON q.id = a.question_id
          WHERE q.room_id = $1`,
        [room.id],
      )
    : viewerId
      ? query(
          `SELECT a.question_id, a.participant_id, a.body
             FROM answers a JOIN questions q ON q.id = a.question_id
            WHERE q.room_id = $1 AND a.participant_id = $2`,
          [room.id, viewerId],
        )
      : Promise.resolve([]);

  const disagreementsP = revealed
    ? query<{
        id: string;
        position: number;
        topic: string;
        why_it_matters: string;
        severity: Severity;
        question_ids: string[];
        positions: Position[];
      }>(
        `SELECT id, position, topic, why_it_matters, severity, question_ids, positions
           FROM disagreements WHERE room_id = $1 ORDER BY position`,
        [room.id],
      )
    : Promise.resolve([]);

  const optionsP = revealed
    ? query<{
        id: string;
        disagreement_id: string;
        label: string;
        decision: string;
        source: "ai" | "participant";
        created_by: string | null;
      }>(
        `SELECT o.id, o.disagreement_id, o.label, o.decision, o.source, o.created_by
           FROM resolution_options o JOIN disagreements d ON d.id = o.disagreement_id
          WHERE d.room_id = $1
          ORDER BY o.created_at, o.id`,
        [room.id],
      )
    : Promise.resolve([]);

  const votesP = revealed
    ? query<{ disagreement_id: string; participant_id: string; option_id: string }>(
        `SELECT v.disagreement_id, v.participant_id, v.option_id
           FROM votes v JOIN disagreements d ON d.id = v.disagreement_id
          WHERE d.room_id = $1`,
        [room.id],
      )
    : Promise.resolve([]);

  const briefP =
    room.status === "finalized"
      ? query<{ content: Brief; markdown: string }>(`SELECT content, markdown FROM briefs WHERE room_id = $1`, [room.id])
      : Promise.resolve([]);

  const [participants, questions, answers, disagreements, options, votes, brief] = await Promise.all([
    participantsP,
    questionsP,
    answersP,
    disagreementsP,
    optionsP,
    votesP,
    briefP,
  ]);

  return {
    room: {
      id: room.id,
      code: room.code,
      title: room.title,
      request: room.request,
      status: room.status,
      isDemo: room.is_demo,
      createdAt: room.created_at.toISOString(),
      analysis: room.analysis,
    },
    participants: participants.map((p) => ({
      id: p.id,
      name: p.name,
      roleLabel: p.role_label,
      isHost: p.is_host,
      isSimulated: p.is_simulated,
      submitted: p.submitted,
    })),
    questions: questions.map((q) => ({ id: q.id, position: q.position, text: q.text, hint: q.hint })),
    answers: answers.map((a) => ({ questionId: a.question_id, participantId: a.participant_id, body: a.body })),
    disagreements: disagreements.map((d) => ({
      id: d.id,
      position: d.position,
      topic: d.topic,
      whyItMatters: d.why_it_matters,
      severity: d.severity,
      questionIds: d.question_ids,
      positions: d.positions,
    })),
    options: options.map((o) => ({
      id: o.id,
      disagreementId: o.disagreement_id,
      label: o.label,
      decision: o.decision,
      source: o.source,
      createdBy: o.created_by,
    })),
    votes: votes.map((v) => ({ disagreementId: v.disagreement_id, participantId: v.participant_id, optionId: v.option_id })),
    brief: brief[0] ? { content: brief[0].content, markdown: brief[0].markdown } : null,
  };
}

/** Re-reads the room and returns what this viewer is allowed to see. */
async function stateFor(code: string, viewerId: string | null): Promise<RoomState> {
  const room = await getRoomRow(code);
  return buildRoomState(await loadRoomData(room, viewerId), viewerId);
}

// ------------------------------------------------------------------ creation

async function enforceCreationLimit(ip: string): Promise<string> {
  const visitor = hashVisitor(ip);
  const rows = await query<{ n: number }>(
    `SELECT count(*)::int AS n FROM rooms WHERE creator_hash = $1 AND created_at > now() - interval '1 hour'`,
    [visitor],
  );
  if ((rows[0]?.n ?? 0) >= LIMITS.roomsPerHourPerVisitor) {
    throw new ApiError(429, "You've created a lot of rooms in the last hour. Please try again a bit later.", "rate_limited");
  }
  return visitor;
}

async function sweepExpiredRooms(): Promise<void> {
  try {
    await query(`DELETE FROM rooms WHERE expires_at < now()`);
  } catch (err) {
    console.warn("Expired-room cleanup skipped:", err);
  }
}

async function uniqueRoomCode(): Promise<string> {
  for (let i = 0; i < 6; i++) {
    const code = newRoomCode();
    const taken = await query(`SELECT 1 FROM rooms WHERE code = $1`, [code]);
    if (taken.length === 0) return code;
  }
  throw new ApiError(500, "Couldn't allocate a room code. Please try again.", "internal");
}

export async function createRoom(req: Request, ctx: Ctx): Promise<Response> {
  const body = await readJson(req);
  const name = readString(body, "name", { max: LIMITS.nameMax, label: "your name" });
  const roleLabel = readString(body, "roleLabel", { max: LIMITS.roleMax, label: "your role", optional: true });
  const request = readString(body, "request", {
    min: LIMITS.requestMin,
    max: LIMITS.requestMax,
    label: "the work request",
  });

  const visitor = await enforceCreationLimit(ctx.ip);
  await sweepExpiredRooms();

  // Core feature #1: Netlify AI Gateway writes the questions for THIS request.
  let generated;
  try {
    generated = await callJson({
      prompt: questionsPrompt(request),
      maxTokens: 1000,
      parse: (raw) => parseQuestions(raw, request),
    });
  } catch (err) {
    await recordRuns(null, "questions", runsFromError(err));
    throw err;
  }

  const token = newToken();
  const code = await uniqueRoomCode();
  const { roomId, hostId } = await tx(async (db) => {
    const room = await query<{ id: string }>(
      `INSERT INTO rooms (code, title, request, creator_hash, expires_at)
       VALUES ($1, $2, $3, $4, now() + ($5::int * interval '1 day'))
       RETURNING id`,
      [code, generated.value.title, request, visitor, LIMITS.roomTtlDays],
      db,
    );
    const host = await query<{ id: string }>(
      `INSERT INTO participants (room_id, name, role_label, token_hash, is_host)
       VALUES ($1, $2, $3, $4, true) RETURNING id`,
      [room[0].id, name, roleLabel || null, hashToken(token)],
      db,
    );
    for (const [i, q] of generated.value.questions.entries()) {
      await query(`INSERT INTO questions (room_id, position, text, hint) VALUES ($1, $2, $3, $4)`, [
        room[0].id,
        i + 1,
        q.text,
        q.hint,
      ], db);
    }
    return { roomId: room[0].id, hostId: host[0].id };
  });

  await recordRuns(roomId, "questions", generated.runs);
  const result: JoinResponse = {
    credentials: { code, participantId: hostId, token },
    state: await stateFor(code, hostId),
  };
  return json(result, 201);
}

export async function createDemo(req: Request, ctx: Ctx): Promise<Response> {
  const body = await readJson(req);
  const name = readString(body, "name", { max: LIMITS.nameMax, label: "your name", optional: true }) || "You";

  const visitor = await enforceCreationLimit(ctx.ip);
  await sweepExpiredRooms();

  const token = newToken();
  const code = await uniqueRoomCode();
  const scenario = DEMO_SCENARIO;

  const hostId = await tx(async (db) => {
    const room = await query<{ id: string }>(
      `INSERT INTO rooms (code, title, request, is_demo, creator_hash, expires_at)
       VALUES ($1, $2, $3, true, $4, now() + ($5::int * interval '1 day'))
       RETURNING id`,
      [code, scenario.title, scenario.request, visitor, LIMITS.roomTtlDays],
      db,
    );
    const roomId = room[0].id;
    const host = await query<{ id: string }>(
      `INSERT INTO participants (room_id, name, role_label, token_hash, is_host)
       VALUES ($1, $2, 'You', $3, true) RETURNING id`,
      [roomId, name, hashToken(token)],
      db,
    );

    const questionIds: string[] = [];
    for (const [i, q] of scenario.questions.entries()) {
      const row = await query<{ id: string }>(
        `INSERT INTO questions (room_id, position, text, hint) VALUES ($1, $2, $3, $4) RETURNING id`,
        [roomId, i + 1, q.text, q.hint],
        db,
      );
      questionIds.push(row[0].id);
    }

    // Simulated teammates: clearly flagged in the database and in the UI. Their ANSWERS are
    // scripted. Everything the app does with those answers afterwards is real.
    for (const mate of scenario.teammates) {
      const p = await query<{ id: string }>(
        `INSERT INTO participants (room_id, name, role_label, is_simulated, persona, submitted_at, created_at)
         VALUES ($1, $2, $3, true, $4::jsonb, now(), clock_timestamp()) RETURNING id`,
        [roomId, mate.name, mate.roleLabel, JSON.stringify(mate.persona)],
        db,
      );
      for (const [i, answer] of mate.answers.entries()) {
        await query(`INSERT INTO answers (question_id, participant_id, body) VALUES ($1, $2, $3)`, [
          questionIds[i],
          p[0].id,
          answer,
        ], db);
      }
    }
    return host[0].id;
  });

  const result: JoinResponse = {
    credentials: { code, participantId: hostId, token },
    state: await stateFor(code, hostId),
  };
  return json(result, 201);
}

// ------------------------------------------------------------------ reading and joining

export async function getRoom(req: Request, ctx: Ctx): Promise<Response> {
  const room = await getRoomRow(ctx.params[0]);
  const viewer = await findViewer(req, room.id);
  return json(buildRoomState(await loadRoomData(room, viewer?.id ?? null), viewer?.id ?? null));
}

export async function joinRoom(req: Request, ctx: Ctx): Promise<Response> {
  const room = await getRoomRow(ctx.params[0]);
  const body = await readJson(req);
  const name = readString(body, "name", { max: LIMITS.nameMax, label: "your name" });
  const roleLabel = readString(body, "roleLabel", { max: LIMITS.roleMax, label: "your role", optional: true });

  if (room.status !== "collecting") {
    throw new ApiError(409, "This room has already moved past the answering stage, so new people can't join.", "wrong_state");
  }
  const people = await query<{ name: string }>(`SELECT name FROM participants WHERE room_id = $1`, [room.id]);
  if (people.length >= LIMITS.participantsMax) {
    throw new ApiError(409, `This room is full (${LIMITS.participantsMax} people).`, "room_full");
  }
  if (people.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
    throw new ApiError(409, "Someone in this room already has that name. Please use a different one.", "name_taken");
  }

  const token = newToken();
  const rows = await query<{ id: string }>(
    `INSERT INTO participants (room_id, name, role_label, token_hash) VALUES ($1, $2, $3, $4) RETURNING id`,
    [room.id, name, roleLabel || null, hashToken(token)],
  );
  const result: JoinResponse = {
    credentials: { code: room.code, participantId: rows[0].id, token },
    state: await stateFor(room.code, rows[0].id),
  };
  return json(result, 201);
}

// ------------------------------------------------------------------ answering

export async function saveAnswers(req: Request, ctx: Ctx): Promise<Response> {
  const room = await getRoomRow(ctx.params[0]);
  const viewer = await requireViewer(req, room);
  if (room.status !== "collecting") throw new ApiError(409, "Answers are closed for this room.", "wrong_state");
  if (viewer.submitted) throw new ApiError(409, "You've already submitted your answers.", "already_submitted");

  const body = await readJson(req);
  const rawAnswers = body.answers ?? {};
  if (typeof rawAnswers !== "object" || rawAnswers === null || Array.isArray(rawAnswers)) {
    throw new ApiError(400, "answers must be an object.", "invalid_input");
  }
  const submit = body.submit === true;

  const questions = await query<{ id: string }>(`SELECT id FROM questions WHERE room_id = $1`, [room.id]);
  const questionIds = new Set(questions.map((q) => q.id));

  const entries: [string, string][] = [];
  for (const [questionId, value] of Object.entries(rawAnswers as Record<string, unknown>)) {
    if (!questionIds.has(questionId)) throw new ApiError(400, "Unknown question.", "invalid_input");
    if (typeof value !== "string") throw new ApiError(400, "Answers must be text.", "invalid_input");
    const text = value.trim().replace(/\r\n/g, "\n");
    if (text.length > LIMITS.answerMax) {
      throw new ApiError(400, `Each answer must be ${LIMITS.answerMax} characters or fewer.`, "invalid_input");
    }
    entries.push([questionId, text]);
  }

  await tx(async (db) => {
    for (const [questionId, text] of entries) {
      if (text === "") {
        await query(`DELETE FROM answers WHERE question_id = $1 AND participant_id = $2`, [questionId, viewer.id], db);
      } else {
        await query(
          `INSERT INTO answers (question_id, participant_id, body) VALUES ($1, $2, $3)
           ON CONFLICT (question_id, participant_id) DO UPDATE SET body = EXCLUDED.body, updated_at = now()`,
          [questionId, viewer.id, text],
          db,
        );
      }
    }
    if (submit) {
      const answered = await query<{ n: number }>(
        `SELECT count(*)::int AS n
           FROM answers a JOIN questions q ON q.id = a.question_id
          WHERE q.room_id = $1 AND a.participant_id = $2 AND length(trim(a.body)) > 0`,
        [room.id, viewer.id],
        db,
      );
      if ((answered[0]?.n ?? 0) < questions.length) {
        throw new ApiError(400, "Please answer every question before submitting.", "incomplete");
      }
      await query(`UPDATE participants SET submitted_at = now() WHERE id = $1`, [viewer.id], db);
    }
  });

  return json(await stateFor(room.code, viewer.id));
}

// ------------------------------------------------------------------ reveal (AI analysis)

export async function revealRoom(req: Request, ctx: Ctx): Promise<Response> {
  const room = await getRoomRow(ctx.params[0]);
  const viewer = await requireViewer(req, room);
  if (!viewer.is_host) throw new ApiError(403, "Only the person who created the room can reveal the answers.", "forbidden");
  if (room.status !== "collecting") throw new ApiError(409, "The answers have already been revealed.", "wrong_state");
  if (!viewer.submitted) throw new ApiError(409, "Submit your own answers before revealing.", "host_not_submitted");

  const body = await readJson(req);
  const excludePending = body.excludePending === true;

  const people = await query<{ id: string; name: string; role_label: string | null; submitted: boolean }>(
    `SELECT id, name, role_label, (submitted_at IS NOT NULL) AS submitted
       FROM participants WHERE room_id = $1
      ORDER BY is_host DESC, is_simulated, created_at, id`,
    [room.id],
  );
  const pending = people.filter((p) => !p.submitted);
  if (pending.length > 0 && !excludePending) {
    throw new ApiError(409, `Still waiting on ${pending.map((p) => p.name).join(", ")}.`, "pending", {
      pending: pending.map((p) => p.name),
    });
  }
  const ready = people.filter((p) => p.submitted);
  if (ready.length < 2) {
    throw new ApiError(400, "At least two people need to submit answers before there is anything to compare.", "not_enough_people");
  }
  await assertAiBudget(room.id);

  // Claim the room so a double-click can't start two analyses.
  const claimed = await query(
    `UPDATE rooms SET status = 'analyzing', busy_since = now()
      WHERE id = $1
        AND (status = 'collecting'
             OR (status = 'analyzing' AND busy_since < now() - ($2::int * interval '1 second')))
      RETURNING id`,
    [room.id, LIMITS.busyTimeoutSeconds],
  );
  if (claimed.length === 0) throw new ApiError(409, "The answers are already being compared.", "wrong_state");

  try {
    if (pending.length > 0) {
      await query(`DELETE FROM participants WHERE room_id = $1 AND submitted_at IS NULL`, [room.id]);
    }

    const questions = await query<{ id: string; text: string }>(
      `SELECT id, text FROM questions WHERE room_id = $1 ORDER BY position`,
      [room.id],
    );
    const answerRows = await query<{ question_id: string; participant_id: string; body: string }>(
      `SELECT a.question_id, a.participant_id, a.body
         FROM answers a JOIN questions q ON q.id = a.question_id WHERE q.room_id = $1`,
      [room.id],
    );

    const qAliases = questions.map((q, i) => ({ alias: `Q${i + 1}`, ...q }));
    const pAliases = ready.map((p, i) => ({ alias: `P${i + 1}`, ...p }));
    const answers: Record<string, Record<string, string>> = {};
    for (const p of pAliases) {
      answers[p.alias] = {};
      for (const q of qAliases) {
        const found = answerRows.find((a) => a.participant_id === p.id && a.question_id === q.id);
        if (found) answers[p.alias][q.alias] = found.body;
      }
    }

    // Core feature #2: Netlify AI Gateway compares everyone's private answers.
    const result = await callJson({
      prompt: analysisPrompt({
        request: room.request,
        questions: qAliases.map((q) => ({ alias: q.alias, text: q.text })),
        participants: pAliases.map((p) => ({ alias: p.alias, name: p.name, roleLabel: p.role_label })),
        answers,
      }),
      maxTokens: 3000,
      parse: (raw) =>
        parseAnalysis(raw, {
          questionAliases: qAliases.map((q) => q.alias),
          participantAliases: pAliases.map((p) => p.alias),
        }),
    }).catch(async (err) => {
      await recordRuns(room.id, "analysis", runsFromError(err));
      throw err;
    });
    await recordRuns(room.id, "analysis", result.runs);

    // Core feature #3: Netlify Database stores the comparison, options and (later) votes.
    const analysis = result.value;
    await tx(async (db) => {
      for (const [i, d] of analysis.disagreements.entries()) {
        const questionIds = d.questionAliases.map((a) => qAliases.find((q) => q.alias === a)!.id);
        const positions: Position[] = d.positions.map((p) => ({
          participantIds: p.participantAliases.map((a) => pAliases.find((x) => x.alias === a)!.id),
          stance: p.stance,
        }));
        const row = await query<{ id: string }>(
          `INSERT INTO disagreements (room_id, position, topic, why_it_matters, severity, question_ids, positions)
           VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb) RETURNING id`,
          [room.id, i + 1, d.topic, d.whyItMatters, d.severity, JSON.stringify(questionIds), JSON.stringify(positions)],
          db,
        );
        for (const o of d.options) {
          await query(
            `INSERT INTO resolution_options (disagreement_id, label, decision, source, created_at)
             VALUES ($1, $2, $3, 'ai', clock_timestamp())`,
            [row[0].id, o.label, o.decision],
            db,
          );
        }
      }
      await query(
        `UPDATE rooms SET status = 'revealed', analysis = $2::jsonb, revealed_at = now(), busy_since = NULL WHERE id = $1`,
        [room.id, JSON.stringify({ summary: analysis.summary, alignments: analysis.alignments })],
        db,
      );
    });
  } catch (err) {
    await query(`UPDATE rooms SET status = 'collecting', busy_since = NULL WHERE id = $1 AND status = 'analyzing'`, [
      room.id,
    ]).catch((e) => console.error("Could not release room after failed analysis:", e));
    throw err;
  }

  if (room.is_demo) {
    try {
      await ensureSimVotes(room.id);
    } catch (err) {
      // The reveal itself succeeded. The demo page offers a retry for the simulated votes.
      console.error("Simulated votes failed after reveal:", err);
    }
  }
  return json(await stateFor(room.code, viewer.id));
}

// ------------------------------------------------------------------ simulated teammates' votes (demo rooms)

/**
 * Asks Netlify AI Gateway how each SIMULATED teammate would vote, in character, on the
 * resolution options. Real people's votes are never touched. Pass `only` to make the
 * simulated teammates re-vote on one disagreement (for example after a new proposal).
 */
export async function ensureSimVotes(roomId: string, only?: string): Promise<void> {
  const sims = await query<{ id: string; name: string; role_label: string | null; persona: { priorities: string; flexibility: string } }>(
    `SELECT id, name, role_label, persona FROM participants
      WHERE room_id = $1 AND is_simulated ORDER BY created_at, id`,
    [roomId],
  );
  if (sims.length === 0) return;

  const disagreements = await query<{ id: string; topic: string; why_it_matters: string; positions: Position[] }>(
    `SELECT id, topic, why_it_matters, positions FROM disagreements WHERE room_id = $1 ORDER BY position`,
    [roomId],
  );
  const options = await query<{ id: string; disagreement_id: string; label: string; decision: string }>(
    `SELECT o.id, o.disagreement_id, o.label, o.decision
       FROM resolution_options o JOIN disagreements d ON d.id = o.disagreement_id
      WHERE d.room_id = $1 ORDER BY o.created_at, o.id`,
    [roomId],
  );
  const existing = await query<{ disagreement_id: string; participant_id: string }>(
    `SELECT v.disagreement_id, v.participant_id
       FROM votes v JOIN disagreements d ON d.id = v.disagreement_id WHERE d.room_id = $1`,
    [roomId],
  );
  const everyone = await query<{ id: string; name: string }>(`SELECT id, name FROM participants WHERE room_id = $1`, [roomId]);
  const nameOf = (id: string) => everyone.find((p) => p.id === id)?.name ?? "Someone";

  const targets = disagreements.filter((d) =>
    only ? d.id === only : sims.some((s) => !existing.some((v) => v.disagreement_id === d.id && v.participant_id === s.id)),
  );
  if (targets.length === 0) return;
  await assertAiBudget(roomId);

  const personas = sims.map((s, i) => ({ alias: `P${i + 1}`, id: s.id, name: s.name, roleLabel: s.role_label, ...s.persona }));

  // Keep each AI response small: ask for every simulated persona's vote on ONE
  // disagreement at a time, then persist that validated batch before continuing.
  for (const disagreement of targets) {
    const disagreementOptions = options
      .filter((o) => o.disagreement_id === disagreement.id)
      .map((o, j) => ({ alias: `D1.O${j + 1}`, id: o.id, label: o.label, decision: o.decision }));

    if (disagreementOptions.length < 2) {
      throw new Error(`Cannot generate simulated votes: disagreement ${disagreement.id} has fewer than two options.`);
    }

    const result = await callJson({
      prompt: votesPrompt({
        personas: personas.map((p) => ({
          alias: p.alias,
          name: p.name,
          roleLabel: p.roleLabel,
          priorities: p.priorities,
          flexibility: p.flexibility,
        })),
        disagreements: [{
          alias: "D1",
          topic: disagreement.topic,
          whyItMatters: disagreement.why_it_matters,
          positions: disagreement.positions.map((p) => ({ names: p.participantIds.map(nameOf), stance: p.stance })),
          options: disagreementOptions.map((o) => ({ alias: o.alias, label: o.label, decision: o.decision })),
        }],
      }),
      maxTokens: 1200,
      parse: (raw) =>
        parseVotes(raw, {
          participantAliases: personas.map((p) => p.alias),
          optionsByDisagreement: { D1: disagreementOptions.map((o) => o.alias) },
        }),
    }).catch(async (err) => {
      await recordRuns(roomId, "sim-votes", runsFromError(err));
      throw err;
    });
    await recordRuns(roomId, "sim-votes", result.runs);

    // Save this disagreement's complete, validated votes before requesting the next.
    await tx(async (db) => {
      for (const v of result.value) {
        const persona = personas.find((p) => p.alias === v.participantAlias)!;
        const option = disagreementOptions.find((o) => o.alias === v.optionAlias)!;
        await query(
          `INSERT INTO votes (disagreement_id, participant_id, option_id) VALUES ($1, $2, $3)
           ON CONFLICT (disagreement_id, participant_id) DO UPDATE SET option_id = EXCLUDED.option_id, voted_at = now()`,
          [disagreement.id, persona.id, option.id],
          db,
        );
      }
    });
  }
}

export async function simVotesRoute(req: Request, ctx: Ctx): Promise<Response> {
  const room = await getRoomRow(ctx.params[0]);
  const viewer = await requireViewer(req, room);
  if (!room.is_demo) throw new ApiError(400, "Only demo rooms have simulated teammates.", "not_demo");
  if (room.status !== "revealed") throw new ApiError(409, "Voting isn't open.", "wrong_state");
  await ensureSimVotes(room.id);
  return json(await stateFor(room.code, viewer.id));
}

// ------------------------------------------------------------------ resolving

export async function castVote(req: Request, ctx: Ctx): Promise<Response> {
  const room = await getRoomRow(ctx.params[0]);
  const viewer = await requireViewer(req, room);
  if (room.status !== "revealed") throw new ApiError(409, "Voting isn't open for this room.", "wrong_state");
  const disagreementId = assertUuid(ctx.params[1], "Disagreement");

  const body = await readJson(req);
  const optionId = assertUuid(typeof body.optionId === "string" ? body.optionId : "", "Option");

  const valid = await query(
    `SELECT o.id FROM resolution_options o JOIN disagreements d ON d.id = o.disagreement_id
      WHERE o.id = $1 AND d.id = $2 AND d.room_id = $3`,
    [optionId, disagreementId, room.id],
  );
  if (valid.length === 0) throw new ApiError(404, "Option not found.", "not_found");

  await query(
    `INSERT INTO votes (disagreement_id, participant_id, option_id) VALUES ($1, $2, $3)
     ON CONFLICT (disagreement_id, participant_id) DO UPDATE SET option_id = EXCLUDED.option_id, voted_at = now()`,
    [disagreementId, viewer.id, optionId],
  );

  // In the solo demo, the host is choosing the compromise the simulated team
  // can live with. Mirror that choice for the simulated teammates locally:
  // this adds no AI request or tokens and never affects real rooms/participants.
  if (room.is_demo && viewer.is_host) {
    await query(
      `INSERT INTO votes (disagreement_id, participant_id, option_id)
       SELECT $1, p.id, $2
         FROM participants p
        WHERE p.room_id = $3 AND p.is_simulated
       ON CONFLICT (disagreement_id, participant_id)
       DO UPDATE SET option_id = EXCLUDED.option_id, voted_at = now()`,
      [disagreementId, optionId, room.id],
    );
  }

  return json(await stateFor(room.code, viewer.id));
}

export async function addOption(req: Request, ctx: Ctx): Promise<Response> {
  const room = await getRoomRow(ctx.params[0]);
  const viewer = await requireViewer(req, room);
  if (room.status !== "revealed") throw new ApiError(409, "Proposals aren't open for this room.", "wrong_state");
  const disagreementId = assertUuid(ctx.params[1], "Disagreement");

  const body = await readJson(req);
  const decision = readString(body, "decision", {
    min: LIMITS.optionMin,
    max: LIMITS.optionMax,
    label: "your proposal",
  });

  const found = await query<{ n: number }>(
    `SELECT (SELECT count(*)::int FROM resolution_options WHERE disagreement_id = $1) AS n
      WHERE EXISTS (SELECT 1 FROM disagreements WHERE id = $1 AND room_id = $2)`,
    [disagreementId, room.id],
  );
  if (found.length === 0) throw new ApiError(404, "Disagreement not found.", "not_found");
  if (found[0].n >= LIMITS.optionsPerDisagreementMax) {
    throw new ApiError(409, "This disagreement already has the maximum number of options.", "too_many_options");
  }

  await tx(async (db) => {
    const option = await query<{ id: string }>(
      `INSERT INTO resolution_options (disagreement_id, label, decision, source, created_by, created_at)
       VALUES ($1, $2, $3, 'participant', $4, clock_timestamp()) RETURNING id`,
      [disagreementId, `${viewer.name}'s proposal`.slice(0, 60), decision, viewer.id],
      db,
    );
    await query(
      `INSERT INTO votes (disagreement_id, participant_id, option_id) VALUES ($1, $2, $3)
       ON CONFLICT (disagreement_id, participant_id) DO UPDATE SET option_id = EXCLUDED.option_id, voted_at = now()`,
      [disagreementId, viewer.id, option[0].id],
      db,
    );
  });

  if (room.is_demo) {
    try {
      await ensureSimVotes(room.id, disagreementId);
    } catch (err) {
      console.error("Simulated teammates could not respond to the new proposal:", err);
    }
  }
  return json(await stateFor(room.code, viewer.id));
}

// ------------------------------------------------------------------ finalize (AI brief)

export async function finalizeRoom(req: Request, ctx: Ctx): Promise<Response> {
  const room = await getRoomRow(ctx.params[0]);
  const viewer = await requireViewer(req, room);
  if (!viewer.is_host) throw new ApiError(403, "Only the person who created the room can create the brief.", "forbidden");
  if (room.status !== "revealed") throw new ApiError(409, "The brief can only be created after the reveal.", "wrong_state");

  const data = await loadRoomData(room, viewer.id);
  const state = buildRoomState(data, viewer.id);
  const reveal = state.reveal;
  if (!reveal) throw new ApiError(409, "Nothing to finalize yet.", "wrong_state");

  const open = reveal.disagreements.filter((d) => d.agreedOptionId === null);
  if (open.length > 0) {
    throw new ApiError(
      409,
      `${open.length} disagreement${open.length === 1 ? " isn't" : "s aren't"} settled yet. Everyone needs to pick the same option for each one.`,
      "unresolved",
      { open: open.length },
    );
  }
  await assertAiBudget(room.id);

  const claimed = await query(
    `UPDATE rooms SET status = 'finalizing', busy_since = now()
      WHERE id = $1
        AND (status = 'revealed'
             OR (status = 'finalizing' AND busy_since < now() - ($2::int * interval '1 second')))
      RETURNING id`,
    [room.id, LIMITS.busyTimeoutSeconds],
  );
  if (claimed.length === 0) throw new ApiError(409, "The brief is already being written.", "wrong_state");

  try {
    const decisions = reveal.disagreements.map((d, i) => ({
      alias: `D${i + 1}`,
      topic: d.topic,
      decision: d.options.find((o) => o.id === d.agreedOptionId)!.decision,
    }));
    const questionText = new Map(data.questions.map((q) => [q.id, q.text]));
    const people = data.participants.map((p) => ({
      name: p.name,
      roleLabel: p.roleLabel,
      qa: data.questions.map((q) => ({
        question: questionText.get(q.id) ?? "",
        answer: reveal.answers[p.id]?.[q.id] ?? "(no answer)",
      })),
    }));

    // Core feature #4: Netlify AI Gateway writes the agreed work brief.
    const result = await callJson({
      prompt: briefPrompt({
        request: room.request,
        title: room.title,
        analysisSummary: reveal.analysis.summary,
        alignments: reveal.analysis.alignments,
        decisions,
        people,
      }),
      maxTokens: 2500,
      parse: (raw) => parseBrief(raw, decisions.map((d) => d.alias)),
    }).catch(async (err) => {
      await recordRuns(room.id, "brief", runsFromError(err));
      throw err;
    });
    await recordRuns(room.id, "brief", result.runs);

    // The decisions in the brief come from the database, never from the model.
    const brief = assembleBrief(result.value, decisions);
    const markdown = briefToMarkdown(brief);
    await tx(async (db) => {
      await query(
        `INSERT INTO briefs (room_id, content, markdown) VALUES ($1, $2::jsonb, $3)
         ON CONFLICT (room_id) DO UPDATE SET content = EXCLUDED.content, markdown = EXCLUDED.markdown, created_at = now()`,
        [room.id, JSON.stringify(brief), markdown],
        db,
      );
      await query(`UPDATE rooms SET status = 'finalized', busy_since = NULL WHERE id = $1`, [room.id], db);
    });
  } catch (err) {
    await query(`UPDATE rooms SET status = 'revealed', busy_since = NULL WHERE id = $1 AND status = 'finalizing'`, [
      room.id,
    ]).catch((e) => console.error("Could not release room after failed brief:", e));
    throw err;
  }

  return json(await stateFor(room.code, viewer.id));
}
