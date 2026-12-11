// The kinds of admin alert, in the order the settings list shows them.
// `gate` is the admin page whose permission decides who may receive it (the
// same rule as the sidebar, components/admin/shell/nav.ts `canSee`).
// `on` is the default for a new device. No imports: shared with the client.

export interface AlertKind {
  key: string;
  label: string;
  desc: string;
  gate: string;
  on: boolean;
}

export const ALERT_KINDS: AlertKind[] = [
  { key: "booking", label: "New bookings", desc: "Someone booked a consultation", gate: "/admin_pro/appointments", on: true },
  { key: "sale", label: "Payments", desc: "Every payment: reports, kits, store, plans, donations", gate: "/admin_pro/revenue", on: true },
  { key: "service_request", label: "Service requests", desc: "A new project request from the website", gate: "/admin_pro/service-requests", on: true },
  { key: "support", label: "Support messages", desc: "A learner or visitor asked for help or replied", gate: "/admin_pro/communications/support", on: true },
  { key: "scholarship", label: "Scholarship", desc: "New applications and sponsor offers", gate: "/admin_pro/learn/scholarships", on: true },
  { key: "org", label: "Organizations", desc: "A school, company or group asked about ARFA", gate: "/admin_pro/learn/organizations", on: true },
  { key: "partnership", label: "Partnerships", desc: "A new partnership application", gate: "/admin_pro/partnerships", on: true },
  { key: "task", label: "My tasks", desc: "Assignments, mentions and due dates for you", gate: "/admin_pro/command-center", on: true },
  { key: "review", label: "Reviews", desc: "A client left a review to approve", gate: "/admin_pro/reviews", on: true },
  { key: "comment", label: "AI Times comments", desc: "A comment is waiting for moderation", gate: "/admin_pro/blog/comments", on: true },
  { key: "waitlist", label: "Waitlist", desc: "Someone joined a product waitlist", gate: "/admin_pro/waitlist", on: false },
  { key: "signup", label: "New ARFA learners", desc: "Each new learner account", gate: "/admin_pro/learn/learners", on: false },
];

export const ALERT_KIND_KEYS = new Set(ALERT_KINDS.map((k) => k.key));

/** Kinds that are off for a device that never changed its settings. */
export const DEFAULT_MUTED = ALERT_KINDS.filter((k) => !k.on).map((k) => k.key);
