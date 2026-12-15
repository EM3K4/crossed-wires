import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { RoomState } from "../../../shared/types.ts";
import { api, errorMessage } from "../../lib/api.ts";
import { useRoom } from "../../lib/useRoom.ts";
import { cardClass, ErrorNote, Link, Spinner } from "../ui.tsx";
import AnalyzingPanel from "./AnalyzingPanel.tsx";
import AnswerForm from "./AnswerForm.tsx";
import BriefView from "./BriefView.tsx";
import JoinPanel from "./JoinPanel.tsx";
import ResolvePanel from "./ResolvePanel.tsx";
import RoomHeader from "./RoomHeader.tsx";
import type { RoomActions } from "./types.ts";
import WaitingPanel from "./WaitingPanel.tsx";

export default function RoomPage({ code }: { code: string }) {
  const { state, fatal, creds, refresh, apply, adopt } = useRoom(code);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Errors from actions stay visible for a while, then fade away.
  useEffect(() => {
    if (!error) return;
    const id = window.setTimeout(() => setError(null), 12000);
    return () => window.clearTimeout(id);
  }, [error]);

  const actions = useMemo<RoomActions>(() => {
    const token = creds?.token ?? "";
    const run = async (key: string, fn: () => Promise<RoomState>) => {
      setBusy(key);
      setError(null);
      try {
        apply(await fn());
        return true;
      } catch (err) {
        setError(errorMessage(err));
        void refresh();
        return false;
      } finally {
        setBusy(null);
      }
    };
    return {
      saveDraft: async (answers) => {
        await api.saveAnswers(code, token, answers, false);
      },
      submit: (answers) => run("submit", () => api.saveAnswers(code, token, answers, true)),
      reveal: (excludePending) => run("reveal", () => api.reveal(code, token, excludePending)),
      vote: (did, oid) => run(`vote:${did}`, () => api.vote(code, token, did, oid)),
      propose: (did, decision) => run(`propose:${did}`, () => api.propose(code, token, did, decision)),
      simVotes: () => run("simvotes", () => api.simVotes(code, token)),
      finalize: () => run("finalize", () => api.finalize(code, token)),
    };
  }, [code, creds, apply, refresh]);

  if (fatal) {
    return (
      <div className={`${cardClass} my-12 flex max-w-xl flex-col gap-3`}>
        <h1 className="font-display text-3xl font-semibold">We couldn't open this room</h1>
        <p className="text-ink-soft">{fatal.message}</p>
        <Link to="/" className="font-semibold underline underline-offset-4">
          Back to the start
        </Link>
      </div>
    );
  }

  if (!state) {
    return (
      <div className="flex items-center justify-center gap-3 py-24 text-ink-soft" role="status">
        <Spinner /> Opening room…
      </div>
    );
  }

  const status = state.room.status;
  // Only one action runs at a time, so any non-null busy key disables vote buttons.
  const panelProps = { state, actions, busy };

  let body: ReactNode;
  if (!state.viewer) {
    body = <JoinPanel state={state} onJoined={adopt} />;
  } else if (status === "collecting") {
    body = state.viewer.submitted ? <WaitingPanel {...panelProps} /> : <AnswerForm {...panelProps} />;
  } else if (status === "analyzing") {
    body = <AnalyzingPanel isDemo={state.room.isDemo} />;
  } else if (status === "finalized" && state.brief) {
    body = (
      <>
        <BriefView state={state} />
        <details className={cardClass}>
          <summary className="cursor-pointer font-display text-xl font-semibold">See how the team got here</summary>
          <div className="mt-6">
            <ResolvePanel {...panelProps} />
          </div>
        </details>
        <Link
          to="/"
          className="self-start rounded-xl border border-ink px-5 py-3 font-semibold transition-colors hover:bg-ink hover:text-white"
        >
          Start another room
        </Link>
      </>
    );
  } else {
    body = <ResolvePanel {...panelProps} />;
  }

  return (
    <div className="fade-up flex flex-col gap-8 py-8 sm:py-12">
      <RoomHeader state={state} />
      <ErrorNote message={error} />
      {body}
    </div>
  );
}
