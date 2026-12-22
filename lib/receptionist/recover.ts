import { createHmac, timingSafeEqual } from "crypto";
import prisma from "@/lib/prisma";
import { ensureReceptionistTables } from "./db";
import { appBase, RECEPTIONIST_PATH } from "./config";
import { hashManageToken, newManageToken } from "./token";

// Getting back to a receptionist without its private link. Only the link's
// hash is stored, so it cannot be sent again; instead the owner's address
// gets a one-hour key, and using it issues a new private link (the old one
// stops working). The key signs the current link's hash, so it works once:
// after a new link is issued, earlier keys no longer match.

const TTL_S = 3600;

function sign(botId: string, exp: number, manageHash: string): string {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error("NEXTAUTH_SECRET is not set");
  return createHmac("sha256", secret).update(`receptionist-open:${botId}:${exp}:${manageHash}`).digest("base64url");
}

/** The assistants kept under this address, newest first, each with its key link. */
export async function openLinksFor(email: string): Promise<Array<{ name: string; domain: string; live: boolean; link: string; locale: string }>> {
  await ensureReceptionistTables();
  const bots = await prisma.receptionistBot.findMany({
    where: { ownerEmail: email, status: { not: "failed" } },
    orderBy: [{ plan: "desc" }, { createdAt: "desc" }],
    take: 8,
    select: { id: true, manageHash: true, businessName: true, domain: true, plan: true, locale: true },
  });
  const exp = Math.floor(Date.now() / 1000) + TTL_S;
  return bots.map((b) => ({
    name: b.businessName ?? b.domain, domain: b.domain, live: b.plan === "live", locale: b.locale,
    // After "#": never sent to a server, a log or another site.
    link: `${appBase()}${RECEPTIONIST_PATH}/open#k=${b.id}.${exp}.${sign(b.id, exp, b.manageHash)}`,
  }));
}

/** Uses a key: a new private link's path, or null when it is wrong, used or too old. */
export async function redeemKey(key: unknown): Promise<{ path: string; publicId: string } | null> {
  const m = typeof key === "string" ? /^([A-Za-z0-9-]{10,64})\.(\d{10})\.([A-Za-z0-9_-]{43})$/.exec(key) : null;
  if (!m || Number(m[2]) * 1000 < Date.now() || Number(m[2]) * 1000 > Date.now() + TTL_S * 1000 + 60_000) return null;
  await ensureReceptionistTables();
  const bot = await prisma.receptionistBot.findUnique({ where: { id: m[1] }, select: { id: true, publicId: true, manageHash: true } });
  if (!bot) return null;
  const a = Buffer.from(m[3]);
  const b = Buffer.from(sign(bot.id, Number(m[2]), bot.manageHash));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const token = newManageToken();
  // Conditional on the old hash: two clicks cannot both succeed.
  const done = await prisma.receptionistBot.updateMany({ where: { id: bot.id, manageHash: bot.manageHash }, data: { manageHash: hashManageToken(token) } });
  return done.count === 1 ? { path: `${RECEPTIONIST_PATH}/m/${token}`, publicId: bot.publicId } : null;
}
