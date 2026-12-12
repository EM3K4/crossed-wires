import { useCallback, useEffect, useRef, useState } from "react";
import type { Credentials, RoomState } from "../../shared/types.ts";
import { api, ApiRequestError } from "./api.ts";
import { clearCredentials, loadCredentials, saveCredentials } from "./session.ts";

const POLL_MS = 4000;

/** Loads a room, keeps it fresh by polling, and remembers who you are in it. */
export function useRoom(code: string) {
  const [state, setState] = useState<RoomState | null>(null);
  const [fatal, setFatal] = useState<ApiRequestError | null>(null);
  const [creds, setCreds] = useState<Credentials | null>(() => loadCredentials(code));

  const credsRef = useRef(creds);
  credsRef.current = creds;
  const stateRef = useRef(state);
  stateRef.current = state;
  const inflight = useRef(false);
  // Every time we apply a fresher state from an action, older in-flight polls are discarded.
  const epoch = useRef(0);

  const refresh = useCallback(async () => {
    if (inflight.current) return;
    inflight.current = true;
    const startedAt = epoch.current;
    try {
      const next = await api.getRoom(code, credsRef.current?.token ?? null);
      if (startedAt !== epoch.current) return;
      if (credsRef.current && !next.viewer) {
        // The server doesn't recognise our token (room reset or token cleared).
        clearCredentials(code);
        setCreds(null);
      }
      setState(next);
      setFatal(null);
    } catch (err) {
      if (err instanceof ApiRequestError && (err.status === 404 || !stateRef.current)) setFatal(err);
      // Otherwise: a blip while polling. Keep showing the last known state.
    } finally {
      inflight.current = false;
    }
  }, [code]);

  useEffect(() => {
    setState(null);
    setFatal(null);
    setCreds(loadCredentials(code));
    void refresh();
  }, [code, refresh]);

  useEffect(() => {
    const tick = () => {
      if (document.hidden) return;
      if (stateRef.current?.room.status === "finalized") return;
      void refresh();
    };
    const id = window.setInterval(tick, POLL_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [refresh]);

  const apply = useCallback((next: RoomState) => {
    epoch.current += 1;
    setState(next);
  }, []);

  const adopt = useCallback((next: Credentials, nextState: RoomState) => {
    saveCredentials(next);
    credsRef.current = next;
    setCreds(next);
    apply(nextState);
  }, [apply]);

  return { state, fatal, creds, refresh, apply, adopt };
}
