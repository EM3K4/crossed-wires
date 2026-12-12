import type {
  Brief,
  DisagreementView,
  ParticipantView,
  Position,
  QuestionView,
  ResolutionOptionView,
  RoomState,
  RoomStatus,
  Severity,
} from "../shared/types.ts";

// Builds exactly what ONE viewer is allowed to see. This is the single place where
// "blind until reveal" is enforced, so it is pure and covered by tests.

export interface RoomData {
  room: {
    id: string;
    code: string;
    title: string;
    request: string;
    status: RoomStatus;
    isDemo: boolean;
    createdAt: string;
    analysis: { summary: string; alignments: { topic: string; statement: string }[] } | null;
  };
  participants: {
    id: string;
    name: string;
    roleLabel: string | null;
    isHost: boolean;
    isSimulated: boolean;
    submitted: boolean;
  }[];
  questions: QuestionView[];
  /** The loader only fetches other people's answers after reveal, but this builder doesn't rely on that. */
  answers: { questionId: string; participantId: string; body: string }[];
  disagreements: {
    id: string;
    position: number;
    topic: string;
    whyItMatters: string;
    severity: Severity;
    questionIds: string[];
    positions: Position[];
  }[];
  options: {
    id: string;
    disagreementId: string;
    label: string;
    decision: string;
    source: "ai" | "participant";
    createdBy: string | null;
  }[];
  votes: { disagreementId: string; participantId: string; optionId: string }[];
  brief: { content: Brief; markdown: string } | null;
}

const REVEALED: RoomStatus[] = ["revealed", "finalizing", "finalized"];

export function buildRoomState(data: RoomData, viewerId: string | null): RoomState {
  const viewer = data.participants.find((p) => p.id === viewerId) ?? null;
  const isRevealed = REVEALED.includes(data.room.status);

  const participants: ParticipantView[] = data.participants.map((p) => ({
    id: p.id,
    name: p.name,
    roleLabel: p.roleLabel,
    isHost: p.isHost,
    isSimulated: p.isSimulated,
    submitted: p.submitted,
    isYou: p.id === viewer?.id,
  }));

  const myAnswers: Record<string, string> = {};
  if (viewer) {
    for (const a of data.answers) {
      if (a.participantId === viewer.id) myAnswers[a.questionId] = a.body;
    }
  }

  let reveal: RoomState["reveal"] = null;
  if (viewer && isRevealed && data.room.analysis) {
    const answers: Record<string, Record<string, string>> = {};
    for (const a of data.answers) {
      (answers[a.participantId] ??= {})[a.questionId] = a.body;
    }

    const disagreements: DisagreementView[] = [...data.disagreements]
      .sort((a, b) => a.position - b.position)
      .map((d) => {
        const options: ResolutionOptionView[] = data.options
          .filter((o) => o.disagreementId === d.id)
          .map((o) => ({ id: o.id, label: o.label, decision: o.decision, source: o.source, createdBy: o.createdBy }));
        const votes: Record<string, string> = {};
        for (const v of data.votes) {
          if (v.disagreementId === d.id) votes[v.participantId] = v.optionId;
        }
        return {
          id: d.id,
          topic: d.topic,
          whyItMatters: d.whyItMatters,
          severity: d.severity,
          questionIds: d.questionIds,
          positions: d.positions,
          options,
          votes,
          agreedOptionId: agreedOption(
            data.participants.map((p) => p.id),
            votes,
          ),
        };
      });

    reveal = { answers, analysis: data.room.analysis, disagreements };
  }

  return {
    room: {
      code: data.room.code,
      title: data.room.title,
      request: data.room.request,
      status: data.room.status,
      isDemo: data.room.isDemo,
      createdAt: data.room.createdAt,
    },
    viewer: viewer
      ? { participantId: viewer.id, name: viewer.name, isHost: viewer.isHost, submitted: viewer.submitted }
      : null,
    participants,
    questions: viewer ? data.questions : [],
    myAnswers,
    reveal,
    brief: viewer && data.room.status === "finalized" ? data.brief : null,
  };
}

/** A disagreement is agreed only when EVERY participant has voted for the same option. */
export function agreedOption(participantIds: string[], votes: Record<string, string>): string | null {
  if (participantIds.length === 0) return null;
  let chosen: string | null = null;
  for (const id of participantIds) {
    const vote = votes[id];
    if (!vote) return null;
    if (chosen === null) chosen = vote;
    else if (chosen !== vote) return null;
  }
  return chosen;
}
