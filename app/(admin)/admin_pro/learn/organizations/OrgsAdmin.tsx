"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ORG_TYPE_LABEL } from "@/lib/learn/orgs/config";

// Admin > AI Academy > Organizations: client pieces (admin kit look).
const input =
  "mt-1 h-9 w-full rounded-[var(--a-radius-control)] border border-[var(--a-border-strong)] bg-[var(--a-surface)] px-3 font-dm text-[13.5px] font-normal text-[var(--a-ink)] focus:border-[var(--a-blue)] focus:outline-none focus:ring-2 focus:ring-[var(--a-blue)]/20";
const label = "block font-dm text-[12.5px] font-semibold text-[var(--a-ink-2)]";
const btn =
  "inline-flex h-9 items-center justify-center rounded-[var(--a-radius-control)] bg-[var(--a-orange-text)] px-4 font-dm text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#9c4408] disabled:opacity-60";
const btn2 =
  "inline-flex h-9 items-center justify-center rounded-[var(--a-radius-control)] border border-[var(--a-border-strong)] px-3 font-dm text-[13px] font-semibold text-[var(--a-ink)] hover:bg-[var(--a-surface-2)] disabled:opacity-60";

const STATUS_LABEL: Record<string, string> = { new: "New", meeting: "Meeting booked", proposal: "Proposal sent", won: "Won (deal made)", lost: "Lost" };

async function send(url: string, method: string, body: unknown) {
  const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Request failed");
  return data;
}

function useAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const run = async (fn: () => Promise<string>) => {
    setBusy(true);
    setMsg(null);
    try {
      setMsg(await fn());
      router.refresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  };
  return { busy, msg, run };
}

type Track = { id: string; title: string };

function ProgramsPicker({ tracks, all, picked, onAll, onPick }: { tracks: Track[]; all: boolean; picked: string[]; onAll: (v: boolean) => void; onPick: (ids: string[]) => void }) {
  return (
    <fieldset className="sm:col-span-2">
      <legend className={label}>Programs the members may open</legend>
      <label className="mt-2 flex items-center gap-2 font-dm text-[13.5px] text-[var(--a-ink)]">
        <input type="checkbox" checked={all} onChange={(e) => onAll(e.target.checked)} data-testid="org-all-programs" /> All programs (every ARFA track)
      </label>
      {!all && (
        <div className="mt-2 grid gap-1.5 sm:grid-cols-2" data-testid="org-program-list">
          {tracks.map((t) => (
            <label key={t.id} className="flex items-center gap-2 font-dm text-[13px] text-[var(--a-ink)]">
              <input
                type="checkbox"
                value={t.id}
                checked={picked.includes(t.id)}
                onChange={(e) => onPick(e.target.checked ? [...picked, t.id] : picked.filter((x) => x !== t.id))}
              />
              {t.title}
            </label>
          ))}
        </div>
      )}
    </fieldset>
  );
}

export interface InquiryPrefill {
  id: string;
  orgName: string;
  orgType: string;
  location: string;
  contactName: string;
  email: string;
}

/** Make a deal: a new organization with its programs, seats and manager. */
export function CreateOrgForm({ tracks, prefill }: { tracks: Track[]; prefill: InquiryPrefill | null }) {
  const [f, setF] = useState({
    name: prefill?.orgName ?? "",
    orgType: prefill?.orgType ?? "ngo",
    location: prefill?.location ?? "",
    managerName: prefill?.contactName ?? "",
    managerEmail: prefill?.email ?? "",
    seats: "50",
    until: "",
  });
  const [all, setAll] = useState(true);
  const [picked, setPicked] = useState<string[]>([]);
  const { busy, msg, run } = useAction();
  const set = (k: keyof typeof f, v: string) => setF((x) => ({ ...x, [k]: v }));
  return (
    <form
      data-testid="org-create"
      className="grid gap-3 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        void run(async () => {
          const r = await send("/api/admin/learn/organizations", "POST", {
            name: f.name,
            orgType: f.orgType,
            location: f.location || null,
            managerName: f.managerName,
            managerEmail: f.managerEmail,
            seats: parseInt(f.seats, 10),
            programs: all ? "all" : picked,
            until: f.until || null,
            inquiryId: prefill?.id ?? null,
          });
          return r.newAccount
            ? "Organization created. The manager had no account: one was made and they got a welcome email to set their password."
            : "Organization created. The manager got a welcome email.";
        });
      }}
    >
      {prefill && <p className="font-dm text-[12.5px] text-[var(--a-ink-3)] sm:col-span-2">From the inquiry of {prefill.orgName}: details filled in below.</p>}
      <label className={label}>
        Organization name
        <input className={input} value={f.name} onChange={(e) => set("name", e.target.value)} maxLength={80} required data-testid="org-c-name" />
      </label>
      <label className={label}>
        Type
        <select className={input} value={f.orgType} onChange={(e) => set("orgType", e.target.value)}>
          {Object.entries(ORG_TYPE_LABEL).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
      </label>
      <label className={label}>
        Location
        <input className={input} value={f.location} onChange={(e) => set("location", e.target.value)} maxLength={120} placeholder="City, country" />
      </label>
      <label className={label}>
        Seats (members, the manager included)
        <input className={input} type="number" min={1} max={500} value={f.seats} onChange={(e) => set("seats", e.target.value)} required data-testid="org-c-seats" />
      </label>
      <label className={label}>
        Manager's name
        <input className={input} value={f.managerName} onChange={(e) => set("managerName", e.target.value)} maxLength={120} required data-testid="org-c-manager-name" />
      </label>
      <label className={label}>
        Manager's email (gets the welcome; an account is made if needed)
        <input className={input} type="email" value={f.managerEmail} onChange={(e) => set("managerEmail", e.target.value)} maxLength={254} required data-testid="org-c-manager-email" />
      </label>
      <label className={label}>
        Access until (optional)
        <input className={input} type="date" value={f.until} onChange={(e) => set("until", e.target.value)} />
      </label>
      <ProgramsPicker tracks={tracks} all={all} picked={picked} onAll={setAll} onPick={setPicked} />
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button type="submit" className={btn} disabled={busy || (!all && picked.length === 0)} data-testid="org-c-submit">
          {busy ? "Creating…" : "Create organization"}
        </button>
        {msg && <span role="status" className="font-dm text-[13px] text-[var(--a-ink-2)]" data-testid="org-c-msg">{msg}</span>}
      </div>
    </form>
  );
}

