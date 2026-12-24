import { mailTransport, MAIL_FROM } from "@/lib/resend";
import { translatorFor } from "@/lib/i18n/server";
import type { KitLocale } from "./answers";

// "Your kit is ready", in the kit's language. Customer-typed values are escaped.

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

export async function sendPolicyReadyEmail(b: { email: string; orgName: string; link: string; locale: KitLocale }) {
  const t = translatorFor(b.locale);
  const p = (s: string) => `<p style="font-size:14px;color:#3A4A5C;line-height:1.7;margin:0 0 12px;">${s}</p>`;
  const org = `<strong>${esc(b.orgName)}</strong>`;
  const html = `
  <div style="background:#F4F7FB;padding:32px 16px;font-family:Arial,Helvetica,sans-serif;">
    <div style="max-width:600px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #e6ebf1;">
      <div style="background:linear-gradient(135deg,#0D1B2A,#1B3A6B);padding:26px 32px;">
        <div style="font-size:19px;font-weight:800;color:#fff;letter-spacing:.04em;">TIB<span style="color:#F47C20;">LOGICS</span> · ${esc(t("tools.policy.name"))}</div>
      </div>
      <div style="padding:32px;">
        <h1 style="font-size:21px;color:#0D1B2A;margin:0 0 14px;">${esc(t("tools.policy.email.title"))}</h1>
        ${p(esc(t("tools.policy.email.body", { org: "\u0000" })).replace("\u0000", org))}
        ${p(esc(t("tools.policy.email.contents")))}
        <div style="margin:22px 0;"><a href="${esc(b.link)}" style="display:inline-block;background:#F47C20;color:#fff;font-weight:700;font-size:15px;text-decoration:none;padding:13px 28px;border-radius:10px;">${esc(t("tools.policy.email.button"))}</a></div>
        ${p(esc(t("tools.policy.email.next")))}
        ${p(esc(t("tools.policy.email.reply")))}
      </div>
      <div style="background:#F4F7FB;padding:18px 32px;text-align:center;color:#7A8FA6;font-size:12px;line-height:1.6;">
        ${esc(t("tools.policy.email.private"))}
      </div>
    </div>
  </div>`;
  await mailTransport().sendMail({
    from: MAIL_FROM,
    to: b.email,
    subject: t("tools.policy.email.subject", { org: b.orgName }),
    html,
  });
}
