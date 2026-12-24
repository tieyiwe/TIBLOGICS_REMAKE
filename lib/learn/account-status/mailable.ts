import prisma from "@/lib/prisma";
import { parentLockedIds } from "@/lib/learn/youth-account";
import { ensureAccountTables } from "./db";

/**
 * Which of these learners must not be written to: suspended, blocked or
 * deleted. The scheduled emails (reminders, cohorts, live sessions) ask here,
 * and so do the public pages (portfolio, shared games, leaderboard): what a
 * locked account published is not shown while it is locked. A child waiting
 * for the parent's OK, or turned off by the parent, counts too. Without ids:
 * every locked account.
 */
export async function lockedOutIds(ids?: string[]): Promise<Set<string>> {
  if (ids && !ids.length) return new Set();
  await ensureAccountTables();
  const rows = await prisma.learnerAccount.findMany({
    where: {
      ...(ids ? { studentId: { in: ids } } : {}),
      OR: [
        { status: { in: ["blocked", "deleted"] } },
        { status: "suspended", OR: [{ suspendedUntil: null }, { suspendedUntil: { gt: new Date() } }] },
      ],
    },
    select: { studentId: true },
  });
  return new Set([...rows.map((r) => r.studentId), ...(await parentLockedIds(ids))]);
}
