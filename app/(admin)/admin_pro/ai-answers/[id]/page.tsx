import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import prisma from "@/lib/prisma";
import { requireAdminPage } from "../../_lib/admin-page-auth";
import { ensureAnswersTables } from "@/lib/answers/db";
import { viewOf } from "@/lib/answers/service";
import ClientMessages from "@/components/i18n/ClientMessages";
import ResultView from "@/components/answers/ResultView";

// One check, as the customer sees it (read-only: no polling, no offer).
export const dynamic = "force-dynamic";

export default async function AiAnswerAdminDetail({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminPage();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  await ensureAnswersTables();
  const row = await prisma.answerCheck.findUnique({ where: { id } });
  if (!row) notFound();
  return (
    <div className="space-y-4">
      <Link href="/admin_pro/ai-answers" className="inline-flex items-center gap-1.5 text-[13px] text-[var(--a-blue)] hover:underline">
        <ArrowLeft size={14} aria-hidden /> All checks
      </Link>
      <div className="rounded-2xl bg-[#F4F7FB] p-4 sm:p-6">
        <ClientMessages area="tools">
          <ResultView initial={viewOf(row)} />
        </ClientMessages>
      </div>
    </div>
  );
}
