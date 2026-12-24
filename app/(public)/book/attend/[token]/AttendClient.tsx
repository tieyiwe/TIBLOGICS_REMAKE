"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n/client";

type Answer = "yes" | "maybe" | "no";

/** Records the answer from the email link once the page is open, and lets the client change it or add a note. */
export default function AttendClient({ token, initial, pick, cancelled, joinUrl }: { token: string; initial: "pending" | Answer; pick: Answer | null; cancelled: boolean; joinUrl: string | null }) {
  const t = useT();
  const [answer, setAnswer] = useState<"pending" | Answer>(initial);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [note, setNote] = useState("");
  const [noteSent, setNoteSent] = useState(false);
  const started = useRef(false);

  async function save(a: Answer, withNote?: string) {
    setState("saving");
    try {
      const res = await fetch("/api/book/attend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, answer: a, ...(withNote !== undefined ? { note: withNote } : {}) }),
      });
      if (!res.ok) throw new Error();
      setAnswer(a);
      setState("saved");
      if (withNote !== undefined) setNoteSent(true);
    } catch {
      setState("error");
    }
  }

  useEffect(() => {
    if (started.current || cancelled || !pick) return;
    started.current = true;
    void save(pick);
    // Once: a reload after changing the answer must not bring the link's back.
    window.history.replaceState(null, "", window.location.pathname);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (cancelled) {
    return (
      <div className="mt-6 rounded-2xl bg-[#FEF0E3] p-5 font-dm text-[15px] text-[#B4530F]" data-testid="attend-cancelled">
        {t("pages.book.attend.cancelled")}{" "}
        <Link href="/book" className="font-bold underline">{t("pages.book.attend.rebook")} →</Link>
      </div>
    );
  }

  const btn = (a: Answer, cls: string) => (
    <button
      type="button"
      onClick={() => void save(a)}
      disabled={state === "saving"}
      aria-pressed={answer === a}
      data-testid={`attend-${a}`}
      className={`min-h-11 rounded-full border px-5 font-dm text-sm font-bold transition ${answer === a ? cls : "border-[#D2DCE8] bg-white text-[#0D1B2A] hover:border-[#2251A3]"} disabled:opacity-60`}
    >
      {t(`pages.book.attend.${a}`)}
    </button>
  );

  return (
    <div className="mt-6 space-y-5">
      {state === "saving" && <p className="font-dm text-sm text-[#7A8FA6]" role="status">{t("pages.book.attend.saving")}</p>}
      {state === "error" && <p className="rounded-lg bg-red-50 px-3 py-2 font-dm text-sm text-red-700" role="alert">{t("pages.book.attend.error")}</p>}
      {answer !== "pending" && state !== "saving" && (
        <div className={`rounded-2xl p-5 font-dm text-[15px] ${answer === "yes" ? "bg-emerald-50 text-emerald-900" : answer === "no" ? "bg-[#FEF0E3] text-[#7C2D12]" : "bg-[#EBF0FA] text-[#1B3A6B]"}`} role="status" data-testid="attend-saved" data-answer={answer}>
          {t(`pages.book.attend.saved.${answer}`)}
          {answer === "no" && (
            <div className="mt-3">
              <Link href="/book" className="inline-flex min-h-11 items-center rounded-full bg-[#F47C20] px-5 text-sm font-bold text-white">{t("pages.book.attend.rebook")} →</Link>
            </div>
          )}
        </div>
      )}
      {joinUrl && answer !== "no" && (
        <a href={joinUrl} className="inline-flex min-h-11 items-center rounded-full bg-[#1D76BA] px-5 font-dm text-sm font-bold text-white" target="_blank" rel="noreferrer">
          🎥 {t("pages.book.attend.join")}
        </a>
      )}
      <div>
        <p className="font-dm text-sm font-semibold text-[#0D1B2A]">{answer === "pending" ? t("pages.book.attend.question") : t("pages.book.attend.change")}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {btn("yes", "border-emerald-600 bg-emerald-600 text-white")}
          {btn("maybe", "border-[#1B3A6B] bg-[#1B3A6B] text-white")}
          {btn("no", "border-red-600 bg-red-600 text-white")}
        </div>
      </div>
      {answer !== "pending" && (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (note.trim()) void save(answer, note.trim());
          }}
        >
          <label className="block font-dm text-sm font-semibold text-[#0D1B2A]">
            {t("pages.book.attend.note")}
            <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={2} placeholder={t("pages.book.attend.notePh")} className="mt-1 w-full rounded-xl border border-[#D2DCE8] px-3 py-2 font-dm text-sm font-normal outline-none focus:border-[#2251A3]" data-testid="attend-note" />
          </label>
          <button type="submit" disabled={!note.trim() || state === "saving"} className="min-h-10 rounded-full border border-[#1B3A6B] px-4 font-dm text-sm font-bold text-[#1B3A6B] disabled:opacity-50" data-testid="attend-note-send">
            {t("pages.book.attend.sendNote")}
          </button>
          {noteSent && <p className="font-dm text-sm text-emerald-700" data-testid="attend-note-sent">{t("pages.book.attend.noteSent")}</p>}
        </form>
      )}
    </div>
  );
}
