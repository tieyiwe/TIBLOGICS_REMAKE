import { createHmac } from "crypto";
import type { Appointment } from "@prisma/client";
import prisma from "@/lib/prisma";
import resend from "@/lib/resend";
import { OWNER_EMAIL } from "@/lib/auth";
import { secretEquals } from "@/lib/require-admin";
import { calcEndTime, parseDurationMinutes } from "@/lib/meeting-providers";
import { BOOKING_TIMEZONE } from "./availability";
import { ensureBookingColumns } from "./db";

// Everything a booking sends, and the client's attendance answer:
//   - the client's confirmation, with "Will you attend? Yes · Maybe · No"
//     and a calendar invite (.ics) like a Google Calendar invitation
//   - the owner's new-booking alert, sent at once, recorded on the booking
//     and retried by the bookings job when it fails
//   - the reminders (24 hours and 1 hour before), the cancellation notice
//     with the owner's reason, and the owner's notice of each answer.
// Settings (who gets alerts, which reminders) live in AdminSettings.

export const SITE = (process.env.NEXT_PUBLIC_APP_URL || "https://tiblogics.com").replace(/\/$/, "");
export type Attendance = "pending" | "yes" | "maybe" | "no";
export const ANSWERS = ["yes", "maybe", "no"] as const;

const h = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ── Settings ────────────────────────────────────────────────────────────────

export interface BookingSettings {
  /** Who gets the new-booking alert (and attendance answers). */
  alertTo: string[];
  reminder24: boolean;
  reminder1: boolean;
}
const SETTINGS_KEY = "booking_settings";

/** The default alert list: the owner's own inbox and the admin alert address. */
export function defaultAlertTo(): string[] {
  const env = [process.env.ADMIN_NOTIFY_EMAIL, process.env.TIWE_EMAIL].map((x) => x?.trim().toLowerCase()).filter((x): x is string => !!x && EMAIL_RE.test(x));
  return [...new Set([OWNER_EMAIL.toLowerCase(), ...env])];
}

export async function getBookingSettings(): Promise<BookingSettings> {
  const row = await prisma.adminSettings.findUnique({ where: { key: SETTINGS_KEY } }).catch(() => null);
  let raw: Partial<BookingSettings> = {};
  try {
    raw = row?.value ? JSON.parse(row.value) : {};
  } catch {
    raw = {};
  }
  const alertTo = Array.isArray(raw.alertTo) ? raw.alertTo.filter((x) => typeof x === "string" && EMAIL_RE.test(x)).slice(0, 10) : [];
  return { alertTo: alertTo.length ? alertTo : defaultAlertTo(), reminder24: raw.reminder24 !== false, reminder1: raw.reminder1 !== false };
}

export async function saveBookingSettings(s: BookingSettings): Promise<BookingSettings> {
  const clean: BookingSettings = {
    alertTo: [...new Set(s.alertTo.map((x) => x.trim().toLowerCase()).filter((x) => EMAIL_RE.test(x) && x.length <= 254))].slice(0, 10),
    reminder24: !!s.reminder24,
    reminder1: !!s.reminder1,
  };
  await prisma.adminSettings.upsert({ where: { key: SETTINGS_KEY }, create: { key: SETTINGS_KEY, value: JSON.stringify(clean) }, update: { value: JSON.stringify(clean) } });
  return getBookingSettings();
}

// ── Time ────────────────────────────────────────────────────────────────────

/** The booking's start as an instant: its date and time slot are New York wall time. */
export function startOf(a: Pick<Appointment, "date" | "timeSlot">): Date {
  const key = a.date.toISOString().slice(0, 10);
  const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(a.timeSlot.trim());
  const hh = m ? (Number(m[1]) % 12) + (m[3].toUpperCase() === "PM" ? 12 : 0) : 9;
  const mm = m ? Number(m[2]) : 0;
  const [y, mo, d] = key.split("-").map(Number);
  const guess = Date.UTC(y, mo - 1, d, hh, mm);
  // The New York offset (EST or EDT) at that moment: read once at the guess,
  // then again at the answer, which differs early on the days clocks change.
  const offset = (at: number) => {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: BOOKING_TIMEZONE, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(at));
    const v = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
    return at - Date.UTC(v("year"), v("month") - 1, v("day"), v("hour") % 24, v("minute"));
  };
  return new Date(guess + offset(guess + offset(guess)));
}

