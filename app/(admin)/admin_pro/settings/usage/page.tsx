import { requireAdminPage } from "../../_lib/admin-page-auth";
import prisma from "@/lib/prisma";
import { cronStatus, PLAN, TICK_MINUTE } from "@/lib/cron/in-process";

// Hosting usage: what drives the Replit bill that the site controls.
//   - Database storage (billed on the month's peak, history included): the
//     database size and the largest tables.
//   - Database compute (billed for every hour it is awake): the job schedule,
//     which now wakes it once an hour.
// Owner and admins only (lib/admin/access-map.ts).

export const dynamic = "force-dynamic";

const mb = (b: number) => (b >= 1024 ** 3 ? `${(b / 1024 ** 3).toFixed(2)} GB` : `${(b / 1024 ** 2).toFixed(1)} MB`);

export default async function HostingUsagePage() {
  await requireAdminPage();
  const [dbSize, tables, videos] = await Promise.all([
    prisma.$queryRawUnsafe<Array<{ b: bigint }>>(`SELECT pg_database_size(current_database()) AS b`).then((r) => Number(r[0]?.b ?? 0)).catch(() => null),
    prisma
      .$queryRawUnsafe<Array<{ name: string; bytes: bigint; rows: bigint }>>(
        `SELECT c.relname AS name, pg_total_relation_size(c.oid) AS bytes, GREATEST(c.reltuples, 0)::bigint AS rows
         FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
         WHERE c.relkind = 'r' AND n.nspname = 'public' ORDER BY pg_total_relation_size(c.oid) DESC LIMIT 15`,
      )
      .catch(() => []),
    prisma
      .$queryRawUnsafe<Array<{ n: bigint; b: bigint | null }>>(`SELECT count(*) AS n, sum("size") AS b FROM "LessonVideoAsset" WHERE "storage" = 'db'`)
      .then((r) => ({ n: Number(r[0]?.n ?? 0), b: Number(r[0]?.b ?? 0) }))
      .catch(() => null),
  ]);
  const cron = cronStatus();
  const videoStorage = (process.env.VIDEO_STORAGE ?? "").toLowerCase();

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="font-syne text-2xl font-bold text-[var(--a-ink)]">Hosting usage</h1>
        <p className="mt-1 max-w-3xl font-dm text-sm text-[var(--a-ink-3)]">
          What this site controls on the Replit bill. The production database is billed for every hour it is awake (it sleeps after 5 minutes with no
          queries) and for its peak storage each month, history included. Exact charges are on Replit: Settings &gt; Usage.
        </p>
      </div>

      <section className="rounded-2xl border border-[var(--a-border)] bg-[var(--a-surface)] p-5" data-testid="usage-cron">
        <h2 className="font-syne text-lg font-bold text-[var(--a-ink)]">Scheduled jobs</h2>
        {cron.enabled ? (
          <p className="mt-1 font-dm text-sm text-green-700">
            Running inside this server: every job due runs together at minute {TICK_MINUTE} of each hour (UTC). Delete the Replit Scheduled Deployments, they are no longer needed.
          </p>
        ) : (
          <p className="mt-1 font-dm text-sm text-amber-700">
            Off here. Jobs only run if Replit Scheduled Deployments call them. To save credits, add the Secret CRON_IN_PROCESS = 1, republish, then delete
            the Scheduled Deployments.
          </p>
        )}
        {cron.last && (
          <p className="mt-2 break-words font-dm text-xs text-[var(--a-ink-3)]">
            Last batch {new Date(cron.last.at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" })} UTC: {cron.last.results.join(" · ") || "nothing due"}
          </p>
        )}
        <details className="mt-3">
          <summary className="cursor-pointer font-dm text-xs font-semibold text-[var(--a-ink-3)]">Schedule</summary>
          <ul className="mt-2 grid gap-1 font-dm text-xs text-[var(--a-ink-3)] sm:grid-cols-2">
            {PLAN.map(([name, , c]) => (
              <li key={name}>
                {name}: {"hourly" in c ? "hourly" : "everyHours" in c ? `every ${c.everyHours} hours` : `daily at ${String(c.dailyAt).padStart(2, "0")}:${String(TICK_MINUTE).padStart(2, "0")} UTC`}
              </li>
            ))}
          </ul>
        </details>
      </section>

      <section className="rounded-2xl border border-[var(--a-border)] bg-[var(--a-surface)] p-5" data-testid="usage-db">
        <h2 className="font-syne text-lg font-bold text-[var(--a-ink)]">Database storage{dbSize !== null ? `: ${mb(dbSize)}` : ""}</h2>
        <p className="mt-1 font-dm text-xs text-[var(--a-ink-3)]">Largest tables. Logs that only grow are trimmed daily by the maintenance job.</p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[420px] font-dm text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-[.08em] text-[var(--a-ink-3)]">
                <th className="py-2 pr-3">Table</th><th className="py-2 pr-3">Size</th><th className="py-2">Rows (approx.)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--a-border)]">
              {tables.map((t) => (
                <tr key={t.name}>
                  <td className="py-1.5 pr-3 text-[var(--a-ink)]">{t.name}</td>
                  <td className="py-1.5 pr-3">{mb(Number(t.bytes))}</td>
                  <td className="py-1.5 text-[var(--a-ink-3)]">{Number(t.rows).toLocaleString("en-US")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {videos && videos.n > 0 && (
          <p className="mt-3 rounded-lg bg-amber-50 p-3 font-dm text-sm text-amber-800" data-testid="usage-videos-db">
            {videos.n} lesson video files ({mb(videos.b)}) are stored in the database, the most expensive place for them. Make sure Object Storage
            works (Tools &gt; Object Storage) and set the Secret VIDEO_STORAGE = object so new videos never go to the database; regenerate these
            lessons&apos; videos to move them.
          </p>
        )}
        {videoStorage !== "object" && (
          <p className="mt-3 font-dm text-xs text-[var(--a-ink-3)]">Tip: set the Secret VIDEO_STORAGE = object so lesson videos are never stored in the database.</p>
        )}
      </section>
    </div>
  );
}
