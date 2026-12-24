import type { Event } from "@prisma/client";
import { arfaMailer } from "@/lib/resend";
import { escapeHtml } from "@/lib/require-admin";

// The emails participants of an event get, always written from the event's own
// record. They used to describe the June 2026 cohort (its dates, its price, its
// four sessions) whatever was booked.

export type EventInfo = Pick<Event, "title" | "slug" | "date" | "endDate" | "timeSlot" | "timezone" | "location" | "zoomLink">;

const WEEK = 7 * 86_400_000;
const site = () => (process.env.NEXTAUTH_URL || "https://tiblogics.com").replace(/\/$/, "");

// Event dates are stored as the wall time typed in admin, so they are read
// back in UTC to show exactly what was typed.
const day = (d: Date) => d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const hour = (d: Date) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "UTC" });

/** One date per weekly session, from the first day to the last (at most 12). */
export function sessionDates(e: Pick<Event, "date" | "endDate">): Date[] {
  if (!e.date) return [];
  const last = e.endDate?.getTime() ?? e.date.getTime();
  const out = [e.date];
  while (out.length < 12 && out[out.length - 1].getTime() + WEEK <= last) out.push(new Date(out[out.length - 1].getTime() + WEEK));
  return out;
}

const timeOf = (e: EventInfo) => e.timeSlot || (e.date ? `${hour(e.date)} (${e.timezone.replace(/_/g, " ")})` : null);
const linkOf = (e: EventInfo) => (e.zoomLink && /^https?:\/\//i.test(e.zoomLink) ? e.zoomLink : null);

function row(label: string, value: string): string {
  return `<tr><td style="padding:10px 0;border-bottom:1px solid #E2E8F0;color:#7A8FA6;font-size:13px;width:120px;vertical-align:top;">${label}</td><td style="padding:10px 0;border-bottom:1px solid #E2E8F0;color:#0D1B2A;font-size:14px;font-weight:600;">${value}</td></tr>`;
}

function shell(heading: string, sub: string, body: string): string {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="margin:0;padding:24px 12px;background:#F4F7FB;font-family:Arial,sans-serif;">
  <div style="max-width:600px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;">
    <div style="background:#1B3A6B;padding:32px;">
      <p style="margin:0 0 10px;color:#F47C20;font-size:12px;letter-spacing:1.5px;font-weight:700;">TIBLOGICS</p>
      <h1 style="margin:0;color:#fff;font-size:24px;line-height:1.3;">${heading}</h1>
      <p style="margin:10px 0 0;color:rgba(255,255,255,0.75);font-size:14px;line-height:1.6;">${sub}</p>
    </div>
    <div style="padding:28px 32px;">${body}
      <p style="margin:28px 0 0;padding-top:18px;border-top:1px solid #E2E8F0;color:#7A8FA6;font-size:12px;line-height:1.7;">Questions? Reply to this email or write to <a href="mailto:arfa_edu@tiblogics.com" style="color:#2251A3;">arfa_edu@tiblogics.com</a>.</p>
    </div>
  </div>
</body></html>`;
}

const p = (t: string) => `<p style="margin:0 0 16px;color:#3A4A5C;font-size:15px;line-height:1.7;">${t}</p>`;
const joinButton = (link: string) =>
  `<p style="margin:24px 0 0;"><a href="${escapeHtml(link)}" style="display:inline-block;background:#F47C20;color:#fff;text-decoration:none;padding:13px 26px;border-radius:10px;font-weight:700;font-size:14px;">Join the session</a></p>`;
const hello = (name: string) => p(`Hi ${escapeHtml(name.trim() || "there")},`);

/** After the booking is paid (or confirmed free). */
export async function sendEventWelcomeEmail(reg: { firstName: string; email: string; confirmationNumber: string | null }, e: EventInfo): Promise<void> {
  const title = escapeHtml(e.title);
  const dates = sessionDates(e);
  const time = timeOf(e);
  const link = linkOf(e);
  const body =
    hello(reg.firstName) +
    p(`Your place in <strong>${title}</strong> is confirmed. Here is everything you need.`) +
    `<table style="width:100%;border-collapse:collapse;margin:0 0 20px;">` +
    row(dates.length > 1 ? "Sessions" : "Date", dates.length ? dates.map((d) => escapeHtml(day(d))).join("<br>") : "To be announced: we will email you") +
    (time ? row("Time", escapeHtml(time)) : "") +
    row("Where", escapeHtml(e.location)) +
    (reg.confirmationNumber ? row("Confirmation", escapeHtml(reg.confirmationNumber)) : "") +
    `</table>` +
    p(link ? "Keep this email: the button below opens the session at the time above." : "We will email you the link to join before the first session.") +
    p(`The full program is on the <a href="${site()}/events/${encodeURIComponent(e.slug)}" style="color:#2251A3;">event page</a>.`) +
    (link ? joinButton(link) : "");
  await arfaMailer.emails.send({ to: reg.email, subject: `You're in: ${e.title}`, html: shell("You're in!", title, body) });
}

/** The reminder an admin sends before session `n` (1-based). */
export async function sendSessionReminder(reg: { firstName: string; email: string }, e: EventInfo, n: number): Promise<void> {
  const dates = sessionDates(e);
  const when = dates[n - 1];
  const time = timeOf(e);
  const link = linkOf(e);
  const name = dates.length > 1 ? `Session ${n}` : e.title;
  const body =
    hello(reg.firstName) +
    p(`A reminder that <strong>${escapeHtml(name)}</strong> is coming up.`) +
    `<table style="width:100%;border-collapse:collapse;margin:0 0 20px;">` +
    (when ? row("Date", escapeHtml(day(when))) : "") +
    (time ? row("Time", escapeHtml(time)) : "") +
    row("Where", escapeHtml(e.location)) +
    `</table>` +
    (link ? joinButton(link) : p("The link to join will be sent to you shortly."));
  await arfaMailer.emails.send({ to: reg.email, subject: `Reminder: ${dates.length > 1 ? `Session ${n} · ` : ""}${e.title}`, html: shell("See you soon", escapeHtml(e.title), body) });
}
