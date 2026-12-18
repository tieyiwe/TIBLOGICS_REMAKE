import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertTriangle, RotateCcw } from "lucide-react";
import stripe from "@/lib/stripe";
import { getT } from "@/lib/i18n/server";
import { runPaidScan } from "@/lib/agent-ready/service";

// The return from Stripe after paying for a new scan: runs it (once per
// payment) and opens its report. If the site does not answer, nothing is
// saved and the same payment can be tried again from here.

export const dynamic = "force-dynamic";
export const maxDuration = 60;
export const metadata: Metadata = { robots: { index: false, follow: false } };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function PaidScanPage({ searchParams }: Props) {
  const sp = await searchParams;
  const t = await getT();
  const sid = typeof sp.session_id === "string" ? sp.session_id : "";
  let error = "invalid";
  let host = "";
  if (/^cs_[A-Za-z0-9_]{10,200}$/.test(sid) && process.env.STRIPE_SECRET_KEY) {
    const session = await stripe.checkout.sessions.retrieve(sid).catch(() => null);
    if (session) {
      const out = await runPaidScan(session);
      if (out.ok) redirect(`/tools/ai-agent-ready/r/${out.token}`);
      error = out.error;
      host = out.host ?? session.metadata?.host ?? "";
    }
  }
  const key = ["unreachable", "refused", "timeout", "private", "invalid", "unpaid"].includes(error) ? error : "unreachable";
  return (
    <div className="min-h-screen bg-[#F4F7FB] pb-20 pt-28 sm:pt-36">
      <div className="mx-auto max-w-xl px-4 sm:px-6" data-testid="paid-scan-error">
        <div className="rounded-2xl border border-[#D2DCE8] bg-white p-6 sm:p-8">
          <AlertTriangle className="text-[#C77700]" size={26} aria-hidden />
          <h1 className="mt-3 font-syne text-xl font-bold text-[#0D1B2A]">{t("tools.agent.paidScan.failedTitle", { host: host || "?" })}</h1>
          <p className="mt-2 font-dm text-sm text-[#3A4A5C]">{key === "unpaid" ? t("tools.agent.paidScan.unpaid") : t(`tools.agent.err.${key}`)}</p>
          <p className="mt-2 font-dm text-sm text-[#3A4A5C]">{t("tools.agent.paidScan.safe")}</p>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            {key !== "invalid" && (
              <Link href={`/tools/ai-agent-ready/paid?session_id=${encodeURIComponent(sid)}`} className="btn-primary justify-center rounded-xl px-5 py-3" data-testid="paid-scan-retry">
                <RotateCcw size={16} aria-hidden /> {t("tools.agent.paidScan.retry")}
              </Link>
            )}
            <Link href="/contact?topic=ai-agent-readiness" className="inline-flex items-center justify-center rounded-xl border border-[#1B3A6B] px-5 py-3 font-dm text-sm font-semibold text-[#1B3A6B]">
              {t("tools.agent.help.contact")}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
