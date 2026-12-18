"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Bot, Building2, CalendarClock, Check, Mail, MessageSquareText, Phone, Reply, Send, StickyNote } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge, Button, Drawer, EmptyState } from "@/components/admin/ui";
import { STAGES, stageOf, type StageKey } from "@/lib/service-requests/stages";
import type { RequestEvent, RequestRow } from "@/lib/service-requests/service";

const ago = (iso: string) => {
  const h = Math.floor((Date.now() - new Date(iso).getTime()) / 3_600_000);
  if (h < 1) return "just now";
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
};
const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const when = (iso: string) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const words = (s: string) => s.replace(/_/g, " ");

async function api(path: string, method: string, body?: unknown) {
  const res = await fetch(path, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || "Something went wrong");
  return data as { request: RequestRow; events: RequestEvent[] };
}

export default function RequestsBoard({ rows }: { rows: RequestRow[] }) {
  const router = useRouter();
  const [openId, setOpenId] = useState<string | null>(null);
  // Opened from a link (?open=<id>: alerts, the dashboard): show that request.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("open");
    if (id) setOpenId(id);
  }, []);

  if (rows.length === 0)
    return (
      <div className="rounded-[var(--a-radius-card)] border border-[var(--a-border)] bg-white">
        <EmptyState icon={MessageSquareText} title="Nothing here" body="No request matches these filters." compact />
      </div>
    );

  return (
    <>
      <ul className="divide-y divide-[var(--a-border)] overflow-hidden rounded-[var(--a-radius-card)] border border-[var(--a-border)] bg-white shadow-[var(--a-shadow-card)]" data-testid="requests-list">
        {rows.map((r) => {
          const st = stageOf(r.status);
          const waitingLong = r.status === "NEW" && Date.now() - new Date(r.createdAt).getTime() > 24 * 3_600_000;
          const followDue = r.followUpAt && new Date(r.followUpAt).getTime() < Date.now() + 12 * 3_600_000 && st.open;
          return (
            <li key={r.id}>
              <button type="button" onClick={() => setOpenId(r.id)} className="flex w-full items-start gap-4 px-5 py-4 text-left transition-colors hover:bg-[var(--a-surface-2)]" data-testid="request-row">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-dm text-[14.5px] font-semibold text-[var(--a-ink)]">
                    {r.firstName} {r.lastName}
                    {r.company ? <span className="font-normal text-[var(--a-ink-3)]">· {r.company}</span> : null}
                    {r.tiboAssisted ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-[var(--a-surface-2)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--a-ink-2)]">
                        <Bot size={11} aria-hidden /> Tibo
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-0.5 font-dm text-[13px] font-medium text-[var(--a-blue)]">{words(r.service)}</p>
                  <p className="mt-1 line-clamp-1 font-dm text-[13px] text-[var(--a-ink-3)]">{r.description}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <Badge tone={st.tone} dot>
                    {st.label}
                  </Badge>
                  {r.status === "NEW" ? (
                    <span className={cn("font-dm text-[12px] tabular-nums", waitingLong ? "font-semibold text-[var(--a-danger)]" : "text-[var(--a-ink-3)]")}>waiting {ago(r.createdAt)}</span>
                  ) : (
                    <span className="font-dm text-[12px] text-[var(--a-ink-3)]">{day(r.createdAt)}</span>
                  )}
                  {followDue ? (
                    <span className="inline-flex items-center gap-1 font-dm text-[12px] font-semibold text-[var(--a-orange-text)]">
                      <CalendarClock size={12} aria-hidden /> follow up
                    </span>
                  ) : null}
                </div>
              </button>
            </li>
          );
        })}
      </ul>
      <RequestDrawer id={openId} onClose={() => setOpenId(null)} onChanged={() => router.refresh()} />
    </>
  );
}

