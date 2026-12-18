// The kinds of admin alert, in the order the settings list shows them.
// `gate` is the main admin page for the kind: the settings list shows a kind
// to people who may open that page. Each alert is then sent only to people
// who may open the page that alert links to (lib/admin/push/send.ts), so a
// kind fed by several pages (leads) reaches each person for what they see.
// `on` is the default for a new device. No imports: shared with the client.

export interface AlertKind {
  key: string;
  label: string;
  desc: string;
  gate: string;
  on: boolean;
}

export const ALERT_KINDS: AlertKind[] = [
  // Money
  { key: "sale", label: "Payments", desc: "Every payment: scans, reports, kits, store, plans, donations, sponsorships", gate: "/admin_pro/revenue", on: true },
  { key: "billing", label: "Refunds and payment problems", desc: "Refunds, disputes and failed subscription renewals", gate: "/admin_pro/revenue", on: true },
  // Clients
  { key: "booking", label: "Bookings", desc: "New consultations, and clients who can't make it", gate: "/admin_pro/appointments", on: true },
  { key: "service_request", label: "Service requests", desc: "A new project request from the website", gate: "/admin_pro/service-requests", on: true },
  { key: "lead", label: "New leads", desc: "Contact form, advisor and scanner leads who left an email", gate: "/admin_pro/prospects", on: true },
  { key: "partnership", label: "Partnerships", desc: "A new partnership application", gate: "/admin_pro/partnerships", on: true },
  { key: "review", label: "Reviews", desc: "A client left a review to approve", gate: "/admin_pro/reviews", on: true },
  { key: "event", label: "Event registrations", desc: "Someone registered for an event or training", gate: "/admin_pro/events", on: true },
  { key: "waitlist", label: "Waitlist", desc: "Someone joined a product waitlist", gate: "/admin_pro/waitlist", on: true },
  // ARFA
  { key: "signup", label: "New ARFA learners", desc: "Each new learner account", gate: "/admin_pro/learn/learners", on: true },
  { key: "support", label: "Support messages", desc: "A learner or visitor asked for help or replied", gate: "/admin_pro/communications/support", on: true },
  { key: "scholarship", label: "Scholarship", desc: "New applications and sponsor offers", gate: "/admin_pro/learn/scholarships", on: true },
  { key: "org", label: "Organizations", desc: "A school, company or group asked about ARFA", gate: "/admin_pro/learn/organizations", on: true },
  { key: "capstone", label: "Capstones to review", desc: "A learner submitted a capstone project", gate: "/admin_pro/learn", on: true },
  { key: "community", label: "Reported community posts", desc: "A learner reported a post in the ARFA community", gate: "/admin_pro/learn/community", on: true },
  // Content and team
  { key: "comment", label: "AI Times comments", desc: "A comment is waiting for moderation, or was reported", gate: "/admin_pro/blog/comments", on: true },
  { key: "task", label: "My tasks", desc: "Assignments, mentions and due dates for you", gate: "/admin_pro/command-center", on: true },
];

export const ALERT_KIND_KEYS = new Set(ALERT_KINDS.map((k) => k.key));

/** Kinds that are off for a device that never changed its settings. */
export const DEFAULT_MUTED = ALERT_KINDS.filter((k) => !k.on).map((k) => k.key);
