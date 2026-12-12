import prisma from "@/lib/prisma";
import { onTableWrite } from "@/lib/db/write-events";
import { pushAdminAlert, type AdminAlert } from "./send";

// Turns new records into admin alerts, whatever code path saved them (a
// form, a webhook, a script): lib/db/write-events.ts reports every INSERT,
// and a moment later the rows created since the last look are read and sent.
// Nothing polls: with no new records there are no queries, so the billed
// database can sleep. Started once per server (instrumentation.ts).
//
// Payments are alerted by lib/payments/sale-alert.ts (one place for every
// payment), not here.

type Loader = (since: Date) => Promise<Array<{ at: Date; alert: AdminAlert }>>;

const short = (first?: string | null, last?: string | null) => [first?.trim(), last?.trim() ? `${last.trim()[0]}.` : ""].filter(Boolean).join(" ") || "Someone";
const words = (s?: string | null) => (s ?? "").replace(/[_-]+/g, " ").trim();

const LOADERS: Record<string, Loader> = {
  Appointment: async (since) =>
    (
      await prisma.appointment.findMany({
        where: { createdAt: { gt: since } },
        orderBy: { createdAt: "asc" },
        take: 10,
        select: { id: true, firstName: true, lastName: true, serviceType: true, date: true, timeSlot: true, createdAt: true },
      })
    ).map((r) => ({
      at: r.createdAt,
      alert: {
        kind: "booking",
        title: `New booking: ${short(r.firstName, r.lastName)}`,
        body: `${r.date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" })}, ${r.timeSlot} · ${words(r.serviceType)}`,
        href: "/admin_pro/appointments",
        tag: `booking-${r.id}`,
      },
    })),
  ServiceRequest: async (since) =>
    (
      await prisma.serviceRequest.findMany({
        where: { createdAt: { gt: since } },
        orderBy: { createdAt: "asc" },
        take: 10,
        select: { id: true, firstName: true, lastName: true, service: true, createdAt: true },
      })
    ).map((r) => ({ at: r.createdAt, alert: { kind: "service_request", title: `Service request: ${short(r.firstName, r.lastName)}`, body: words(r.service), href: `/admin_pro/service-requests?open=${r.id}`, tag: `sr-${r.id}` } })),
  PartnershipApplication: async (since) =>
    (
      await prisma.partnershipApplication.findMany({ where: { createdAt: { gt: since } }, orderBy: { createdAt: "asc" }, take: 10, select: { id: true, businessName: true, createdAt: true } })
    ).map((r) => ({ at: r.createdAt, alert: { kind: "partnership", title: "New partnership application", body: r.businessName, href: "/admin_pro/partnerships", tag: `partner-${r.id}` } })),
  WaitlistEntry: async (since) =>
    (await prisma.waitlistEntry.findMany({ where: { createdAt: { gt: since } }, orderBy: { createdAt: "asc" }, take: 10, select: { id: true, product: true, createdAt: true } })).map((r) => ({
      at: r.createdAt,
      alert: { kind: "waitlist", title: "New waitlist sign-up", body: words(r.product), href: "/admin_pro/waitlist", tag: `wait-${r.id}` },
    })),
  SupportEntry: async (since) => {
    const rows = await prisma.supportEntry.findMany({
      where: { createdAt: { gt: since }, kind: { in: ["learner", "visitor"] } },
      orderBy: { createdAt: "asc" },
      take: 10,
      select: { ticketId: true, authorName: true, createdAt: true },
    });
    if (!rows.length) return [];
    const tickets = await prisma.supportTicket.findMany({ where: { id: { in: rows.map((r) => r.ticketId) } }, select: { id: true, name: true, subject: true, createdAt: true } });
    const byId = new Map(tickets.map((t) => [t.id, t]));
    return rows.map((r) => {
      const t = byId.get(r.ticketId);
      const fresh = !!t && r.createdAt.getTime() - t.createdAt.getTime() < 30_000;
      return {
        at: r.createdAt,
        alert: {
          kind: "support",
          title: `${fresh ? "New support request" : "Support reply"}: ${(t?.name ?? r.authorName ?? "Someone").split(" ")[0]}`,
          body: t?.subject ?? "",
          href: "/admin_pro/communications/support",
          tag: `support-${r.ticketId}`,
        },
      };
    });
  },
  ScholarshipApplication: async (since) =>
    (await prisma.scholarshipApplication.findMany({ where: { createdAt: { gt: since } }, orderBy: { createdAt: "asc" }, take: 10, select: { id: true, name: true, country: true, createdAt: true } })).map((r) => ({
      at: r.createdAt,
      alert: { kind: "scholarship", title: `Scholarship application: ${r.name.split(" ")[0]}`, body: r.country ?? "Tilo Vision Scholarship", href: "/admin_pro/learn/scholarships", tag: `schapp-${r.id}` },
    })),
  ScholarshipSponsorLead: async (since) =>
    (await prisma.scholarshipSponsorLead.findMany({ where: { createdAt: { gt: since } }, orderBy: { createdAt: "asc" }, take: 10, select: { id: true, name: true, orgName: true, createdAt: true } })).map((r) => ({
      at: r.createdAt,
      alert: { kind: "scholarship", title: "New scholarship sponsor offer", body: r.orgName || r.name.split(" ")[0], href: "/admin_pro/learn/scholarships", tag: `sponsor-${r.id}` },
    })),
  OrgInquiry: async (since) =>
    (await prisma.orgInquiry.findMany({ where: { createdAt: { gt: since } }, orderBy: { createdAt: "asc" }, take: 10, select: { id: true, orgName: true, members: true, createdAt: true } })).map((r) => ({
      at: r.createdAt,
      alert: { kind: "org", title: `Organization inquiry: ${r.orgName}`, body: `${r.members} people`, href: `/admin_pro/learn/organizations/${r.id}`, tag: `org-${r.id}` },
    })),
  Testimonial: async (since) =>
    (
      await prisma.testimonial.findMany({ where: { createdAt: { gt: since }, addedByStaff: false }, orderBy: { createdAt: "asc" }, take: 10, select: { id: true, name: true, rating: true, createdAt: true } })
    ).map((r) => ({ at: r.createdAt, alert: { kind: "review", title: `New ${r.rating}-star review to approve`, body: r.name.split(" ")[0], href: "/admin_pro/reviews", tag: `review-${r.id}` } })),
  ArticleComment: async (since) =>
    (
      await prisma.articleComment.findMany({ where: { createdAt: { gt: since }, status: "pending" }, orderBy: { createdAt: "asc" }, take: 10, select: { id: true, authorName: true, postSlug: true, createdAt: true } })
    ).map((r) => ({ at: r.createdAt, alert: { kind: "comment", title: "Comment waiting for moderation", body: `${r.authorName.split(" ")[0]} on ${words(r.postSlug)}`, href: "/admin_pro/blog/comments", tag: `comment-${r.id}` } })),
  Student: async (since) =>
    (await prisma.student.findMany({ where: { createdAt: { gt: since } }, orderBy: { createdAt: "asc" }, take: 10, select: { id: true, name: true, createdAt: true } })).map((r) => ({
      at: r.createdAt,
      alert: { kind: "signup", title: "New ARFA learner", body: (r.name ?? "").split(" ")[0] || "A new learner joined", href: "/admin_pro/learn/learners", tag: `signup-${r.id}` },
    })),
  // Leads: the contact form and the AI advisor (not ones staff typed in)...
  Prospect: async (since) =>
    (
      await prisma.prospect.findMany({ where: { createdAt: { gt: since }, NOT: { source: "MANUAL" } }, orderBy: { createdAt: "asc" }, take: 10, select: { id: true, name: true, business: true, source: true, createdAt: true } })
    ).map((r) => ({
      at: r.createdAt,
      alert: { kind: "lead", title: `New lead: ${short(...(r.name.trim().split(/\s+/) as [string, string?]))}`, body: [r.business, words(r.source).toLowerCase()].filter(Boolean).join(" · "), href: "/admin_pro/prospects", tag: `prospect-${r.id}` },
    })),
  // ...and website scans that left an email address.
  ScannerLead: async (since) =>
    (
      await prisma.scannerLead.findMany({ where: { createdAt: { gt: since }, email: { not: null } }, orderBy: { createdAt: "asc" }, take: 10, select: { id: true, url: true, overallScore: true, createdAt: true } })
    ).map((r) => {
      let host = r.url;
      try {
        host = new URL(r.url).hostname.replace(/^www\./, "");
      } catch {}
      return { at: r.createdAt, alert: { kind: "lead", title: "Scanner lead with an email", body: `${host} · score ${r.overallScore}`, href: "/admin_pro/scanner-leads", tag: `scan-${r.id}` } };
    }),
  EventRegistration: async (since) =>
    (
      await prisma.eventRegistration.findMany({ where: { createdAt: { gt: since } }, orderBy: { createdAt: "asc" }, take: 10, select: { id: true, firstName: true, lastName: true, eventName: true, createdAt: true } })
    ).map((r) => ({ at: r.createdAt, alert: { kind: "event", title: `Event registration: ${short(r.firstName, r.lastName)}`, body: r.eventName, href: "/admin_pro/events", tag: `event-${r.id}` } })),
  CapstoneSubmission: async (since) =>
    (
      await prisma.capstoneSubmission.findMany({
        where: { createdAt: { gt: since } },
        orderBy: { createdAt: "asc" },
        take: 10,
        select: { id: true, createdAt: true, student: { select: { name: true } }, capstone: { select: { track: { select: { title: true } } } } },
      })
    ).map((r) => ({
      at: r.createdAt,
      alert: { kind: "capstone", title: `Capstone to review: ${(r.student?.name ?? "").split(" ")[0] || "a learner"}`, body: r.capstone?.track?.title ?? "", href: "/admin_pro/learn", tag: `capstone-${r.id}` },
    })),
  CommunityReport: async (since) =>
    (await prisma.communityReport.findMany({ where: { createdAt: { gt: since } }, orderBy: { createdAt: "asc" }, take: 10, select: { id: true, reason: true, targetType: true, createdAt: true } })).map((r) => ({
      at: r.createdAt,
      alert: { kind: "community", title: `Reported ${words(r.targetType) || "post"} in the community`, body: words(r.reason), href: "/admin_pro/learn/community", tag: `creport-${r.id}` },
    })),
  ArticleCommentReport: async (since) =>
    (await prisma.articleCommentReport.findMany({ where: { createdAt: { gt: since } }, orderBy: { createdAt: "asc" }, take: 10, select: { commentId: true, reason: true, createdAt: true } })).map((r) => ({
      at: r.createdAt,
      alert: { kind: "comment", title: "AI Times comment reported", body: words(r.reason), href: "/admin_pro/blog/comments", tag: `report-${r.commentId}` },
    })),
  PmNotification: async (since) =>
    (
      await prisma.pmNotification.findMany({ where: { createdAt: { gt: since } }, orderBy: { createdAt: "asc" }, take: 20, select: { id: true, recipientId: true, kind: true, title: true, body: true, href: true, createdAt: true } })
    ).map((r) => ({
      at: r.createdAt,
      alert: { kind: "task", title: r.title, body: r.body ?? "", href: r.href.startsWith("/admin_pro") ? r.href : "/admin_pro/command-center/my-work", to: r.recipientId, tag: `pm-${r.id}` },
    })),
};

