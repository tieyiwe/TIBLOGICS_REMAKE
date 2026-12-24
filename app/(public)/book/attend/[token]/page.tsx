import type { Metadata } from "next";
import { notFound } from "next/navigation";
import prisma from "@/lib/prisma";
import { getLocale, getT, translatorFor } from "@/lib/i18n/server";
import { CONSULTATION_TOPICS } from "@/lib/booking/services";
import { ensureBookingColumns } from "@/lib/booking/db";
import { ANSWERS, idFromToken } from "@/lib/booking/notify";
import AttendClient from "./AttendClient";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("pages.book.attend.meta"), robots: { index: false, follow: false } };
}

// The client's "Will you attend?" page, opened from the buttons in their
// booking emails. The answer in the link (?r=yes|maybe|no) is recorded by
// the browser once the page has loaded (so a mail scanner opening the link
// does not answer for them), and can be changed, with a note.
export default async function AttendPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ r?: string }> }) {
  const [{ token }, { r }] = await Promise.all([params, searchParams]);
  const locale = await getLocale();
  const id = idFromToken(token);
  if (!id) notFound();
  await ensureBookingColumns().catch(() => {});
  const a = await prisma.appointment.findUnique({ where: { id } });
  if (!a) notFound();
  const when = `${a.date.toLocaleDateString(locale === "fr" ? "fr-FR" : "en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })} · ${a.timeSlot} ET`;
  const topic = CONSULTATION_TOPICS.find((x) => x.name === a.serviceType);
  const title = topic
    ? translatorFor(locale)(`pages.book.topic.${topic.id}.name`)
    : a.serviceType.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
  const pick = (ANSWERS as readonly string[]).includes(r ?? "") ? (r as (typeof ANSWERS)[number]) : null;
  return (
    <div className="min-h-screen bg-[#F4F7FB] px-4 pb-20 pt-28 sm:pt-36">
      <div className="mx-auto max-w-xl rounded-3xl border border-[#D2DCE8] bg-white p-6 shadow-sm sm:p-8" data-testid="attend-page">
        <p className="font-dm text-xs font-bold uppercase tracking-[0.14em] text-[#F47C20]">TIBLOGICS</p>
        <h1 className="mt-1 font-syne text-2xl font-extrabold text-[#0D1B2A]">{title}</h1>
        <p className="mt-1 font-dm text-[15px] text-[#3A4A5C]" data-testid="attend-when">{when}</p>
        <AttendClient
          token={token}
          initial={a.attendance as "pending" | "yes" | "maybe" | "no"}
          pick={pick}
          cancelled={a.status === "CANCELLED"}
          joinUrl={a.status !== "CANCELLED" ? a.zoomLink : null}
        />
      </div>
    </div>
  );
}
