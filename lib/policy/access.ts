import prisma from "@/lib/prisma";
import { ensurePolicyTables } from "./db";
import { hashToken, looksLikeToken } from "./token";

/** The kit a private link opens, or null. */
export async function findPolicyByToken(token: unknown) {
  if (!looksLikeToken(token)) return null;
  await ensurePolicyTables();
  return prisma.aiPolicy.findUnique({ where: { tokenHash: hashToken(token) } });
}
