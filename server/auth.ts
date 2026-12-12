import { createHash, randomBytes } from "node:crypto";

// No accounts. Each person gets a random token when they create or join a room.
// The browser keeps the token; the database only keeps its SHA-256 hash.

export function newToken(): string {
  return randomBytes(24).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

// 32 characters with no look-alikes (no 0/O, 1/I). 256 divides evenly by 32, so no modulo bias.
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function newRoomCode(length = 6): string {
  const bytes = randomBytes(length);
  let code = "";
  for (const b of bytes) code += CODE_ALPHABET[b % CODE_ALPHABET.length];
  return code;
}

export function normalizeRoomCode(input: string): string | null {
  const code = input.trim().toUpperCase();
  return /^[A-Z0-9]{6}$/.test(code) ? code : null;
}

/** One-way hash of the visitor's IP, only used to rate-limit room creation. */
export function hashVisitor(ip: string): string {
  return createHash("sha256").update(`crossed-wires-visitor:${ip}`).digest("hex").slice(0, 32);
}