const minutesOf = (a: Pick<Appointment, "serviceDuration">) => parseDurationMinutes(a.serviceDuration || "30 min") || 30;
const dateLabel = (a: Pick<Appointment, "date">) => a.date.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const timeLabel = (a: Pick<Appointment, "timeSlot" | "serviceDuration">) => {
  const end = a.serviceDuration ? calcEndTime(a.timeSlot, a.serviceDuration) : "";
  return `${a.timeSlot}${end ? ` – ${end}` : ""} ET (New York)`;
};
const serviceLabel = (s: string) => s.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

// ── Attendance links ────────────────────────────────────────────────────────

function sign(id: string): string {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error("NEXTAUTH_SECRET is not set");
  return createHmac("sha256", secret).update(`booking-attend:${id}`).digest("base64url").slice(0, 24);
}

/** The client's private link to answer (and later change) their attendance. */
export function attendToken(id: string): string {
  return `${id}.${sign(id)}`;
}
export function attendUrl(id: string, answer?: (typeof ANSWERS)[number]): string {
  return `${SITE}/book/attend/${attendToken(id)}${answer ? `?r=${answer}` : ""}`;
}

/** The booking id a token opens, or null. */
export function idFromToken(token: string): string | null {
  const m = /^([a-z0-9]{10,40})\.([A-Za-z0-9_-]{24})$/.exec(token);
  if (!m) return null;
  try {
    return secretEquals(m[2], sign(m[1])) ? m[1] : null;
  } catch {
    return null;
  }
}

// ── Calendar invite ─────────────────────────────────────────────────────────

const icsDate = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const icsText = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const fold = (line: string) => (line.length <= 74 ? line : line.match(/.{1,73}/g)!.join("\r\n "));

