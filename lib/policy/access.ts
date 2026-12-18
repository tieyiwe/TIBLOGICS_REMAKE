import prisma from "@/lib/prisma";
import { ensurePolicyTables } from "./db";
import { hashToken, looksLikeToken } from "./token";

/** The kit a private link opens, or null. */
export async function findPolicyByToken(token: unknown) {
  if (!looksLikeToken(token)) return null;
  await ensurePolicyTables();
  const row = await prisma.aiPolicy.findUnique({ where: { tokenHash: hashToken(token) } });
  // A refunded or disputed kit closes its private link (lib/payments/refunds.ts).
  return row && row.status !== "refunded" ? row : null;
}
