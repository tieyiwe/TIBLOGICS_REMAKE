import { requireAdminPage } from "../_lib/admin-page-auth";
import { sopCards } from "@/lib/sops/cards";
import { SOP_AREAS } from "@/lib/sops/areas";
import SopLibrary from "./SopLibrary";

export const dynamic = "force-dynamic";

// Admin > SOPs: every standard operating procedure, by area. Any staff member
// can read them (proxy rule "__staff__"); starting a project needs Command
// Center access, checked on the SOP page and again by the API.

export const metadata = { title: "SOPs" };

export default async function SopsPage() {
  await requireAdminPage();
  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="font-syne text-2xl font-bold text-[var(--a-ink)]">SOPs</h1>
        <p className="mt-1 max-w-3xl font-dm text-sm text-[var(--a-ink-3)]">
          How we deliver each service and run each tool, step by step. Open one to follow its checklist, print it, or start a client project from it. Pages with an SOP show an <strong>SOP</strong> button in the top bar.
        </p>
      </div>
      <SopLibrary sops={sopCards()} areas={SOP_AREAS} />
    </div>
  );
}
