import { checkRateLimit } from "@/lib/rate-limit";
import { translatorFor } from "@/lib/i18n/server";
import type { Locale } from "@/lib/i18n/config";
import resend from "@/lib/resend";
import { resubscribeUrl } from "./unsubscribe";

// An address that unsubscribed is never switched back on by a form (anyone
// could type it): its owner gets one email with a signed "subscribe me
// again" link instead. At most one such email per address a day.
export async function askToResubscribe(email: string, locale: Locale): Promise<void> {
  if (!(await checkRateLimit(`newsletter-reconfirm:${email}`, 1, 86_400_000))) return;
  const t = translatorFor(locale);
  const link = resubscribeUrl(email);
  await resend.emails
    .send({
      to: email,
      subject: t("pages.unsubscribe.reconfirm.subject"),
      html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#0D1B2A;">
        <p style="font-size:15px;line-height:1.6;">${t("pages.unsubscribe.reconfirm.body")}</p>
        <p style="margin:24px 0;"><a href="${link}" style="display:inline-block;background:#F47C20;color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:700;">${t("pages.unsubscribe.reconfirm.button")}</a></p>
      </div>`,
    })
    .catch((err: unknown) => console.error("[newsletter] reconfirm email", err instanceof Error ? err.message : err));
}
