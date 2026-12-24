import { createHmac, randomBytes } from "crypto";
import prisma from "@/lib/prisma";
import { secretEquals } from "@/lib/require-admin";
import { LEARN_SITE } from "@/lib/learn/emails";
import { sponsorKey } from "./sponsor-reports";

// The sponsor dashboard (/sponsor/<token>): a private, read-only page where a
// sponsor follows the scholars they fund (first name and initial, progress,
// certificates). No account: the link is the key. It is signed with the
// server secret and a per-sponsor value kept in AdminSettings, so staff can
// reset it (the old link stops working at once).

const KEY = (k: string) => `sponsor_dashboard:${k}`;

function secret(): string {
  const s = process.env.NEXTAUTH_SECRET;
  if (!s) throw new Error("NEXTAUTH_SECRET is not set");
  return s;
}

const sign = (key: string, nonce: string) => createHmac("sha256", secret()).update(`sponsor-dashboard:${key}:${nonce}`).digest("base64url").slice(0, 32);

async function nonceFor(key: string, create: boolean): Promise<string | null> {
  const row = await prisma.adminSettings.findUnique({ where: { key: KEY(key) } }).catch(() => null);
  if (row?.value) return row.value;
  if (!create) return null;
  const value = randomBytes(12).toString("base64url");
  await prisma.adminSettings.upsert({ where: { key: KEY(key) }, create: { key: KEY(key), value }, update: {} });
  return (await prisma.adminSettings.findUnique({ where: { key: KEY(key) } }))?.value ?? value;
}

/** The sponsor's dashboard link (made on first use). */
export async function sponsorDashboardUrl(sponsor: string): Promise<string> {
  const key = sponsorKey(sponsor);
  const nonce = (await nonceFor(key, true))!;
  return `${LEARN_SITE}/sponsor/${Buffer.from(key, "utf8").toString("base64url")}.${sign(key, nonce)}`;
}

/** A new link: the old one stops working. */
export async function resetSponsorDashboard(sponsor: string): Promise<string> {
  const key = sponsorKey(sponsor);
  const value = randomBytes(12).toString("base64url");
  await prisma.adminSettings.upsert({ where: { key: KEY(key) }, create: { key: KEY(key), value }, update: { value } });
  return sponsorDashboardUrl(sponsor);
}

/** The sponsor key a token opens, or null. Never throws. */
export async function sponsorFromToken(token: string): Promise<string | null> {
  try {
    const m = /^([A-Za-z0-9_-]{1,400})\.([A-Za-z0-9_-]{32})$/.exec(token);
    if (!m) return null;
    const key = Buffer.from(m[1], "base64url").toString("utf8");
    if (!key || key !== sponsorKey(key)) return null;
    const nonce = await nonceFor(key, false);
    if (!nonce) return null;
    return secretEquals(m[2], sign(key, nonce)) ? key : null;
  } catch {
    return null;
  }
}