const g = globalThis as unknown as { __tibPushWatch?: { since: Record<string, Date>; timers: Record<string, ReturnType<typeof setTimeout>>; busy: Record<string, boolean>; again: Record<string, boolean> } };

async function check(table: string) {
  const st = g.__tibPushWatch!;
  if (st.busy[table]) {
    st.again[table] = true;
    return;
  }
  st.busy[table] = true;
  try {
    const rows = await LOADERS[table](st.since[table]);
    for (const r of rows) if (r.at > st.since[table]) st.since[table] = r.at;
    for (const r of rows) await pushAdminAlert(r.alert);
  } catch (err) {
    console.error("[push/watch]", table, err);
  } finally {
    st.busy[table] = false;
    if (st.again[table]) {
      st.again[table] = false;
      void check(table);
    }
  }
}

/** Starts watching (once per process). Alerts cover records made from now on. */
export async function startPushWatch(): Promise<void> {
  if (g.__tibPushWatch) return;
  let start = new Date();
  try {
    // The database's clock decides createdAt, so start from it.
    const [{ now }] = await prisma.$queryRawUnsafe<{ now: Date }[]>(`SELECT now() AS now`);
    start = new Date(now);
  } catch {
    /* the app clock is close enough */
  }
  const since: Record<string, Date> = {};
  for (const t of Object.keys(LOADERS)) since[t] = start;
  g.__tibPushWatch = { since, timers: {}, busy: {}, again: {} };
  onTableWrite((table, sql) => {
    if (!LOADERS[table] || !/^\s*INSERT/i.test(sql)) return;
    const st = g.__tibPushWatch!;
    // After the writing transaction has surely committed; a burst is one look.
    if (st.timers[table]) return;
    st.timers[table] = setTimeout(() => {
      delete st.timers[table];
      void check(table);
    }, 1500);
    st.timers[table].unref?.();
  });
}
