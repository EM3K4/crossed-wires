import type { RoomState } from "../../../shared/types.ts";

/** Every action resolves to true on success. Failures are shown once, at the top of the room. */
export interface RoomActions {
  /** Silent background save of draft answers. Throws on failure. */
  saveDraft(answers: Record<string, string>): Promise<void>;
  submit(answers: Record<string, string>): Promise<boolean>;
  reveal(excludePending: boolean): Promise<boolean>;
  vote(disagreementId: string, optionId: string): Promise<boolean>;
  propose(disagreementId: string, decision: string): Promise<boolean>;
  simVotes(): Promise<boolean>;
  finalize(): Promise<boolean>;
}

export interface PanelProps {
  state: RoomState;
  actions: RoomActions;
  /** The key of the action currently running, or null. */
  busy: string | null;
}
