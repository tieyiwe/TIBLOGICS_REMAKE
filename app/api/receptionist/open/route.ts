import { NextRequest, NextResponse, after } from "next/server";
import { z } from "zod";
import { clientIp } from "@/lib/client-ip";
import { checkRateLimit } from "@/lib/rate-limit";
import { csrfGuard } from "@/lib/learn/account-status/admin-auth";
import { getLocale, translatorFor } from "@/lib/i18n/server";
import { openLinksFor, redeemKey } from "@/lib/receptionist/recover";
import { sendOpenLinksEmail } from "@/lib/receptionist/email";

// POST { email }: emails that address the way back to its receptionists. The
// answer is always the same, so it never tells whether an address is known.
// POST { key }: uses the emailed key and answers with the new private link.

const Body = z.union([
  z.object({ key: z.string().max(200) }),
  z.object({ email: z.string().trim().toLowerCase().max(200).email() }),
]);

export async function POST(req: NextRequest) {
  const bad = csrfGuard(req);
  if (bad) return bad;
  const locale = await getLocale();
  const t = translatorFor(locale);
  const ip = clientIp(req.headers);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: t("tools.rcp.err.email") }, { status: 400 });

  if ("key" in parsed.data) {
    if (!(await checkRateLimit(`rcp-open-key:${ip}`, 20, 3_600_000))) return NextResponse.json({ error: t("tools.rcp.err.slowDown") }, { status: 429 });
    const opened = await redeemKey(parsed.data.key);
    return opened ? NextResponse.json(opened) : NextResponse.json({ error: t("tools.rcp.open.expired") }, { status: 410 });
  }

  const { email } = parsed.data;
  if (!(await checkRateLimit(`rcp-open:${ip}`, 6, 3_600_000))) {
    return NextResponse.json({ error: t("tools.rcp.err.slowDown") }, { status: 429 });
  }
  // Over the address's own limit the answer stays the same: nothing to learn.
  if (await checkRateLimit(`rcp-open-to:${email}`, 3, 3_600_000)) {
    // After the response: its timing says nothing either.
    after(async () => {
      try {
        const bots = await openLinksFor(email);
        // The site-wide ceiling counts emails really sent. Counted per
        // request, anyone could use it up with made-up addresses and leave
        // every owner without a way back in for the day.
        if (bots.length && (await checkRateLimit("rcp-open:global", 300, 86_400_000))) await sendOpenLinksEmail({ to: email, locale: locale === "fr" ? "fr" : "en", bots });
      } catch (err) {
        console.error("[receptionist/open]", err instanceof Error ? err.message : err);
      }
    });
  }
  return NextResponse.json({ ok: true });
}
