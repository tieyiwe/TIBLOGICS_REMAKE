// Organization programs (governments, NGOs, schools, companies) on ARFA.
//
// An organization deal is a comped Team (lib/learn/team) whose settings carry
// an "org" block: the programs (tracks) its members may open, and details for
// staff. Members join by the team's usual invitations; the manager is the
// team owner. Members of an organization limited to some programs open only
// those (lib/learn/session.ts getAccess); "all" opens every team track.

export const ORG_TYPES = ["government", "ngo", "education", "company", "community", "other"] as const;
export type OrgType = (typeof ORG_TYPES)[number];

/** English labels for staff (admin pages and emails). */
export const ORG_TYPE_LABEL: Record<string, string> = {
  government: "Government or public agency",
  ngo: "NGO or foundation",
  education: "University, school or training center",
  company: "Company",
  community: "Association or community group",
  other: "Other",
};

export const ORG_SIZES = ["1-25", "26-100", "101-500", "501-2000", "2000+"] as const;
export type OrgSize = (typeof ORG_SIZES)[number];

export const INQUIRY_STATUSES = ["new", "meeting", "proposal", "won", "lost"] as const;
export type InquiryStatus = (typeof INQUIRY_STATUSES)[number];

export interface OrgSettings {
  kind: "organization";
  orgType: OrgType;
  location: string | null;
  /** "all": every team track. Otherwise the track ids its members may open. */
  programs: "all" | string[];
  /** Access ends after this date (ISO), or never. */
  until: string | null;
  /** The inquiry the deal came from, if any. */
  inquiryId: string | null;
}

const ID = /^[A-Za-z0-9_-]{1,64}$/;

/** The organization block of Team.settings, or null for an ordinary team. Never throws. */
export function readOrg(settings: unknown): OrgSettings | null {
  const s = settings && typeof settings === "object" ? (settings as Record<string, unknown>).org : null;
  if (!s || typeof s !== "object") return null;
  const o = s as Record<string, unknown>;
  if (o.kind !== "organization") return null;
  const programs = o.programs === "all" ? "all" : Array.isArray(o.programs) ? o.programs.filter((x): x is string => typeof x === "string" && ID.test(x)).slice(0, 200) : [];
  return {
    kind: "organization",
    orgType: (ORG_TYPES as readonly string[]).includes(o.orgType as string) ? (o.orgType as OrgType) : "other",
    location: typeof o.location === "string" ? o.location.slice(0, 120) : null,
    programs,
    until: typeof o.until === "string" && !Number.isNaN(Date.parse(o.until)) ? o.until : null,
    inquiryId: typeof o.inquiryId === "string" ? o.inquiryId.slice(0, 64) : null,
  };
}

/** Still inside the deal's dates. */
export function orgActive(org: OrgSettings | null, now = Date.now()): boolean {
  return !org || !org.until || Date.parse(org.until) >= now;
}

/**
 * The tracks a team member may open: null = every team track (an ordinary
 * team, or an organization with "all"). An empty list opens none.
 */
export function orgTrackLimit(settings: unknown): string[] | null {
  const org = readOrg(settings);
  if (!org || org.programs === "all") return null;
  return org.programs;
}
