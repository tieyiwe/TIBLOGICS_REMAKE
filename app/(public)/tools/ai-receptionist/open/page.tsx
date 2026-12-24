import type { Metadata } from "next";
import { getT } from "@/lib/i18n/server";
import OpenForm from "./OpenForm";

// The way back to a receptionist: from any computer, with the owner's email.
// Linked from the tool page and from every receptionist email.
export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("tools.rcp.open.title"), robots: { index: false, follow: true }, referrer: "no-referrer" };
}

export default async function OpenReceptionistPage() {
  const t = await getT();
  return (
    <div className="min-h-screen bg-[#F4F7FB] pb-24 pt-28 sm:pt-40">
      <div className="mx-auto max-w-xl px-4 sm:px-6">
        <div className="rounded-[26px] bg-white p-6 shadow-[0_0_0_1px_rgba(13,27,42,0.07),0_40px_90px_-45px_rgba(13,27,42,0.4)] sm:p-10">
          <span className="section-tag">{t("tools.rcp.name")}</span>
          <h1 className="mt-3 font-syne text-3xl font-bold leading-tight text-[#0D1B2A]">{t("tools.rcp.open.title")}</h1>
          <p className="mt-3 font-dm text-base leading-relaxed text-[#3A4A5C]">{t("tools.rcp.open.body")}</p>
          <OpenForm />
        </div>
      </div>
    </div>
  );
}