/** A calendar invitation (or cancellation) the client's calendar app adds or removes. */
export function bookingIcs(a: Appointment, method: "REQUEST" | "CANCEL" = "REQUEST", sequence = 0): string {
  const start = startOf(a);
  const end = new Date(start.getTime() + minutesOf(a) * 60_000);
  const organizer = (process.env.TITAN_SMTP_USER ?? "info@tiblogics.com").toLowerCase();
  const desc = [
    `${serviceLabel(a.serviceType)} with TIBLOGICS.`,
    a.zoomLink ? `Join: ${a.zoomLink}` : "Your meeting link follows by email.",
    `Will you attend? ${attendUrl(a.id)}`,
  ].join("\n");
  const lines = [
    "BEGIN:VCALENDAR",
    "PRODID:-//TIBLOGICS//Bookings//EN",
    "VERSION:2.0",
    "CALSCALE:GREGORIAN",
    `METHOD:${method}`,
    "BEGIN:VEVENT",
    `UID:booking-${a.id}@tiblogics.com`,
    `SEQUENCE:${sequence}`,
    `DTSTAMP:${icsDate(new Date())}`,
    `DTSTART:${icsDate(start)}`,
    `DTEND:${icsDate(end)}`,
    `SUMMARY:${icsText(`${serviceLabel(a.serviceType)} · TIBLOGICS`)}`,
    `DESCRIPTION:${icsText(desc)}`,
    `LOCATION:${icsText(a.zoomLink || "Online")}`,
    ...(a.zoomLink ? [`URL:${a.zoomLink}`] : []),
    `ORGANIZER;CN=TIBLOGICS:mailto:${organizer}`,
    `ATTENDEE;CN="${`${a.firstName} ${a.lastName}`.replace(/["\r\n\\]/g, "").slice(0, 120)}";ROLE=REQ-PARTICIPANT;PARTSTAT=${a.attendance === "yes" ? "ACCEPTED" : a.attendance === "no" ? "DECLINED" : a.attendance === "maybe" ? "TENTATIVE" : "NEEDS-ACTION"};RSVP=TRUE:mailto:${a.email}`,
    `STATUS:${method === "CANCEL" ? "CANCELLED" : "CONFIRMED"}`,
    ...(method === "REQUEST"
      ? ["BEGIN:VALARM", "TRIGGER:-PT30M", "ACTION:DISPLAY", `DESCRIPTION:${icsText("TIBLOGICS meeting in 30 minutes")}`, "END:VALARM"]
      : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}

// ── Email pieces ────────────────────────────────────────────────────────────

function shell(title: string, kicker: string, body: string): string {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#F4F7FB;font-family:Arial,sans-serif;">
  <div style="max-width:580px;margin:32px auto;background:white;border-radius:20px;overflow:hidden;box-shadow:0 4px 24px rgba(27,58,107,0.10);">
    <div style="background:linear-gradient(135deg,#1B3A6B,#2251A3);padding:32px;text-align:center;">
      <h1 style="color:white;margin:0 0 6px;font-size:26px;">TIB<span style="color:#F47C20;">LOGICS</span></h1>
      <p style="color:rgba(255,255,255,0.7);margin:0;font-size:13px;">${h(kicker)}</p>
    </div>
    <div style="padding:32px;">
      <h2 style="color:#0D1B2A;font-size:21px;margin:0 0 12px;">${title}</h2>
      ${body}
    </div>
    <div style="background:#F4F7FB;padding:18px 32px;text-align:center;border-top:1px solid #E8EFF8;">
      <p style="color:#7A8FA6;font-size:12px;margin:0;line-height:2;">Questions? Reply or email <a href="mailto:info@tiblogics.com" style="color:#2251A3;text-decoration:none;">info@tiblogics.com</a><br>TIBLOGICS · <a href="${SITE}" style="color:#2251A3;text-decoration:none;">tiblogics.com</a></p>
    </div>
  </div>
</body></html>`;
}

const p = (s: string) => `<p style="color:#3A4A5C;font-size:15px;line-height:1.7;margin:0 0 16px;">${s}</p>`;

function detailsBox(a: Appointment): string {
  const row = (k: string, v: string) => `<tr><td style="padding:5px 0;color:#7A8FA6;font-size:14px;width:90px;">${k}</td><td style="padding:5px 0;color:#0D1B2A;font-size:14px;font-weight:600;">${v}</td></tr>`;
  return `<div style="background:#F4F7FB;border-radius:14px;padding:20px 22px;margin:0 0 20px;">
    <table style="width:100%;border-collapse:collapse;">
      ${row("Service", h(serviceLabel(a.serviceType)))}${row("Date", h(dateLabel(a)))}${row("Time", h(timeLabel(a)))}${a.serviceDuration ? row("Duration", h(a.serviceDuration)) : ""}
    </table>
  </div>`;
}

function joinButton(a: Appointment): string {
  return a.zoomLink
    ? `<div style="margin:0 0 22px;text-align:center;">
        <a href="${h(a.zoomLink)}" style="display:inline-block;background:#1D76BA;color:white;text-decoration:none;padding:13px 30px;border-radius:12px;font-size:15px;font-weight:700;">🎥 Join the meeting</a>
        <p style="color:#7A8FA6;font-size:12px;margin:8px 0 0;word-break:break-all;">${h(a.zoomLink)}</p>
      </div>`
    : "";
}

/** "Will you attend?" with three buttons, like a calendar invitation. */
export function attendButtons(a: Appointment, question = "Will you attend?"): string {
  const btn = (answer: (typeof ANSWERS)[number], label: string, bg: string, fg: string) =>
    `<a href="${attendUrl(a.id, answer)}" style="display:inline-block;margin:4px;padding:11px 22px;border-radius:999px;background:${bg};color:${fg};text-decoration:none;font-weight:700;font-size:14px;border:1px solid ${bg === "#ffffff" ? "#D2DCE8" : bg};">${label}</a>`;
  return `<div style="margin:0 0 22px;padding:18px;border:1px solid #D2DCE8;border-radius:14px;text-align:center;">
    <p style="margin:0 0 10px;color:#0D1B2A;font-size:15px;font-weight:700;">${h(question)}</p>
    ${btn("yes", "✓ Yes", "#16A34A", "#ffffff")}${btn("maybe", "? Maybe", "#ffffff", "#0D1B2A")}${btn("no", "✕ No", "#ffffff", "#B91C1C")}
    <p style="margin:10px 0 0;color:#7A8FA6;font-size:12px;">You can change your answer any time with these buttons.</p>
  </div>`;
}

const icsAttachment = (a: Appointment, method: "REQUEST" | "CANCEL" = "REQUEST", sequence = 0) => ({
  filename: method === "CANCEL" ? "cancelled.ics" : "invite.ics",
  content: Buffer.from(bookingIcs(a, method, sequence), "utf8"),
  contentType: `text/calendar; charset=utf-8; method=${method}`,
});

// ── Sends ───────────────────────────────────────────────────────────────────

/** The client's confirmation: details, join link, "Will you attend?" and the calendar invite. */
export async function sendClientConfirmation(a: Appointment): Promise<void> {
  const body =
    p("We're looking forward to speaking with you. Here are your session details.") +
    detailsBox(a) +
    joinButton(a) +
    attendButtons(a) +
    p("📅 The attached invitation adds the meeting to your calendar (Google, Outlook, Apple).") +
    (a.zoomLink ? "" : p("Your meeting link will be sent at least 24 hours before your session.")) +
    `<div style="background:#EBF5FF;border-radius:12px;padding:14px 18px;"><p style="margin:0;color:#2251A3;font-size:13px;line-height:1.65;">💡 <strong>Prepare:</strong> jot down 2 or 3 specific challenges you want to tackle so we can make every minute count.</p></div>`;
  await mailer().send({
    to: a.email,
    subject: `✅ Your TIBLOGICS meeting is confirmed: ${dateLabel(a)}`,
    html: shell(`You're confirmed, ${h(a.firstName)}! 🎉`, "Meeting confirmed ✓", body),
    attachments: [icsAttachment(a)],
  });
}

/** The confirmation of a booking by id, while the meeting is still on and ahead (lib/mail/retry.ts). */
export async function sendConfirmationFor(id: string): Promise<void> {
  const a = await prisma.appointment.findUnique({ where: { id } });
  if (a && a.status === "CONFIRMED" && startOf(a).getTime() > Date.now()) await sendClientConfirmation(a);
}

/**
 * The owner's new-booking alert, sent at once to every address in the alert
 * list. The outcome is recorded on the booking (alertSentAt / alertError), and
 * the bookings job retries a failed one. Returns true when it went out.
 */
export async function sendOwnerAlert(a: Appointment): Promise<boolean> {
  await ensureBookingColumns().catch(() => {});
  const settings = await getBookingSettings();
  const paid = a.totalAmount > 0;
  const row = (k: string, v: string) => `<tr><td style="padding:6px 0;color:#7A8FA6;width:120px;">${k}</td><td style="padding:6px 0;color:#0D1B2A;">${v}</td></tr>`;
  const body =
    `<table style="width:100%;border-collapse:collapse;font-size:15px;margin:0 0 18px;">
      ${row("Client", `<strong>${h(a.firstName)} ${h(a.lastName)}</strong>`)}
      ${row("Email", `<a href="mailto:${h(a.email)}" style="color:#2251A3;">${h(a.email)}</a>`)}
      ${a.phone ? row("Phone", h(a.phone)) : ""}
      ${a.company ? row("Company", h(a.company)) : ""}
      ${row("Service", h(serviceLabel(a.serviceType)))}
      ${row("When", `<strong>${h(dateLabel(a))} · ${h(timeLabel(a))}</strong>`)}
      ${row("Amount", paid ? `<strong style="color:#16a34a;">$${(a.totalAmount / 100).toFixed(0)} paid</strong>` : "Free")}
      ${a.goalNotes ? row("Their goals", `<em>${h(a.goalNotes)}</em>`) : ""}
    </table>` +
    (a.zoomLink ? p(`Meeting link: <a href="${h(a.zoomLink)}" style="color:#1D76BA;">${h(a.zoomLink)}</a>`) : "") +
    p("The client was asked whether they will attend; you will get an email when they answer.") +
    `<a href="${SITE}/admin_pro/appointments?open=${a.id}" style="display:inline-block;background:#F47C20;color:white;text-decoration:none;padding:12px 24px;border-radius:10px;font-weight:700;font-size:14px;">Open in admin →</a>`;
  try {
    await mailer().send({
      to: settings.alertTo,
      subject: `🗓️ New booking: ${a.firstName} ${a.lastName} · ${serviceLabel(a.serviceType)} · ${dateLabel(a)}, ${a.timeSlot} ET`,
      html: shell(`📅 New booking${paid ? " (paid ✓)" : ""}`, "New booking", body),
      attachments: [icsAttachment(a)],
    });
    await prisma.appointment.update({ where: { id: a.id }, data: { alertSentAt: new Date(), alertError: null, alertTries: { increment: 1 } } }).catch(() => {});
    return true;
  } catch (err) {
    const msg = (err instanceof Error ? err.message : String(err)).slice(0, 300);
    console.error("[booking] owner alert", msg);
    await prisma.appointment.update({ where: { id: a.id }, data: { alertError: msg, alertTries: { increment: 1 } } }).catch(() => {});
    return false;
  }
}

/** The client's reminder (24 hours or 1 hour before), with the join link and the attendance question. */
export async function sendReminder(a: Appointment, kind: "24h" | "1h" | "manual", now = new Date()): Promise<void> {
  // Booked for later the same day, the "24h" reminder goes out that day.
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: BOOKING_TIMEZONE }).format(now) === a.date.toISOString().slice(0, 10);
  const day = today ? "today" : "tomorrow";
  const when = kind === "1h" ? "in about an hour" : kind === "24h" ? day : `on ${dateLabel(a)}`;
  const answered = a.attendance === "yes" ? "" : attendButtons(a, a.attendance === "pending" ? "Please confirm: will you attend?" : "Still planning to attend?");
  const body = p(`Hello ${h(a.firstName)}, this is a reminder that your TIBLOGICS meeting is ${when}.`) + detailsBox(a) + joinButton(a) + answered + p("Need another time? Just reply to this email.");
  await mailer().send({
    to: a.email,
    subject: kind === "1h" ? `⏰ Starting soon: your TIBLOGICS meeting at ${a.timeSlot} ET` : `🔔 Reminder: your TIBLOGICS meeting ${kind === "24h" ? day : `on ${dateLabel(a)}`} at ${a.timeSlot} ET`,
    html: shell(kind === "1h" ? "Your meeting starts soon" : "A friendly reminder", "Meeting reminder", body),
    attachments: [icsAttachment(a)],
  });
}

