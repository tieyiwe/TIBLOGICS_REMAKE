import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminPage } from "../../../_lib/admin-page-auth";
import { SOP_AREAS } from "@/lib/sops/areas";
import { sopCards } from "@/lib/sops/cards";
import SopLibrary from "../../SopLibrary";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ area: string }> };

export default async function SopAreaPage({ params }: Props) {
  await requireAdminPage();
  const { area } = await params;
  const a = SOP_AREAS.find((x) => x.key === area);
  if (!a) notFound();
  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div>
        <p className="font-dm text-sm text-[var(--a-ink-3)]">
          <Link href="/admin_pro/sops" className="hover:underline">SOPs</Link> › {a.label}
        </p>
        <h1 className="mt-1 font-syne text-2xl font-bold text-[var(--a-ink)]">{a.label}</h1>
      </div>
      <SopLibrary sops={sopCards(a.key)} areas={[a]} />
    </div>
  );
}
