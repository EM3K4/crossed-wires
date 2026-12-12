import type { Credentials } from "../../shared/types.ts";

// Each browser remembers who you are in each room. There are no accounts.
// (Private/incognito windows are separate people, which is handy for testing as a second teammate.)

const keyFor = (code: string) => `crossed-wires:v1:${code.toUpperCase()}`;

export function loadCredentials(code: string): Credentials | null {
  try {
    const raw = window.localStorage.getItem(keyFor(code));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Credentials>;
    if (typeof parsed.token === "string" && typeof parsed.participantId === "string") {
      return { code: code.toUpperCase(), participantId: parsed.participantId, token: parsed.token };
    }
  } catch {
    // Storage can be blocked or corrupted. Treat as "not joined".
  }
  return null;
}

export function saveCredentials(creds: Credentials): void {
  try {
    window.localStorage.setItem(keyFor(creds.code), JSON.stringify(creds));
  } catch {
    // If storage is blocked the user can still use this tab until it reloads.
  }
}

export function clearCredentials(code: string): void {
  try {
    window.localStorage.removeItem(keyFor(code));
  } catch {
    // ignore
  }
}