/** The client is told the meeting is cancelled, with the owner's reason; the invite is withdrawn from their calendar. */
export async function sendCancellation(a: Appointment, reason: string | null): Promise<void> {
  const body =
    p(`Hello ${h(a.firstName)}, we are sorry: your TIBLOGICS meeting has been cancelled.`) +
    detailsBox(a) +
    (reason ? `<div style="margin:0 0 20px;padding:14px 18px;border-left:4px solid #F47C20;background:#FEF0E3;border-radius:10px;"><p style="margin:0 0 4px;color:#B4530F;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;">Reason</p><p style="margin:0;color:#0D1B2A;font-size:15px;line-height:1.6;white-space:pre-line;">${h(reason)}</p></div>` : "") +
    p("We would love to find another time that works for you.") +
    `<div style="text-align:center;margin:0 0 8px;"><a href="${SITE}/book" style="display:inline-block;background:#F47C20;color:white;text-decoration:none;padding:13px 30px;border-radius:12px;font-weight:700;font-size:15px;">Book a new time →</a></div>`;
  await mailer().send({
    to: a.email,
    subject: `Your TIBLOGICS meeting on ${dateLabel(a)} is cancelled`,
    html: shell("Meeting cancelled", "Meeting cancelled", body),
    attachments: [icsAttachment(a, "CANCEL", 1)],
  });
}

