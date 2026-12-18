// "Become a sponsor" choices, shared by the form (client) and the server
// (./sponsor-leads.ts). No imports: safe in the browser.
export const SPONSOR_KINDS = ["individual", "company", "foundation", "government", "ngo", "other"] as const;
export type SponsorKind = (typeof SPONSOR_KINDS)[number];
export const SPONSOR_SUPPORT = ["one", "few", "many", "community", "unsure"] as const;
export type SponsorSupport = (typeof SPONSOR_SUPPORT)[number];
export const LEAD_STATUSES = ["new", "contacted", "active", "declined"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];
