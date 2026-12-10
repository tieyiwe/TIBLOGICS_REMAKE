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

export async function pushAdminAlert(alert: AdminAlert): Promise<number> {
  const limited = overLimit(alert);
  if (limited === "skip") return 0;
  const a = limited ?? alert;
  try {
    // "test": the settings screen's test alert, to the person's own devices.
    const kind = a.kind === "test" ? { gate: "/admin_pro" } : ALERT_KINDS.find((k) => k.key === a.kind);
    if (!kind || !a.href.startsWith("/admin_pro") || (a.kind === "test" && !a.to)) return 0;
    await ensurePushTables();
    const devices = await prisma.adminPushDevice.findMany({
      where: { ...(a.to ? { staffId: a.to } : {}), ...(a.kind === "test" ? {} : { NOT: { muted: { has: a.kind } } }) },
      take: 500,
    });
    if (devices.length === 0) return 0;
    const keys = await vapidKeys();
    const payload = JSON.stringify({
      title: clip(a.title, 90),
      body: clip(a.body ?? "", 160),
      url: a.href,
      tag: a.tag ?? `${a.kind}`,
      kind: a.kind,
    });
    const allowed = new Map<string, boolean>();
    let sent = 0;
    await Promise.all(
      devices.map(async (d) => {
        if (!allowed.has(d.staffId)) {
          const v = await viewerFor(d.staffId);
          // A personal alert (`to`) was addressed by the feature itself; the
          // page it opens must still be one this person may open.
          allowed.set(d.staffId, !!v && (!!a.to || decide(v, "page", kind.gate, "GET").ok) && decide(v, "page", a.href.split(/[?#]/)[0], "GET").ok);
        }
        if (!allowed.get(d.staffId)) return;
        try {
          await webpush.sendNotification({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, payload, {
            vapidDetails: { subject: vapidSubject(), publicKey: keys.publicKey, privateKey: keys.privateKey },
            TTL: 60 * 60 * 24,
            urgency: "high",
            timeout: 10_000,
          });
          sent++;
          await prisma.adminPushDevice.update({ where: { id: d.id }, data: { lastSentAt: new Date(), failCount: 0 } }).catch(() => {});
        } catch (err) {
          const code = (err as { statusCode?: number }).statusCode;
          if (code === 404 || code === 410 || d.failCount >= 9) {
            await prisma.adminPushDevice.delete({ where: { id: d.id } }).catch(() => {});
          } else {
            await prisma.adminPushDevice.update({ where: { id: d.id }, data: { failCount: { increment: 1 } } }).catch(() => {});
            console.warn("[push] send failed", code ?? (err instanceof Error ? err.message : err));
          }
        }
      }),
    );
    return sent;
  } catch (err) {
    console.error("[push] alert", err);
    return 0;
  }
}
