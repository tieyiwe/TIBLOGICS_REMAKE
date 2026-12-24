import { YOUTH_SLUGS } from "@/lib/learn/youth";
import { orgTrackLimit } from "@/lib/learn/orgs/config";

// Tracks a team can assign: live, and not the AI-Empowered Youth lanes, which
// are for young people with a parent's consent and are never part of a team
// seat (an adult assigned one would only meet a paywall).
export const TEAM_TRACKS = { status: "live", slug: { notIn: [...YOUTH_SLUGS] } };

/**
 * The tracks one team may use: TEAM_TRACKS, narrowed to an organization
 * deal's programs when it has a list (lib/learn/orgs). Pass Team.settings.
 */
export function teamTrackWhere(settings: unknown) {
  const limit = orgTrackLimit(settings);
  return limit ? { ...TEAM_TRACKS, id: { in: limit } } : TEAM_TRACKS;
}
