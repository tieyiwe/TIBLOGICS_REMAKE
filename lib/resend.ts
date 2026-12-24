import nodemailer from "nodemailer";

/** Escapes a visitor-supplied value for an email's HTML (names, notes, messages). */
function h(v: string | null | undefined): string {
  return String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

// A mail server that hangs is given up in seconds: the library's own limits
// (2 minutes to connect, 10 minutes of silence) held up requests and jobs.
const TIMEOUTS = { connectionTimeout: 15_000, greetingTimeout: 15_000, socketTimeout: 60_000 };

function getTransport() {
  return nodemailer.createTransport({
    ...TIMEOUTS,
    host: process.env.TITAN_SMTP_HOST ?? "smtp.titan.email",
    port: Number(process.env.TITAN_SMTP_PORT ?? 465),
    secure: Number(process.env.TITAN_SMTP_PORT ?? 465) === 465,
    auth: {
      user: process.env.TITAN_SMTP_USER ?? "info@tiblogics.com",
      pass: process.env.TITAN_SMTP_PASS,
    },
  });
}

const FROM = `TIBLOGICS <${process.env.TITAN_SMTP_USER ?? "info@tiblogics.com"}>`;

export async function sendConfirmationEmail(appointment: {
  firstName: string;
  lastName: string;
  email: string;
  serviceType: string;
  date: Date;
  timeSlot: string;
  serviceDuration: string;
  zoomLink?: string | null;
  totalAmount: number;
}) {
  const dateStr = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(new Date(appointment.date));

  await getTransport().sendMail({
    from: FROM,
    to: appointment.email,
    subject: `Your TIBLOGICS session is confirmed — ${appointment.serviceType} on ${dateStr}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background: #1B3A6B; padding: 24px; text-align: center;">
          <h1 style="color: white; margin: 0; font-size: 24px;">TIB<span style="color: #F47C20;">LOGICS</span></h1>
        </div>
        <div style="padding: 32px; background: white;">
          <h2 style="color: #0D1B2A; font-size: 22px;">You're booked! ✅</h2>
          <div style="background: #F4F7FB; border-radius: 12px; padding: 20px; margin: 20px 0;">
            <p><strong>Service:</strong> ${h(appointment.serviceType)}</p>
            <p><strong>Date:</strong> ${dateStr} at ${appointment.timeSlot} ET</p>
            <p><strong>Duration:</strong> ${appointment.serviceDuration}</p>
            <p><strong>With:</strong> Tieyiwe Bassole, TIBLOGICS</p>
            <p><strong>Meeting Link (Jitsi):</strong> ${appointment.zoomLink ? `<a href="${appointment.zoomLink}">${appointment.zoomLink}</a>` : "Will be sent 24hrs before your session"}</p>
          </div>
          <p style="color: #3A4A5C;">Looking forward to our session! Feel free to reply to this email with any questions.</p>
          <p style="color: #7A8FA6; font-size: 14px; margin-top: 32px;">info@tiblogics.com | tiblogics.com</p>
        </div>
      </div>
    `,
  });
}

export async function sendTiweNotification(appointment: {
  firstName: string;
  lastName: string;
  email: string;
  company?: string | null;
  serviceType: string;
  date: Date;
  timeSlot: string;
  totalAmount: number;
  goalNotes?: string | null;
  paymentStatus?: string | null;
  addOnRecording: boolean;
  addOnActionPlan: boolean;
  addOnSlackAccess: boolean;
  meetingLink?: string | null;
}) {
  const dateStr = new Intl.DateTimeFormat("en-US", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  }).format(new Date(appointment.date));

  const adminEmail = process.env.ADMIN_NOTIFY_EMAIL || process.env.TIWE_EMAIL || process.env.DESIGN_EMAIL || process.env.TITAN_SMTP_USER || "info@tiblogics.com";


  const isPaid = appointment.totalAmount > 0;

  await getTransport().sendMail({
    from: FROM,
    to: adminEmail,
    subject: `🗓️ NEW BOOKING — ${appointment.serviceType} · ${appointment.firstName} ${appointment.lastName} · ${dateStr}`,
    html: `<!DOCTYPE html><html><body style="margin:0;padding:0;background:#F4F7FB;font-family:Arial,sans-serif;">
  <div style="max-width:600px;margin:24px auto;background:white;border-radius:16px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,0.08);">
    <div style="background:linear-gradient(135deg,#1B3A6B,#2251A3);padding:28px 32px;">
      <p style="margin:0 0 4px;color:rgba(255,255,255,0.6);font-size:11px;text-transform:uppercase;letter-spacing:1px;">TIBLOGICS</p>
      <h1 style="margin:0;color:white;font-size:22px;">📅 New Booking${isPaid ? " — <span style='color:#4ade80'>Paid ✓</span>" : " — Free Session"}</h1>
    </div>
    <div style="padding:28px 32px;">
      <table style="width:100%;border-collapse:collapse;font-size:15px;">
        <tr><td style="padding:8px 0;color:#7A8FA6;width:130px;">Client</td><td style="padding:8px 0;color:#0D1B2A;font-weight:700;">${h(appointment.firstName)} ${h(appointment.lastName)}</td></tr>
        <tr><td style="padding:8px 0;color:#7A8FA6;">Email</td><td style="padding:8px 0;"><a href="mailto:${h(appointment.email)}" style="color:#2251A3;">${h(appointment.email)}</a></td></tr>
        ${appointment.company ? `<tr><td style="padding:8px 0;color:#7A8FA6;">Company</td><td style="padding:8px 0;color:#0D1B2A;">${h(appointment.company)}</td></tr>` : ""}
        <tr><td style="padding:8px 0;color:#7A8FA6;">Service</td><td style="padding:8px 0;color:#0D1B2A;font-weight:600;">${h(appointment.serviceType)}</td></tr>
        <tr><td style="padding:8px 0;color:#7A8FA6;">Date & Time</td><td style="padding:8px 0;color:#0D1B2A;font-weight:600;">${dateStr} at ${appointment.timeSlot} ET</td></tr>
        <tr><td style="padding:8px 0;color:#7A8FA6;">Amount</td><td style="padding:8px 0;color:#0D1B2A;">${isPaid ? `<strong style="color:#16a34a;">$${(appointment.totalAmount / 100).toFixed(0)} paid</strong>` : "Free"}</td></tr>
        ${appointment.goalNotes ? `<tr><td style="padding:8px 0;color:#7A8FA6;vertical-align:top;">Their Goals</td><td style="padding:8px 0;color:#3A4A5C;font-style:italic;">${h(appointment.goalNotes)}</td></tr>` : ""}
      </table>
      ${appointment.meetingLink ? `
      <div style="margin:24px 0;padding:16px 20px;background:#EFF8FF;border-radius:12px;border-left:4px solid #1D76BA;">
        <p style="margin:0 0 8px;font-size:12px;color:#1D76BA;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;">Jitsi Meeting Link</p>
        <a href="${appointment.meetingLink}" style="color:#1D76BA;word-break:break-all;font-size:14px;">${appointment.meetingLink}</a>
      </div>` : ""}
      <div style="margin-top:24px;">
        <a href="${process.env.NEXT_PUBLIC_APP_URL}/admin_pro/appointments"
           style="display:inline-block;background:#F47C20;color:white;text-decoration:none;padding:12px 24px;border-radius:10px;font-weight:700;font-size:14px;">
          View in Admin →
        </a>
      </div>
    </div>
  </div>
</body></html>`,
  });
}

