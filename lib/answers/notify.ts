import prisma from "@/lib/prisma";
import { ensureAnswersTables } from "./db";
import { hashToken, resultLink } from "./token";
import { sendAnswersReadyEmail } from "./email";

/**
 * Emails a finished full report's private link, once. Only the token's hash is
 * stored, so this runs where the token is at hand: the run started from the
 * webhook or the results page, or the results page itself. The send is
 * claimed in one conditional update, so two callers send one email.
 */
export async function emailIfReady(id: string, token: string): Promise<void> {
  await ensureAnswersTables();
  const row = await prisma.answerCheck.findUnique({ where: { id }, select: { tokenHash: true, kind: true, status: true, email: true, emailedAt: true, business: true, locale: true } });
  if (!row || row.kind !== "full" || row.status !== "done" || !row.email || row.emailedAt) return;
  if (hashToken(token) !== row.tokenHash) return;
  const claimed = await prisma.answerCheck.updateMany({ where: { id, emailedAt: null }, data: { emailedAt: new Date() } });
  if (claimed.count !== 1) return;
  try {
    await sendAnswersReadyEmail({ email: row.email, business: row.business, link: resultLink(token), locale: row.locale === "fr" ? "fr" : "en" });
  } catch (err) {
    console.error("[answers] ready email failed", id, err instanceof Error ? err.message : err);
    // Let a later visit to the results page try again.
    await prisma.answerCheck.update({ where: { id }, data: { emailedAt: null } }).catch(() => {});
  }
}
