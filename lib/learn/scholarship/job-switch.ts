import { onTableWrite } from "@/lib/db/write-events";

// The scholarship job (reminders, progress emails, sponsor reports) stays off
// until there is someone to write to: the first sponsor offer, scholarship
// gift or awarded scholarship switches it on (daily). Started in
// instrumentation.ts; does nothing once the job is on.
const TABLES = new Set(["ScholarshipSponsorLead", "ScholarshipDonation", "Scholarship"]);
const g = globalThis as unknown as { __tibScholarSwitch?: boolean };

export function startScholarshipJobSwitch(): void {
  if (g.__tibScholarSwitch) return;
  g.__tibScholarSwitch = true;
  let busy = false;
  onTableWrite((table, sql) => {
    if (busy || !TABLES.has(table) || !/^\s*INSERT/i.test(sql)) return;
    busy = true;
    setTimeout(() => {
      void import("@/lib/cron/plan-store")
        .then((m) => m.switchOnJob("scholarship", "daily"))
        .catch((err) => console.error("[scholarship] could not switch the job on", err))
        .finally(() => (busy = false));
    }, 1_500).unref?.();
  });
}