export async function sendProspectEmail(prospect: {
  name: string;
  business: string;
  industry: string;
  budget: string;
  mainChallenge: string;
  suggestedSolutions: string[];
}) {
  const adminEmail = process.env.ADMIN_NOTIFY_EMAIL || process.env.TIWE_EMAIL || process.env.TITAN_SMTP_USER || "info@tiblogics.com";


  await getTransport().sendMail({
    from: FROM,
    to: adminEmail,
    subject: `🎯 New Prospect from TIBS — ${prospect.name} at ${prospect.business}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px;">
        <h2 style="color: #1B3A6B;">New Prospect from TIBS</h2>
        <div style="background: #F4F7FB; border-radius: 12px; padding: 20px;">
          <p><strong>Prospect:</strong> ${h(prospect.name)} | ${h(prospect.business)} | ${h(prospect.industry)}</p>
          <p><strong>Budget:</strong> ${h(prospect.budget)}</p>
          <p><strong>Challenge:</strong> ${h(prospect.mainChallenge)}</p>
          <p><strong>Suggested Solutions:</strong> ${h(prospect.suggestedSolutions.join(", "))}</p>
        </div>
        <p><a href="${process.env.NEXT_PUBLIC_APP_URL}/admin_pro/prospects" style="color: #F47C20;">View in Admin Dashboard →</a></p>
      </div>
    `,
  });
}

