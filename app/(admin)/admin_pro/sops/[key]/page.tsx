import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarClock, Clock, ExternalLink, UserRound } from "lucide-react";
import { requireAdminPage } from "../../_lib/admin-page-auth";
import { can } from "@/lib/admin/permissions";
import { sopByKey } from "@/lib/sops/data";
import { areaLabel } from "@/lib/sops/areas";
import SopChecklist from "./SopChecklist";
import SopActions from "./SopActions";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ key: string }> };

export async function generateMetadata({ params }: Props) {
  const sop = sopByKey((await params).key);
  return { title: sop ? `SOP: ${sop.title}` : "SOP" };
}

export default async function SopPage({ params }: Props) {
  const session = await requireAdminPage();
  const { key } = await params;
  const sop = sopByKey(key);
  if (!sop) notFound();
  const canProject = !!sop.project && can(session.user, "command_center:manage");
  const card = "rounded-[var(--a-radius-card)] border border-[var(--a-border)] bg-[var(--a-surface)] p-5";

  return (
    <div className="sop-page mx-auto max-w-4xl space-y-5 p-4 sm:p-6" data-testid="sop-page">
      <style>{`@media print {
        .a-sidebar, header, [data-print="hide"], [aria-label="Admin"] { display: none !important; }
        html, body, .admin-root, .admin-root > div, #admin-main { height: auto !important; min-height: 0 !important; overflow: visible !important; display: block !important; }
        body, main, .sop-page { background: #fff !important; margin: 0 !important; padding: 0 !important; max-width: none !important; }
        .sop-page * { box-shadow: none !important; }
        .sop-page section { break-inside: avoid; }
      }`}</style>
      <div>
        <p className="font-dm text-sm text-[var(--a-ink-3)]" data-print="hide">
          <Link href="/admin_pro/sops" className="hover:underline">SOPs</Link> ›{" "}
          <Link href={`/admin_pro/sops/area/${sop.area}`} className="hover:underline">{areaLabel(sop.area)}</Link>
        </p>
        <h1 className="mt-1 font-syne text-2xl font-bold text-[var(--a-ink)]">{sop.title}</h1>
        <p className="mt-1 font-dm text-[15px] text-[var(--a-ink-2)]">{sop.summary}</p>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 font-dm text-[13px] text-[var(--a-ink-3)]">
          <span className="inline-flex items-center gap-1.5"><UserRound size={14} aria-hidden /> {sop.owner}</span>
          <span className="inline-flex items-center gap-1.5"><Clock size={14} aria-hidden /> {sop.duration}</span>
          <span className="inline-flex items-center gap-1.5"><CalendarClock size={14} aria-hidden /> {sop.when}</span>
        </div>
      </div>

      <div data-print="hide">
        <SopActions sopKey={sop.key} title={sop.title} canProject={canProject} hasProject={!!sop.project} />
      </div>

      {sop.before.length > 0 && (
        <section className={card}>
          <h2 className="font-syne text-base font-bold text-[var(--a-ink)]">Before you start</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 font-dm text-sm text-[var(--a-ink-2)]">
            {sop.before.map((b) => <li key={b}>{b}</li>)}
          </ul>
        </section>
      )}

      <SopChecklist sopKey={sop.key} steps={sop.steps} />

      <section className={card}>
        <h2 className="font-syne text-base font-bold text-[var(--a-ink)]">Quality checks before calling it done</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 font-dm text-sm text-[var(--a-ink-2)]">
          {sop.quality.map((q) => <li key={q}>{q}</li>)}
        </ul>
      </section>

      {sop.messages?.map((m) => (
        <section key={m.title} className={card}>
          <h2 className="font-syne text-base font-bold text-[var(--a-ink)]">Message: {m.title}</h2>
          <pre className="mt-2 whitespace-pre-wrap break-words rounded-lg bg-[var(--a-surface-2)] p-3 font-dm text-[13px] leading-relaxed text-[var(--a-ink-2)]" data-testid="sop-message">{m.body}</pre>
        </section>
      ))}

      <section className={card} data-print="hide">
        <h2 className="font-syne text-base font-bold text-[var(--a-ink)]">Where this happens</h2>
        <ul className="mt-2 flex flex-wrap gap-2">
          {sop.links.map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--a-border)] px-3 py-1.5 font-dm text-sm text-[var(--a-blue)] hover:bg-[var(--a-surface-2)]">
                {l.label} <ExternalLink size={13} aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
