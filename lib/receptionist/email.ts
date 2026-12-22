import { mailTransport, MAIL_FROM } from "@/lib/resend";
import { translatorFor } from "@/lib/i18n/server";
import type { Locale } from "@/lib/i18n/config";
import { appBase, RECEPTIONIST_PATH } from "./config";

// Instant AI Receptionist emails, in the owner's language. Everything a
// visitor or a website supplied is escaped.

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

function frame(title: string, body: string, footer: string): string {
  return `
  <div style="background:#F4F7FB;padding:32px 16px;font-family:Arial,Helvetica,sans-serif;">
    <div style="max-width:600px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #e6ebf1;">
      <div style="background:linear-gradient(135deg,#0D1B2A,#1B3A6B);padding:26px 32px;">
        <div style="font-size:19px;font-weight:800;color:#fff;letter-spacing:.04em;">TIB<span style="color:#F47C20;">LOGICS</span> · AI Receptionist</div>
      </div>
      <div style="padding:32px;">
        <h1 style="font-size:21px;color:#0D1B2A;margin:0 0 14px;">${title}</h1>
        ${body}
      </div>
      <div style="background:#F4F7FB;padding:18px 32px;text-align:center;color:#7A8FA6;font-size:12px;line-height:1.6;">${footer}</div>
    </div>
  </div>`;
}

const p = (t: string) => `<p style="font-size:14px;color:#3A4A5C;line-height:1.7;margin:0 0 12px;">${t}</p>`;
const button = (href: string, label: string) =>
  `<div style="margin:22px 0;"><a href="${esc(href)}" style="display:inline-block;background:#F47C20;color:#fff;font-weight:700;font-size:15px;text-decoration:none;padding:13px 28px;border-radius:10px;">${esc(label)}</a></div>`;
const code = (s: string) =>
  `<pre style="white-space:pre-wrap;word-break:break-all;background:#0D1B2A;color:#E8EEF6;font-size:12px;line-height:1.6;padding:14px 16px;border-radius:10px;margin:0 0 14px;">${esc(s)}</pre>`;

async function send(to: string, subject: string, html: string, replyTo?: string) {
  await mailTransport().sendMail({ from: MAIL_FROM, to, subject, html, ...(replyTo ? { replyTo } : {}) });
}

/** Where an owner changes what their assistant says, from any email. */
const editLine = (t: (k: string) => string) =>
  `<p style="font-size:13px;color:#3A4A5C;line-height:1.7;margin:18px 0 0;">${esc(t("tools.rcp.email.edit"))} <a href="${esc(`${appBase()}${RECEPTIONIST_PATH}/open`)}" style="color:#2251A3;font-weight:700;">${esc(t("tools.rcp.email.editLink"))}</a></p>`;

/** The way back in, asked for on /tools/ai-receptionist/open. */
export async function sendOpenLinksEmail(o: { to: string; locale: Locale; bots: Array<{ name: string; domain: string; link: string }> }) {
  const t = translatorFor(o.locale);
  await send(
    o.to,
    t("tools.rcp.email.open.subject"),
    frame(
      esc(t("tools.rcp.email.open.title")),
      p(esc(t("tools.rcp.email.open.body"))) +
        o.bots.map((b) => `<p style="font-size:15px;color:#0D1B2A;margin:20px 0 -10px;"><strong>${esc(b.name)}</strong> · ${esc(b.domain)}</p>${button(b.link, t("tools.rcp.email.ready.button"))}`).join("") +
        p(esc(t("tools.rcp.email.open.ignore"))),
      esc(t("tools.rcp.email.footer")),
    ),
  );
}

/** The build finished: the private manage link (sent once; only its hash is kept). */
export async function sendManageLinkEmail(o: { to: string; locale: Locale; business: string; domain: string; link: string }) {
  const t = translatorFor(o.locale);
  const name = o.business || o.domain;
  await send(
    o.to,
    t("tools.rcp.email.ready.subject", { name }),
    frame(
      esc(t("tools.rcp.email.ready.title")),
      p(esc(t("tools.rcp.email.ready.body", { name, domain: o.domain }))) +
        button(o.link, t("tools.rcp.email.ready.button")) +
        p(esc(t("tools.rcp.email.ready.keep"))),
      esc(t("tools.rcp.email.footer")),
    ),
  );
}

/** A visitor left their details. */
export async function sendLeadEmail(o: {
  to: string;
  locale: Locale;
  business: string;
  domain: string;
  lead: { name: string | null; contact: string; message: string | null };
  transcript: Array<{ role: "user" | "assistant"; content: string }>;
}) {
  const t = translatorFor(o.locale);
  const who = o.lead.name || o.lead.contact;
  const rows = [
    [t("tools.rcp.email.lead.name"), o.lead.name || "-"],
    [t("tools.rcp.email.lead.contact"), o.lead.contact],
    [t("tools.rcp.email.lead.message"), o.lead.message || "-"],
  ]
    .map(([k, v]) => `<tr><td style="padding:6px 12px 6px 0;color:#7A8FA6;font-size:13px;vertical-align:top;white-space:nowrap;">${esc(k)}</td><td style="padding:6px 0;color:#0D1B2A;font-size:14px;">${esc(v)}</td></tr>`)
    .join("");
  const convo = o.transcript.length
    ? `<h2 style="font-size:15px;color:#0D1B2A;margin:22px 0 8px;">${esc(t("tools.rcp.email.lead.transcript"))}</h2>` +
      o.transcript
        .map(
          (m) =>
            `<p style="font-size:13px;line-height:1.6;margin:0 0 8px;color:${m.role === "user" ? "#0D1B2A" : "#3A4A5C"};"><strong>${esc(
              m.role === "user" ? t("tools.rcp.email.lead.visitor") : t("tools.rcp.email.lead.assistant"),
            )}:</strong> ${esc(m.content)}</p>`,
        )
        .join("")
    : "";
  const replyTo = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/.test(o.lead.contact) ? o.lead.contact : undefined;
  await send(
    o.to,
    t("tools.rcp.email.lead.subject", { who, domain: o.domain }),
    frame(
      esc(t("tools.rcp.email.lead.title", { name: o.business || o.domain })),
      p(esc(t("tools.rcp.email.lead.intro"))) + `<table style="border-collapse:collapse;margin:0 0 8px;">${rows}</table>` + convo + editLine(t),
      esc(t("tools.rcp.email.lead.footer")),
    ),
    replyTo,
  );
}

/** First activation: the embed code. */
export async function sendLiveEmail(o: { to: string; locale: Locale; business: string; domain: string; embed: string; link?: string }) {
  const t = translatorFor(o.locale);
  const name = o.business || o.domain;
  await send(
    o.to,
    t("tools.rcp.email.live.subject", { name }),
    frame(
      esc(t("tools.rcp.email.live.title")),
      p(esc(t("tools.rcp.email.live.body", { name }))) +
        (o.link ? p(esc(t("tools.rcp.email.live.linkIntro"))) + code(o.link) : "") +
        p(esc(t("tools.rcp.email.live.codeIntro"))) + code(o.embed) + p(esc(t("tools.rcp.email.live.where"))) + p(esc(t("tools.rcp.email.live.help"))) + p(esc(t("tools.rcp.email.live.manage"))) + editLine(t),
      esc(t("tools.rcp.email.footer")),
    ),
  );
}
