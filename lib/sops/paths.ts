// Admin pages that show the SOP button in the top bar, and which SOP it opens.
// The longest matching path wins. Kept apart from data.ts so the full SOP
// text never reaches the browser bundle (a test checks every key exists).

export const SOP_PATHS: Array<{ path: string; key: string }> = [
  { path: "/admin_pro/scanner-leads", key: "website-scanner" },
  { path: "/admin_pro/scanner-leads/agent-ready", key: "agent-readiness" },
  { path: "/admin_pro/scanner-leads/cyber", key: "cyber-scanner" },
  { path: "/admin_pro/scanner-leads/deliveries", key: "paid-not-received" },
  { path: "/admin_pro/monitor", key: "readiness-monitor" },
  { path: "/admin_pro/blueprints", key: "blueprint-delivery" },
  { path: "/admin_pro/toolkit", key: "blueprint-delivery" },
  { path: "/admin_pro/test-access", key: "tool-test-access" },
  { path: "/admin_pro/tools", key: "tool-test-access" },
  { path: "/admin_pro/prospects", key: "lead-to-client" },
  { path: "/admin_pro/growth/leads", key: "lead-to-client" },
  { path: "/admin_pro/growth/outreach", key: "lead-to-client" },
  { path: "/admin_pro/appointments", key: "lead-to-client" },
  { path: "/admin_pro/service-requests", key: "service-request" },
  { path: "/admin_pro/growth/campaigns", key: "campaign-launch" },
  { path: "/admin_pro/growth/content", key: "campaign-launch" },
  { path: "/admin_pro/reviews", key: "reviews" },
  { path: "/admin_pro/communications/support", key: "learner-support" },
  { path: "/admin_pro/events", key: "live-event" },
  { path: "/admin_pro/learn/live", key: "live-event" },
  { path: "/admin_pro/learn/teams", key: "team-training" },
  { path: "/admin_pro/learn/scholarships", key: "scholarships" },
  { path: "/admin_pro/revenue", key: "refunds" },
  { path: "/admin_pro/team", key: "new-team-member" },
  { path: "/admin_pro/settings/usage", key: "deploy" },
  { path: "/admin_pro/blog", key: "ai-times-article" },
  { path: "/admin_pro/command-center/updates", key: "weekly-review" },
];

/** The SOP for an admin path, or null. */
export function sopForPath(pathname: string | null): string | null {
  if (!pathname || pathname.startsWith("/admin_pro/sops")) return null;
  let best: { path: string; key: string } | null = null;
  for (const p of SOP_PATHS) {
    if ((pathname === p.path || pathname.startsWith(p.path + "/")) && (!best || p.path.length > best.path.length)) best = p;
  }
  return best?.key ?? null;
}
