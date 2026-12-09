import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getT } from "@/lib/i18n/server";
import { pageMetadata } from "@/lib/seo/meta";
import OrgInquiryForm from "@/components/learn/orgs/OrgInquiryForm";

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale] = await Promise.all([getT(), getLocale()]);
  return pageMetadata({
    path: "/learning-box/organizations",
    locale,
    title: t("learn.org.page.meta.title"),
    absoluteTitle: true,
    description: t("learn.org.page.meta.description"),
    cardKicker: "ARFA · AI Academy",
    keywords: ["AI training for organizations", "AI training for governments", "AI training for NGOs", "ARFA", "TIBLOGICS AI Academy", "AI skills program"],
  });
}

// ARFA for organizations: governments, NGOs, schools and companies asking for
// a custom package for their members. The form lands in Admin > AI Academy >
// Organizations (lib/learn/orgs/inquiries.ts).
export default async function OrganizationsPage() {
  const t = await getT();
  const card = "rounded-2xl border border-[var(--border)] bg-white p-6";
  return (
    <div className="bg-[var(--s2)] pb-20" data-testid="org-page">
      <section className="bg-[var(--ink)] px-4 pb-12 pt-32 text-white sm:pb-14 sm:pt-36">
        <div className="mx-auto max-w-6xl">
          <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#F9A738]">{t("learn.org.page.kicker")}</p>
          <h1 className="mt-3 max-w-4xl text-3xl font-black leading-tight sm:text-5xl">{t("learn.org.page.title")}</h1>
          <p className="mt-4 max-w-3xl text-base leading-relaxed text-white/85 sm:text-lg">{t("learn.org.page.lead")}</p>
          <a href="#request" className="mt-6 inline-flex min-h-12 items-center rounded-full bg-gradient-to-r from-[#F47C4C] to-[#F9A738] px-6 text-sm font-black text-[#131A1B] hover:brightness-105" data-testid="org-hero-cta">
            {t("learn.org.page.cta")} →
          </a>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4">
        <section className="pt-12">
          <h2 className="text-2xl font-black text-[var(--ink)]">{t("learn.org.page.who.title")}</h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <li key={n} className="flex gap-3 rounded-2xl border border-[var(--border)] bg-white p-5 text-sm font-semibold text-[var(--ink)]">
                <span aria-hidden="true" className="text-[var(--orange2)]">✓</span>
                {t(`learn.org.page.who.${n}`)}
              </li>
            ))}
          </ul>
        </section>

        <section className="pt-12">
          <h2 className="text-2xl font-black text-[var(--ink)]">{t("learn.org.page.get.title")}</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className={card}>
                <p className="font-black text-[var(--ink)]">{t(`learn.org.page.get.${n}.title`)}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink2)]">{t(`learn.org.page.get.${n}.body`)}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="pt-12">
          <h2 className="text-2xl font-black text-[var(--ink)]">{t("learn.org.page.how.title")}</h2>
          <ol className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <li key={n} className={card}>
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1B2A5E] text-sm font-black text-white">{n}</span>
                <p className="mt-3 font-black text-[var(--ink)]">{t(`learn.org.page.how.${n}.title`)}</p>
                <p className="mt-1 text-sm leading-relaxed text-[var(--ink2)]">{t(`learn.org.page.how.${n}.body`)}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="request" className="mt-12 scroll-mt-28 rounded-3xl border border-[#F4C9A0] bg-[#FFFBF6] p-6 sm:p-10">
          <h2 className="text-2xl font-black text-[var(--ink)]">{t("learn.org.page.form.title")}</h2>
          <p className="mt-2 text-sm text-[var(--ink2)]">{t("learn.org.page.form.intro")}</p>
          <div className="mt-6">
            <OrgInquiryForm />
          </div>
        </section>

        <p className="mt-8 text-center text-sm text-[var(--ink2)]">
          <Link href="/learning-box#teams" className="font-semibold text-[var(--orange2)] hover:underline">
            {t("learn.org.page.other")}
          </Link>
        </p>
      </div>
    </div>
  );
}
