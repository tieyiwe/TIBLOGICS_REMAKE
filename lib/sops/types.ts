// Standard operating procedures (Admin > SOPs). Plain data: the library,
// each SOP page, the printable copy and "Start a client project" (which turns
// the steps into a Command Center project, lib/admin/command-center/templates.ts)
// all read lib/sops/data.ts. The top bar's SOP button reads lib/sops/paths.ts
// (a small map, so the full text stays out of the browser bundle).

export type SopArea = "client" | "tools" | "sales" | "academy" | "ops";

export interface SopLink {
  label: string;
  href: string;
}

export interface SopStep {
  title: string;
  /** One or two sentences: why and how. */
  detail?: string;
  /** What "done" means for this step. */
  checks: string[];
  /** The admin page where the step happens. */
  link?: SopLink;
  /** Day the step is due when started as a project (from the start date). */
  due?: number;
}

export interface SopMessage {
  title: string;
  body: string;
}

export interface Sop {
  key: string;
  title: string;
  area: SopArea;
  summary: string;
  /** When to use it. */
  when: string;
  owner: string;
  duration: string;
  /** What you need before starting. */
  before: string[];
  steps: SopStep[];
  /** Checked before the work is called done. */
  quality: string[];
  /** Ready-to-send messages (fill the [brackets]). */
  messages?: SopMessage[];
  links: SopLink[];
  /** Offer "Start a client project from this SOP". */
  project?: { days: number; category: "CLIENT" | "INTERNAL" | "EDUCATION" | "SAAS"; color: string };
}
