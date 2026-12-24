import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { isMissingContent } from "@/lib/seo/exists";
import { staffGate } from "@/lib/admin/team/proxy-gate";
import { MULTILINGUAL_PATHS, siteLangParam } from "@/lib/seo/site-lang";

// Single edge proxy for both gated areas. Uses getToken directly (rather than
// withAuth) because the two areas need different sign-in destinations:
//   /admin_pro/* → /admin_pro/login   (admins & collaborators)
//   /learn/*     → /learn/login       (TIBLOGICS Learn students)
async function gate(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });

  // ── Admin area ────────────────────────────────────────────────────────────
  if (pathname.startsWith("/admin_pro")) {
    const isPublic =
      pathname === "/admin_pro/login" || pathname.startsWith("/admin_pro/accept-invite");

    // A staff token past its 12-hour lifetime (lib/auth.ts) is treated as no
    // session here, so the person goes straight to the login form.
    const staffLive = !!token?.staffUntil && Number(token.staffUntil) > Date.now();
    const isStaffToken = !!(token && (token.isOwner || token.isAdmin || token.collaboratorId) && !token.studentId && staffLive);

    // Signed-in STAFF hitting the login page → dashboard. A learner session
    // (Learning Box students share this NextAuth instance) must still reach the
    // login page, or someone signed in to /learn could never switch to admin.
    if (pathname === "/admin_pro/login" && isStaffToken) {
      return NextResponse.redirect(new URL("/admin_pro", req.url));
    }
    if (isPublic) return NextResponse.next();

    if (!token || (!token.studentId && !isStaffToken)) {
      const url = new URL("/admin_pro/login", req.url);
      url.searchParams.set("callbackUrl", pathname + search);
      return NextResponse.redirect(url);
    }

    // Students authenticate through the same NextAuth instance as staff, so
    // "has a token" does not mean "is staff". Without this, a signed-in
    // learner could open the admin dashboard. Send them to their own area
    // rather than the admin login, which they could never satisfy anyway.
    if (!isStaffToken) {
      // Signed in, but as a learner: offer the admin login (signing in there
      // replaces the learner session) instead of bouncing to /learn.
      const url = new URL("/admin_pro/login", req.url);
      url.searchParams.set("callbackUrl", pathname + search);
      url.searchParams.set("switch", "learner");
      return NextResponse.redirect(url);
    }
    // Team & Roles: the person's live access decides which admin pages open
    // (lib/admin/access-map.ts), and the visit is logged (throttled).
    const blocked = await staffGate(req, token, "page");
    if (blocked) return blocked;
    return NextResponse.next();
  }

  // ── Admin APIs (and the admin methods of shared routes) ──────────────────
  // Only staff sessions are checked here; anyone else falls through to the
  // route, which answers 401/403 itself or serves the public method.
  if (pathname.startsWith("/api/") && !pathname.startsWith("/api/learn/")) {
    const staffLive = !!token?.staffUntil && Number(token.staffUntil) > Date.now();
    if (token && staffLive && !token.studentId && (token.isOwner || token.isAdmin || token.collaboratorId)) {
      const blocked = await staffGate(req, token, "api");
      if (blocked) return blocked;
    }
    return NextResponse.next();
  }

  // ── TIBLOGICS Learn member area ───────────────────────────────────────────
  if (pathname === "/learn" || pathname.startsWith("/learn/")) {
    const isPublic =
      pathname === "/learn/login" ||
      pathname === "/learn/signup" ||
      pathname.startsWith("/learn/forgot") ||
      // The emailed reset link is opened by someone who cannot sign in.
      pathname.startsWith("/learn/reset") ||
      // Shown to suspended or blocked learners (who have no usable session)
      // and opened from emails without signing in.
      pathname.startsWith("/learn/account-status") ||
      pathname.startsWith("/learn/unsubscribe") ||
      // "Install the ARFA app" instructions, linked from the welcome email
      // and often opened on a phone that has never signed in.
      pathname === "/learn/install";

    if (isPublic) {
      // Already signed in as a student → straight to the dashboard
      const stay = ["/learn/forgot", "/learn/reset", "/learn/account-status", "/learn/unsubscribe", "/learn/install"].some((p) => pathname.startsWith(p));
      if (token?.studentId && !stay) {
        // Honour ?next= (same-site paths only), so a signed-in account sent
        // here from the paid tools goes back to them rather than to Learn.
        // Resolved, then checked by origin: string prefix checks alone let
        // "/\t/evil.com" through (the URL parser drops tabs and newlines,
        // leaving "//evil.com", a different host).
        const next = req.nextUrl.searchParams.get("next");
        let dest = new URL("/learn", req.url);
        if (next && next.startsWith("/")) {
          try {
            const u = new URL(next, req.url);
            if (u.origin === req.nextUrl.origin) dest = u;
          } catch { /* keep /learn */ }
        }
        return NextResponse.redirect(dest);
      }
      return NextResponse.next();
    }

    // Entitlement (active subscription) is re-checked server-side in the
    // member layout — this only blocks signed-out visitors.
    // The owner's admin sign-in also opens the owner's learner account
    // (lib/learn/session.ts), so it is let through; other staff are not.
    const ownerStaff = !token?.studentId && token?.isOwner === true && !!token?.staffUntil && Number(token.staffUntil) > Date.now();
    if (!token?.studentId && !ownerStaff) {
      const url = new URL("/learn/login", req.url);
      url.searchParams.set("next", pathname + search);
      return NextResponse.redirect(url);
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

/** The Learning Box is offered in English and French only (see lib/i18n/config). */
const LEARN_AREA = /^\/(learn|arfa|api\/learn|p|certificates|badges)(\/|$)/;

/** Content pages whose slug is checked before the page streams (lib/seo/exists.ts). */
const CONTENT = /^\/(arfa|store|ai-times|free|lp)\/[^/]+(\/[^/]+)?$/;

export async function proxy(req: NextRequest) {
  // ── Encoded paths ─────────────────────────────────────────────────────────
  // The router serves /api/admin/%6frders as /api/admin/orders, but every
  // permission rule below compares the raw path. An encoded character in a
  // gated area would match no rule and slip past the checks, so such paths
  // are refused outright (no real link to these areas needs one). The same
  // goes for the receptionist chat page: its framing rule is set further down
  // from the raw path, and /receptionist/%41bc... would get none at all.
  const rawPath = req.nextUrl.pathname;
  if (rawPath.includes("%") && /^\/(api|admin_pro|learn|parent|monitor|blueprint|scholarship|sponsor|receptionist)(\/|$|%)/i.test(rawPath.replace(/%2f/gi, "/"))) {
    let decoded = rawPath;
    try {
      decoded = decodeURIComponent(rawPath);
    } catch {
      return new NextResponse(null, { status: 400 });
    }
    if (decoded !== rawPath) return new NextResponse(null, { status: 400 });
  }

  // ── Cross-site writes ─────────────────────────────────────────────────────
  // Staff and learner routes run on the session cookie, and the public forms
  // send email and book slots. A browser-sent write from another site (its
  // Origin or Sec-Fetch-Site says so) is refused before any route runs, so a
  // hostile page cannot drive them from its visitors' browsers. Servers
  // calling us (Stripe, cron) send no Origin and are not affected; the Stripe
  // webhook and cron paths are not in this proxy's matcher anyway.
  if (rawPath.startsWith("/api/") && !["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    // Same rule as sameOrigin() (lib/learn/account-status/admin-auth.ts):
    // the Origin's host must be the host the request was sent to.
    const origin = req.headers.get("origin");
    const site = req.headers.get("sec-fetch-site");
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    let foreign = false;
    if (origin) {
      try {
        foreign = new URL(origin).host !== host;
      } catch {
        foreign = true;
      }
    }
    if (site === "cross-site" || foreign) {
      return NextResponse.json({ error: "Cross-site request refused" }, { status: 403 });
    }
  }

  // The receptionist chat page: framing allowed per bot (lib/receptionist/frame.ts).
  const chat = /^\/receptionist\/([A-Za-z0-9_-]{22})$/.exec(req.nextUrl.pathname);
  if (chat) {
    const { frameAncestorsFor, chatPagePolicy } = await import("@/lib/receptionist/frame");
    const res = NextResponse.next();
    res.headers.set("Content-Security-Policy", chatPagePolicy(await frameAncestorsFor(chat[1])));
    return res;
  }

  // The main marketing pages: ?lang=fr or ?lang=sw renders the whole page in
  // that language (lib/seo/site-lang.ts), so search engines can index each
  // version. No sign-in on these pages, so nothing else to check here. A
  // client-sent x-tib-lang is never trusted: it is always replaced.
  // Swahili is off for now (lib/i18n/config.ts): old ?lang=sw links (pages
  // and AI Times articles) go to the English page, permanently, so search
  // engines drop them.
  if (req.nextUrl.searchParams.get("lang") === "sw" && !req.nextUrl.pathname.startsWith("/api/")) {
    const url = req.nextUrl.clone();
    url.searchParams.delete("lang");
    return NextResponse.redirect(url, 308);
  }
  if (MULTILINGUAL_PATHS.has(req.nextUrl.pathname)) {
    const headers = new Headers(req.headers);
    headers.delete("x-tib-lang");
    const lang = siteLangParam(req.nextUrl.searchParams.get("lang"));
    if (lang) headers.set("x-tib-lang", lang);
    return NextResponse.next({ request: { headers } });
  }
  // A missing track, product, article, magnet or landing page gets a real
  // 404 status. The public layout streams (loading.tsx), so the page itself
  // could only send a 200 with a noindex tag.
  if (CONTENT.test(req.nextUrl.pathname) && (await isMissingContent(req.nextUrl.pathname))) {
    return NextResponse.rewrite(new URL("/__missing__", req.url), { status: 404 });
  }
  const res = await gate(req);
  if (!LEARN_AREA.test(req.nextUrl.pathname) || res.headers.get("location")) return res;
  // Mark Learning Box requests so getLocale() can serve English instead of
  // Swahili there. The rest of the site keeps all three languages.
  const headers = new Headers(req.headers);
  headers.set("x-tib-area", "learn");
  // The page asked for: the member layout lets a learner without a plan into
  // a few pages (free previews, track pages, account settings).
  headers.set("x-tib-path", req.nextUrl.pathname);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: [
    "/", "/services", "/services/get-started", "/ai-visibility", "/about", "/contact", "/book", "/tools", "/tools/scanner", "/tools/ai-agent-ready", "/tools/ai-answers", "/tools/ai-receptionist", "/tools/ai-policy",
    "/tools/calculator", "/tools/readiness-monitor", "/tools/automation-blueprint", "/tools/toolkit-live", "/ai-vs-humans", "/events", "/products", "/tilo-vision-scholarship",
    "/api/admin/:path*", "/api/appointments/:path*", "/api/blog/:path*", "/api/newsletter/:path*", "/api/prospects/:path*",
    "/api/service-requests/:path*", "/api/analytics/realtime", "/api/claude/agents", "/api/contacts", "/api/events/notify",
    "/api/events/register", "/api/partnerships", "/api/scanner-leads", "/api/waitlist",
    "/api/shop/:path*", "/api/sessions/:path*", "/api/tools/:path*", "/api/scanner/:path*", "/api/receptionist/:path*", "/api/book/:path*", "/api/scholarship/:path*", "/api/reviews/:path*", "/api/sponsor/:path*", "/api/monitor/:path*", "/api/blueprint/:path*",
    "/admin_pro/:path*", "/learn/:path*", "/arfa/:path*", "/api/learn/:path*", "/p/:path*", "/certificates/:path*", "/badges/:path*", "/store/:path*", "/ai-times/:path*", "/free/:path*", "/lp/:path*", "/receptionist/:path*"],
};
