import { createHmac, timingSafeEqual } from "crypto";

// The newsletter's unsubscribe link: /unsubscribe?t=<signed token> (a page
// with one button, app/(public)/unsubscribe). The token names the address
// and is signed, so nobody can unsubscribe someone else. Links sent before
// (?email=) still open the page; their result never says whether the
// address was on the list.

function secret(): string {
  const s = process.env.OUTREACH_SECRET || process.env.NEXTAUTH_SECRET;
  if (!s) throw new Error("NEXTAUTH_SECRET is required for unsubscribe links");
  return s;
}
const norm = (e: string) => e.trim().toLowerCase();
const sign = (email: string, purpose = "newsletter-unsub") => createHmac("sha256", secret()).update(`${purpose}:${email}`).digest("base64url").slice(0, 32);

export function newsletterUnsubscribeToken(email: string): string {
  const e = norm(email);
  return `${Buffer.from(e).toString("base64url")}.${sign(e)}`;
}

/** The address a token was made for, or null if it is forged or malformed. */
export function verifyNewsletterToken(token: unknown, purpose = "newsletter-unsub"): string | null {
  if (typeof token !== "string" || token.length > 700) return null;
  const [p, sig] = token.split(".");
  if (!p || !sig) return null;
  let email: string;
  try {
    email = Buffer.from(p, "base64url").toString("utf8");
  } catch {
    return null;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email !== norm(email)) return null;
  const want = Buffer.from(sign(email, purpose));
  const got = Buffer.from(sig);
  return want.length === got.length && timingSafeEqual(want, got) ? email : null;
}

export function unsubscribeUrl(email: string): string {
  const base = (process.env.NEXT_PUBLIC_APP_URL ?? "https://tiblogics.com").replace(/\/$/, "");
  return `${base}/unsubscribe?t=${newsletterUnsubscribeToken(email)}`;
}

/** "Subscribe me again" (an address that unsubscribed): a signed link, so only its owner can. */
export function resubscribeUrl(email: string): string {
  const e = norm(email);
  const base = (process.env.NEXT_PUBLIC_APP_URL ?? "https://tiblogics.com").replace(/\/$/, "");
  return `${base}/api/newsletter/resubscribe?t=${Buffer.from(e).toString("base64url")}.${sign(e, "newsletter-resub")}`;
}
