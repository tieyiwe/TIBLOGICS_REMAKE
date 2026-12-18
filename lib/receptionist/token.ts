import { createHash, randomBytes } from "crypto";

// The owner's private manage link carries a random token: 32 bytes in
// base64url (43 characters). Only its sha256 is stored (`manageHash`), so a
// leaked table opens nothing, and the link cannot be sent again later: it is
// shown once on the page and emailed once when the build finishes. Staff can
// issue a new one from the admin (the old one stops working).
//
// The public id is a separate random value that only allows chatting.

/**
 * A token that analytics always treats as a secret. lib/analytics/paths.ts
 * replaces random-looking path segments with ":id", except segments holding a
 * "-word-" run, which it reads as a slug; such tokens are drawn again.
 */
export function newManageToken(): string {
  for (;;) {
    const t = randomBytes(32).toString("base64url");
    if (!/-[a-z]+-/.test(t)) return t;
  }
}

export const hashManageToken = (t: string) => createHash("sha256").update(t).digest("hex");

export const looksLikeManageToken = (t: unknown): t is string => typeof t === "string" && /^[A-Za-z0-9_-]{43}$/.test(t);

export const newPublicId = () => randomBytes(16).toString("base64url");

export const PUBLIC_ID_RE = /^[A-Za-z0-9_-]{22}$/;
export const looksLikePublicId = (v: unknown): v is string => typeof v === "string" && PUBLIC_ID_RE.test(v);

/** Visitor address, hashed with the server secret (never stored in clear). */
export const hashIp = (ip: string) =>
  createHash("sha256").update(`${process.env.NEXTAUTH_SECRET ?? ""}:receptionist:${ip}`).digest("hex").slice(0, 32);
