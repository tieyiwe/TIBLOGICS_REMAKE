// The stages a service request moves through, from arrival to completion.
// No imports: shared by the server and the admin screens.

export type StageKey = "NEW" | "REPLIED" | "MEETING" | "PROPOSAL" | "IN_PROGRESS" | "COMPLETED" | "LOST" | "CLOSED";
export type StageTone = "neutral" | "success" | "warn" | "danger" | "info" | "orange";

export interface Stage {
  key: StageKey;
  label: string;
  desc: string;
  tone: StageTone;
  /** Still needs work from us (counts as open). */
  open: boolean;
}

export const STAGES: Stage[] = [
  { key: "NEW", label: "New", desc: "Just arrived, not answered yet", tone: "warn", open: true },
  { key: "REPLIED", label: "Replied", desc: "We answered; waiting on them", tone: "info", open: true },
  { key: "MEETING", label: "Meeting", desc: "A call or meeting is booked", tone: "info", open: true },
  { key: "PROPOSAL", label: "Proposal sent", desc: "Scope and price sent", tone: "orange", open: true },
  { key: "IN_PROGRESS", label: "In progress", desc: "Agreed; the work is under way", tone: "orange", open: true },
  { key: "COMPLETED", label: "Completed", desc: "Delivered", tone: "success", open: false },
  { key: "LOST", label: "Lost", desc: "Not going ahead", tone: "neutral", open: false },
  { key: "CLOSED", label: "Closed", desc: "Spam, duplicate or not for us", tone: "neutral", open: false },
];

export const STAGE_KEYS = STAGES.map((s) => s.key);
export const stageOf = (key: string): Stage => STAGES.find((s) => s.key === normalizeStage(key)) ?? STAGES[0];

/** Older rows used other words for the same stages. */
export function normalizeStage(raw: string | null | undefined): StageKey {
  const k = (raw ?? "").toUpperCase();
  if (k === "PENDING") return "NEW";
  if (k === "CONTACTED") return "REPLIED";
  return (STAGE_KEYS as string[]).includes(k) ? (k as StageKey) : "NEW";
}