/** Follow-up on an inquiry: status and a private note. */
export function InquiryActions({ id, status, note }: { id: string; status: string; note: string | null }) {
  const [s, setS] = useState(status);
  const [n, setN] = useState(note ?? "");
  const { busy, msg, run } = useAction();
  return (
    <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end" data-testid="inquiry-actions">
      <label className={label}>
        Status
        <select className={input} value={s} onChange={(e) => setS(e.target.value)} data-testid="inquiry-status">
          {Object.entries(STATUS_LABEL).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
      </label>
      <label className={`${label} flex-1`}>
        Private note
        <input className={input} value={n} onChange={(e) => setN(e.target.value)} maxLength={2000} placeholder="Meeting on …, budget …" data-testid="inquiry-note" />
      </label>
      <button type="button" className={btn2} disabled={busy} onClick={() => void run(async () => (await send(`/api/admin/learn/organizations/inquiries/${id}`, "PATCH", { status: s, note: n || null }), "Saved"))} data-testid="inquiry-save">
        Save
      </button>
      {msg && <span role="status" className="font-dm text-[12.5px] text-[var(--a-ink-3)]">{msg}</span>}
    </div>
  );
}

/** Edit a deal: programs, end date, seats; resend the manager's welcome. */
export function OrgEditForm({ id, tracks, programs, until, seats }: { id: string; tracks: Track[]; programs: "all" | string[]; until: string | null; seats: number }) {
  const [all, setAll] = useState(programs === "all");
  const [picked, setPicked] = useState<string[]>(programs === "all" ? [] : programs);
  const [u, setU] = useState(until ? until.slice(0, 10) : "");
  const [n, setN] = useState(String(seats));
  const { busy, msg, run } = useAction();
  return (
    <form
      className="grid gap-3 sm:grid-cols-2"
      data-testid="org-edit"
      onSubmit={(e) => {
        e.preventDefault();
        void run(async () => (await send(`/api/admin/learn/organizations/${id}`, "PATCH", { programs: all ? "all" : picked, until: u || null, seats: parseInt(n, 10) }), "Saved. Members see the change on their next page."));
      }}
    >
      <label className={label}>
        Seats
        <input className={input} type="number" min={1} max={500} value={n} onChange={(e) => setN(e.target.value)} data-testid="org-e-seats" />
      </label>
      <label className={label}>
        Access until (empty: no end)
        <input className={input} type="date" value={u} onChange={(e) => setU(e.target.value)} data-testid="org-e-until" />
      </label>
      <ProgramsPicker tracks={tracks} all={all} picked={picked} onAll={setAll} onPick={setPicked} />
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button type="submit" className={btn} disabled={busy || (!all && picked.length === 0)} data-testid="org-e-save">Save changes</button>
        <button type="button" className={btn2} disabled={busy} onClick={() => void run(async () => (await send(`/api/admin/learn/organizations/${id}`, "PATCH", { resendWelcome: true }), "Welcome email sent to the manager."))} data-testid="org-e-resend">
          Resend the manager's welcome
        </button>
        {msg && <span role="status" className="font-dm text-[13px] text-[var(--a-ink-2)]" data-testid="org-e-msg">{msg}</span>}
      </div>
    </form>
  );
}
