import Link from "next/link";
import { Clock } from "lucide-react";
import { PageHeader } from "@/components/admin/ui";
import { cn } from "@/lib/utils";
import { requireAdminPage } from "../_lib/admin-page-auth";
import { listRequests } from "@/lib/service-requests/service";
import { STAGES } from "@/lib/service-requests/stages";
import RequestsBoard from "./RequestsBoard";

// Admin › Requests › Service requests: a pipeline from arrival to completion,
// with filters in the address (so a filtered view can be bookmarked).
export const dynamic = "force-dynamic";
export const metadata = { title: "Service requests" };

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function ServiceRequestsPage({ searchParams }: { searchParams: Promise<SP> }) {
  await requireAdminPage();
  const sp = await searchParams;
  const f = {
    stage: one(sp.stage) || "OPEN",
    q: one(sp.q).trim().slice(0, 100),
    service: one(sp.service).slice(0, 200),
    days: Number(one(sp.days)) || 0,
    waiting: one(sp.waiting) === "1",
    sort: one(sp.sort) === "old" ? ("old" as const) : ("new" as const),
  };
  const { rows, counts, services, waiting } = await listRequests(f);
  const keep = (over: Record<string, string>) => {
    const p = new URLSearchParams();
    if (f.q) p.set("q", f.q);
    if (f.service) p.set("service", f.service);
    if (f.days) p.set("days", String(f.days));
    if (f.sort === "old") p.set("sort", "old");
    for (const [k, v] of Object.entries(over)) v ? p.set(k, v) : p.delete(k);
    const s = p.toString();
    return `/admin_pro/service-requests${s ? `?${s}` : ""}`;
  };
  const oldest = f.waiting ? rows[0] : null;
  const tabs: { key: string; label: string; n: number }[] = [
    { key: "OPEN", label: "Open", n: counts.OPEN },
    ...STAGES.map((s) => ({ key: s.key, label: s.label, n: counts[s.key] })),
    { key: "ALL", label: "All", n: counts.ALL },
  ];
  const control = "h-10 rounded-[var(--a-radius-control)] border border-[var(--a-border-strong)] bg-white px-3 font-dm text-[14px] text-[var(--a-ink)]";

  return (
    <div className="space-y-5">
      <PageHeader title="Service requests" subtitle="Project requests from the website, from the first reply to delivery. Move each one along as it progresses." className="mb-0" />

      {/* Waiting for a reply */}
      {waiting > 0 && !f.waiting ? (
        <Link
          href={keep({ waiting: "1", stage: "" })}
          className="flex items-center gap-3 rounded-[var(--a-radius-card)] border border-[#F1D9C3] bg-[var(--a-orange-bg)] px-5 py-3.5 font-dm text-[14px] text-[var(--a-ink)] transition-shadow hover:shadow-[var(--a-shadow-raise)]"
          data-testid="requests-waiting"
        >
          <Clock size={17} className="text-[var(--a-orange-text)]" aria-hidden />
          <span className="flex-1">
            <strong className="font-semibold">{waiting}</strong> request{waiting === 1 ? "" : "s"} waiting for a reply
          </span>
          <span className="font-semibold text-[var(--a-orange-text)]">Answer them, oldest first →</span>
        </Link>
      ) : null}

      {/* The pipeline: one tab per stage, with counts */}
      <nav aria-label="Stages" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]" data-testid="requests-stages">
        {f.waiting ? (
          <Link href={keep({ stage: "OPEN", waiting: "" })} className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[var(--a-orange-text)] px-3.5 py-2 font-dm text-[13px] font-semibold text-white">
            Waiting for a reply · {waiting} <span aria-hidden>×</span>
          </Link>
        ) : null}
        {tabs.map((t) => {
          const on = !f.waiting && f.stage === t.key;
          return (
            <Link
              key={t.key}
              href={keep({ stage: t.key, waiting: "" })}
              aria-current={on ? "page" : undefined}
              className={cn(
                "inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 font-dm text-[13px] font-semibold transition-colors",
                on ? "border-[var(--a-ink)] bg-[var(--a-ink)] text-white" : "border-[var(--a-border)] bg-white text-[var(--a-ink-2)] hover:border-[var(--a-border-strong)]",
              )}
            >
              {t.label}
              <span className={cn("rounded-full px-1.5 text-[11.5px] tabular-nums", on ? "bg-white/15" : "bg-[var(--a-surface-2)] text-[var(--a-ink-3)]")}>{t.n}</span>
            </Link>
          );
        })}
      </nav>

      {/* Filters (GET form: works without script, keeps the stage) */}
      <form method="get" className="flex flex-wrap items-end gap-2.5" data-testid="requests-filters">
        <input type="hidden" name="stage" value={f.waiting ? "" : f.stage} />
        {f.waiting ? <input type="hidden" name="waiting" value="1" /> : null}
        <label className="min-w-0 flex-1 basis-56">
          <span className="sr-only">Search</span>
          <input name="q" defaultValue={f.q} placeholder="Search name, email, company or project" className={cn(control, "w-full")} data-testid="requests-q" />
        </label>
        <label>
          <span className="sr-only">Service</span>
          <select name="service" defaultValue={f.service} className={control} data-testid="requests-service">
            <option value="">All services</option>
            {services.map((s) => (
              <option key={s} value={s}>
                {s.replace(/_/g, " ")}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="sr-only">Received</span>
          <select name="days" defaultValue={String(f.days || "")} className={control} data-testid="requests-days">
            <option value="">Any time</option>
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
            <option value="365">Last 12 months</option>
          </select>
        </label>
        <label>
          <span className="sr-only">Order</span>
          <select name="sort" defaultValue={f.sort} className={control}>
            <option value="new">Newest first</option>
            <option value="old">Oldest first</option>
          </select>
        </label>
        <button type="submit" className="h-10 rounded-[var(--a-radius-control)] bg-[var(--a-ink)] px-4 font-dm text-[13.5px] font-semibold text-white hover:bg-[var(--a-navy)]" data-testid="requests-apply">
          Apply
        </button>
        {f.q || f.service || f.days || f.sort === "old" ? (
          <Link href={`/admin_pro/service-requests?stage=${f.waiting ? "OPEN" : f.stage}`} className="h-10 px-2 font-dm text-[13.5px] font-semibold leading-10 text-[var(--a-ink-3)] hover:text-[var(--a-ink)]">
            Clear
          </Link>
        ) : null}
      </form>

      {oldest ? (
        <p className="font-dm text-[13px] text-[var(--a-ink-3)]">Oldest first. Replying moves a request to &ldquo;Replied&rdquo;.</p>
      ) : null}

      <RequestsBoard rows={rows} />
    </div>
  );
}