function RequestDrawer({ id, onClose, onChanged }: { id: string | null; onClose: () => void; onChanged: () => void }) {
  const [data, setData] = useState<{ request: RequestRow; events: RequestEvent[] } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [mode, setMode] = useState<"none" | "reply" | "note">("none");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    if (!id) return;
    setErr(null);
    try {
      const d = await api(`/api/service-requests/${id}`, "GET");
      setData(d);
      setSubject(`Your ${words(d.request.service)} request`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Not found");
    }
  }, [id]);
  useEffect(() => {
    setData(null);
    setMode("none");
    setMessage("");
    setNote("");
    void load();
  }, [load]);

  async function act(label: string, fn: () => Promise<{ request: RequestRow; events: RequestEvent[] }>) {
    setBusy(label);
    setErr(null);
    try {
      setData(await fn());
      onChanged();
      return true;
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Not saved");
      return false;
    } finally {
      setBusy(null);
    }
  }

  const r = data?.request;
  const st = r ? stageOf(r.status) : null;
  const next = r ? STAGES[STAGES.findIndex((s) => s.key === r.status) + 1] : null;
  const field = "w-full rounded-[var(--a-radius-control)] border border-[var(--a-border-strong)] bg-white px-3 py-2.5 font-dm text-[14px] text-[var(--a-ink)]";

  return (
    <Drawer open={!!id} onClose={onClose} width="min(560px, 100vw)" title={r ? `${r.firstName} ${r.lastName}` : "Request"}>
      {!r ? (
        <p className="p-6 font-dm text-[14px] text-[var(--a-ink-3)]">{err ?? "Loading…"}</p>
      ) : (
        <div className="space-y-6 p-5 sm:p-6" data-testid="request-detail">
          {/* Where it stands, and the next step */}
          <section>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge tone={st!.tone} dot>
                {st!.label}
              </Badge>
              <span className="font-dm text-[12.5px] text-[var(--a-ink-3)]">
                Received {when(r.createdAt)}
                {r.repliedAt ? ` · replied ${when(r.repliedAt)}` : ""}
              </span>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Stage" data-testid="request-stages">
              {STAGES.map((s) => (
                <button
                  key={s.key}
                  type="button"
                  role="radio"
                  aria-checked={r.status === s.key}
                  disabled={!!busy}
                  onClick={() => act(`stage-${s.key}`, () => api(`/api/service-requests/${r.id}`, "PATCH", { stage: s.key }))}
                  className={cn(
                    "rounded-full border px-3 py-1.5 font-dm text-[12.5px] font-semibold transition-colors disabled:opacity-60",
                    r.status === s.key ? "border-[var(--a-ink)] bg-[var(--a-ink)] text-white" : "border-[var(--a-border)] bg-white text-[var(--a-ink-2)] hover:border-[var(--a-border-strong)]",
                  )}
                  data-testid={`stage-${s.key}`}
                  title={s.desc}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="accent" icon={Reply} onClick={() => setMode(mode === "reply" ? "none" : "reply")} data-testid="request-reply-open">
                Reply by email
              </Button>
              {r.status === "NEW" ? (
                <Button variant="secondary" icon={Check} loading={busy === "replied"} onClick={() => act("replied", () => api(`/api/service-requests/${r.id}`, "PATCH", { stage: "REPLIED" }))} data-testid="request-mark-replied">
                  Mark as replied
                </Button>
              ) : next && st!.open ? (
                <Button variant="secondary" iconRight={ArrowRight} loading={busy === "next"} onClick={() => act("next", () => api(`/api/service-requests/${r.id}`, "PATCH", { stage: next.key }))} data-testid="request-next">
                  Move to {next.label}
                </Button>
              ) : null}
              <Button variant="ghost" icon={StickyNote} onClick={() => setMode(mode === "note" ? "none" : "note")} data-testid="request-note-open">
                Add a note
              </Button>
            </div>
            {err ? (
              <p role="alert" className="mt-3 font-dm text-[13px] font-medium text-[var(--a-danger)]">
                {err}
              </p>
            ) : null}
          </section>

          {mode === "reply" ? (
            <section className="space-y-2.5 rounded-[var(--a-radius-card)] border border-[var(--a-border)] bg-[var(--a-surface-2)] p-4">
              <p className="font-dm text-[13px] text-[var(--a-ink-2)]">
                To <strong>{r.email}</strong>. Their reply comes back to your inbox.
              </p>
              <input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={200} className={field} aria-label="Subject" data-testid="request-reply-subject" />
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={7}
                maxLength={8000}
                placeholder={`Hi ${r.firstName},\n\nThank you for your request…`}
                className={field}
                aria-label="Message"
                data-testid="request-reply-message"
              />
              <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={() => setMode("none")}>
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  icon={Send}
                  loading={busy === "reply"}
                  disabled={message.trim().length < 5}
                  onClick={async () => {
                    if (await act("reply", () => api(`/api/service-requests/${r.id}/reply`, "POST", { subject, message }))) {
                      setMode("none");
                      setMessage("");
                    }
                  }}
                  data-testid="request-reply-send"
                >
                  Send reply
                </Button>
              </div>
            </section>
          ) : null}

          {mode === "note" ? (
            <section className="space-y-2.5">
              <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={4000} placeholder="Call notes, budget, next step…" className={field} aria-label="Note" data-testid="request-note" />
              <div className="flex justify-end">
                <Button
                  variant="primary"
                  loading={busy === "note"}
                  disabled={!note.trim()}
                  onClick={async () => {
                    if (await act("note", () => api(`/api/service-requests/${r.id}`, "PATCH", { note }))) {
                      setNote("");
                      setMode("none");
                    }
                  }}
                  data-testid="request-note-save"
                >
                  Save note
                </Button>
              </div>
            </section>
          ) : null}

          {/* Contact and the request */}
          <section className="space-y-2 rounded-[var(--a-radius-card)] border border-[var(--a-border)] p-4 font-dm text-[13.5px]">
            <a href={`mailto:${r.email}`} className="flex items-center gap-2 text-[var(--a-blue)] hover:underline">
              <Mail size={14} aria-hidden /> {r.email}
            </a>
            {r.phone ? (
              <a href={`tel:${r.phone}`} className="flex items-center gap-2 text-[var(--a-ink-2)] hover:underline">
                <Phone size={14} aria-hidden /> {r.phone}
              </a>
            ) : null}
            {r.company ? (
              <p className="flex items-center gap-2 text-[var(--a-ink-2)]">
                <Building2 size={14} aria-hidden /> {r.company}
              </p>
            ) : null}
          </section>
          <section>
            <p className="font-dm text-[12px] font-semibold uppercase tracking-wide text-[var(--a-ink-3)]">{words(r.service)}</p>
            <p className="mt-2 whitespace-pre-line font-dm text-[14px] leading-relaxed text-[var(--a-ink-2)]">{r.description}</p>
            {(r.budget || r.timeline) && (
              <p className="mt-3 font-dm text-[13px] text-[var(--a-ink-3)]">
                {r.budget ? `Budget: ${r.budget}` : ""}
                {r.budget && r.timeline ? " · " : ""}
                {r.timeline ? `Timeline: ${r.timeline}` : ""}
              </p>
            )}
            {r.aiSummary ? (
              <div className="mt-3 rounded-[var(--a-radius-control)] bg-[var(--a-surface-2)] p-3">
                <p className="flex items-center gap-1.5 font-dm text-[12px] font-semibold text-[var(--a-ink-2)]">
                  <Bot size={12} aria-hidden /> Tibo&apos;s summary
                </p>
                <p className="mt-1 font-dm text-[13px] leading-relaxed text-[var(--a-ink-2)]">{r.aiSummary}</p>
              </div>
            ) : null}
          </section>

          {/* Follow-up date */}
          <section className="flex flex-wrap items-center gap-3">
            <label className="font-dm text-[13px] font-semibold text-[var(--a-ink)]" htmlFor="followup">
              Follow up on
            </label>
            <input
              id="followup"
              type="date"
              defaultValue={r.followUpAt ? r.followUpAt.slice(0, 10) : ""}
              onChange={(e) => act("follow", () => api(`/api/service-requests/${r.id}`, "PATCH", { followUpAt: e.target.value || null }))}
              className="h-10 rounded-[var(--a-radius-control)] border border-[var(--a-border-strong)] bg-white px-3 font-dm text-[14px]"
              data-testid="request-followup"
            />
          </section>

          {/* Timeline */}
          <section>
            <h3 className="font-dm text-[13px] font-semibold uppercase tracking-wide text-[var(--a-ink-3)]">History</h3>
            <ol className="mt-3 space-y-3 border-l border-[var(--a-border)] pl-4" data-testid="request-timeline">
              {data!.events.map((e) => (
                <li key={e.id} className="relative">
                  <span className={cn("absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-white", e.kind === "reply" ? "bg-[var(--a-success)]" : e.kind === "note" ? "bg-[var(--a-orange)]" : "bg-[var(--a-ink-3)]")} />
                  <p className="font-dm text-[13px] text-[var(--a-ink)]">
                    {e.kind === "stage" ? (
                      <>
                        Moved to <strong>{stageOf(e.toStage ?? "").label}</strong>
                      </>
                    ) : e.kind === "reply" ? (
                      <strong>Replied by email</strong>
                    ) : (
                      <strong>Note</strong>
                    )}
                    <span className="text-[var(--a-ink-3)]"> · {e.actor} · {when(e.at)}</span>
                  </p>
                  {e.body ? <p className="mt-1 whitespace-pre-line rounded-[var(--a-radius-control)] bg-[var(--a-surface-2)] px-3 py-2 font-dm text-[13px] leading-relaxed text-[var(--a-ink-2)]">{e.body}</p> : null}
                </li>
              ))}
              <li className="relative">
                <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-[var(--a-blue)] ring-4 ring-white" />
                <p className="font-dm text-[13px] text-[var(--a-ink)]">
                  <strong>Request received</strong>
                  <span className="text-[var(--a-ink-3)]"> · {when(r.createdAt)}</span>
                </p>
              </li>
            </ol>
          </section>
        </div>
      )}
    </Drawer>
  );
}

export type { StageKey };
