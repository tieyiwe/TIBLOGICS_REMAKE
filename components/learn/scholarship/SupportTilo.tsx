import { HandHeart, Handshake, Eye, Users } from "lucide-react";
import { getT } from "@/lib/i18n/server";
import { DonateInline } from "@/components/donate/Donate";
import SponsorForm from "./SponsorForm";

const card = "rounded-2xl border border-[var(--border)] bg-white p-6";

/** Why the Tilo Vision Scholarship exists, how it is funded, and accountability to sponsors. */
export async function TiloMission() {
  const t = await getT();
  return (
    <div className="space-y-10" data-testid="tilo-mission">
      <section className="grid gap-6 rounded-3xl bg-gradient-to-br from-[#1B2A5E] to-[#27407F] p-6 text-white sm:p-10 lg:grid-cols-[1fr_1fr] lg:items-center">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[#F9A738]">{t("learn.tilo.why.kicker")}</p>
          <h2 className="mt-2 text-2xl font-black sm:text-3xl">{t("learn.tilo.why.title")}</h2>
        </div>
        <div className="space-y-3 text-sm leading-relaxed text-white/85 sm:text-base">
          <p>{t("learn.tilo.why.p1")}</p>
          <p>{t("learn.tilo.why.p2")}</p>
        </div>
      </section>

      <section>
        <h2 className="text-xl font-black text-[var(--ink)] sm:text-2xl">{t("learn.tilo.fund.title")}</h2>
        <ol className="mt-4 grid gap-4 md:grid-cols-3">
          {[
            [1, HandHeart],
            [2, Handshake],
            [3, Users],
          ].map(([n, Icon]) => {
            const I = Icon as typeof HandHeart;
            return (
              <li key={n as number} className={card}>
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#FFF1E3] text-[var(--orange2)]">
                  <I size={20} aria-hidden />
                </span>
                <p className="mt-3 font-black text-[var(--ink)]">{t(`learn.tilo.fund.${n}.title`)}</p>
                <p className="mt-1 text-sm leading-relaxed text-[var(--ink2)]">{t(`learn.tilo.fund.${n}.body`)}</p>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className={card}>
          <p className="flex items-center gap-2 font-black text-[var(--ink)]">
            <Eye size={18} className="text-[var(--orange2)]" aria-hidden /> {t("learn.tilo.trust.title")}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-[var(--ink2)]">{t("learn.tilo.trust.body")}</p>
          <p className="mt-2 text-xs leading-relaxed text-[var(--ink3)]">{t("learn.tilo.trust.privacy")}</p>
        </div>
        <div className={card}>
          <p className="flex items-center gap-2 font-black text-[var(--ink)]">
            <Handshake size={18} className="text-[var(--orange2)]" aria-hidden /> {t("learn.tilo.partners.title")}
          </p>
          <p className="mt-2 text-sm leading-relaxed text-[var(--ink2)]">{t("learn.tilo.partners.body")}</p>
          <a href="#sponsor" className="mt-3 inline-flex text-sm font-bold text-[var(--orange2)] hover:underline" data-testid="tilo-partner-cta">
            {t("learn.tilo.partners.cta")} →
          </a>
        </div>
      </section>
    </div>
  );
}

/** Two ways to help: become a sponsor (form), or just give (donate box with name and email). */
export async function TiloSupport({ from }: { from: "arfa" | "scholarship" }) {
  const t = await getT();
  return (
    <section id="support" className="scroll-mt-40" data-testid="tilo-support">
      <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-[var(--orange2)]">{t("learn.tilo.support.kicker")}</p>
      <h2 className="mt-1 text-2xl font-black text-[var(--ink)] sm:text-3xl">{t("learn.tilo.support.title")}</h2>
      <p className="mt-2 text-sm text-[var(--ink2)] sm:text-base">{t("learn.tilo.support.lead")}</p>
      <div className="mt-6 grid gap-6 lg:grid-cols-2 lg:items-start">
        <div id="sponsor" className="scroll-mt-40 rounded-3xl border border-[#F4C9A0] bg-[#FFFBF6] p-6 sm:p-8" data-testid="tilo-sponsor">
          <h3 className="text-xl font-black text-[var(--ink)]">{t("learn.tilo.support.sponsor.title")}</h3>
          <p className="mt-1 text-sm text-[var(--ink2)]">{t("learn.tilo.support.sponsor.body")}</p>
          <div className="mt-5">
            <SponsorForm />
          </div>
        </div>
        <div id="donate" className="scroll-mt-40 rounded-3xl bg-gradient-to-br from-[#1B2A5E] to-[#27407F] p-6 text-white sm:p-8" data-testid="tilo-donate">
          <h3 className="text-xl font-black">{t("learn.tilo.support.donate.title")}</h3>
          <p className="mt-1 text-sm text-white/85">{t("learn.tilo.support.donate.body")}</p>
          <div className="mt-5 rounded-2xl bg-white p-5 text-[#0D1B2A] sm:p-6">
            <DonateInline from={from} />
          </div>
        </div>
      </div>
    </section>
  );
}
