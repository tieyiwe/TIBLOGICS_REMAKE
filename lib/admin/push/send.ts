import webpush from "web-push";
import prisma from "@/lib/prisma";
import { decide } from "@/lib/admin/access-map";
import { ensurePushTables } from "./db";
import { vapidKeys, vapidSubject } from "./keys";
import { ALERT_KINDS } from "./kinds";

// Sends one admin alert to the devices of every staff member allowed to see
// it. Access is checked at send time from the person's live Team & Roles
// state (a deactivated or narrowed account stops receiving at once), and a
// device that muted the kind is skipped. Dead subscriptions (404/410 from the
// push service, or ten failures in a row) are deleted. Never throws.
//
// The payload carries only a title, a short line and an admin link: no
// email addresses or message bodies, since push services relay it.

export interface AdminAlert {
  kind: string;
  title: string;
  body?: string;
  /** Admin path to open on tap (must start with /admin_pro). */
  href: string;
  /** Only this staff member ("owner" or a Collaborator id). */
  to?: string;
  /** Groups repeats on the device (a later alert with the same tag replaces it). */
  tag?: string;
}

type Viewer = { isOwner?: boolean; isAdmin: boolean; permissions: string[] };

async function viewerFor(staffId: string): Promise<Viewer | null> {
  if (staffId === "owner") return { isOwner: true, isAdmin: true, permissions: ["*"] };
  try {
    const { staffState } = await import("@/lib/admin/team/state");
    const s = await staffState(staffId);
    if (!s || s === "gone" || !s.active) return null;
    return { isAdmin: s.isAdmin, permissions: s.permissions };
  } catch {
    return null;
  }
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

// A flood of form spam must not become a flood of alerts: at most 12 of one
// kind per 10 minutes, then one "more are waiting" alert for the rest of the
// window. Personal alerts (tasks, tests) are not limited.
const WINDOW_MS = 10 * 60_000;
const PER_WINDOW = 12;
const g = globalThis as unknown as { __tibPushRate?: Map<string, { start: number; n: number; told: boolean }> };
const rate = (g.__tibPushRate ??= new Map());
function overLimit(a: AdminAlert): AdminAlert | null | "skip" {
  if (a.to) return null;
  const now = Date.now();
  let r = rate.get(a.kind);
  if (!r || now - r.start > WINDOW_MS) {
    r = { start: now, n: 0, told: false };
    rate.set(a.kind, r);
  }
  r.n++;
  if (r.n <= PER_WINDOW) return null;
  if (r.told) return "skip";
  r.told = true;
  const label = ALERT_KINDS.find((k) => k.key === a.kind)?.label ?? "alerts";
  return { kind: a.kind, title: `More ${label.toLowerCase()} are waiting`, body: "Many came in at once. Open the admin to see them all.", href: a.href, tag: `${a.kind}-flood` };
}

/** What happened for one device (the test alert shows these). */
export interface DeviceResult {
  label: string;
  service: string;
  ok: boolean;
  status?: number;
  error?: string;
}

/** The push service behind an address, in words people know. */
function serviceOf(endpoint: string): string {
  try {
    const h = new URL(endpoint).hostname;
    if (h.endsWith("push.apple.com")) return "Apple";
    if (h.endsWith("googleapis.com")) return "Google";
    if (h.endsWith("mozilla.com")) return "Mozilla";
    if (h.endsWith("notify.windows.com")) return "Microsoft";
    return h;
  } catch {
    return "push service";
  }
}

export async function pushAdminAlert(alert: AdminAlert): Promise<number> {
  return (await deliverAdminAlert(alert)).filter((r) => r.ok).length;
}

/** Sends the alert and reports, device by device, what the push service said. Never throws. */
export async function deliverAdminAlert(alert: AdminAlert): Promise<DeviceResult[]> {
  const limited = overLimit(alert);
  if (limited === "skip") return [];
  const a = limited ?? alert;
  const results: DeviceResult[] = [];
  try {
    // "test": the settings screen's test alert, to the person's own devices.
    const kind = a.kind === "test" ? { gate: "/admin_pro" } : ALERT_KINDS.find((k) => k.key === a.kind);
    if (!kind || !a.href.startsWith("/admin_pro") || (a.kind === "test" && !a.to)) return [];
    await ensurePushTables();
    const devices = await prisma.adminPushDevice.findMany({
      where: { ...(a.to ? { staffId: a.to } : {}), ...(a.kind === "test" ? {} : { NOT: { muted: { has: a.kind } } }) },
      take: 500,
    });
    if (devices.length === 0) return [];
    const keys = await vapidKeys();
    const payload = JSON.stringify({
      title: clip(a.title, 90),
      body: clip(a.body ?? "", 160),
      url: a.href,
      tag: a.tag ?? `${a.kind}`,
      kind: a.kind,
    });
    const allowed = new Map<string, boolean>();
    await Promise.all(
      devices.map(async (d) => {
        if (!allowed.has(d.staffId)) {
          const v = await viewerFor(d.staffId);
          // Only people who may open the page the alert links to (live
          // Team & Roles access), personal alerts included.
          allowed.set(d.staffId, !!v && decide(v, "page", a.href.split(/[?#]/)[0], "GET").ok);
        }
        if (!allowed.get(d.staffId)) return;
        const base = { label: d.label || "Device", service: serviceOf(d.endpoint) };
        try {
          const res = await webpush.sendNotification({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, payload, {
            vapidDetails: { subject: vapidSubject(), publicKey: keys.publicKey, privateKey: keys.privateKey },
            TTL: 60 * 60 * 24,
            urgency: "high",
            timeout: 10_000,
          });
          results.push({ ...base, ok: true, status: res.statusCode });
          await prisma.$executeRawUnsafe(`UPDATE "AdminPushDevice" SET "lastSentAt" = now(), "failCount" = 0, "lastError" = NULL WHERE "id" = $1`, d.id).catch(() => {});
        } catch (err) {
          const e = err as { statusCode?: number; body?: string; message?: string };
          const why = `${e.statusCode ?? ""} ${(e.body || e.message || "").toString().replace(/\s+/g, " ").slice(0, 200)}`.trim();
          results.push({ ...base, ok: false, status: e.statusCode, error: why || "No answer" });
          console.warn("[push] send failed", base.service, why);
          if (e.statusCode === 404 || e.statusCode === 410 || d.failCount >= 9) {
            await prisma.adminPushDevice.delete({ where: { id: d.id } }).catch(() => {});
          } else {
            await prisma.$executeRawUnsafe(`UPDATE "AdminPushDevice" SET "failCount" = "failCount" + 1, "lastError" = $2 WHERE "id" = $1`, d.id, why.slice(0, 300)).catch(() => {});
          }
        }
      }),
    );
    return results;
  } catch (err) {
    console.error("[push] alert", err);
    results.push({ label: "Server", service: "", ok: false, error: err instanceof Error ? err.message.slice(0, 200) : String(err) });
    return results;
  }
}
