import type { SopArea } from "./types";

export const SOP_AREAS: Array<{ key: SopArea; label: string; description: string }> = [
  { key: "client", label: "Client services", description: "Delivering each TIBLOGICS service, from kickoff to handover." },
  { key: "tools", label: "Scanners & tools", description: "Turning a scan or a tool result into work for a client." },
  { key: "sales", label: "Sales & growth", description: "From a new lead to a signed client, and the campaigns that bring them." },
  { key: "academy", label: "ARFA · AI Academy", description: "Learners, live training and scholarships." },
  { key: "ops", label: "Operations", description: "Running the platform: deploys, money, the team and the weekly review." },
];

export const areaLabel = (a: string) => SOP_AREAS.find((x) => x.key === a)?.label ?? a;
