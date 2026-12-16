import { createHash, randomBytes } from "crypto";

// The kit's private link: 32 random bytes (base64url, 43 characters). Only
// its sha256 is stored, so a database leak does not open anyone's kit. The
// link is the credential; it lives in the visitor's browser, in the Stripe
// Checkout session's return URL (so the "ready" email can carry it) and in
// that email.

export const newToken = () => randomBytes(32).toString("base64url");
export const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");
export const looksLikeToken = (t: unknown): t is string => typeof t === "string" && /^[A-Za-z0-9_-]{43}$/.test(t);

/** The token in a kit URL (a Checkout success or cancel URL), or null. */
export function tokenFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const m = /\/tools\/ai-policy\/k\/([A-Za-z0-9_-]{43})(?:[/?#]|$)/.exec(url);
  return m ? m[1] : null;
}