export async function sendRescheduleEmail(data: {
  firstName: string;
  email: string;
  originalDate: string;
  originalTimeSlot: string;
  suggestedDate: string;
  suggestedTimeSlot: string;
  message?: string;
}) {
  await getTransport().sendMail({
    from: FROM,
    to: data.email,
    subject: `TIBLOGICS — A new time has been suggested for your session`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background: #1B3A6B; padding: 24px; text-align: center;">
          <h1 style="color: white; margin: 0; font-size: 24px;">TIB<span style="color: #F47C20;">LOGICS</span></h1>
        </div>
        <div style="padding: 32px; background: white;">
          <h2 style="color: #0D1B2A;">Hi ${h(data.firstName)}, we'd like to reschedule</h2>
          <p style="color: #3A4A5C;">Your original time slot is no longer available. Here's what we're suggesting:</p>
          <div style="background: #F4F7FB; border-radius: 12px; padding: 20px; margin: 20px 0;">
            <p style="margin: 0 0 8px;"><strong style="color: #7A8FA6;">Original:</strong> <span style="text-decoration: line-through; color: #7A8FA6;">${data.originalDate} at ${data.originalTimeSlot} ET</span></p>
            <p style="margin: 0;"><strong style="color: #2251A3;">New suggested time:</strong> <span style="color: #0D1B2A; font-weight: 700;">${data.suggestedDate} at ${data.suggestedTimeSlot} ET</span></p>
          </div>
          ${data.message ? `<p style="color: #3A4A5C; font-style: italic;">"${h(data.message)}"</p>` : ""}
          <p style="color: #3A4A5C;">Please reply to this email to confirm or suggest an alternative time.</p>
          <p style="color: #7A8FA6; font-size: 14px; margin-top: 32px;">info@tiblogics.com | tiblogics.com</p>
        </div>
      </div>
    `,
  });
}

// ARFA = AI Readiness For All, the AI Academy of TIBLOGICS. Every
// learner-facing email sends from (and takes replies at) this address.
/** A Secret as pasted: surrounding spaces, line breaks and quotes removed. */
function secret(name: string): string | undefined {
  const v = process.env[name]?.trim().replace(/^(["'])(.*)\1$/, "$2").trim();
  return v ? v : undefined;
}
/** A mailbox user name Secret: only a full address counts. */
function mailboxSecret(name: string): string | undefined {
  const v = secret(name)?.toLowerCase();
  return v && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? v : undefined;
}

const ARFA_ADDRESS = mailboxSecret("ARFA_SMTP_USER") ?? "arfa_edu@tiblogics.com";
const ARFA_FROM = { name: "ARFA · AI Readiness For All", address: ARFA_ADDRESS };

function getArfaTransport() {
  // NEVER fall back to TITAN_SMTP_USER — that's info@tiblogics.com with a different password
  const user = ARFA_ADDRESS;
  const pass = secret("ARFA_SMTP_PASS");
  const host = process.env.TITAN_SMTP_HOST ?? "smtp.titan.email";
  const port = Number(process.env.TITAN_SMTP_PORT ?? 465);
  console.log(`[ARFA-SMTP] host=${host} port=${port} user=${user} pass=${pass ? "set" : "MISSING — set ARFA_SMTP_PASS"}`);
  return nodemailer.createTransport({ ...TIMEOUTS, host, port, secure: port === 465, auth: { user, pass } });
}

export async function sendEventRegistrationConfirmation(reg: {
  firstName: string;
  lastName: string;
  email: string;
  eventName: string;
  eventSlug: string;
  confirmationNumber: string;
  paymentMethod: string;
  price: number;
  currency: string;
  location?: string | null;
}) {
  const priceStr = reg.price > 0
    ? `$${(reg.price / 100).toFixed(0)} ${reg.currency}`
    : "Free";

  await getArfaTransport().sendMail({
    from: ARFA_FROM,
    to: reg.email,
    subject: `You're registered! Confirmation #${reg.confirmationNumber} — ${reg.eventName}`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#f8fafc;">
        <div style="background:linear-gradient(135deg,#1B3A6B 0%,#2251A3 100%);padding:32px 24px;text-align:center;">
          <h1 style="color:white;margin:0 0 6px;font-size:24px;font-weight:800;letter-spacing:-0.5px;">
            TIB<span style="color:#F47C20;">LOGICS</span> &middot; ARFA
          </h1>
          <p style="color:rgba(255,255,255,0.75);margin:0;font-size:13px;letter-spacing:0.5px;text-transform:uppercase;">AI Readiness For All</p>
        </div>

        <div style="background:white;padding:36px 32px;">
          <h2 style="color:#0D1B2A;font-size:22px;margin:0 0 8px;">You&rsquo;re registered! 🎉</h2>
          <p style="color:#3A4A5C;font-size:15px;margin:0 0 24px;">
            Hi ${h(reg.firstName)}, your spot is reserved. Here are your registration details:
          </p>

          <div style="background:#F4F7FB;border-radius:12px;padding:20px 24px;margin-bottom:24px;">
            <table style="width:100%;border-collapse:collapse;font-size:14px;">
              <tr>
                <td style="padding:7px 0;color:#7A8FA6;width:45%;">Confirmation #</td>
                <td style="padding:7px 0;color:#0D1B2A;font-weight:700;font-size:15px;">${reg.confirmationNumber}</td>
              </tr>
              <tr>
                <td style="padding:7px 0;color:#7A8FA6;">Event</td>
                <td style="padding:7px 0;color:#0D1B2A;font-weight:600;">${reg.eventName}</td>
              </tr>
              <tr>
                <td style="padding:7px 0;color:#7A8FA6;">Name</td>
                <td style="padding:7px 0;color:#0D1B2A;">${h(reg.firstName)} ${h(reg.lastName)}</td>
              </tr>
              <tr>
                <td style="padding:7px 0;color:#7A8FA6;">Email</td>
                <td style="padding:7px 0;color:#0D1B2A;">${h(reg.email)}</td>
              </tr>
              ${reg.location ? `<tr>
                <td style="padding:7px 0;color:#7A8FA6;">Location</td>
                <td style="padding:7px 0;color:#0D1B2A;">${reg.location}</td>
              </tr>` : ""}
              <tr>
                <td style="padding:7px 0;color:#7A8FA6;">Payment</td>
                <td style="padding:7px 0;color:#0D1B2A;">${priceStr} via ${reg.paymentMethod}</td>
              </tr>
              <tr>
                <td style="padding:7px 0;color:#7A8FA6;">Status</td>
                <td style="padding:7px 0;"><span style="background:#FEF9C3;color:#854D0E;font-size:12px;font-weight:700;padding:2px 8px;border-radius:20px;">PENDING CONFIRMATION</span></td>
              </tr>
            </table>
          </div>

          <p style="color:#3A4A5C;font-size:14px;line-height:1.7;margin:0 0 24px;">
            Keep your confirmation number safe — you&rsquo;ll need it for check-in.
            A follow-up email with session details, payment instructions, and Zoom link will be sent shortly.
          </p>

          <p style="color:#7A8FA6;font-size:12px;margin:0;border-top:1px solid #E2E8F0;padding-top:20px;">
            Questions? Reply to this email or write to
            <a href="mailto:arfa_edu@tiblogics.com" style="color:#2251A3;">arfa_edu@tiblogics.com</a>
            <br style="line-height:1.8">
            <a href="https://tiblogics.com" style="color:#2251A3;">www.tiblogics.com</a>
          </p>
        </div>
      </div>`,
  });
}

export async function sendAdminNewRegistrationAlert(reg: {
  firstName: string;
  lastName: string;
  email: string;
  eventName?: string;
  confirmationNumber?: string;
  whatsapp?: string | null;
}) {
  const adminEmail = process.env.ARFA_SMTP_USER ?? "arfa_edu@tiblogics.com";
  await getArfaTransport().sendMail({
    from: ARFA_FROM,
    to: adminEmail,
    subject: `💰 You have a sale! — ${reg.firstName} ${reg.lastName} just registered`,
    html: `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, 'DM Sans', sans-serif; background: #0F1617; color: #E8EDEE; padding: 40px 16px; margin: 0; }
  .wrap { max-width: 520px; margin: 0 auto; background: #1A2324; border: 1px solid rgba(255,255,255,.08); border-radius: 16px; overflow: hidden; }
  .header { background: linear-gradient(135deg,#1C2526,#2D3E40); padding: 28px 32px 22px; border-bottom: 1px solid rgba(244,124,76,.2); }
  .header-emoji { font-size: 2.2rem; margin-bottom: 8px; }
  .header-title { font-size: 1.2rem; font-weight: 700; color: #fff; margin: 0; }
  .body { padding: 26px 32px; }
  .row { display: flex; justify-content: space-between; gap: 12px; padding: 10px 0; border-bottom: 1px solid rgba(255,255,255,.05); font-size: .88rem; }
  .row:last-child { border-bottom: none; }
  .label { color: rgba(255,255,255,.4); flex-shrink: 0; }
  .value { color: #E8EDEE; font-weight: 500; text-align: right; word-break: break-all; }
  .conf { color: #F47C4C; font-weight: 700; letter-spacing: .04em; }
  .cta { display: block; margin: 24px auto 0; background: linear-gradient(135deg,#F47C4C,#F9A738); color: #fff; text-decoration: none; padding: 13px 28px; border-radius: 50px; font-weight: 700; font-size: .9rem; text-align: center; width: fit-content; }
  .footer { text-align: center; font-size: .75rem; color: rgba(255,255,255,.2); padding: 18px 32px; }
</style>
</head>
<body>
<div class="wrap">
  <div class="header">
    <div class="header-emoji">💰🎉</div>
    <p class="header-title">You have a sale!</p>
    <p style="margin:6px 0 0;font-size:.88rem;color:rgba(255,255,255,.55);">${h(reg.firstName)} just registered for the training. Go get it! 🚀</p>
  </div>
  <div class="body">
    <div class="row"><span class="label">Name</span><span class="value">${h(reg.firstName)} ${h(reg.lastName)}</span></div>
    <div class="row"><span class="label">Email</span><span class="value">${h(reg.email)}</span></div>
    ${reg.whatsapp ? `<div class="row"><span class="label">WhatsApp</span><span class="value">${h(reg.whatsapp)}</span></div>` : ""}
    ${reg.eventName ? `<div class="row"><span class="label">Event</span><span class="value">${reg.eventName}</span></div>` : ""}
    ${reg.confirmationNumber ? `<div class="row"><span class="label">Conf #</span><span class="value conf">${reg.confirmationNumber}</span></div>` : ""}
    <a class="cta" href="https://tiblogics.com/admin_pro">View in Admin →</a>
  </div>
  <div class="footer">Payment confirmed ✓ via Stripe.</div>
</div>
</body>
</html>`,
  });
}

// Drop-in replacement for `resend.emails.send({from, to, subject, html})`
const resendCompat = {
  emails: {
    send(msg: { from?: string; to: string | string[]; subject: string; html: string; attachments?: Array<{ filename: string; content: Buffer; contentType?: string; cid?: string }> }) {
      return getTransport().sendMail({
        from: FROM, // always use configured Titan sender; ignore any passed from value
        to: Array.isArray(msg.to) ? msg.to.join(", ") : msg.to,
        subject: msg.subject,
        html: msg.html,
        ...(msg.attachments?.length ? { attachments: msg.attachments } : {}),
      });
    },
  },
};

// ARFA-branded mailer — sends from arfa_edu@tiblogics.com
export const arfaMailer = {
  emails: {
    send(msg: { to: string | string[]; subject: string; html: string; headers?: Record<string, string>; attachments?: Array<{ filename: string; content: Buffer; contentType?: string; cid?: string }> }) {
      return getArfaTransport().sendMail({
        from: ARFA_FROM,
        replyTo: ARFA_ADDRESS,
        to: Array.isArray(msg.to) ? msg.to.join(", ") : msg.to,
        subject: msg.subject,
        html: msg.html,
        ...(msg.headers ? { headers: msg.headers } : {}),
        ...(msg.attachments?.length ? { attachments: msg.attachments } : {}),
      });
    },
  },
};

// Tilo Vision Scholarship mailer: arfascholarships@tiblogics.com. Staff
// alerts go there and learners' replies reach it. With SCHOLARSHIP_SMTP_PASS
// set (that mailbox's password) emails also send from it; until then they
// send through the ARFA mailbox with Reply-To set to the scholarship address.
export const SCHOLARSHIP_ADDRESS = mailboxSecret("SCHOLARSHIP_SMTP_USER") ?? "arfascholarships@tiblogics.com";
const SCHOLARSHIP_FROM = { name: "Tilo Vision Scholarship · ARFA", address: SCHOLARSHIP_ADDRESS };

/** The scholarship mailbox connection: which account signs in and what From shows. */
function scholarshipConn() {
  const pass = secret("SCHOLARSHIP_SMTP_PASS");
  const own = !!pass;
  const host = process.env.TITAN_SMTP_HOST ?? "smtp.titan.email";
  const port = Number(process.env.TITAN_SMTP_PORT ?? 465);
  const transport = own
    ? nodemailer.createTransport({ ...TIMEOUTS, host, port, secure: port === 465, auth: { user: SCHOLARSHIP_ADDRESS, pass } })
    : getArfaTransport();
  return {
    transport,
    own,
    host,
    port,
    account: own ? SCHOLARSHIP_ADDRESS : ARFA_ADDRESS,
    from: own ? SCHOLARSHIP_FROM : { name: SCHOLARSHIP_FROM.name, address: ARFA_ADDRESS },
  };
}

/** What the mail server answered, kept short for the logs and the admin check. */
function serverReply(info: { messageId?: string; response?: string; accepted?: unknown[]; rejected?: unknown[] }) {
  return {
    messageId: info.messageId ?? null,
    response: String(info.response ?? "").slice(0, 300),
    accepted: (info.accepted ?? []).map(String),
    rejected: (info.rejected ?? []).map(String),
  };
}

export const scholarshipMailer = {
  emails: {
    async send(msg: { to: string | string[]; subject: string; html: string; attachments?: Array<{ filename: string; content: Buffer; contentType?: string; cid?: string }> }) {
      let c = scholarshipConn();
      const mail = (from: typeof c.from) => ({
        from,
        replyTo: SCHOLARSHIP_ADDRESS,
        to: Array.isArray(msg.to) ? msg.to.join(", ") : msg.to,
        subject: msg.subject,
        html: msg.html,
        ...(msg.attachments?.length ? { attachments: msg.attachments } : {}),
      });
      let info;
      try {
        info = await c.transport.sendMail(mail(c.from));
      } catch (err) {
        // The scholarship mailbox failed (wrong password, blocked, unreachable):
        // send through the ARFA mailbox instead, replies still going to the
        // scholarship address, so awards are not held up. Not when the
        // recipient's address itself was refused: the other mailbox would be too.
        const e = err as { code?: string };
        if (!c.own || e?.code === "EENVELOPE") throw err;
        console.error(`[scholarship-mail] ${c.account} failed, sending through ${ARFA_ADDRESS}: ${mailError(err)}`);
        c = { ...c, transport: getArfaTransport(), own: false, account: ARFA_ADDRESS, from: { name: SCHOLARSHIP_FROM.name, address: ARFA_ADDRESS } };
        info = await c.transport.sendMail(mail(c.from));
      }
      // The server's answer, so "sent but never arrived" can be traced in the logs.
      const r = serverReply(info);
      console.log(`[scholarship-mail] from=${c.account} accepted=${r.accepted.length} rejected=${r.rejected.length} id=${r.messageId} reply="${r.response}"`);
      if (r.rejected.length && !r.accepted.length) throw new Error(`The mail server refused the address: ${r.response}`);
      return info;
    },
  },
};

/** A mail failure in plain words for the admin (never contains a password). */
export function mailError(err: unknown): string {
  const e = err as { code?: string; responseCode?: number; response?: string; message?: string };
  const raw = String(e?.response || e?.message || err).replace(/\s+/g, " ").slice(0, 200);
  if (e?.code === "EAUTH") return `The mailbox refused the sign-in (wrong or missing password in Replit Secrets). Server: ${raw}`;
  if (e?.code === "ECONNECTION" || e?.code === "ETIMEDOUT" || e?.code === "ESOCKET" || e?.code === "EDNS") return `Could not reach the mail server. Server: ${raw}`;
  if (e?.code === "EENVELOPE" || (e?.responseCode && e.responseCode >= 550)) return `The mail server refused this email or address. Server: ${raw}`;
  if (e?.code === "EMESSAGE" || (e?.responseCode && e.responseCode >= 500)) return `The mail server refused the message. Server: ${raw}`;
  return raw;
}

export interface MailCheck {
  account: string;
  from: string;
  host: string;
  port: number;
  ownMailbox: boolean;
  signIn: { ok: boolean; error: string | null };
  sent: null | { messageId: string | null; response: string; accepted: string[]; rejected: string[] };
  error: string | null;
  /** The scholarship mailbox failed to sign in; the test then went through the ARFA mailbox (as awards do). */
  ownFailed: null | { account: string; error: string };
}

/**
 * Admin > Scholarships > Email check: signs in to the scholarship mailbox and
 * sends a short test to the given address (optionally with a small PDF, like
 * the award email), returning exactly what the mail server answered.
 */
export async function checkScholarshipMail(to: string, withPdf: boolean): Promise<MailCheck> {
  let c = scholarshipConn();
  const out: MailCheck = { account: c.account, from: `${c.from.name} <${c.from.address}>`, host: c.host, port: c.port, ownMailbox: c.own, signIn: { ok: false, error: null }, sent: null, error: null, ownFailed: null };
  const clean = (e: unknown) => (e instanceof Error ? e.message : String(e)).replace(/\s+/g, " ").slice(0, 300);
  try {
    await c.transport.verify();
    out.signIn.ok = true;
  } catch (err) {
    if (!c.own) {
      out.signIn.error = clean(err);
      return out;
    }
    // As awards do: fall back to the ARFA mailbox and test that.
    out.ownFailed = { account: c.account, error: clean(err) };
    c = { ...c, transport: getArfaTransport(), own: false, account: ARFA_ADDRESS, from: { name: SCHOLARSHIP_FROM.name, address: ARFA_ADDRESS } };
    Object.assign(out, { account: c.account, from: `${c.from.name} <${c.from.address}>`, ownMailbox: false });
    try {
      await c.transport.verify();
      out.signIn.ok = true;
    } catch (err2) {
      out.signIn.error = clean(err2);
      return out;
    }
  }
  try {
    const when = new Date().toUTCString();
    const info = await c.transport.sendMail({
      from: c.from,
      replyTo: SCHOLARSHIP_ADDRESS,
      to,
      subject: "Tilo Vision Scholarship: delivery test",
      text: `This is a delivery test from the Tilo Vision Scholarship mailbox (${c.account}), sent ${when}. If you can read this, scholarship emails reach this address.`,
      html: `<p style="font-family:Arial,sans-serif;font-size:14px;color:#131A1B">This is a delivery test from the Tilo Vision Scholarship mailbox (${h(c.account)}), sent ${h(when)}.</p><p style="font-family:Arial,sans-serif;font-size:14px;color:#131A1B">If you can read this, scholarship emails reach this address.</p>`,
      ...(withPdf ? { attachments: [{ filename: "delivery-test.pdf", content: TEST_PDF, contentType: "application/pdf" }] } : {}),
    });
    out.sent = serverReply(info);
  } catch (err) {
    out.error = clean(err);
  }
  return out;
}

/** A one-page blank PDF (for the "with attachment" test). */
const TEST_PDF = Buffer.from(
  "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n",
);

// ─── SHOP / STORE emails ─────────────────────────────────────────────────────
type OrderItem = { name?: string; price?: number; quantity?: number };

function money(cents: number, currency = "USD") {
  return `${currency === "USD" ? "$" : currency + " "}${(cents / 100).toFixed(2)}`;
}

// Customer order confirmation — sent from info@tiblogics.com after payment
export async function sendOrderConfirmationEmail(order: {
  email: string;
  customerName?: string | null;
  orderNumber: string;
  items: OrderItem[];
  total: number;
  currency?: string;
  /** Download links for digital items. Empty for physical-only orders. */
  downloads?: Array<{ name: string; url: string; format?: string | null; expiresAt?: Date }>;
}) {
  const currency = order.currency ?? "USD";

  // Digital items are delivered in this email — it is the only place the
  // buyer receives their links, so they are given prominence above the
  // receipt rather than buried under it.
  const downloads = order.downloads ?? [];
  const downloadsHtml = downloads.length === 0 ? "" : `
    <div style="background:#F0F7FF;border:1px solid #CFE3FA;border-radius:12px;padding:20px;margin:0 0 24px;">
      <p style="margin:0 0 4px;font-size:15px;font-weight:800;color:#131A1B;">Your download${downloads.length > 1 ? "s" : ""}</p>
      <p style="margin:0 0 16px;font-size:13px;color:#5b6b72;line-height:1.6;">
        Keep this email — these links are how you access your purchase.
      </p>
      ${downloads.map((d) => `
        <div style="margin:0 0 12px;">
          <a href="${d.url}" style="display:inline-block;background:#2251A3;color:#fff;font-weight:700;font-size:14px;text-decoration:none;padding:11px 22px;border-radius:8px;">
            Download ${d.name}${d.format ? ` (${d.format})` : ""}
          </a>
          ${d.expiresAt ? `<div style="margin-top:6px;font-size:12px;color:#8A9BA0;">Available until ${d.expiresAt.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}</div>` : ""}
        </div>`).join("")}
      <p style="margin:12px 0 0;font-size:12px;color:#8A9BA0;line-height:1.6;">
        Links are tied to your order. If one stops working, reply to this email and we'll reissue it.
      </p>
    </div>`;
  const rows = order.items
    .map(
      (it) => `
      <tr>
        <td style="padding:12px 0;border-bottom:1px solid #eef1f4;color:#131A1B;font-size:14px;">
          ${h(it.name ?? "Item")} ${it.quantity && it.quantity > 1 ? `<span style="color:#8A9BA0;">× ${it.quantity}</span>` : ""}
        </td>
        <td style="padding:12px 0;border-bottom:1px solid #eef1f4;color:#131A1B;font-size:14px;text-align:right;white-space:nowrap;">
          ${money((it.price ?? 0) * (it.quantity ?? 1), currency)}
        </td>
      </tr>`
    )
    .join("");

  const html = `
  <div style="background:#F4F7FB;padding:32px 16px;font-family:Arial,Helvetica,sans-serif;">
    <div style="max-width:560px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #e6ebf1;">
      <div style="background:linear-gradient(135deg,#131A1B,#1C2526);padding:28px 32px;">
        <div style="font-size:20px;font-weight:800;color:#fff;letter-spacing:.04em;">TIB<span style="color:#F47C20;">LOGICS</span> · Shop</div>
      </div>
      <div style="padding:32px;">
        <h1 style="font-size:22px;color:#131A1B;margin:0 0 8px;">Thank you${order.customerName ? `, ${h(order.customerName.split(" ")[0])}` : ""}! 🎉</h1>
        <p style="font-size:14px;color:#5b6b72;line-height:1.6;margin:0 0 24px;">
          Your order is confirmed and paid. Order number
          <strong style="color:#131A1B;">${order.orderNumber}</strong>.
        </p>
        ${downloadsHtml}
        <table style="width:100%;border-collapse:collapse;">${rows}
          <tr>
            <td style="padding:16px 0 0;font-size:16px;font-weight:800;color:#131A1B;">Total</td>
            <td style="padding:16px 0 0;font-size:16px;font-weight:800;color:#131A1B;text-align:right;">${money(order.total, currency)}</td>
          </tr>
        </table>
        <p style="font-size:13px;color:#8A9BA0;line-height:1.6;margin:28px 0 0;">
          ${downloads.length > 0 ? "Your files are linked above." : "We'll email you with any delivery or access details."} Questions? Just reply to this email.
        </p>
      </div>
      <div style="background:#F4F7FB;padding:18px 32px;text-align:center;color:#8A9BA0;font-size:12px;">
        © ${new Date().getFullYear()} TIBLOGICS · All rights reserved
      </div>
    </div>
  </div>`;

  await getTransport().sendMail({
    from: FROM,
    to: order.email,
    subject: `Your TIBLOGICS order ${order.orderNumber} is confirmed ✓`,
    html,
  });
}

// Internal alert to the business when a new order is paid
export async function sendAdminOrderAlert(order: {
  orderNumber: string;
  email: string;
  customerName?: string | null;
  total: number;
  currency?: string;
  itemCount: number;
}) {
  const adminEmail = process.env.ADMIN_NOTIFY_EMAIL || process.env.TIWE_EMAIL || process.env.TITAN_SMTP_USER || "info@tiblogics.com";
  const html = `
  <div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;padding:24px;">
    <h2 style="color:#131A1B;font-size:18px;margin:0 0 12px;">🛒 New shop order — payment confirmed</h2>
    <table style="width:100%;font-size:14px;color:#131A1B;border-collapse:collapse;">
      <tr><td style="padding:6px 0;color:#8A9BA0;">Order</td><td style="padding:6px 0;text-align:right;font-weight:700;">${order.orderNumber}</td></tr>
      <tr><td style="padding:6px 0;color:#8A9BA0;">Customer</td><td style="padding:6px 0;text-align:right;">${h(order.customerName ?? "—")}</td></tr>
      <tr><td style="padding:6px 0;color:#8A9BA0;">Email</td><td style="padding:6px 0;text-align:right;">${h(order.email)}</td></tr>
      <tr><td style="padding:6px 0;color:#8A9BA0;">Items</td><td style="padding:6px 0;text-align:right;">${order.itemCount}</td></tr>
      <tr><td style="padding:6px 0;color:#8A9BA0;">Total</td><td style="padding:6px 0;text-align:right;font-weight:800;">${money(order.total, order.currency ?? "USD")}</td></tr>
    </table>
  </div>`;

  await getTransport().sendMail({
    from: FROM,
    to: adminEmail,
    subject: `🛒 New order ${order.orderNumber} — ${money(order.total, order.currency ?? "USD")}`,
    html,
  });
}

// Abandoned-cart reminder — nudges a shopper back to items left in their cart
export async function sendCartReminderEmail(cart: {
  email: string;
  items: Array<{ name?: string; price?: number; quantity?: number; image?: string | null }>;
  subtotal: number;
  currency?: string;
  reminderNumber: number;
}) {
  const currency = cart.currency ?? "USD";
  const site = (process.env.NEXT_PUBLIC_APP_URL ?? "https://tiblogics.com").replace(/\/$/, "");

  const rows = cart.items
    .map((it) => `
      <tr>
        <td style="padding:12px 0;border-bottom:1px solid #eef1f4;width:56px;">
          ${it.image && /^https?:\/\//i.test(it.image) ? `<img src="${h(it.image)}" width="48" height="48" style="border-radius:10px;object-fit:cover;display:block;" alt="" />` : ""}
        </td>
        <td style="padding:12px 12px;border-bottom:1px solid #eef1f4;color:#131A1B;font-size:14px;">
          ${h(it.name ?? "Item")} ${it.quantity && it.quantity > 1 ? `<span style="color:#8A9BA0;">× ${it.quantity}</span>` : ""}
        </td>
        <td style="padding:12px 0;border-bottom:1px solid #eef1f4;color:#131A1B;font-size:14px;text-align:right;white-space:nowrap;">
          ${money((it.price ?? 0) * (it.quantity ?? 1), currency)}
        </td>
      </tr>`)
    .join("");

  const headline = cart.reminderNumber >= 2 ? "Last chance — your cart is waiting" : "You left something behind 🛒";

  const html = `
  <div style="background:#F4F7FB;padding:32px 16px;font-family:Arial,Helvetica,sans-serif;">
    <div style="max-width:560px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #e6ebf1;">
      <div style="background:linear-gradient(135deg,#131A1B,#1C2526);padding:28px 32px;">
        <div style="font-size:20px;font-weight:800;color:#fff;letter-spacing:.04em;">TIB<span style="color:#F47C20;">LOGICS</span> · Shop</div>
      </div>
      <div style="padding:32px;">
        <h1 style="font-size:22px;color:#131A1B;margin:0 0 8px;">${headline}</h1>
        <p style="font-size:14px;color:#5b6b72;line-height:1.6;margin:0 0 24px;">
          Your cart is still saved. Pick up right where you left off — before these sell out.
        </p>
        <table style="width:100%;border-collapse:collapse;">${rows}
          <tr>
            <td colspan="2" style="padding:16px 0 0;font-size:15px;font-weight:800;color:#131A1B;">Subtotal</td>
            <td style="padding:16px 0 0;font-size:15px;font-weight:800;color:#131A1B;text-align:right;">${money(cart.subtotal, currency)}</td>
          </tr>
        </table>
        <div style="text-align:center;margin:28px 0 8px;">
          <a href="${site}/store" style="display:inline-block;background:linear-gradient(135deg,#F47C4C,#F9A738);color:#131A1B;font-weight:800;font-size:15px;text-decoration:none;padding:14px 34px;border-radius:50px;">
            Return to My Cart →
          </a>
        </div>
      </div>
      <div style="background:#F4F7FB;padding:18px 32px;text-align:center;color:#8A9BA0;font-size:12px;">
        © ${new Date().getFullYear()} TIBLOGICS · You received this because you saved a cart at tiblogics.com
      </div>
    </div>
  </div>`;

  await getTransport().sendMail({
    from: FROM,
    to: cart.email,
    subject: cart.reminderNumber >= 2 ? "Your TIBLOGICS cart is about to expire" : "You left items in your cart 🛒",
    html,
  });
}

export default resendCompat;

/** For senders that live beside the feature they belong to (lib/monitor/email.ts). */
export { getTransport as mailTransport, FROM as MAIL_FROM };

// Sales alerts (lib/payments/sale-alert.ts): every payment on the platform,
// to SALES_NOTIFY_EMAIL (default sales@tiblogics.com), from info@.
export async function sendSalesAlertEmail(subject: string, html: string) {
  const to = process.env.SALES_NOTIFY_EMAIL?.trim() || "sales@tiblogics.com";
  await getTransport().sendMail({ from: FROM, to, subject, html });
}
