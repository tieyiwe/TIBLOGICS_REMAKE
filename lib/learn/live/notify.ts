import { lockedOutIds } from "@/lib/learn/account-status/mailable";
import { attendees, contact, myRsvps, type AttendeeRow, type SessionRow } from "./sessions";
import { sendChangeEmail, sendRsvpEmail, type RsvpMail } from "./emails";

// Fire-and-log wrappers: an RSVP or a cancellation stands even when the mail
// server is down.

export async function mailRsvp(studentId: string, s: SessionRow, kind: RsvpMail): Promise<void> {
  try {
    const to = await contact(studentId);
    if (!to) return;
    const position = kind === "waitlist" ? (await myRsvps(studentId, [s.id])).get(s.id)?.position ?? 0 : 0;
    await sendRsvpEmail(to, s, kind, position);
  } catch (err) {
    console.error("[learn/live] rsvp email", err);
  }
}

export async function mailPromoted(studentIds: string[], s: SessionRow): Promise<void> {
  for (const id of studentIds) await mailRsvp(id, s, "promoted");
}

/** Tells everyone who planned to come that the time changed or the session is off. Returns how many were emailed. */
export async function mailChange(s: SessionRow, kind: "moved" | "cancelled", people?: AttendeeRow[]): Promise<number> {
  const rows = people ?? (await attendees(s.id));
  const locked = await lockedOutIds(rows.map((r) => r.studentId)).catch(() => new Set<string>());
  let sent = 0;
  for (const r of rows) {
    if (locked.has(r.studentId)) continue;
    try {
      await sendChangeEmail({ email: r.email, name: r.name, locale: r.locale }, s, kind);
      sent++;
    } catch (err) {
      console.error("[learn/live] change email", err instanceof Error ? err.message : err);
    }
  }
  return sent;
}
