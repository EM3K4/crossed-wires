// Shapes sent between the browser and the Netlify Function.

export type RoomStatus = "collecting" | "analyzing" | "revealed" | "finalizing" | "finalized";
export type Severity = "high" | "medium" | "low";

export interface QuestionView {
  id: string;
  position: number;
  text: string;
  hint: string | null;
}

export interface ParticipantView {
  id: string;
  name: string;
  roleLabel: string | null;
  isHost: boolean;
  isSimulated: boolean;
  submitted: boolean;
  isYou: boolean;
}

export interface Position {
  participantIds: string[];
  stance: string;
}

export interface ResolutionOptionView {
  id: string;
  label: string;
  decision: string;
  source: "ai" | "participant";
  createdBy: string | null;
}

export interface DisagreementView {
  id: string;
  topic: string;
  whyItMatters: string;
  severity: Severity;
  questionIds: string[];
  positions: Position[];
  options: ResolutionOptionView[];
  /** participantId -> optionId */
  votes: Record<string, string>;
  /** Set only when every participant has voted for the same option. */
  agreedOptionId: string | null;
}

export interface Alignment {
  topic: string;
  statement: string;
}

export interface AnalysisView {
  summary: string;
  alignments: Alignment[];
}

export interface BriefDecision {
  topic: string;
  decision: string;
  rationale: string;
}

export interface BriefRisk {
  risk: string;
  mitigation: string;
}

export interface Brief {
  title: string;
  summary: string;
  objectives: string[];
  inScope: string[];
  outOfScope: string[];
  decisions: BriefDecision[];
  risks: BriefRisk[];
  nextSteps: string[];
}

export interface RevealView {
  /** participantId -> questionId -> answer text. Only present after reveal. */
  answers: Record<string, Record<string, string>>;
  analysis: AnalysisView;
  disagreements: DisagreementView[];
}

export interface RoomState {
  room: {
    code: string;
    title: string;
    request: string;
    status: RoomStatus;
    isDemo: boolean;
    createdAt: string;
  };
  viewer: {
    participantId: string;
    name: string;
    isHost: boolean;
    submitted: boolean;
  } | null;
  participants: ParticipantView[];
  /** Empty unless the viewer has joined the room. */
  questions: QuestionView[];
  /** Only the viewer's own answers. */
  myAnswers: Record<string, string>;
  /** Null until the room has been revealed. */
  reveal: RevealView | null;
  /** Null until the brief has been generated. */
  brief: { content: Brief; markdown: string } | null;
}

export interface Credentials {
  code: string;
  participantId: string;
  token: string;
}

export interface JoinResponse {
  credentials: Credentials;
  state: RoomState;
}

export interface ApiErrorBody {
  error: string;
  code: string;
  details?: unknown;
}