/** The owner hears the client's answer at once. */
export async function sendAttendanceNotice(a: Appointment): Promise<void> {
  const settings = await getBookingSettings();
  const label = a.attendance === "yes" ? "✅ will attend" : a.attendance === "no" ? "❌ will not attend" : "❔ might attend";
  const body =
    p(`<strong>${h(a.firstName)} ${h(a.lastName)}</strong> ${label}.`) +
    detailsBox(a) +
    (a.attendanceNote ? p(`Their note: <em>${h(a.attendanceNote)}</em>`) : "") +
    (a.attendance === "no" ? p("You may want to cancel the slot or offer another time.") : "") +
    `<a href="${SITE}/admin_pro/appointments?open=${a.id}" style="display:inline-block;background:#1B3A6B;color:white;text-decoration:none;padding:11px 22px;border-radius:10px;font-weight:700;font-size:14px;">Open in admin →</a>`;
  await mailer().send({
    to: settings.alertTo,
    subject: `${a.attendance === "yes" ? "✅" : a.attendance === "no" ? "❌" : "❔"} ${a.firstName} ${a.lastName} ${label.replace(/^\S+ /, "")}: ${dateLabel(a)}, ${a.timeSlot} ET`,
    html: shell("Attendance answer", "Attendance", body),
  });
}

/** Records the client's answer; tells the owner when it changed. */
export async function recordAttendance(id: string, answer: (typeof ANSWERS)[number], note?: string | null): Promise<Appointment | null> {
  await ensureBookingColumns();
  const before = await prisma.appointment.findUnique({ where: { id } });
  if (!before || before.status === "CANCELLED") return before;
  const cleanNote = note === undefined ? before.attendanceNote : note?.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, 500) || null;
  const a = await prisma.appointment.update({ where: { id }, data: { attendance: answer, attendanceAt: new Date(), attendanceNote: cleanNote } });
  if (before.attendance !== answer || (cleanNote && cleanNote !== before.attendanceNote)) {
    await sendAttendanceNotice(a).catch((err) => console.error("[booking] attendance notice", err instanceof Error ? err.message : err));
  }
  return a;
}

/** The send side of the mailer (SMTP), with attachments. */
function mailer() {
  return {
    send: (msg: { to: string | string[]; subject: string; html: string; attachments?: Array<{ filename: string; content: Buffer; contentType?: string }> }) =>
      (resend.emails.send as (m: typeof msg) => Promise<unknown>)(msg),
  };
}
