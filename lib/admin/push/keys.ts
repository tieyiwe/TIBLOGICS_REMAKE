import webpush from "web-push";
import prisma from "@/lib/prisma";
import { ensurePushTables } from "./db";

// The VAPID key pair push services use to check that alerts come from us.
// VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY (Secrets) win when both are set;
// otherwise a pair is made once and kept in "AdminPushKey", so alerts work
// with nothing to configure. Changing the pair makes every device subscribe
// again (the app does that by itself on its next open).

export interface VapidKeys {
  publicKey: string;
  privateKey: string;
}

let cached: Promise<VapidKeys> | null = null;

async function load(): Promise<VapidKeys> {
  const envPub = process.env.VAPID_PUBLIC_KEY?.trim();
  const envPriv = process.env.VAPID_PRIVATE_KEY?.trim();
  if (envPub && envPriv) return { publicKey: envPub, privateKey: envPriv };
  await ensurePushTables();
  const row = await prisma.adminPushKey.findUnique({ where: { id: "vapid" } });
  if (row) return { publicKey: row.publicKey, privateKey: row.privateKey };
  const k = webpush.generateVAPIDKeys();
  // Two servers starting at once: the first insert wins, both read it back.
  await prisma.adminPushKey.upsert({ where: { id: "vapid" }, create: { id: "vapid", publicKey: k.publicKey, privateKey: k.privateKey }, update: {} });
  const saved = await prisma.adminPushKey.findUnique({ where: { id: "vapid" } });
  return { publicKey: saved!.publicKey, privateKey: saved!.privateKey };
}

export function vapidKeys(): Promise<VapidKeys> {
  cached ??= load().catch((err) => {
    cached = null;
    throw err;
  });
  return cached;
}

/** Contact the push services may use about our traffic (never shown to users). */
export function vapidSubject(): string {
  const mail = process.env.VAPID_SUBJECT?.trim() || process.env.ADMIN_NOTIFY_EMAIL?.trim() || "info@tiblogics.com";
  return mail.startsWith("mailto:") || mail.startsWith("https://") ? mail : `mailto:${mail}`;
}
