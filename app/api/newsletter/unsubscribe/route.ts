import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import { clientIp } from "@/lib/geo";
import { verifyNewsletterToken } from "@/lib/newsletter/unsubscribe";

// POST (form) from /unsubscribe: turns the newsletter off for one address,
// then back to the page. A button press, never a plain link visit, so mail
// scanners that open links cannot unsubscribe anyone. Only from this site's
// own page. The result is the same whether or not the address was on the
// list, so the form cannot be used to find out who is subscribed.
export async function POST(req: NextRequest) {
  const back = new URL("/unsubscribe", req.url);
  const origin = req.headers.get("origin");
  if (origin && origin !== req.nextUrl.origin && new URL(origin).host !== req.headers.get("host")) {
    return NextResponse.json({ error: "Cross-site request refused" }, { status: 403 });
  }
  const form = await req.formData().catch(() => null);
  if (!(await checkRateLimit(`newsletter-unsub:${clientIp(req.headers) ?? "unknown"}`, 20, 3_600_000))) {
    back.searchParams.set("result", "error");
    return NextResponse.redirect(back, 303);
  }
  // A signed link (today's emails) or an address from an older email.
  const token = String(form?.get("t") ?? "");
  const email = token ? verifyNewsletterToken(token) : String(form?.get("email") ?? "").trim().toLowerCase().slice(0, 320);
  if (token && !email) {
    back.searchParams.set("result", "error");
    return NextResponse.redirect(back, 303);
  }
  let result = "done";
  if (email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    const r = await prisma.newsletterSubscriber
      .updateMany({ where: { email }, data: { active: false, unsubscribedAt: new Date() } })
      .catch(() => null);
    if (!r) result = "error";
  }
  back.searchParams.set("result", result);
  return NextResponse.redirect(back, 303);
}
