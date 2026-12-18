import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { ArrowLeft } from "lucide-react";
import stripe from "@/lib/stripe";
import { getLocale, translatorFor } from "@/lib/i18n/server";
import { formatMoney } from "@/lib/blueprint/config";
import { reportPriceCents } from "@/lib/answers/config";
import { findCheckByToken, needsRun, viewOf } from "@/lib/answers/service";
import { markAnswersPaid } from "@/lib/answers/billing";
import { runCheck } from "@/lib/answers/run";
import { emailIfReady } from "@/lib/answers/notify";
import ResultView from "@/components/answers/ResultView";

// One AI Answer Tracker result. The address is the access: never indexed.
// On the return from Stripe (?paid=1&session_id=…) the session is checked
// here too, so the buyer's report starts even before the webhook arrives. A
// stuck or unstarted run is resumed (bounded by the attempts cap).

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ token: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const row = await findCheckByToken((await params).token);
  const t = translatorFor(await getLocale());
  return {
    title: row ? t("tools.answers.r.title", { business: row.business }) : t("tools.answers.name"),
    robots: { index: false, follow: false },
  };
}

export default async function AnswersResultPage({ params, searchParams }: Props) {
  const [{ token }, sp] = await Promise.all([params, searchParams]);
  let row = await findCheckByToken(token);
  if (!row) notFound();

  const sessionId = typeof sp.session_id === "string" ? sp.session_id : null;
  if (sessionId && row.kind === "full" && row.status === "draft" && row.stripeSessionId === sessionId && /^cs_[A-Za-z0-9_]{10,200}$/.test(sessionId) && process.env.STRIPE_SECRET_KEY) {
    try {
      const session = await stripe.checkout.sessions.retrieve(sessionId);
      if (session.metadata?.checkId === row.id && (await markAnswersPaid(session))) row = (await findCheckByToken(token)) ?? row;
    } catch (err) {
      console.error("[answers/result] session check", err instanceof Error ? err.message : err);
    }
  }

  const id = row.id;
  if (needsRun(row)) {
    after(() => runCheck(id, { token }).catch((err) => console.error("[answers/result] resume", id, err instanceof Error ? err.message : err)));
  } else if (row.kind === "full" && row.status === "done" && !row.emailedAt) {
    after(() => emailIfReady(id, token));
  }

  const locale = await getLocale();
  const t = translatorFor(locale);
  return (
    <div className="min-h-screen bg-[#F4F7FB] pb-20 pt-28 sm:pt-36">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <Link href="/tools/ai-answers" className="mb-4 inline-flex items-center gap-1.5 font-dm text-sm text-[#2251A3] hover:underline">
          <ArrowLeft size={15} aria-hidden /> {t("tools.answers.r.back")}
        </Link>
        <ResultView
          initial={viewOf(row)}
          token={token}
          price={formatMoney(reportPriceCents(), locale)}
          paidReturn={sp.paid === "1"}
          canceled={sp.canceled === "1"}
        />
      </div>
    </div>
  );
}
