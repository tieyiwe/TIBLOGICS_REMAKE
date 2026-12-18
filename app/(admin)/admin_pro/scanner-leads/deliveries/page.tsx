import Link from "next/link";
import { getServerSession } from "next-auth";
import { Download, Eye } from "lucide-react";
import prisma from "@/lib/prisma";
import { authOptions } from "@/lib/auth";
import { canCyber } from "@/lib/cyber/access";
import { requireAdminPage } from "../../_lib/admin-page-auth";
import { ensurePaidDeliveryTable, type DeliveryAttachment } from "@/lib/payments/delivery-copy";
import { LOCALE_NAMES, isLocale } from "@/lib/i18n/config";
import ResendButton from "./ResendButton";

// Admin > Tools > Paid deliveries: every paid report and fix kit email, with
// the email as sent, its attachments (regenerated on click) and Resend.

export const dynamic = "force-dynamic";

const PRODUCT: Record<string, string> = { "agent-ready": "AI Agent Readiness", scanner: "Website scan" };
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function DeliveriesPage({ searchParams }: Props) {
  const session = await requireAdminPage();
  const manage = canCyber(session ?? (await getServerSession(authOptions)));
  await ensurePaidDeliveryTable();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 200) : "";
  const ref = typeof sp.ref === "string" ? sp.ref.slice(0, 40) : "";
  const failed = sp.f === "failed";
  const rows = await prisma.paidDelivery.findMany({
    where: {
      ...(ref ? { refId: ref } : {}),
      ...(failed ? { status: "failed" } : {}),
      ...(q ? { OR: [{ toEmail: { contains: q, mode: "insensitive" } }, { host: { contains: q, mode: "insensitive" } }] } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 200,
    select: { id: true, createdAt: true, product: true, kind: true, host: true, toEmail: true, subject: true, attachments: true, locale: true, status: true, error: true },
  });
  const failedCount = await prisma.paidDelivery.count({ where: { status: "failed" } });
  const fmt = (d: Date) => d.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });

  return (
    <div className="space-y-5 p-4 sm:p-6">
      <div>
        <h1 className="font-syne text-2xl font-bold text-[var(--a-ink)]">Paid deliveries</h1>
        <p className="mt-1 max-w-3xl font-dm text-sm text-[var(--a-ink-3)]">
          A copy of every paid report and fix kit email: the email exactly as sent, its files, and Resend. Search by the buyer&rsquo;s email or site when someone writes to say they lost it or never got it.
        </p>
      </div>
      <form className="flex flex-wrap items-center gap-2" method="get">
        <input name="q" defaultValue={q} placeholder="Buyer email or site" className="h-10 w-72 max-w-full rounded-lg border border-[var(--a-border)] bg-[var(--a-surface)] px-3 font-dm text-sm text-[var(--a-ink)]" data-testid="deliveries-search" />
        <button className="h-10 rounded-lg bg-[var(--a-blue)] px-4 font-dm text-sm font-semibold text-white">Search</button>
        <Link href="/admin_pro/scanner-leads/deliveries" className={`rounded-full px-3 py-1.5 font-dm text-sm ${!failed ? "bg-[var(--a-blue)] text-white" : "border border-[var(--a-border)] text-[var(--a-ink-2)]"}`}>All</Link>
        <Link href="/admin_pro/scanner-leads/deliveries?f=failed" className={`rounded-full px-3 py-1.5 font-dm text-sm ${failed ? "bg-[var(--a-blue)] text-white" : "border border-[var(--a-border)] text-[var(--a-ink-2)]"}`}>
          Not delivered ({failedCount})
        </Link>
      </form>
      {rows.length === 0 ? (
        <p className="rounded-2xl border border-[var(--a-border)] bg-[var(--a-surface)] p-6 font-dm text-sm text-[var(--a-ink-3)]">No paid delivery {q || ref || failed ? "matches" : "yet"}.</p>
      ) : (
        <ul className="space-y-3">
          {rows.map((r) => {
            const files = (r.attachments as unknown as DeliveryAttachment[]) ?? [];
            return (
              <li key={r.id} className="rounded-2xl border border-[var(--a-border)] bg-[var(--a-surface)] p-4" data-testid="delivery-row">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-dm text-sm font-bold text-[var(--a-ink)]">
                      {PRODUCT[r.product] ?? r.product} · {r.kind === "kit" ? "Fix kit" : "Full report"} · {r.host ?? "—"}
                    </p>
                    <p className="mt-0.5 break-all font-dm text-xs text-[var(--a-ink-3)]">
                      To {r.toEmail} · {fmt(r.createdAt)} · {isLocale(r.locale) ? LOCALE_NAMES[r.locale] : r.locale}
                    </p>
                  </div>
                  <span className={`rounded-full px-2.5 py-0.5 font-dm text-xs font-semibold ${r.status === "sent" ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`} title={r.error ?? undefined}>
                    {r.status === "sent" ? "Delivered to the mail server" : `Not delivered${r.error ? `: ${r.error.slice(0, 60)}` : ""}`}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Link href={`/admin_pro/scanner-leads/deliveries/${r.id}`} className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--a-border)] px-2.5 py-1.5 font-dm text-xs font-semibold text-[var(--a-blue)] hover:bg-[var(--a-surface-2)]" data-testid="delivery-view">
                    <Eye size={13} aria-hidden /> View email
                  </Link>
                  {files.map((f) => (
                    <a key={f.url} href={f.url} className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--a-border)] px-2.5 py-1.5 font-dm text-xs text-[var(--a-ink-2)] hover:bg-[var(--a-surface-2)]" data-testid="delivery-file">
                      <Download size={13} aria-hidden /> {f.name}
                    </a>
                  ))}
                  {manage && <ResendButton id={r.id} />}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
