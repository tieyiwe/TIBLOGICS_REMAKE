import { SOPS } from "./data";

/** The small card data the library list needs (not the full SOP text). */
export function sopCards(area?: string) {
  return SOPS.filter((s) => !area || s.area === area).map((s) => ({
    key: s.key,
    title: s.title,
    summary: s.summary,
    area: s.area,
    duration: s.duration,
    steps: s.steps.length,
    project: !!s.project,
  }));
}
