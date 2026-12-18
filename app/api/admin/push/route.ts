import { NextResponse } from "next/server";
import { randomBytes } from "crypto";
import prisma from "@/lib/prisma";
import { requireAdmin } from "@/lib/require-admin";
import { currentStaff, writeGuard } from "@/lib/admin/command-center/guard";
import { decide } from "@/lib/admin/access-map";
import { ensurePushTables } from "@/lib/admin/push/db";
import { vapidKeys } from "@/lib/admin/push/keys";
import { ALERT_KINDS, ALERT_KIND_KEYS, DEFAULT_MUTED } from "@/lib/admin/push/kinds";

// The signed-in staff member's alert devices (the admin app, lib/admin/push).
// GET: the public key, the alert kinds this person may receive, and whether
// the device given by ?endpoint= is on. POST: turn a device on. PATCH: its
// muted kinds. DELETE: turn it off. Each person only ever touches their own.

export const dynamic = "force-dynamic";

// The server sends to these push services only: a staff member cannot make
// it call any other address. PUSH_EXTRA_HOSTS is for local testing.
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^updates\.push\.services\.mozilla\.com$/, /(^|\.)push\.apple\.com$/, /(^|\.)notify\.windows\.com$/];
function allowedEndpoint(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length > 1000) return null;
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  const extra = (process.env.PUSH_EXTRA_HOSTS ?? "").split(",").map((h) => h.trim()).filter(Boolean);
  if (extra.includes(u.host)) return u.toString();
  if (u.protocol !== "https:" || u.port || u.username || u.password) return null;
  return PUSH_HOSTS.some((re) => re.test(u.hostname)) ? u.toString() : null;
}
const b64url = (v: unknown, max: number) => (typeof v === "string" && v.length > 0 && v.length <= max && /^[A-Za-z0-9_-]+=*$/.test(v) ? v : null);

async function staffOr401() {
  const err = await requireAdmin();
  if (err) return { err };
  const staff = await currentStaff();
  if (!staff) return { err: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  return { staff };
}

export async function GET(req: Request) {
  const { err, staff } = await staffOr401();
  if (err) return err;
  await ensurePushTables();
  const viewer = { isOwner: staff!.isOwner, isAdmin: staff!.isAdmin, permissions: staff!.permissions };
  const kinds = ALERT_KINDS.filter((k) => decide(viewer, "page", k.gate, "GET").ok).map(({ key, label, desc, on }) => ({ key, label, desc, on }));
  const endpoint = allowedEndpoint(new URL(req.url).searchParams.get("endpoint"));
  const device = endpoint
    ? await prisma.adminPushDevice.findFirst({ where: { endpoint, staffId: staff!.id }, select: { muted: true, label: true } })
    : null;
  const devices = await prisma.adminPushDevice.count({ where: { staffId: staff!.id } });
  return NextResponse.json({ publicKey: (await vapidKeys()).publicKey, kinds, device, devices });
}

export async function POST(req: Request) {
  const { err, staff } = await staffOr401();
  if (err) return err;
  const blocked = await writeGuard(req, staff!, "push", { max: 20 });
  if (blocked) return blocked;
  const body = (await req.json().catch(() => null)) as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown }; label?: unknown } | null;
  const endpoint = allowedEndpoint(body?.endpoint);
  const p256dh = b64url(body?.keys?.p256dh, 200);
  const auth = b64url(body?.keys?.auth, 100);
  if (!endpoint || !p256dh || !auth) return NextResponse.json({ error: "This browser's alert address was not accepted." }, { status: 400 });
  const label = typeof body?.label === "string" ? body.label.replace(/[^\w\s·.,()/-]/g, "").slice(0, 60) : null;
  await ensurePushTables();
  // A browser has one address; if another person signed in on it before,
  // the device now belongs to whoever turned alerts on last.
  await prisma.adminPushDevice.upsert({
    where: { endpoint },
    create: { id: randomBytes(12).toString("hex"), staffId: staff!.id, endpoint, p256dh, auth, label, muted: DEFAULT_MUTED },
    update: { staffId: staff!.id, p256dh, auth, label, failCount: 0 },
  });
  // At most 10 devices per person: the oldest goes.
  const mine = await prisma.adminPushDevice.findMany({ where: { staffId: staff!.id }, orderBy: { createdAt: "desc" }, select: { id: true } });
  if (mine.length > 10) await prisma.adminPushDevice.deleteMany({ where: { id: { in: mine.slice(10).map((m) => m.id) } } });
  return NextResponse.json({ ok: true });
}

export async function PATCH(req: Request) {
  const { err, staff } = await staffOr401();
  if (err) return err;
  const blocked = await writeGuard(req, staff!, "push", { max: 60 });
  if (blocked) return blocked;
  const body = (await req.json().catch(() => null)) as { endpoint?: unknown; muted?: unknown } | null;
  const endpoint = allowedEndpoint(body?.endpoint);
  if (!endpoint || !Array.isArray(body?.muted)) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const muted = [...new Set((body!.muted as unknown[]).filter((k): k is string => typeof k === "string" && ALERT_KIND_KEYS.has(k)))];
  await ensurePushTables();
  const n = await prisma.adminPushDevice.updateMany({ where: { endpoint, staffId: staff!.id }, data: { muted } });
  if (n.count === 0) return NextResponse.json({ error: "Alerts are not on for this device." }, { status: 404 });
  return NextResponse.json({ ok: true, muted });
}

export async function DELETE(req: Request) {
  const { err, staff } = await staffOr401();
  if (err) return err;
  const blocked = await writeGuard(req, staff!, "push", { max: 20 });
  if (blocked) return blocked;
  const body = (await req.json().catch(() => null)) as { endpoint?: unknown } | null;
  const endpoint = allowedEndpoint(body?.endpoint);
  if (!endpoint) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  await ensurePushTables();
  await prisma.adminPushDevice.deleteMany({ where: { endpoint, staffId: staff!.id } });
  return NextResponse.json({ ok: true });
}
