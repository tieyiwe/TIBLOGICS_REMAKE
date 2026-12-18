import prisma from "@/lib/prisma";

// The owner's session version. Changing or recovering the owner password
// moves it on, which ends every owner session signed in before (lib/auth.ts
// compares it on each request, cached a few seconds), so a stolen owner
// cookie stops working once the password is changed.
const KEY = "owner_session_version";
let cache: { at: number; v: number } | null = null;

export async function ownerSessionVersion(): Promise<number> {
  if (cache && Date.now() - cache.at < 5_000) return cache.v;
  const row = await prisma.adminSettings.findUnique({ where: { key: KEY } }).catch(() => null);
  const v = Number(row?.value ?? 0) || 0;
  cache = { at: Date.now(), v };
  return v;
}

export async function bumpOwnerSessionVersion(): Promise<void> {
  const v = (await ownerSessionVersion()) + 1;
  await prisma.adminSettings.upsert({ where: { key: KEY }, update: { value: String(v) }, create: { key: KEY, value: String(v) } });
  cache = null;
}
