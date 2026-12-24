import Link from "next/link";
import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { Download } from "lucide-react";
import prisma from "@/lib/prisma";
import { authOptions } from "@/lib/auth";
import { canCyber } from "@/lib/cyber/access";
import { requireAdminPage } from "../../../_lib/admin-page-auth";
import { ensurePaidDeliveryTable, type DeliveryAttachment } from "@/lib/payments/delivery-copy";
import ResendButton from "../ResendButton";

// One paid delivery email, exactly as sent (in a sandboxed frame: no scripts,
// no links that act on admin).

export const dynamic = "force-dynamic";

export default async function DeliveryPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireAdminPage();
  const manage = canCyber(session ?? (await getServerSession(authOptions)));
  await ensurePaidDeliveryTable();
  const { id } = await params;
  if (!/^pd[0-9a-f]{24}$/.test(id)) notFound();
  const d = await prisma.paidDelivery.findUnique({ where: { id } });
  if (!d) notFound();
  const files = (d.attachments as unknown as DeliveryAttachment[]) ?? [];
  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 sm:p-6">
      <div>
        <p className="font-dm text-sm text-[var(--a-ink-3)]"><Link href="/admin_pro/scanner-leads/deliveries" className="hover:underline">Paid deliveries</Link></p>
        <h1 className="mt-1 break-words font-syne text-xl font-bold text-[var(--a-ink)]">{d.subject}</h1>
        <p className="mt-1 break-all font-dm text-sm text-[var(--a-ink-3)]">
          To {d.toEmail} · {d.createdAt.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })} · {d.status === "sent" ? "delivered to the mail server" : `not delivered${d.error ? `: ${d.error}` : ""}`}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {files.map((f) => (
          <a key={f.url} href={f.url} className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--a-border)] px-2.5 py-1.5 font-dm text-xs text-[var(--a-ink-2)] hover:bg-[var(--a-surface-2)]">
            <Download size={13} aria-hidden /> {f.name}
          </a>
        ))}
        {manage && <ResendButton id={d.id} />}
      </div>
      {d.html ? (
        <iframe title="Email as sent" sandbox="" srcDoc={d.html} className="h-[75vh] w-full rounded-2xl border border-[var(--a-border)] bg-white" data-testid="delivery-frame" />
      ) : (
        // Copies older than 6 months are emptied to save storage (app/api/cron/maintenance).
        <p className="rounded-2xl border border-[var(--a-border)] bg-white p-6 font-dm text-sm text-[var(--a-ink-3)]" data-testid="delivery-frame-cleared">
          The copy of this email was cleared after 6 months to save storage. The record above is kept, and Resend sends the email again in full.
        </p>
      )}
    </div>
  );
}
