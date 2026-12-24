import prisma from "@/lib/prisma";
import { ensureReceptionistTables } from "./db";
import { hashManageToken, looksLikeManageToken, looksLikePublicId } from "./token";
import { settleStaleBuild } from "./build";

// The two ways in. The manage token proves ownership (everything); the public
// id, which is in the embed code, only allows chatting and leaving details.

export async function findBotByToken(token: unknown) {
  if (!looksLikeManageToken(token)) return null;
  await ensureReceptionistTables();
  const bot = await prisma.receptionistBot.findUnique({ where: { manageHash: hashManageToken(token) } });
  return bot ? settleStaleBuild(bot) : null;
}

export async function findBotByPublicId(publicId: unknown) {
  if (!looksLikePublicId(publicId)) return null;
  await ensureReceptionistTables();
  const bot = await prisma.receptionistBot.findUnique({ where: { publicId } });
  return bot ? settleStaleBuild(bot) : null;
}

export type Bot = NonNullable<Awaited<ReturnType<typeof findBotByToken>>>;
