"use client";

import { adminSave } from "@/lib/admin/save";
import { useState, useEffect, useCallback, useMemo, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Plus, Trash2, Eye, EyeOff, Pencil, X, Loader2, Calendar, Mail,
  Users, ToggleLeft, ToggleRight, Send, Copy, Check, ExternalLink,
  MessageSquare, ChevronDown, ChevronUp, Megaphone, UserCheck,
  Phone, Briefcase, Target, Share2, StickyNote, Download,
  Search, Layers, AlertCircle, Tag, Clock, Type, Globe,
} from "lucide-react";
import { Button, PageHeader, StatCard, Tabs, useConfirm, useToast } from "@/components/admin/ui";
import ContentEditor from "./ContentEditor";
import { DEFAULT_TRAINING_CONTENT, mergeContent, type TrainingContent } from "@/lib/training-content";

// ─── Types ────────────────────────────────────────────────────────────────────
interface EventItem {
  id: string; title: string; slug: string; type: string;
  price: number; currency: string; location: string;
  date?: string | null; endDate?: string | null; timeSlot?: string | null;
  description: string; content?: string | null;
  capacity?: number | null; spots?: number | null;
  coverImage?: string | null; stripePaymentLink?: string | null;
  zoomLink?: string | null;
  registrationOpen: boolean; featured: boolean; published: boolean;
  tags: string[]; createdAt: string;
}

interface Registration {
  id: string; firstName: string; lastName: string; email: string;
  whatsapp?: string | null; role?: string | null; goal?: string | null;
  referral?: string | null; paymentMethod: string; price: number;
  currency: string; status: string; notes?: string | null;
  createdAt: string; eventName: string; eventSlug: string;
  confirmationNumber?: string | null;
}

interface RegCountItem { eventSlug: string; status: string; _count: { id: number } }

type FormData = {
  title: string; type: string; description: string; content: string;
  date: string; endDate: string; timeSlot: string; location: string;
  price: string; capacity: string; spots: string; coverImage: string;
  stripePaymentLink: string; zoomLink: string; tags: string;
  registrationOpen: boolean; featured: boolean; published: boolean;
};

type Tab = "events" | "registrations" | "promote";

// ─── Constants ────────────────────────────────────────────────────────────────
const EMPTY_FORM: FormData = {
  title: "", type: "TRAINING", description: "", content: "",
  date: "", endDate: "", timeSlot: "", location: "Online", price: "0",
  capacity: "", spots: "", coverImage: "", stripePaymentLink: "", zoomLink: "", tags: "",
  registrationOpen: true, featured: false, published: false,
};

const TYPE_COLORS: Record<string, string> = {
  TRAINING: "bg-[var(--a-blue)]/10 text-[var(--a-blue)]",
  EVENT: "bg-purple-100 text-purple-700",
  WORKSHOP: "bg-emerald-100 text-emerald-700",
  WEBINAR: "bg-teal-100 text-teal-700",
};

const STATUS_COLORS: Record<string, string> = {
  pending:    "bg-yellow-100 text-yellow-700",
  paid:       "bg-emerald-100 text-emerald-800",
  confirmed:  "bg-green-100 text-green-700",
  cancelled:  "bg-red-100 text-red-700",
  waitlisted: "bg-blue-100 text-blue-700",
};

function fmtDate(s: string) {
  return new Date(s).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
function fmtDateTime(s: string) {
  return new Date(s).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}
function useCopy(text: string, ms = 1500) {
  const [copied, setCopied] = useState(false);
  return {
    copied,
    copy: () => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), ms); },
  };
}

// ─── Sub-components ───────────────────────────────────────────────────────────
function CopyBtn({ text, label }: { text: string; label?: string }) {
  const { copied, copy } = useCopy(text);
  return (
    <button onClick={copy} className="inline-flex items-center gap-1.5 text-xs font-dm font-semibold px-3 py-1.5 rounded-lg border border-[var(--a-border)] text-[var(--a-ink-2)] hover:border-[var(--a-blue)] hover:text-[var(--a-blue)] transition-colors">
      {copied ? <Check size={12} className="text-green-600" /> : <Copy size={12} />}
      {copied ? "Copied!" : (label ?? "Copy")}
    </button>
  );
}

/** One date per weekly session, as the reminder email counts them (lib/events/emails.ts). */
function sessionList(e: { date?: string | Date | null; endDate?: string | Date | null }) {
  if (!e.date) return [];
  const out = [new Date(e.date)];
  const last = new Date(e.endDate ?? e.date).getTime();
  while (out.length < 12 && out[out.length - 1].getTime() + 7 * 86_400_000 <= last) out.push(new Date(out[out.length - 1].getTime() + 7 * 86_400_000));
  return out.map((d, i) => ({ n: i + 1, date: d.toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" }) }));
}

function StatusBadge({ status, onChange }: { status: string; onChange: (s: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button
        onClick={() => setOpen(o => !o)}
        className={`inline-flex items-center gap-1 text-xs font-dm font-semibold px-2.5 py-1 rounded-full ${STATUS_COLORS[status] ?? "bg-gray-100 text-gray-600"}`}
      >
        {status} <ChevronDown size={10} />
      </button>
      {open && (
        <div className="absolute left-0 top-7 z-20 bg-white border border-[var(--a-border)] rounded-[var(--a-radius-control)] shadow-lg overflow-hidden min-w-[120px]">
          {["pending", "paid", "confirmed", "cancelled", "waitlisted"].map(s => (
            <button key={s} onClick={() => { onChange(s); setOpen(false); }}
              className={`w-full text-left px-3 py-2 text-xs font-dm hover:bg-[var(--a-surface-2)] ${s === status ? "font-semibold text-[var(--a-blue)]" : "text-[var(--a-ink-2)]"}`}>
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────
/**
 * Events and registrations list — `events` and `regCounts` arrive from the
 * server component in page.tsx, which reads them straight out of Prisma. They
 * are therefore props, not state: nothing here mutates them locally, every
 * change goes through /api/admin/* and then `loadEvents()`, which asks the
 * server to re-render this route.
 */
export default function EventsClient({
  events,
  regCounts,
}: {
  events: EventItem[];
  regCounts: RegCountItem[];
}) {
  const router = useRouter();
  const confirmFn = useConfirm();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>("events");
  const [registrations, setRegistrations] = useState<Registration[]>([]);
  const [regsLoading, setRegsLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<FormData>(EMPTY_FORM);
  const [pageContent, setPageContent] = useState<TrainingContent>(DEFAULT_TRAINING_CONTENT);
  const [showContentEditor, setShowContentEditor] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [regFilter, setRegFilter] = useState("all");
  const [regSearch, setRegSearch] = useState("");
  const [eventSearch, setEventSearch] = useState("");
  const [expandedEvent, setExpandedEvent] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncLog, setSyncLog] = useState<string[]>([]);
  const [eventRegs, setEventRegs] = useState<Record<string, Registration[]>>({});
  const [msgModal, setMsgModal] = useState<EventItem | null>(null);
  const [msgForm, setMsgForm] = useState({ subject: "", body: "", recipients: "all" });
  const [msgStatus, setMsgStatus] = useState<"idle"|"sending"|"done"|"error">("idle");
  const [msgResult, setMsgResult] = useState("");
  const [selectedReg, setSelectedReg] = useState<Registration | null>(null);
  const [regNotes, setRegNotes] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);
  const [selectedRegIds, setSelectedRegIds] = useState<Set<string>>(new Set());
  const [bulkUpdating, setBulkUpdating] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [reminderModal, setReminderModal] = useState<EventItem | null>(null);
  const [reminderSession, setReminderSession] = useState(1);
  const [reminderSending, setReminderSending] = useState(false);
  const [reminderResult, setReminderResult] = useState("");
  const [collapsedEventGroups, setCollapsedEventGroups] = useState<Set<string>>(new Set());
  const [eventSubTab, setEventSubTab] = useState<Record<string, string>>({});
  type WaitlistEntry = { id: string; email: string; firstName: string | null; whatsapp: string | null; subscribedAt: string };
  const [eventWaitlists, setEventWaitlists] = useState<Record<string, WaitlistEntry[]>>({});
  const [waitlistLoading, setWaitlistLoading] = useState<Record<string, boolean>>({});

  async function loadWaitlist(eventId: string, slug: string) {
    setWaitlistLoading(w => ({ ...w, [eventId]: true }));
    try {
      const res = await fetch(`/api/events/notify?slug=${encodeURIComponent(slug)}`);
      if (res.ok) {
        const data = await res.json();
        setEventWaitlists(w => ({ ...w, [eventId]: data.subscribers ?? [] }));
      }
    } finally {
      setWaitlistLoading(w => ({ ...w, [eventId]: false }));
    }
  }

  function toggleGroupCollapse(slug: string) {
    setCollapsedEventGroups(prev => {
      const next = new Set(prev);
      next.has(slug) ? next.delete(slug) : next.add(slug);
      return next;
    });
  }

  const EXPORT_COLUMNS = [
    { key: "name",    label: "Full Name" },
    { key: "email",   label: "Email" },
    { key: "whatsapp",label: "WhatsApp" },
    { key: "role",    label: "Role / Job" },
    { key: "goal",    label: "Goal" },
    { key: "referral",label: "Referral" },
    { key: "event",   label: "Event" },
    { key: "payment", label: "Payment Method" },
    { key: "amount",  label: "Amount" },
    { key: "status",  label: "Status" },
    { key: "conf",    label: "Confirmation #" },
    { key: "date",    label: "Date" },
  ] as const;
  type ExportKey = typeof EXPORT_COLUMNS[number]["key"];
  const [exportCols, setExportCols] = useState<Set<ExportKey>>(
    new Set(["name","email","whatsapp","event","payment","amount","status","conf","date"])
  );

  // ── Helpers ──────────────────────────────────────────────────────────────────
  function getEventCounts(slug: string) {
    const rows = regCounts.filter(r => r.eventSlug === slug);
    const total = rows.reduce((s, r) => s + r._count.id, 0);
    const confirmed = rows.find(r => r.status === "confirmed")?._count.id ?? 0;
    const pending = rows.find(r => r.status === "pending")?._count.id ?? 0;
    return { total, confirmed, pending };
  }

  // ── Loaders ──────────────────────────────────────────────────────────────────
  // Re-reading the event list means re-running the server component, so
  // `loadEvents` is router.refresh() rather than a fetch. Callers `await` it and
  // then drop their pending spinner, so the promise has to stay unresolved until
  // the new props have actually landed — otherwise a toggle flashes its old
  // value. `startTransition` keeps `refreshing` true for exactly that window.
  const [refreshing, startRefresh] = useTransition();
  const pendingRefresh = useRef<(() => void) | null>(null);

  const loadEvents = useCallback(
    () =>
      new Promise<void>((resolve) => {
        // A second refresh while one is in flight supersedes the first; release
        // the earlier waiter so its spinner can never get stuck on.
        pendingRefresh.current?.();
        pendingRefresh.current = resolve;
        startRefresh(() => router.refresh());
      }),
    [router],
  );

  useEffect(() => {
    if (!refreshing && pendingRefresh.current) {
      pendingRefresh.current();
      pendingRefresh.current = null;
    }
  }, [refreshing]);

  const loadAllRegs = useCallback(async () => {
    setRegsLoading(true);
    try {
      const res = await fetch("/api/admin/registrations");
      if (res.ok) setRegistrations((await res.json()).registrations ?? []);
    } finally { setRegsLoading(false); }
  }, []);

  useEffect(() => { if (tab === "registrations") loadAllRegs(); }, [tab, loadAllRegs]);

  async function syncDatabase() {
    setSyncing(true); setSyncLog([]);
    try {
      const res = await fetch("/api/admin/events/sync-db", { method: "POST" });
      const data = await res.json();
      setSyncLog(data.log ?? []);
      if (data.ok) await loadEvents();
    } catch { setSyncLog(["❌ Network error — check console"]); }
    finally { setSyncing(false); }
  }

  // ── Computed ──────────────────────────────────────────────────────────────────
  const filteredEvents = useMemo(() =>
    eventSearch.trim()
      ? events.filter(e => e.title.toLowerCase().includes(eventSearch.toLowerCase()) || e.type.toLowerCase().includes(eventSearch.toLowerCase()))
      : events,
    [events, eventSearch]);

  const filteredRegs = useMemo(() => {
    // "all" tab shows active registrations only — cancelled live under their own tab
    let regs = regFilter === "all"
      ? registrations.filter(r => r.status !== "cancelled")
      : registrations.filter(r => r.status === regFilter);
    if (regSearch.trim()) {
      const q = regSearch.toLowerCase();
      regs = regs.filter(r =>
        `${r.firstName} ${r.lastName}`.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        r.eventName.toLowerCase().includes(q) ||
        (r.whatsapp ?? "").includes(q)
      );
    }
    return regs;
  }, [registrations, regFilter, regSearch]);

  const regsByEvent = useMemo(() => {
    const groups: Record<string, { name: string; slug: string; regs: Registration[] }> = {};
    for (const r of filteredRegs) {
      if (!groups[r.eventSlug]) groups[r.eventSlug] = { name: r.eventName, slug: r.eventSlug, regs: [] };
      groups[r.eventSlug].regs.push(r);
    }
    return Object.values(groups).sort((a, b) => {
      const aLatest = Math.max(...a.regs.map(r => new Date(r.createdAt).getTime()));
      const bLatest = Math.max(...b.regs.map(r => new Date(r.createdAt).getTime()));
      return bLatest - aLatest;
    });
  }, [filteredRegs]);

  // ── Event registrations expand ────────────────────────────────────────────
  async function toggleEventRegs(event: EventItem) {
    if (expandedEvent === event.id) { setExpandedEvent(null); return; }
    setExpandedEvent(event.id);
    if (!eventRegs[event.id]) {
      const res = await fetch(`/api/admin/events/${event.id}/registrations`);
      if (res.ok) {
        const data = await res.json();
        setEventRegs(r => ({ ...r, [event.id]: data.registrations ?? [] }));
      }
    }
    // For coming-soon events, also load the waitlist
    if (!event.registrationOpen && !eventWaitlists[event.id]) {
      loadWaitlist(event.id, event.slug);
    }
  }

  // ── Registration status updates ───────────────────────────────────────────
  async function updateRegStatus(eventId: string, registrationId: string, status: string) {
    await adminSave(`/api/admin/events/${eventId}/registrations`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ registrationId, status }),
    });
    const res = await fetch(`/api/admin/events/${eventId}/registrations`);
    if (res.ok) {
      const data = await res.json();
      setEventRegs(r => ({ ...r, [eventId]: data.registrations ?? [] }));
    }
    if (tab === "registrations") loadAllRegs();
  }

  async function updateRegGlobal(id: string, data: { status?: string; notes?: string }) {
    const res = await fetch("/api/admin/registrations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, ...data }),
    }).catch(() => null);
    if (!res?.ok) return void toast.error("Not saved", "Please try again.");
    setRegistrations(regs => regs.map(r => r.id === id ? { ...r, ...data } : r));
  }

  async function bulkUpdateRegs(status: string) {
    if (selectedRegIds.size === 0) return;
    setBulkUpdating(true);
    try {
      const done = await Promise.all([...selectedRegIds].map(id =>
        fetch("/api/admin/registrations", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, status }),
        }).then(r => (r.ok ? id : null)).catch(() => null)
      ));
      const ok = new Set(done.filter(Boolean));
      setRegistrations(regs => regs.map(r => ok.has(r.id) ? { ...r, status } : r));
      if (ok.size < done.length) toast.error(`${done.length - ok.size} not saved`, "Please try again.");
      setSelectedRegIds(new Set());
    } finally { setBulkUpdating(false); }
  }

  // ── Session reminder ──────────────────────────────────────────────────────
  async function sendReminder() {
    if (!reminderModal) return;
    setReminderSending(true); setReminderResult("");
    try {
      const res = await fetch(`/api/admin/events/${reminderModal.id}/reminder`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionNumber: reminderSession }),
      });
      const data = await res.json();
      setReminderResult(res.ok ? `✅ Sent to ${data.sent} participant${data.sent !== 1 ? "s" : ""}.` : `❌ ${data.error ?? "Failed"}`);
    } catch { setReminderResult("❌ Network error."); }
    finally { setReminderSending(false); }
  }

  // ── Export CSV ────────────────────────────────────────────────────────────
  function exportCSV() {
    const colMap: Record<ExportKey, { header: string; value: (r: Registration) => string }> = {
      name:     { header: "Full Name",         value: r => `${r.firstName} ${r.lastName}` },
      email:    { header: "Email",             value: r => r.email },
      whatsapp: { header: "WhatsApp",          value: r => r.whatsapp ?? "" },
      role:     { header: "Role",              value: r => r.role ?? "" },
      goal:     { header: "Goal",              value: r => r.goal ?? "" },
      referral: { header: "Referral",          value: r => r.referral ?? "" },
      event:    { header: "Event",             value: r => r.eventName },
      payment:  { header: "Payment Method",    value: r => r.paymentMethod },
      amount:   { header: "Amount",            value: r => r.price > 0 ? `$${(r.price / 100).toFixed(0)}` : "0" },
      status:   { header: "Status",            value: r => r.status },
      conf:     { header: "Confirmation #",    value: r => r.confirmationNumber ?? "" },
      date:     { header: "Date",              value: r => fmtDateTime(r.createdAt) },
    };
    const cols = EXPORT_COLUMNS.filter(c => exportCols.has(c.key));
    const headers = cols.map(c => colMap[c.key].header);
    // A leading = + - @ would run as a formula in Excel (names come from the public form).
    const cell = (v: string) => (/^[=+\-@\t\r]/.test(v) && !/^-?\d+(\.\d+)?$/.test(v) ? `'${v}` : v).replace(/"/g, '""');
    const rows = filteredRegs.map(r => cols.map(c => cell(colMap[c.key].value(r))));
    const csv = [headers, ...rows].map(row => row.map(cell => `"${cell}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "registrations.csv"; a.click();
    URL.revokeObjectURL(url);
    setShowExportModal(false);
  }

  // ── Quick toggles ─────────────────────────────────────────────────────────
  async function togglePublished(event: EventItem) {
    setTogglingId(event.id + "-pub");
    try {
      await adminSave(`/api/admin/events/${event.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ published: !event.published }),
      });
      await loadEvents();
    } finally { setTogglingId(null); }
  }

  async function toggleRegistration(event: EventItem) {
    setTogglingId(event.id + "-reg");
    try {
      await adminSave(`/api/admin/events/${event.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ registrationOpen: !event.registrationOpen }),
      });
      await loadEvents();
    } finally { setTogglingId(null); }
  }

  // ── Create / Edit / Clone ─────────────────────────────────────────────────
  function openCreate() {
    setEditId(null); setForm(EMPTY_FORM);
    setPageContent(DEFAULT_TRAINING_CONTENT); setShowContentEditor(false);
    setShowModal(true);
  }

  function openEdit(e: EventItem) {
    setEditId(e.id);
    setPageContent(mergeContent(e.content));
    setShowContentEditor(false);
    setForm({
      title: e.title, type: e.type, description: e.description,
      content: e.content ?? "",
      date: e.date ? new Date(e.date).toISOString().slice(0, 16) : "",
      endDate: e.endDate ? new Date(e.endDate).toISOString().slice(0, 16) : "",
      timeSlot: e.timeSlot ?? "", location: e.location, price: String(e.price),
      capacity: e.capacity != null ? String(e.capacity) : "",
      spots: e.spots != null ? String(e.spots) : "",
      coverImage: e.coverImage ?? "",
      stripePaymentLink: e.stripePaymentLink ?? "",
      zoomLink: e.zoomLink ?? "",
      tags: Array.isArray(e.tags) ? e.tags.join(", ") : "",
      registrationOpen: e.registrationOpen, featured: e.featured, published: e.published,
    });
    setShowModal(true);
  }

  function cloneEvent(e: EventItem) {
    setEditId(null);
    setPageContent(mergeContent(e.content));
    setShowContentEditor(false);
    setForm({
      title: `${e.title} (Copy)`, type: e.type, description: e.description,
      content: e.content ?? "",
      date: "", endDate: "",
      timeSlot: e.timeSlot ?? "", location: e.location, price: String(e.price),
      capacity: e.capacity != null ? String(e.capacity) : "",
      spots: e.spots != null ? String(e.spots) : "",
      coverImage: e.coverImage ?? "",
      stripePaymentLink: e.stripePaymentLink ?? "",
      zoomLink: e.zoomLink ?? "",
      tags: Array.isArray(e.tags) ? e.tags.join(", ") : "",
      registrationOpen: false, featured: false, published: false,
    });
    setShowModal(true);
  }

  async function handleSave() {
    if (!form.title.trim()) return;
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(), type: form.type,
        description: form.description.trim(),
        content: JSON.stringify(pageContent),
        date: form.date || null, endDate: form.endDate || null,
        timeSlot: form.timeSlot.trim() || null,
        location: form.location.trim() || "Online",
        price: parseInt(form.price) || 0,
        capacity: form.capacity ? parseInt(form.capacity) : null,
        spots: form.spots ? parseInt(form.spots) : null,
        coverImage: form.coverImage.trim() || null,
        stripePaymentLink: form.stripePaymentLink.trim() || null,
        zoomLink: form.zoomLink.trim() || null,
        tags: form.tags ? form.tags.split(",").map(t => t.trim()).filter(Boolean) : [],
        registrationOpen: form.registrationOpen, featured: form.featured,
        published: form.published,
      };
      const res = await fetch(editId ? `/api/admin/events/${editId}` : "/api/admin/events", {
        method: editId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }).catch(() => null);
      if (!res?.ok) {
        const d = await res?.json().catch(() => null);
        toast.error("The event was not saved", d?.error ?? "Please try again.");
        return;
      }
      setShowModal(false);
      await loadEvents();
    } finally { setSaving(false); }
  }

  async function handleDelete(id: string) {
    const ev = events.find((e) => e.id === id);
    const ok = await confirmFn({
      title: "Delete this event?",
      body: "Its page and registrations list go away. This cannot be undone.",
      confirmLabel: "Delete event",
      // Events people registered for need a typed confirmation.
      typeToConfirm: ev && regCounts.some((r) => r.eventSlug === ev.slug && r._count.id > 0) ? "DELETE" : undefined,
    });
    if (!ok) return;
    setDeletingId(id);
    try {
      const res = await fetch(`/api/admin/events/${id}`, { method: "DELETE" });
      if (res.ok) toast.success("Event deleted");
      else toast.error("Could not delete the event");
      await loadEvents();
    } finally { setDeletingId(null); }
  }

  // ── Message send ──────────────────────────────────────────────────────────
  async function sendMessage() {
    if (!msgModal || !msgForm.subject.trim() || !msgForm.body.trim()) return;
    setMsgStatus("sending");
    try {
      const res = await fetch(`/api/admin/events/${msgModal.id}/message`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(msgForm),
      });
      const data = await res.json();
      if (res.ok) {
        setMsgStatus("done");
        setMsgResult(`✅ Sent to ${data.sent} of ${data.total} participants.`);
      } else {
        setMsgStatus("error");
        setMsgResult(data.error ?? "Failed to send.");
      }
    } catch {
      setMsgStatus("error");
      setMsgResult("Network error. Try again.");
    }
  }

  // ─── Stats ────────────────────────────────────────────────────────────────
  const totalRegs = regCounts.reduce((s, r) => s + r._count.id, 0);
  const stats = [
    { label: "Events", value: events.length, color: "text-[var(--a-navy)]" },
    { label: "Published", value: events.filter(e => e.published).length, color: "text-green-600" },
    { label: "Registrations", value: totalRegs, color: "text-[var(--a-orange)]" },
    { label: "Open Now", value: events.filter(e => e.registrationOpen && e.published).length, color: "text-emerald-600" },
  ];

  // ─────────────────────────────────────────────────────────────────────────────
  return (
    <div>
      <PageHeader
        title="Events & training"
        subtitle="Create, manage and promote events, and talk to participants."
        actions={
          <Button variant="primary" icon={Plus} onClick={openCreate}>
            New event
          </Button>
        }
        tabs={
          <Tabs
            ariaLabel="Events sections"
            active={tab}
            onChange={(id) => setTab(id as Tab)}
            items={[
              { id: "events", label: <><Calendar size={15} aria-hidden /> Events</>, count: events.length },
              { id: "registrations", label: <><Users size={15} aria-hidden /> Registrations</>, count: totalRegs || null },
              { id: "promote", label: <><Megaphone size={15} aria-hidden /> Promote</> },
            ]}
          />
        }
      />

      {/* Stats */}
      <div className="mb-6 grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Events" value={stats[0].value} icon={Calendar} tone="navy" />
        <StatCard label="Published" value={stats[1].value} icon={Globe} tone="success" />
        <StatCard label="Registrations" value={stats[2].value} icon={Users} tone="orange" />
        <StatCard label="Open now" value={stats[3].value} icon={Megaphone} />
      </div>

      {/* ── EVENTS TAB ──────────────────────────────────────────────────────── */}
      {/* Events arrive server-rendered from page.tsx, so there is no initial
          loading state to gate this on any more. */}
      {tab === "events" && (
        <>
            {/* Event search + Sync DB */}
            <div className="flex items-center gap-3 mb-4">
              <div className="relative flex-1 max-w-sm">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--a-ink-3)]" />
                <input
                  type="text" value={eventSearch} onChange={e => setEventSearch(e.target.value)}
                  placeholder="Search events…"
                  className="w-full pl-9 pr-3 py-2 text-sm font-dm border border-[var(--a-border)] rounded-[var(--a-radius-control)] focus:outline-none focus:ring-2 focus:ring-[var(--a-blue)]/20 focus:border-[var(--a-blue)]"
                />
              </div>
              <span className="font-dm text-xs text-[var(--a-ink-3)]">{filteredEvents.length} of {events.length}</span>
              <button onClick={syncDatabase} disabled={syncing}
                className="inline-flex items-center gap-1.5 text-xs font-dm font-semibold px-3 py-2 rounded-[var(--a-radius-control)] border border-[var(--a-border)] hover:bg-[var(--a-surface-2)] text-[var(--a-navy)] transition-colors disabled:opacity-60 whitespace-nowrap">
                {syncing ? <Loader2 size={13} className="animate-spin" /> : <AlertCircle size={13} />}
                {syncing ? "Syncing…" : "Sync DB"}
              </button>
            </div>
            {syncLog.length > 0 && (
              <div className="mb-4 bg-[var(--a-surface-2)] border border-[var(--a-border)] rounded-[var(--a-radius-control)] p-3 max-h-40 overflow-y-auto">
                {syncLog.map((l, i) => (
                  <p key={i} className="font-mono text-xs text-[var(--a-ink-2)] leading-relaxed">{l}</p>
                ))}
              </div>
            )}

            {events.length === 0 ? (
              <div className="bg-[var(--a-surface)] border border-[var(--a-border)] rounded-[var(--a-radius-card)] shadow-[var(--a-shadow-card)] p-12 text-center">
                <Calendar size={40} className="text-[var(--a-border)] mx-auto mb-4" />
                <h3 className="font-syne font-bold text-lg text-[var(--a-ink)] mb-2">No events showing</h3>
                <p className="font-dm text-sm text-[var(--a-ink-3)] mb-6 max-w-sm mx-auto">
                  Click <strong>Sync Database</strong> to load the current event and sync the database schema. Only needed once.
                </p>
                <div className="flex items-center justify-center gap-3 flex-wrap">
                  <button onClick={syncDatabase} disabled={syncing}
                    className="inline-flex items-center gap-2 bg-[var(--a-navy)] hover:bg-[#162f5a] text-white font-dm font-semibold text-sm px-5 py-2.5 rounded-[var(--a-radius-control)] transition-colors disabled:opacity-60">
                    {syncing ? <Loader2 size={16} className="animate-spin" /> : <AlertCircle size={16} />}
                    {syncing ? "Syncing…" : "Sync Database"}
                  </button>
                  <button onClick={openCreate}
                    className="inline-flex items-center gap-2 bg-[var(--a-orange)] hover:bg-[#e06a10] text-white font-dm font-semibold text-sm px-4 py-2.5 rounded-[var(--a-radius-control)] transition-colors">
                    <Plus size={16} /> Create New Event
                  </button>
                </div>
                {syncLog.length > 0 && (
                  <div className="mt-6 text-left bg-[var(--a-surface-2)] border border-[var(--a-border)] rounded-[var(--a-radius-control)] p-4 max-w-lg mx-auto">
                    {syncLog.map((l, i) => (
                      <p key={i} className="font-mono text-xs text-[var(--a-ink-2)] leading-relaxed">{l}</p>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {filteredEvents.map(event => {
                  const regs = eventRegs[event.id] ?? [];
                  const isExpanded = expandedEvent === event.id;
                  const counts = getEventCounts(event.slug);
                  const isSoldOut = event.spots != null && event.spots === 0;
                  const isUpcoming = event.date && new Date(event.date) > new Date();
                  const isPast = event.date && new Date(event.date) < new Date();

                  return (
                    <div key={event.id} className="bg-[var(--a-surface)] border border-[var(--a-border)] rounded-[var(--a-radius-card)] shadow-[var(--a-shadow-card)] overflow-hidden">
                      <div className="flex items-center gap-3 px-4 py-3 flex-wrap">
                        {/* Info — click anywhere here to open registrations + details */}
                        <div className="flex-1 min-w-0 cursor-pointer group" onClick={() => toggleEventRegs(event)} title="Click to view registrations & details">
                          <div className="flex items-center gap-2 flex-wrap">
                            {isExpanded
                              ? <ChevronUp size={15} className="text-[var(--a-blue)] shrink-0" />
                              : <ChevronDown size={15} className="text-[var(--a-ink-3)] shrink-0 group-hover:text-[var(--a-blue)]" />}
                            <span className={`text-xs font-dm font-semibold px-2 py-0.5 rounded-full ${TYPE_COLORS[event.type] ?? "bg-gray-100 text-gray-700"}`}>
                              {event.type}
                            </span>
                            {event.featured && <span className="text-xs font-dm font-semibold px-2 py-0.5 rounded-full bg-[var(--a-orange)]/10 text-[var(--a-orange)]">Featured</span>}
                            {isSoldOut && <span className="text-xs font-dm font-semibold px-2 py-0.5 rounded-full bg-red-100 text-red-600">Sold Out</span>}
                            {isPast && !isSoldOut && <span className="text-xs font-dm font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-500">Past</span>}
                            {isUpcoming && <span className="text-xs font-dm font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">Upcoming</span>}
                            <p className="font-dm font-semibold text-sm text-[var(--a-ink)] truncate group-hover:text-[var(--a-blue)] transition-colors">{event.title}</p>
                          </div>
                          <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                            <p className="font-dm text-xs text-[var(--a-ink-3)]">
                              {event.date ? fmtDate(event.date) : "No date"} · {event.location}
                              {event.price > 0 ? ` · $${(event.price / 100).toFixed(0)}` : " · Free"}
                            </p>
                            {counts.total > 0 && (
                              <div className="flex items-center gap-1.5">
                                <span className="font-dm text-xs font-semibold text-[var(--a-ink-2)]">{counts.total} registered</span>
                                {counts.confirmed > 0 && <span className="font-dm text-xs text-green-700">({counts.confirmed} confirmed)</span>}
                                {counts.pending > 0 && <span className="font-dm text-xs text-yellow-700">({counts.pending} pending)</span>}
                              </div>
                            )}
                            {Array.isArray(event.tags) && event.tags.length > 0 && (
                              <div className="flex items-center gap-1">
                                <Tag size={10} className="text-[var(--a-ink-3)]" />
                                <span className="font-dm text-xs text-[var(--a-ink-3)]">{event.tags.slice(0, 3).join(", ")}</span>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Controls */}
                        <div className="flex items-center gap-2 flex-wrap">
                          {/* Publish toggle */}
                          <button onClick={() => togglePublished(event)} disabled={togglingId === event.id + "-pub"}
                            title={event.published ? "Click to unpublish" : "Click to publish"}
                            className={`inline-flex items-center gap-1.5 text-xs font-dm font-semibold px-2.5 py-1.5 rounded-full transition-colors ${
                              event.published ? "bg-green-100 text-green-700 hover:bg-green-200" : "bg-gray-100 text-gray-500 hover:bg-gray-200"
                            }`}>
                            {togglingId === event.id + "-pub" ? <Loader2 size={10} className="animate-spin" /> : event.published ? <Eye size={10} /> : <EyeOff size={10} />}
                            {event.published ? "Live" : "Draft"}
                          </button>

                          {/* Registration toggle */}
                          <button onClick={() => toggleRegistration(event)} disabled={togglingId === event.id + "-reg"}
                            title={event.registrationOpen ? "Click to close registration" : "Click to open registration"}
                            className={`inline-flex items-center gap-1.5 text-xs font-dm font-semibold px-2.5 py-1.5 rounded-full transition-colors ${
                              event.registrationOpen ? "bg-blue-100 text-blue-700 hover:bg-blue-200" : "bg-red-100 text-red-600 hover:bg-red-200"
                            }`}>
                            {togglingId === event.id + "-reg" ? <Loader2 size={10} className="animate-spin" /> : event.registrationOpen ? <ToggleRight size={12} /> : <ToggleLeft size={12} />}
                            {event.registrationOpen ? "Reg Open" : "Reg Closed"}
                          </button>

                          {/* View link */}
                          <a href={`/events/${event.slug}`} target="_blank" rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-dm text-[var(--a-blue)] hover:text-[var(--a-navy)] px-2 py-1.5 rounded-lg hover:bg-[var(--a-info-bg)] transition-colors">
                            <ExternalLink size={11} /> View
                          </a>

                          {/* Registrations expand */}
                          <button onClick={() => toggleEventRegs(event)}
                            className="inline-flex items-center gap-1.5 text-xs font-dm font-semibold px-2.5 py-1.5 rounded-lg border border-[var(--a-border)] text-[var(--a-ink-2)] hover:border-[var(--a-blue)] hover:text-[var(--a-blue)] transition-colors">
                            <UserCheck size={11} />
                            {isExpanded ? "Hide" : "Registrations"}
                            {counts.total > 0 && !isExpanded && <span className="bg-[var(--a-blue)]/10 text-[var(--a-blue)] text-xs px-1.5 rounded-full">{counts.total}</span>}
                            {isExpanded ? <ChevronUp size={10} /> : <ChevronDown size={10} />}
                          </button>

                          {/* Message */}
                          <button onClick={() => { setMsgModal(event); setMsgStatus("idle"); setMsgForm({ subject: "", body: "", recipients: "all" }); setMsgResult(""); }}
                            className="inline-flex items-center gap-1.5 text-xs font-dm font-semibold px-2.5 py-1.5 rounded-lg border border-[var(--a-border)] text-[var(--a-ink-2)] hover:border-[var(--a-orange)] hover:text-[var(--a-orange)] transition-colors">
                            <MessageSquare size={11} /> Message
                          </button>

                          {/* Clone */}
                          <button onClick={() => cloneEvent(event)} aria-label="Duplicate event" title="Duplicate event"
                            className="p-1.5 rounded-lg text-[var(--a-ink-3)] hover:text-[var(--a-orange)] hover:bg-[#FEF0E3] transition-colors">
                            <Layers size={14} />
                          </button>

                          {/* Edit */}
                          <button onClick={() => openEdit(event)} aria-label="Edit event"
                            className="p-1.5 rounded-lg text-[var(--a-ink-3)] hover:text-[var(--a-blue)] hover:bg-[var(--a-info-bg)] transition-colors">
                            <Pencil size={14} />
                          </button>

                          {/* Delete */}
                          <button onClick={() => handleDelete(event.id)} disabled={deletingId === event.id} aria-label="Delete event"
                            className="p-1.5 rounded-lg text-[var(--a-ink-3)] hover:text-red-600 hover:bg-red-50 transition-colors">
                            {deletingId === event.id ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                          </button>
                        </div>
                      </div>

                      {/* Expanded panel — sub-tabs */}
                      {isExpanded && (() => {
                        const subTab = eventSubTab[event.id] ?? "registrations";
                        const setSubTab = (t: string) => setEventSubTab(prev => ({ ...prev, [event.id]: t }));
                        const waitlistCount = eventWaitlists[event.id]?.length ?? 0;
                        const origin = typeof window !== "undefined" ? window.location.origin : "https://tiblogics.com";
                        const url = `${origin}/events/${event.slug}`;
                        const socialCaption = `🚀 ${event.title}\n\n${event.description.slice(0, 180)}${event.description.length > 180 ? "…" : ""}\n\n📅 ${event.date ? fmtDate(event.date) : "Coming Soon"} · ${event.location}\n${event.price > 0 ? `💰 $${(event.price / 100).toFixed(0)}` : "🎉 Free"}\n\n🔗 Register: ${url}`;
                        const whatsappMsg = `*${event.title}*\n\n${event.description.slice(0, 200)}\n\n📅 ${event.date ? fmtDate(event.date) : "Coming Soon"}\n📍 ${event.location}\n${event.price > 0 ? `💰 $${(event.price / 100).toFixed(0)}` : "🎉 Free"}\n\n👉 Register here: ${url}`;
                        const emailBlurb = `Hi {{First Name}},\n\nWe have an upcoming ${event.type.toLowerCase()} you won't want to miss:\n\n${event.title}\n\n${event.description}\n\n📅 Date: ${event.date ? fmtDate(event.date) : "TBD"}\n📍 Location: ${event.location}\n${event.price > 0 ? `💰 Price: $${(event.price / 100).toFixed(0)}` : "🎉 Free"}\n\nSpots are limited — register now:\n${url}\n\nBest,\nTIBLOGICS Team`;

                        return (
                          <div className="border-t border-[var(--a-border)]">
                            {/* Sub-tab bar */}
                            <div className="flex items-center gap-0 border-b border-[var(--a-border)] bg-white px-2 overflow-x-auto">
                              {[
                                { id: "registrations", label: "Registrations", badge: counts.total || null },
                                { id: "waitlist",      label: "Waitlist",       badge: waitlistCount || null },
                                { id: "details",       label: "Details",        badge: null },
                                { id: "promote",       label: "Promote & Message", badge: null },
                              ].map(t => (
                                <button key={t.id}
                                  onClick={() => {
                                    setSubTab(t.id);
                                    if (t.id === "waitlist" && !eventWaitlists[event.id]) loadWaitlist(event.id, event.slug);
                                    if (t.id === "registrations" && !eventRegs[event.id]) toggleEventRegs(event);
                                  }}
                                  className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-dm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap ${
                                    subTab === t.id
                                      ? "border-[var(--a-orange)] text-[var(--a-orange)]"
                                      : "border-transparent text-[var(--a-ink-3)] hover:text-[var(--a-ink-2)]"
                                  }`}>
                                  {t.label}
                                  {t.badge != null && t.badge > 0 && (
                                    <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${subTab === t.id ? "bg-[var(--a-orange)]/10 text-[var(--a-orange)]" : "bg-[var(--a-surface-2)] text-[var(--a-ink-2)]"}`}>
                                      {t.badge}
                                    </span>
                                  )}
                                </button>
                              ))}
                            </div>

                            {/* ── Registrations tab ── */}
                            {subTab === "registrations" && (
                              <div className="bg-[var(--a-surface-2)]">
                                <div className="px-4 py-2.5 bg-white border-b border-[var(--a-border)] flex items-center justify-between gap-2 flex-wrap">
                                  <span className="font-dm text-xs text-[var(--a-ink-3)]">{counts.total} total · {counts.confirmed} confirmed · {counts.pending} pending</span>
                                  <div className="flex items-center gap-2">
                                    <button onClick={() => { setReminderModal(event); setReminderSession(1); setReminderResult(""); }}
                                      className="inline-flex items-center gap-1.5 text-xs font-dm font-semibold text-[var(--a-blue)] hover:text-[var(--a-navy)] px-2.5 py-1.5 rounded-lg border border-[var(--a-border)] hover:border-[var(--a-blue)] transition-colors">
                                      <Mail size={11} /> Send Reminder
                                    </button>
                                    <button onClick={() => { setMsgModal(event); setMsgStatus("idle"); setMsgForm({ subject: "", body: "", recipients: "all" }); setMsgResult(""); }}
                                      className="inline-flex items-center gap-1.5 text-xs font-dm font-semibold text-[var(--a-orange)] hover:text-[#e06a10] transition-colors">
                                      <Send size={11} /> Email All
                                    </button>
                                  </div>
                                </div>
                                {!eventRegs[event.id] ? (
                                  <div className="flex items-center justify-center py-8"><Loader2 size={18} className="animate-spin text-[var(--a-blue)]" /></div>
                                ) : regs.length === 0 ? (
                                  <div className="py-10 text-center">
                                    <Users size={28} className="text-[var(--a-border)] mx-auto mb-2" />
                                    <p className="font-dm text-sm text-[var(--a-ink-3)]">No registrations yet.</p>
                                  </div>
                                ) : (
                                  <div className="overflow-x-auto">
                                    <table className="w-full text-sm">
                                      <thead>
                                        <tr className="border-b border-[var(--a-border)] bg-white">
                                          {["Name", "Confirm #", "Email", "WhatsApp", "Payment", "Amount", "Status", "Date"].map(h => (
                                            <th key={h} className="text-left font-dm font-semibold text-xs text-[var(--a-ink-3)] uppercase tracking-wider px-4 py-2.5">{h}</th>
                                          ))}
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-[#E8EEF5]">
                                        {regs.map(r => (
                                          <tr key={r.id} className="hover:bg-white transition-colors">
                                            <td className="px-4 py-2.5 font-dm text-sm font-medium text-[var(--a-ink)] whitespace-nowrap">{r.firstName} {r.lastName}</td>
                                            <td className="px-4 py-2.5">
                                              {r.confirmationNumber
                                                ? <span className="font-mono text-xs font-semibold text-[var(--a-blue)] bg-[var(--a-info-bg)] px-2 py-0.5 rounded-full whitespace-nowrap">{r.confirmationNumber}</span>
                                                : <span className="text-[var(--a-border)] text-xs">—</span>}
                                            </td>
                                            <td className="px-4 py-2.5">
                                              <a href={`mailto:${r.email}`} className="font-dm text-xs text-[var(--a-blue)] hover:underline flex items-center gap-1">{r.email}</a>
                                            </td>
                                            <td className="px-4 py-2.5 font-dm text-xs text-[var(--a-ink-2)]">{r.whatsapp || "—"}</td>
                                            <td className="px-4 py-2.5 font-dm text-xs text-[var(--a-ink-2)] capitalize">{r.paymentMethod}</td>
                                            <td className="px-4 py-2.5 font-dm text-xs text-[var(--a-ink-2)]">{r.price > 0 ? `$${(r.price / 100).toFixed(0)}` : "Free"}</td>
                                            <td className="px-4 py-2.5">
                                              <StatusBadge status={r.status} onChange={s => updateRegStatus(event.id, r.id, s)} />
                                            </td>
                                            <td className="px-4 py-2.5 font-dm text-xs text-[var(--a-ink-3)] whitespace-nowrap">{fmtDateTime(r.createdAt)}</td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                    <div className="px-4 py-2.5 border-t border-[var(--a-border)] flex items-center gap-4 bg-white">
                                      <span className="font-dm text-xs text-[var(--a-ink-3)]">{regs.length} registration{regs.length !== 1 ? "s" : ""}</span>
                                      {regs.filter(r => r.status === "paid").length > 0 && <span className="font-dm text-xs font-semibold text-emerald-700">{regs.filter(r => r.status === "paid").length} paid ✓</span>}
                                      {counts.confirmed > 0 && <span className="font-dm text-xs text-green-700">{counts.confirmed} confirmed</span>}
                                      {counts.pending > 0 && <span className="font-dm text-xs text-yellow-700">{counts.pending} pending</span>}
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}

                            {/* ── Waitlist tab ── */}
                            {subTab === "waitlist" && (
                              <div className="bg-[var(--a-surface-2)]">
                                <div className="px-4 py-2.5 bg-white border-b border-[var(--a-border)] flex items-center justify-between gap-2">
                                  <span className="font-dm text-xs text-[var(--a-ink-3)]">People who asked to be notified when registration opens</span>
                                  <button onClick={() => loadWaitlist(event.id, event.slug)} disabled={waitlistLoading[event.id]}
                                    className="inline-flex items-center gap-1 text-xs font-dm text-[var(--a-blue)] hover:text-[var(--a-navy)] px-2 py-1.5 rounded-lg border border-[var(--a-border)] hover:border-[var(--a-blue)] transition-colors">
                                    <Loader2 size={11} className={waitlistLoading[event.id] ? "animate-spin" : ""} /> Refresh
                                  </button>
                                </div>
                                {waitlistLoading[event.id] ? (
                                  <div className="flex items-center justify-center py-8"><Loader2 size={18} className="animate-spin text-[var(--a-orange)]" /></div>
                                ) : !eventWaitlists[event.id] || eventWaitlists[event.id].length === 0 ? (
                                  <div className="py-10 text-center">
                                    <Users size={28} className="text-[var(--a-border)] mx-auto mb-2" />
                                    <p className="font-dm text-sm text-[var(--a-ink-3)]">No waitlist entries yet.</p>
                                  </div>
                                ) : (
                                  <div className="overflow-x-auto">
                                    <table className="w-full text-sm">
                                      <thead>
                                        <tr className="border-b border-[var(--a-border)] bg-white">
                                          {["Name", "Email", "WhatsApp", "Signed up"].map(h => (
                                            <th key={h} className="text-left font-dm font-semibold text-xs text-[var(--a-ink-3)] uppercase tracking-wider px-4 py-2.5">{h}</th>
                                          ))}
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-[#E8EEF5]">
                                        {eventWaitlists[event.id].map(w => (
                                          <tr key={w.id} className="hover:bg-white transition-colors">
                                            <td className="px-4 py-2.5 font-dm text-sm font-medium text-[var(--a-ink)]">{w.firstName || "—"}</td>
                                            <td className="px-4 py-2.5">
                                              <a href={`mailto:${w.email}`} className="font-dm text-xs text-[var(--a-blue)] hover:underline flex items-center gap-1"><Mail size={11} />{w.email}</a>
                                            </td>
                                            <td className="px-4 py-2.5 font-dm text-xs text-[var(--a-ink-2)]">{w.whatsapp || "—"}</td>
                                            <td className="px-4 py-2.5 font-dm text-xs text-[var(--a-ink-3)]">{fmtDateTime(w.subscribedAt)}</td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                    <div className="px-4 py-2.5 border-t border-[var(--a-border)] bg-white">
                                      <span className="font-dm text-xs text-[var(--a-ink-3)]">{eventWaitlists[event.id].length} {eventWaitlists[event.id].length === 1 ? "person" : "people"} on waitlist</span>
                                    </div>
                                  </div>
                                )}
                              </div>
                            )}

                            {/* ── Details tab ── */}
                            {subTab === "details" && (
                              <div className="px-5 py-4 bg-[var(--a-surface-2)]">
                                <div className="flex items-center justify-between mb-4">
                                  <h4 className="font-syne font-bold text-sm text-[var(--a-ink)]">Event Details</h4>
                                  <div className="flex items-center gap-2">
                                    <a href={`/events/${event.slug}`} target="_blank" rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-xs font-dm font-semibold text-[var(--a-blue)] hover:text-[var(--a-navy)] px-2.5 py-1.5 rounded-lg border border-[var(--a-border)] hover:border-[var(--a-blue)] transition-colors">
                                      <ExternalLink size={11} /> Open Page
                                    </a>
                                    <button onClick={() => openEdit(event)}
                                      className="inline-flex items-center gap-1.5 text-xs font-dm font-semibold text-white bg-[var(--a-blue)] hover:bg-[var(--a-navy)] px-2.5 py-1.5 rounded-lg transition-colors">
                                      <Pencil size={11} /> Edit Event
                                    </button>
                                  </div>
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 bg-white border border-[var(--a-border)] rounded-[var(--a-radius-control)] p-4">
                                  {[
                                    { icon: Calendar, label: "Start",       value: event.date ? fmtDateTime(event.date) : "Not set" },
                                    { icon: Calendar, label: "End",         value: event.endDate ? fmtDateTime(event.endDate) : "—" },
                                    { icon: Clock,    label: "Time Slot",   value: event.timeSlot || "—" },
                                    { icon: Calendar, label: "Location",    value: event.location || "—" },
                                    { icon: Target,   label: "Price",       value: event.price > 0 ? `$${(event.price / 100).toFixed(0)} ${event.currency}` : "Free" },
                                    { icon: Users,    label: "Capacity",    value: event.capacity != null ? String(event.capacity) : "—" },
                                    { icon: UserCheck,label: "Spots Left",  value: event.spots != null ? String(event.spots) : "—" },
                                    { icon: Tag,      label: "Slug",        value: event.slug },
                                    { icon: ExternalLink, label: "Zoom",    value: event.zoomLink || "Not set" },
                                  ].map((d, di) => (
                                    <div key={di} className="min-w-0">
                                      <div className="flex items-center gap-1 text-[var(--a-ink-3)] mb-0.5">
                                        <d.icon size={11} />
                                        <span className="font-dm text-[11px] uppercase tracking-wider">{d.label}</span>
                                      </div>
                                      <p className="font-dm text-xs font-medium text-[var(--a-ink)] truncate" title={d.value}>{d.value}</p>
                                    </div>
                                  ))}
                                </div>
                                {event.description && (
                                  <div className="mt-3 bg-white border border-[var(--a-border)] rounded-[var(--a-radius-control)] p-4">
                                    <span className="font-dm text-[11px] uppercase tracking-wider text-[var(--a-ink-3)]">Description</span>
                                    <p className="font-dm text-xs text-[var(--a-ink-2)] mt-1 leading-relaxed">{event.description}</p>
                                  </div>
                                )}
                                <div className="mt-3 flex items-center gap-3 text-xs font-dm">
                                  <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-medium ${event.published ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}>
                                    {event.published ? "Published" : "Draft"}
                                  </span>
                                  <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-medium ${event.registrationOpen ? "bg-blue-100 text-blue-700" : "bg-red-100 text-red-600"}`}>
                                    {event.registrationOpen ? "Registration Open" : "Registration Closed"}
                                  </span>
                                  {Array.isArray(event.tags) && event.tags.length > 0 && (
                                    <span className="font-dm text-xs text-[var(--a-ink-3)]">{event.tags.join(", ")}</span>
                                  )}
                                </div>
                              </div>
                            )}

                            {/* ── Promote & Message tab ── */}
                            {subTab === "promote" && (
                              <div className="p-5 bg-[var(--a-surface-2)]">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                                  <div className="bg-white border border-[var(--a-border)] rounded-[var(--a-radius-control)] p-4">
                                    <div className="flex items-center justify-between mb-2">
                                      <span className="font-dm font-semibold text-xs text-[var(--a-ink)]">Registration Link</span>
                                      <CopyBtn text={url} />
                                    </div>
                                    <p className="font-dm text-xs text-[var(--a-blue)] break-all">{url}</p>
                                  </div>
                                  <div className="bg-white border border-[var(--a-border)] rounded-[var(--a-radius-control)] p-4">
                                    <div className="flex items-center justify-between mb-2">
                                      <span className="font-dm font-semibold text-xs text-[var(--a-ink)]">Social Caption</span>
                                      <CopyBtn text={socialCaption} label="Copy" />
                                    </div>
                                    <p className="font-dm text-xs text-[var(--a-ink-3)] whitespace-pre-line line-clamp-4">{socialCaption}</p>
                                  </div>
                                  <div className="bg-white border border-[var(--a-border)] rounded-[var(--a-radius-control)] p-4">
                                    <div className="flex items-center justify-between mb-2">
                                      <span className="font-dm font-semibold text-xs text-[var(--a-ink)]">WhatsApp Message</span>
                                      <CopyBtn text={whatsappMsg} label="Copy" />
                                    </div>
                                    <p className="font-dm text-xs text-[var(--a-ink-3)] whitespace-pre-line line-clamp-4">{whatsappMsg}</p>
                                  </div>
                                  <div className="bg-white border border-[var(--a-border)] rounded-[var(--a-radius-control)] p-4">
                                    <div className="flex items-center justify-between mb-2">
                                      <span className="font-dm font-semibold text-xs text-[var(--a-ink)]">Email Blurb</span>
                                      <CopyBtn text={emailBlurb} label="Copy" />
                                    </div>
                                    <p className="font-dm text-xs text-[var(--a-ink-3)] whitespace-pre-line line-clamp-4">{emailBlurb}</p>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2 flex-wrap">
                                  <button onClick={() => { setReminderModal(event); setReminderSession(1); setReminderResult(""); }}
                                    className="inline-flex items-center gap-1.5 text-xs font-dm font-semibold text-[var(--a-blue)] hover:text-[var(--a-navy)] px-3 py-2 rounded-[var(--a-radius-control)] border border-[var(--a-border)] hover:border-[var(--a-blue)] bg-white transition-colors">
                                    <Mail size={12} /> Send Session Reminder
                                  </button>
                                  <button onClick={() => { setMsgModal(event); setMsgStatus("idle"); setMsgForm({ subject: `Update: ${event.title}`, body: "", recipients: "all" }); setMsgResult(""); }}
                                    className="inline-flex items-center gap-1.5 text-xs font-dm font-semibold text-white bg-[var(--a-orange)] hover:bg-[#e06a10] px-3 py-2 rounded-[var(--a-radius-control)] transition-colors">
                                    <Send size={12} /> Email All Participants
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  );
                })}
              </div>
            )}
        </>
      )}

      {/* ── REGISTRATIONS TAB ───────────────────────────────────────────────── */}
      {tab === "registrations" && (
        <div>
          {/* Filters + search */}
          <div className="flex items-center gap-2 mb-3 flex-wrap">
            {["all", "paid", "pending", "confirmed", "cancelled", "waitlisted"].map(f => (
              <button key={f} onClick={() => setRegFilter(f)}
                className={`px-3 py-1.5 rounded-full text-xs font-dm font-medium transition-colors capitalize ${
                  regFilter === f ? "bg-[var(--a-navy)] text-white" : "bg-white border border-[var(--a-border)] text-[var(--a-ink-2)] hover:border-[var(--a-blue)]"
                }`}>
                {f === "all"
                ? `Active (${registrations.filter(r => r.status !== "cancelled").length})`
                : `${f.charAt(0).toUpperCase() + f.slice(1)} (${registrations.filter(r => r.status === f).length})`
              }
              </button>
            ))}
            <div className="ml-auto flex items-center gap-2">
              <button onClick={() => setShowExportModal(true)} title="Export CSV"
                className="inline-flex items-center gap-1.5 text-xs font-dm font-semibold px-3 py-1.5 rounded-lg border border-[var(--a-border)] text-[var(--a-ink-2)] hover:border-[var(--a-blue)] hover:text-[var(--a-blue)] transition-colors">
                <Download size={12} /> Export CSV
              </button>
              <button onClick={loadAllRegs} title="Refresh" className="p-1.5 rounded-lg text-[var(--a-ink-3)] hover:text-[var(--a-blue)] hover:bg-[var(--a-info-bg)] transition-colors">
                <Loader2 size={14} className={regsLoading ? "animate-spin" : ""} />
              </button>
            </div>
          </div>

          {/* Search bar */}
          <div className="relative mb-3">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--a-ink-3)]" />
            <input
              type="text" value={regSearch} onChange={e => setRegSearch(e.target.value)}
              placeholder="Search by name, email, WhatsApp, or event…"
              className="w-full pl-9 pr-3 py-2 text-sm font-dm border border-[var(--a-border)] rounded-[var(--a-radius-control)] focus:outline-none focus:ring-2 focus:ring-[var(--a-blue)]/20 focus:border-[var(--a-blue)]"
            />
          </div>

          {/* Bulk actions bar */}
          {selectedRegIds.size > 0 && (
            <div className="flex items-center gap-3 mb-3 bg-[var(--a-info-bg)] border border-[var(--a-blue)]/20 rounded-[var(--a-radius-control)] px-4 py-2.5">
              <span className="font-dm text-sm font-semibold text-[var(--a-blue)]">{selectedRegIds.size} selected</span>
              <div className="flex items-center gap-2 ml-2">
                <button onClick={() => bulkUpdateRegs("confirmed")} disabled={bulkUpdating}
                  className="inline-flex items-center gap-1.5 text-xs font-dm font-semibold px-3 py-1.5 rounded-lg bg-green-100 text-green-700 hover:bg-green-200 transition-colors disabled:opacity-50">
                  {bulkUpdating ? <Loader2 size={11} className="animate-spin" /> : <Check size={11} />} Confirm All
                </button>
                <button onClick={() => bulkUpdateRegs("cancelled")} disabled={bulkUpdating}
                  className="inline-flex items-center gap-1.5 text-xs font-dm font-semibold px-3 py-1.5 rounded-lg bg-red-100 text-red-600 hover:bg-red-200 transition-colors disabled:opacity-50">
                  <X size={11} /> Cancel All
                </button>
                <button onClick={() => bulkUpdateRegs("waitlisted")} disabled={bulkUpdating}
                  className="inline-flex items-center gap-1.5 text-xs font-dm font-semibold px-3 py-1.5 rounded-lg bg-blue-100 text-blue-700 hover:bg-blue-200 transition-colors disabled:opacity-50">
                  Waitlist All
                </button>
              </div>
              <button onClick={() => setSelectedRegIds(new Set())} className="ml-auto text-xs font-dm text-[var(--a-ink-3)] hover:text-[var(--a-ink-2)]">
                Clear selection
              </button>
            </div>
          )}

          {regsLoading ? (
            <div className="flex justify-center py-20"><Loader2 size={24} className="animate-spin text-[var(--a-blue)]" /></div>
          ) : regsByEvent.length === 0 ? (
            <div className="bg-[var(--a-surface)] border border-[var(--a-border)] rounded-[var(--a-radius-card)] shadow-[var(--a-shadow-card)] p-12 text-center">
              <Users size={36} className="text-[var(--a-border)] mx-auto mb-3" />
              <p className="font-dm text-[var(--a-ink-3)]">No registrations found.</p>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {regsByEvent.map(group => {
                const gPaid      = group.regs.filter(r => r.status === "paid").length;
                const gConfirmed = group.regs.filter(r => r.status === "confirmed").length;
                const gPending   = group.regs.filter(r => r.status === "pending").length;
                const gTotal     = group.regs.length;
                const isOpen     = !collapsedEventGroups.has(group.slug);
                const allSelected = gTotal > 0 && group.regs.every(r => selectedRegIds.has(r.id));

                return (
                  <div key={group.slug} className="bg-[var(--a-surface)] border border-[var(--a-border)] rounded-[var(--a-radius-card)] shadow-[var(--a-shadow-card)] overflow-hidden">
                    {/* Event group header */}
                    <div
                      className="flex items-center gap-3 px-5 py-3.5 bg-[var(--a-surface-2)] border-b border-[var(--a-border)] cursor-pointer hover:bg-[var(--a-info-bg)] transition-colors"
                      onClick={() => toggleGroupCollapse(group.slug)}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          {isOpen ? <ChevronUp size={13} className="text-[var(--a-blue)] shrink-0" /> : <ChevronDown size={13} className="text-[var(--a-ink-3)] shrink-0" />}
                          <p className="font-syne font-bold text-sm text-[var(--a-ink)] truncate">{group.name}</p>
                        </div>
                        <div className="flex items-center gap-3 mt-0.5 pl-5 flex-wrap">
                          <span className="font-dm text-xs font-semibold text-[var(--a-ink-2)]">{gTotal} registration{gTotal !== 1 ? "s" : ""}</span>
                          {gPaid > 0 && <span className="font-dm text-xs font-semibold text-emerald-700">{gPaid} paid ✓</span>}
                          {gConfirmed > 0 && <span className="font-dm text-xs text-blue-700">{gConfirmed} confirmed</span>}
                          {gPending > 0 && <span className="font-dm text-xs text-yellow-700">{gPending} pending</span>}
                        </div>
                      </div>
                      <a href={`/events/${group.slug}`} target="_blank" rel="noopener noreferrer"
                        onClick={e => e.stopPropagation()}
                        className="inline-flex items-center gap-1 text-xs font-dm text-[var(--a-blue)] hover:underline px-2 py-1 rounded-lg hover:bg-white transition-colors shrink-0">
                        <ExternalLink size={11} /> View Page
                      </a>
                    </div>

                    {/* Registration rows — collapsible */}
                    {isOpen && (
                      <div className="overflow-x-auto">
                        <table className="w-full">
                          <thead>
                            <tr className="border-b border-[var(--a-border)] bg-[var(--a-surface-2)]">
                              <th className="px-4 py-2.5 w-8">
                                <input type="checkbox"
                                  checked={allSelected}
                                  onChange={e => {
                                    const next = new Set(selectedRegIds);
                                    group.regs.forEach(r => e.target.checked ? next.add(r.id) : next.delete(r.id));
                                    setSelectedRegIds(next);
                                  }}
                                  className="rounded border-[var(--a-border)]"
                                />
                              </th>
                              {["Name", "Confirmation #", "Contact", "Payment", "Status", "Date", ""].map(h => (
                                <th key={h} className="text-left font-dm font-semibold text-xs text-[var(--a-ink-3)] uppercase tracking-wider px-4 py-2.5">{h}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E8EEF5]">
                            {group.regs.map(r => (
                              <tr key={r.id}
                                className={`hover:bg-[var(--a-surface-2)] transition-colors cursor-pointer ${selectedRegIds.has(r.id) ? "bg-[var(--a-info-bg)]" : ""}`}
                                onClick={() => { setSelectedReg(r); setRegNotes(r.notes ?? ""); }}>
                                <td className="px-4 py-3" onClick={e => e.stopPropagation()}>
                                  <input type="checkbox" checked={selectedRegIds.has(r.id)}
                                    onChange={e => {
                                      const next = new Set(selectedRegIds);
                                      e.target.checked ? next.add(r.id) : next.delete(r.id);
                                      setSelectedRegIds(next);
                                    }}
                                    className="rounded border-[var(--a-border)]"
                                  />
                                </td>
                                <td className="px-4 py-3">
                                  <p className="font-dm text-sm font-semibold text-[var(--a-ink)]">{r.firstName} {r.lastName}</p>
                                  {r.role && <p className="font-dm text-xs text-[var(--a-ink-3)] mt-0.5">{r.role}</p>}
                                </td>
                                <td className="px-4 py-3">
                                  {r.confirmationNumber ? (
                                    <span className="font-mono text-xs font-semibold text-[var(--a-blue)] bg-[var(--a-info-bg)] px-2 py-0.5 rounded-full whitespace-nowrap">{r.confirmationNumber}</span>
                                  ) : (
                                    <span className="font-dm text-xs text-[var(--a-border)]">—</span>
                                  )}
                                </td>
                                <td className="px-4 py-3">
                                  <a href={`mailto:${r.email}`} onClick={e => e.stopPropagation()} className="font-dm text-xs text-[var(--a-blue)] hover:underline flex items-center gap-1 mb-0.5">
                                    <Mail size={10} />{r.email}
                                  </a>
                                  {r.whatsapp && (
                                    <p className="font-dm text-xs text-[var(--a-ink-3)] flex items-center gap-1">
                                      <Phone size={10} />{r.whatsapp}
                                    </p>
                                  )}
                                </td>
                                <td className="px-4 py-3">
                                  <span className="font-dm text-xs capitalize text-[var(--a-ink-2)] block">{r.paymentMethod}</span>
                                  <span className="font-dm text-xs text-[var(--a-ink-3)]">{r.price > 0 ? `$${(r.price / 100).toFixed(0)}` : "Free"}</span>
                                </td>
                                <td className="px-4 py-3" onClick={e => e.stopPropagation()}>
                                  <StatusBadge status={r.status} onChange={s => updateRegGlobal(r.id, { status: s })} />
                                </td>
                                <td className="px-4 py-3 font-dm text-xs text-[var(--a-ink-3)] whitespace-nowrap">{fmtDate(r.createdAt)}</td>
                                <td className="px-4 py-3">
                                  <button className="p-1.5 rounded-lg text-[var(--a-ink-3)] hover:text-[var(--a-blue)] hover:bg-[var(--a-info-bg)] transition-colors">
                                    <Eye size={13} />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        <div className="px-5 py-2.5 border-t border-[var(--a-border)] flex items-center gap-4 bg-[var(--a-surface-2)]">
                          <span className="font-dm text-xs text-[var(--a-ink-3)]">{gTotal} registration{gTotal !== 1 ? "s" : ""}</span>
                          {gPaid > 0 && <span className="font-dm text-xs font-semibold text-emerald-700">{gPaid} paid ✓</span>}
                          {gConfirmed > 0 && <span className="font-dm text-xs text-blue-700">{gConfirmed} confirmed</span>}
                          {gPending > 0 && <span className="font-dm text-xs text-yellow-700">{gPending} pending</span>}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
              <div className="flex items-center gap-2 text-xs font-dm text-[var(--a-ink-3)] px-1">
                <span>{filteredRegs.length} total registration{filteredRegs.length !== 1 ? "s" : ""} across {regsByEvent.length} event{regsByEvent.length !== 1 ? "s" : ""}</span>
                {regSearch && <span className="text-[var(--a-blue)]">· filtered by &quot;{regSearch}&quot;</span>}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── PROMOTE TAB ─────────────────────────────────────────────────────── */}
      {tab === "promote" && (
        <div className="flex flex-col gap-6">
          {events.filter(e => e.published).length === 0 ? (
            <div className="bg-[var(--a-surface)] border border-[var(--a-border)] rounded-[var(--a-radius-card)] shadow-[var(--a-shadow-card)] p-12 text-center">
              <Megaphone size={36} className="text-[var(--a-border)] mx-auto mb-3" />
              <p className="font-dm text-[var(--a-ink-3)]">Publish an event to get promotion tools.</p>
            </div>
          ) : events.filter(e => e.published).map(event => {
            const origin = typeof window !== "undefined" ? window.location.origin : "https://tiblogics.com";
            const url = `${origin}/events/${event.slug}`;
            const socialCaption = `🚀 ${event.title}\n\n${event.description.slice(0, 180)}${event.description.length > 180 ? "…" : ""}\n\n📅 ${event.date ? fmtDate(event.date) : "Coming Soon"} · ${event.location}\n${event.price > 0 ? `💰 $${(event.price / 100).toFixed(0)}` : "🎉 Free"}\n\n🔗 Register: ${url}`;
            const emailBlurb = `Hi {{First Name}},\n\nWe have an upcoming ${event.type.toLowerCase()} you won't want to miss:\n\n${event.title}\n\n${event.description}\n\n📅 Date: ${event.date ? fmtDate(event.date) : "TBD"}\n📍 Location: ${event.location}\n${event.price > 0 ? `💰 Price: $${(event.price / 100).toFixed(0)}` : "🎉 Free"}\n\nSpots are limited — register now:\n${url}\n\nBest,\nTIBLOGICS Team`;
            const whatsappMsg = `*${event.title}*\n\n${event.description.slice(0, 200)}\n\n📅 ${event.date ? fmtDate(event.date) : "Coming Soon"}\n📍 ${event.location}\n${event.price > 0 ? `💰 $${(event.price / 100).toFixed(0)}` : "🎉 Free"}\n\n👉 Register here: ${url}`;

            return (
              <div key={event.id} className="bg-[var(--a-surface)] border border-[var(--a-border)] rounded-[var(--a-radius-card)] shadow-[var(--a-shadow-card)] p-6">
                <div className="flex items-center justify-between mb-5">
                  <div>
                    <h3 className="font-syne font-bold text-base text-[var(--a-ink)]">{event.title}</h3>
                    <p className="font-dm text-xs text-[var(--a-ink-3)] mt-0.5">{event.date ? fmtDate(event.date) : "No date set"} · {event.location}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <a href={url} target="_blank" rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-dm text-[var(--a-blue)] hover:text-[var(--a-navy)] px-2.5 py-1.5 rounded-lg border border-[var(--a-border)] hover:border-[var(--a-blue)] transition-colors">
                      <ExternalLink size={11} /> Open Page
                    </a>
                    <button onClick={() => { setMsgModal(event); setMsgStatus("idle"); setMsgForm({ subject: `Update: ${event.title}`, body: "", recipients: "all" }); setMsgResult(""); }}
                      className="inline-flex items-center gap-1.5 text-xs font-dm font-semibold text-white bg-[var(--a-orange)] hover:bg-[#e06a10] px-2.5 py-1.5 rounded-lg transition-colors">
                      <Send size={11} /> Email Participants
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-[var(--a-surface-2)] rounded-[var(--a-radius-control)] p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-dm font-semibold text-xs text-[var(--a-ink)]">Registration Link</span>
                      <CopyBtn text={url} />
                    </div>
                    <p className="font-dm text-xs text-[var(--a-blue)] break-all">{url}</p>
                  </div>
                  <div className="bg-[var(--a-surface-2)] rounded-[var(--a-radius-control)] p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-dm font-semibold text-xs text-[var(--a-ink)]">Social Media Caption</span>
                      <CopyBtn text={socialCaption} label="Copy Caption" />
                    </div>
                    <p className="font-dm text-xs text-[var(--a-ink-3)] whitespace-pre-line line-clamp-4">{socialCaption}</p>
                  </div>
                  <div className="bg-[var(--a-surface-2)] rounded-[var(--a-radius-control)] p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-dm font-semibold text-xs text-[var(--a-ink)]">WhatsApp Message</span>
                      <CopyBtn text={whatsappMsg} label="Copy" />
                    </div>
                    <p className="font-dm text-xs text-[var(--a-ink-3)] whitespace-pre-line line-clamp-4">{whatsappMsg}</p>
                  </div>
                  <div className="bg-[var(--a-surface-2)] rounded-[var(--a-radius-control)] p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-dm font-semibold text-xs text-[var(--a-ink)]">Email Blurb</span>
                      <CopyBtn text={emailBlurb} label="Copy Blurb" />
                    </div>
                    <p className="font-dm text-xs text-[var(--a-ink-3)] whitespace-pre-line line-clamp-4">{emailBlurb}</p>
                  </div>
                </div>

                {(() => { const c = getEventCounts(event.slug); return c.total > 0 ? (
                  <div className="mt-4 flex gap-4 pt-4 border-t border-[var(--a-border)]">
                    <span className="font-dm text-xs text-[var(--a-ink-3)]">{c.total} total registrations</span>
                    <span className="font-dm text-xs text-green-700">{c.confirmed} confirmed</span>
                    <span className="font-dm text-xs text-yellow-700">{c.pending} pending</span>
                  </div>
                ) : null; })()}
              </div>
            );
          })}
        </div>
      )}

      {/* ── CREATE / EDIT MODAL ──────────────────────────────────────────────── */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-[var(--a-surface)] rounded-[var(--a-radius-card)] shadow-[var(--a-shadow-card)] shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-[var(--a-border)]">
              <h2 className="font-syne font-bold text-lg text-[var(--a-ink)]">{editId ? "Edit Event" : "New Event"}</h2>
              <button onClick={() => setShowModal(false)} aria-label="Close" className="p-2 rounded-[var(--a-radius-control)] text-[var(--a-ink-3)] hover:bg-[var(--a-surface-2)] transition-colors"><X size={18} /></button>
            </div>
            <div className="p-6 flex flex-col gap-5">
              {/* Title */}
              <div>
                <label className="block font-dm font-semibold text-sm text-[var(--a-ink)] mb-1.5">Title *</label>
                <input type="text" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                  placeholder="e.g. AI Practical Training — Cohort 2"
                  className="w-full border border-[var(--a-border)] rounded-[var(--a-radius-control)] px-3 py-2.5 font-dm text-sm text-[var(--a-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--a-blue)]/30 focus:border-[var(--a-blue)]" />
              </div>

              {/* Type */}
              <div>
                <label className="block font-dm font-semibold text-sm text-[var(--a-ink)] mb-1.5">Type</label>
                <select value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value }))}
                  className="w-full border border-[var(--a-border)] rounded-[var(--a-radius-control)] px-3 py-2.5 font-dm text-sm text-[var(--a-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--a-blue)]/30 focus:border-[var(--a-blue)]">
                  <option value="TRAINING">Training</option>
                  <option value="EVENT">Event</option>
                  <option value="WORKSHOP">Workshop</option>
                  <option value="WEBINAR">Webinar</option>
                </select>
              </div>

              {/* Description */}
              <div>
                <label className="block font-dm font-semibold text-sm text-[var(--a-ink)] mb-1.5">Description</label>
                <textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                  placeholder="Short description shown on listing..." rows={3}
                  className="w-full border border-[var(--a-border)] rounded-[var(--a-radius-control)] px-3 py-2.5 font-dm text-sm text-[var(--a-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--a-blue)]/30 focus:border-[var(--a-blue)] resize-none" />
              </div>

              {/* Dates */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-dm font-semibold text-sm text-[var(--a-ink)] mb-1.5">Start Date</label>
                  <input type="datetime-local" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))}
                    className="w-full border border-[var(--a-border)] rounded-[var(--a-radius-control)] px-3 py-2.5 font-dm text-sm text-[var(--a-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--a-blue)]/30 focus:border-[var(--a-blue)]" />
                </div>
                <div>
                  <label className="block font-dm font-semibold text-sm text-[var(--a-ink)] mb-1.5">End Date</label>
                  <input type="datetime-local" value={form.endDate} onChange={e => setForm(f => ({ ...f, endDate: e.target.value }))}
                    className="w-full border border-[var(--a-border)] rounded-[var(--a-radius-control)] px-3 py-2.5 font-dm text-sm text-[var(--a-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--a-blue)]/30 focus:border-[var(--a-blue)]" />
                </div>
              </div>

              {/* Time slot + Location */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block font-dm font-semibold text-sm text-[var(--a-ink)] mb-1.5">Time Slot</label>
                  <input type="text" value={form.timeSlot} onChange={e => setForm(f => ({ ...f, timeSlot: e.target.value }))}
                    placeholder="9:30AM – 1PM ET (Saturdays)"
                    className="w-full border border-[var(--a-border)] rounded-[var(--a-radius-control)] px-3 py-2.5 font-dm text-sm text-[var(--a-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--a-blue)]/30 focus:border-[var(--a-blue)]" />
                </div>
                <div>
                  <label className="block font-dm font-semibold text-sm text-[var(--a-ink)] mb-1.5">Location</label>
                  <input type="text" value={form.location} onChange={e => setForm(f => ({ ...f, location: e.target.value }))}
                    placeholder="Live on Zoom / City, State"
                    className="w-full border border-[var(--a-border)] rounded-[var(--a-radius-control)] px-3 py-2.5 font-dm text-sm text-[var(--a-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--a-blue)]/30 focus:border-[var(--a-blue)]" />
                </div>
              </div>

              {/* Price + Capacity + Spots */}
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block font-dm font-semibold text-sm text-[var(--a-ink)] mb-1.5">Price (cents)</label>
                  <input type="number" min="0" value={form.price} onChange={e => setForm(f => ({ ...f, price: e.target.value }))}
                    placeholder="84900 = $849"
                    className="w-full border border-[var(--a-border)] rounded-[var(--a-radius-control)] px-3 py-2.5 font-dm text-sm text-[var(--a-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--a-blue)]/30 focus:border-[var(--a-blue)]" />
                  <p className="text-xs font-dm text-[var(--a-ink-3)] mt-0.5">0 = free</p>
                </div>
                <div>
                  <label className="block font-dm font-semibold text-sm text-[var(--a-ink)] mb-1.5">Capacity</label>
                  <input type="number" min="1" value={form.capacity} onChange={e => setForm(f => ({ ...f, capacity: e.target.value }))}
                    placeholder="30"
                    className="w-full border border-[var(--a-border)] rounded-[var(--a-radius-control)] px-3 py-2.5 font-dm text-sm text-[var(--a-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--a-blue)]/30 focus:border-[var(--a-blue)]" />
                </div>
                <div>
                  <label className="block font-dm font-semibold text-sm text-[var(--a-ink)] mb-1.5">Spots Left</label>
                  <input type="number" min="0" value={form.spots} onChange={e => setForm(f => ({ ...f, spots: e.target.value }))}
                    placeholder="30"
                    className="w-full border border-[var(--a-border)] rounded-[var(--a-radius-control)] px-3 py-2.5 font-dm text-sm text-[var(--a-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--a-blue)]/30 focus:border-[var(--a-blue)]" />
                </div>
              </div>

              {/* Tags */}
              <div>
                <label className="block font-dm font-semibold text-sm text-[var(--a-ink)] mb-1.5">
                  <Tag size={13} className="inline mr-1" />Tags <span className="text-[var(--a-ink-3)] font-normal">(comma-separated)</span>
                </label>
                <input type="text" value={form.tags} onChange={e => setForm(f => ({ ...f, tags: e.target.value }))}
                  placeholder="ai, training, cohort, zoom, live"
                  className="w-full border border-[var(--a-border)] rounded-[var(--a-radius-control)] px-3 py-2.5 font-dm text-sm text-[var(--a-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--a-blue)]/30 focus:border-[var(--a-blue)]" />
              </div>

              {/* Cover Image */}
              <div>
                <label className="block font-dm font-semibold text-sm text-[var(--a-ink)] mb-1.5">Cover Image URL <span className="text-[var(--a-ink-3)] font-normal">(optional)</span></label>
                <input type="url" value={form.coverImage} onChange={e => setForm(f => ({ ...f, coverImage: e.target.value }))}
                  placeholder="https://images.unsplash.com/..."
                  className="w-full border border-[var(--a-border)] rounded-[var(--a-radius-control)] px-3 py-2.5 font-dm text-sm text-[var(--a-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--a-blue)]/30 focus:border-[var(--a-blue)]" />
              </div>

              {/* Payment Link */}
              <div>
                <label className="block font-dm font-semibold text-sm text-[var(--a-ink)] mb-1.5">Payment Link <span className="text-[var(--a-ink-3)] font-normal">(Stripe, PayPal, etc.)</span></label>
                <input type="url" value={form.stripePaymentLink} onChange={e => setForm(f => ({ ...f, stripePaymentLink: e.target.value }))}
                  placeholder="https://buy.stripe.com/..."
                  className="w-full border border-[var(--a-border)] rounded-[var(--a-radius-control)] px-3 py-2.5 font-dm text-sm text-[var(--a-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--a-blue)]/30 focus:border-[var(--a-blue)]" />
              </div>

              {/* Zoom Link */}
              <div>
                <label className="block font-dm font-semibold text-sm text-[var(--a-ink)] mb-1.5">Zoom Link <span className="text-[var(--a-ink-3)] font-normal">(used in session reminder emails)</span></label>
                <input type="url" value={form.zoomLink} onChange={e => setForm(f => ({ ...f, zoomLink: e.target.value }))}
                  placeholder="https://us05web.zoom.us/j/..."
                  className="w-full border border-[var(--a-border)] rounded-[var(--a-radius-control)] px-3 py-2.5 font-dm text-sm text-[var(--a-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--a-blue)]/30 focus:border-[var(--a-blue)]" />
              </div>

              {/* Checkboxes */}
              <div className="flex flex-wrap gap-6 pt-1">
                {([
                  { key: "registrationOpen", label: "Registration Open" },
                  { key: "featured", label: "Featured" },
                  { key: "published", label: "Published (visible to public)" },
                ] as { key: keyof FormData; label: string }[]).map(({ key, label }) => (
                  <label key={key} className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={Boolean(form[key])}
                      onChange={e => setForm(f => ({ ...f, [key]: e.target.checked }))}
                      className="w-4 h-4 rounded border-[var(--a-border)] text-[var(--a-blue)] focus:ring-[var(--a-blue)]/30" />
                    <span className="font-dm text-sm text-[var(--a-ink-2)]">{label}</span>
                  </label>
                ))}
              </div>

              {/* Page content (all landing-page text) */}
              <div className="border-t border-[var(--a-border)] pt-5">
                <button type="button" onClick={() => setShowContentEditor(s => !s)}
                  className="w-full flex items-center justify-between gap-2 text-left">
                  <span className="flex items-center gap-2">
                    <Type size={15} className="text-[var(--a-blue)]" />
                    <span className="font-syne font-bold text-sm text-[var(--a-ink)]">Page Content — edit any text</span>
                  </span>
                  {showContentEditor ? <ChevronUp size={16} className="text-[var(--a-ink-3)]" /> : <ChevronDown size={16} className="text-[var(--a-ink-3)]" />}
                </button>
                <p className="font-dm text-xs text-[var(--a-ink-3)] mt-1">
                  Every section of the live event page — hero, sessions, pricing, FAQs, footer. Layout & styling stay standard; only the words change.
                </p>
                {showContentEditor && (
                  <div className="mt-4 bg-[#FBFCFE] border border-[var(--a-border)] rounded-[var(--a-radius-control)] p-3 max-h-[420px] overflow-y-auto">
                    <ContentEditor
                      value={pageContent as unknown as Record<string, never>}
                      onChange={(v) => setPageContent(v as unknown as TrainingContent)}
                    />
                    <button type="button" onClick={() => setPageContent(DEFAULT_TRAINING_CONTENT)}
                      className="mt-3 inline-flex items-center gap-1.5 text-xs font-dm font-semibold px-3 py-1.5 rounded-lg border border-[var(--a-border)] text-[var(--a-ink-3)] hover:text-[var(--a-ink-2)] hover:border-[var(--a-blue)] transition-colors">
                      Reset to default copy
                    </button>
                  </div>
                )}
              </div>
            </div>
            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-[var(--a-border)]">
              <button onClick={() => setShowModal(false)}
                className="font-dm text-sm text-[var(--a-ink-3)] hover:text-[var(--a-ink-2)] px-4 py-2 rounded-[var(--a-radius-control)] hover:bg-[var(--a-surface-2)] transition-colors">
                Cancel
              </button>
              <button onClick={handleSave} disabled={saving || !form.title.trim()}
                className="inline-flex items-center gap-2 bg-[var(--a-orange)] hover:bg-[#e06a10] disabled:opacity-50 disabled:cursor-not-allowed text-white font-dm font-semibold text-sm px-5 py-2.5 rounded-[var(--a-radius-control)] transition-colors">
                {saving ? <Loader2 size={14} className="animate-spin" /> : null}
                {editId ? "Save Changes" : "Create Event"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── REGISTRATION DETAIL PANEL ────────────────────────────────────────── */}
      {selectedReg && (
        <div className="fixed inset-0 z-50 flex items-center justify-end bg-black/40 backdrop-blur-sm" onClick={() => setSelectedReg(null)}>
          <div className="bg-white h-full w-full max-w-md shadow-2xl overflow-y-auto flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="flex items-start justify-between p-6 border-b border-[var(--a-border)] sticky top-0 bg-white z-10">
              <div>
                <h2 className="font-syne font-bold text-lg text-[var(--a-ink)]">{selectedReg.firstName} {selectedReg.lastName}</h2>
                <p className="font-dm text-xs text-[var(--a-ink-3)] mt-0.5">Registered {fmtDateTime(selectedReg.createdAt)}</p>
              </div>
              <button onClick={() => setSelectedReg(null)} aria-label="Close" className="p-2 rounded-[var(--a-radius-control)] text-[var(--a-ink-3)] hover:bg-[var(--a-surface-2)] transition-colors"><X size={18} /></button>
            </div>

            <div className="p-6 flex flex-col gap-6 flex-1">
              {/* Status */}
              <div className="flex items-center justify-between">
                <span className="font-dm font-semibold text-sm text-[var(--a-ink)]">Status</span>
                <StatusBadge status={selectedReg.status} onChange={async s => {
                  await updateRegGlobal(selectedReg.id, { status: s });
                  setSelectedReg(r => r ? { ...r, status: s } : null);
                }} />
              </div>

              {/* Contact */}
              <div>
                <h3 className="font-dm font-semibold text-xs text-[var(--a-ink-3)] uppercase tracking-wider mb-3">Contact</h3>
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center gap-2.5">
                    <Mail size={14} className="text-[var(--a-ink-3)] shrink-0" />
                    <a href={`mailto:${selectedReg.email}`} className="font-dm text-sm text-[var(--a-blue)] hover:underline break-all">{selectedReg.email}</a>
                  </div>
                  {selectedReg.whatsapp ? (
                    <div className="flex items-center gap-2.5">
                      <Phone size={14} className="text-[var(--a-ink-3)] shrink-0" />
                      <a href={`https://wa.me/${selectedReg.whatsapp.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer"
                        className="font-dm text-sm text-[var(--a-ink-2)] hover:text-green-700">{selectedReg.whatsapp}</a>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2.5">
                      <Phone size={14} className="text-[var(--a-border)] shrink-0" />
                      <span className="font-dm text-sm text-[var(--a-border)]">No WhatsApp provided</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Professional */}
              <div>
                <h3 className="font-dm font-semibold text-xs text-[var(--a-ink-3)] uppercase tracking-wider mb-3">Professional</h3>
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-start gap-2.5">
                    <Briefcase size={14} className="text-[var(--a-ink-3)] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-dm text-xs text-[var(--a-ink-3)] mb-0.5">Role / Profession</p>
                      <p className="font-dm text-sm text-[var(--a-ink)]">{selectedReg.role || "—"}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Target size={14} className="text-[var(--a-ink-3)] shrink-0 mt-0.5" />
                    <div>
                      <p className="font-dm text-xs text-[var(--a-ink-3)] mb-0.5">Goal / What they want to achieve</p>
                      <p className="font-dm text-sm text-[var(--a-ink)]">{selectedReg.goal || "—"}</p>
                    </div>
                  </div>
                  {selectedReg.referral && (
                    <div className="flex items-start gap-2.5">
                      <Share2 size={14} className="text-[var(--a-ink-3)] shrink-0 mt-0.5" />
                      <div>
                        <p className="font-dm text-xs text-[var(--a-ink-3)] mb-0.5">How they heard about us</p>
                        <p className="font-dm text-sm text-[var(--a-ink)]">{selectedReg.referral}</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Registration Details */}
              <div>
                <h3 className="font-dm font-semibold text-xs text-[var(--a-ink-3)] uppercase tracking-wider mb-3">Registration Details</h3>
                <div className="bg-[var(--a-surface-2)] rounded-[var(--a-radius-control)] p-4 flex flex-col gap-2.5">
                  {selectedReg.confirmationNumber && (
                    <div className="flex justify-between items-center gap-2 pb-2 border-b border-[var(--a-border)]">
                      <span className="font-dm text-xs text-[var(--a-ink-3)]">Confirmation #</span>
                      <span className="font-mono text-xs font-bold text-[var(--a-blue)] bg-[var(--a-info-bg)] px-2.5 py-1 rounded-full">{selectedReg.confirmationNumber}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-start gap-2">
                    <span className="font-dm text-xs text-[var(--a-ink-3)]">Event</span>
                    <span className="font-dm text-xs font-semibold text-[var(--a-ink)] text-right max-w-[60%]">{selectedReg.eventName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-dm text-xs text-[var(--a-ink-3)]">Payment Method</span>
                    <span className="font-dm text-xs font-semibold text-[var(--a-ink)] capitalize">{selectedReg.paymentMethod}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-dm text-xs text-[var(--a-ink-3)]">Amount</span>
                    <span className="font-dm text-xs font-semibold text-[var(--a-ink)]">
                      {selectedReg.price > 0 ? `$${(selectedReg.price / 100).toFixed(0)} ${selectedReg.currency}` : "Free"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-dm text-xs text-[var(--a-ink-3)]">Date Registered</span>
                    <span className="font-dm text-xs font-semibold text-[var(--a-ink)]">{fmtDateTime(selectedReg.createdAt)}</span>
                  </div>
                </div>
              </div>

              {/* Notes */}
              <div>
                <label className="block font-dm font-semibold text-xs text-[var(--a-ink-3)] uppercase tracking-wider mb-2">
                  <StickyNote size={11} className="inline mr-1.5" />Internal Notes
                </label>
                <textarea
                  value={regNotes} onChange={e => setRegNotes(e.target.value)}
                  placeholder="Add internal notes (payment confirmed, follow-up needed, etc.)..."
                  rows={4}
                  className="w-full border border-[var(--a-border)] rounded-[var(--a-radius-control)] px-3 py-2.5 font-dm text-sm text-[var(--a-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--a-blue)]/30 focus:border-[var(--a-blue)] resize-none"
                />
                <button
                  onClick={async () => {
                    setSavingNotes(true);
                    await updateRegGlobal(selectedReg.id, { notes: regNotes });
                    setSelectedReg(r => r ? { ...r, notes: regNotes } : null);
                    setSavingNotes(false);
                  }}
                  disabled={savingNotes}
                  className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-dm font-semibold text-[var(--a-blue)] hover:text-[var(--a-navy)] disabled:opacity-50">
                  {savingNotes ? <Loader2 size={11} className="animate-spin" /> : <Check size={11} />}
                  {savingNotes ? "Saving…" : "Save notes"}
                </button>
              </div>

              {/* Actions */}
              <div className="flex gap-2 pt-2 border-t border-[var(--a-border)] mt-auto">
                <a href={`mailto:${selectedReg.email}`}
                  className="flex-1 inline-flex items-center justify-center gap-2 bg-[var(--a-info-bg)] text-[var(--a-blue)] font-dm font-semibold text-sm px-4 py-2.5 rounded-[var(--a-radius-control)] hover:bg-[var(--a-border)] transition-colors">
                  <Mail size={14} /> Email
                </a>
                {selectedReg.whatsapp && (
                  <a href={`https://wa.me/${selectedReg.whatsapp.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center gap-2 bg-[#F0FFF4] text-green-700 font-dm font-semibold text-sm px-4 py-2.5 rounded-[var(--a-radius-control)] hover:bg-[#DCFCE7] transition-colors">
                    <Phone size={14} /> WhatsApp
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── MESSAGE MODAL ────────────────────────────────────────────────────── */}
      {msgModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-[var(--a-surface)] rounded-[var(--a-radius-card)] shadow-[var(--a-shadow-card)] shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-[var(--a-border)]">
              <div>
                <h2 className="font-syne font-bold text-lg text-[var(--a-ink)]">Message Participants</h2>
                <p className="font-dm text-xs text-[var(--a-ink-3)] mt-0.5">{msgModal.title}</p>
              </div>
              <button onClick={() => setMsgModal(null)} aria-label="Close" className="p-2 rounded-[var(--a-radius-control)] text-[var(--a-ink-3)] hover:bg-[var(--a-surface-2)]"><X size={18} /></button>
            </div>

            {msgStatus === "done" || msgStatus === "error" ? (
              <div className="p-8 text-center">
                <div className="text-3xl mb-3">{msgStatus === "done" ? "✅" : "❌"}</div>
                <p className="font-dm text-sm text-[var(--a-ink)]">{msgResult}</p>
                <button onClick={() => { setMsgStatus("idle"); setMsgResult(""); }}
                  className="mt-5 inline-flex items-center gap-2 border border-[var(--a-border)] text-[var(--a-ink-2)] font-dm font-semibold text-sm px-4 py-2 rounded-[var(--a-radius-control)] hover:bg-[var(--a-surface-2)] transition-colors">
                  Compose Another
                </button>
              </div>
            ) : (
              <div className="p-6 flex flex-col gap-4">
                <div>
                  <label className="block font-dm font-semibold text-sm text-[var(--a-ink)] mb-2">Send to</label>
                  <div className="flex gap-2 flex-wrap">
                    {[
                      { id: "all", label: "Everyone (not cancelled)" },
                      { id: "confirmed", label: "Paid or confirmed" },
                      { id: "pending", label: "Pending only" },
                    ].map(r => (
                      <button key={r.id} onClick={() => setMsgForm(f => ({ ...f, recipients: r.id }))}
                        className={`px-3 py-1.5 rounded-full text-xs font-dm font-medium transition-colors ${
                          msgForm.recipients === r.id ? "bg-[var(--a-navy)] text-white" : "bg-[var(--a-surface-2)] border border-[var(--a-border)] text-[var(--a-ink-2)] hover:border-[var(--a-blue)]"
                        }`}>
                        {r.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block font-dm font-semibold text-sm text-[var(--a-ink)] mb-1.5">Subject *</label>
                  <input type="text" value={msgForm.subject} onChange={e => setMsgForm(f => ({ ...f, subject: e.target.value }))}
                    placeholder="e.g. Session 1 details — Saturday June 20"
                    className="w-full border border-[var(--a-border)] rounded-[var(--a-radius-control)] px-3 py-2.5 font-dm text-sm text-[var(--a-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--a-blue)]/30 focus:border-[var(--a-blue)]" />
                </div>
                <div>
                  <label className="block font-dm font-semibold text-sm text-[var(--a-ink)] mb-1.5">Message *</label>
                  <textarea value={msgForm.body} onChange={e => setMsgForm(f => ({ ...f, body: e.target.value }))}
                    placeholder={"Hi {{firstName}},\n\nYour Zoom link for Session 1 is:\nhttps://zoom.us/...\n\nSee you Saturday!\n\nTIBLOGICS Team"}
                    rows={10}
                    className="w-full border border-[var(--a-border)] rounded-[var(--a-radius-control)] px-3 py-2.5 font-dm text-sm text-[var(--a-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--a-blue)]/30 focus:border-[var(--a-blue)] resize-none" />
                  <p className="font-dm text-xs text-[var(--a-ink-3)] mt-1">Use <code className="bg-[var(--a-surface-2)] px-1 rounded">{"{{firstName}}"}</code> to personalise each message.</p>
                </div>
                <div className="flex items-center justify-end gap-3 pt-2">
                  <button onClick={() => setMsgModal(null)}
                    className="font-dm text-sm text-[var(--a-ink-3)] hover:text-[var(--a-ink-2)] px-4 py-2 rounded-[var(--a-radius-control)] hover:bg-[var(--a-surface-2)] transition-colors">
                    Cancel
                  </button>
                  <button onClick={sendMessage} disabled={msgStatus === "sending" || !msgForm.subject.trim() || !msgForm.body.trim()}
                    className="inline-flex items-center gap-2 bg-[var(--a-orange)] hover:bg-[#e06a10] disabled:opacity-50 disabled:cursor-not-allowed text-white font-dm font-semibold text-sm px-5 py-2.5 rounded-[var(--a-radius-control)] transition-colors">
                    {msgStatus === "sending" ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                    {msgStatus === "sending" ? "Sending…" : "Send Message"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── SESSION REMINDER MODAL ────────────────────────────────────────── */}
      {reminderModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm px-4">
          <div className="bg-[var(--a-surface)] rounded-[var(--a-radius-card)] shadow-[var(--a-shadow-card)] shadow-2xl w-full max-w-sm overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--a-border)]">
              <div>
                <h2 className="font-syne font-bold text-base text-[var(--a-ink)]">Send Session Reminder</h2>
                <p className="font-dm text-xs text-[var(--a-ink-3)] mt-0.5">{reminderModal.title}</p>
              </div>
              <button onClick={() => { setReminderModal(null); setReminderResult(""); }} className="p-1.5 rounded-[var(--a-radius-control)] text-[var(--a-ink-3)] hover:bg-[var(--a-surface-2)]"><X size={16} /></button>
            </div>
            <div className="px-5 py-5 flex flex-col gap-4">
              {!reminderModal.zoomLink && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-[var(--a-radius-control)] px-4 py-3 text-xs font-dm text-yellow-700">
                  ⚠️ No Zoom link saved for this event. Edit the event to add one — it will be included in the email.
                </div>
              )}
              <div>
                <label className="block font-dm font-semibold text-sm text-[var(--a-ink)] mb-2">Which session?</label>
                <div className="flex flex-col gap-2">
                  {!reminderModal.date && <p className="font-dm text-xs text-[var(--a-ink-3)]">Set the event&apos;s date first.</p>}
                  {sessionList(reminderModal).map(s => (
                    <label key={s.n} className={`flex items-center gap-3 px-3 py-2.5 rounded-[var(--a-radius-control)] border cursor-pointer transition-colors ${reminderSession === s.n ? "border-[var(--a-blue)] bg-[var(--a-info-bg)]" : "border-[var(--a-border)] hover:bg-[var(--a-surface-2)]"}`}>
                      <input type="radio" name="session" value={s.n} checked={reminderSession === s.n} onChange={() => setReminderSession(s.n)} className="text-[var(--a-blue)]" />
                      <div>
                        <span className="font-dm text-sm font-semibold text-[var(--a-ink)]">Session {s.n} · {s.date}</span>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
              {reminderResult && (
                <p className="font-dm text-sm text-center py-1">{reminderResult}</p>
              )}
              <div className="flex gap-3">
                <button onClick={sendReminder} disabled={reminderSending || !reminderModal.date}
                  className="flex-1 inline-flex items-center justify-center gap-2 bg-[var(--a-blue)] hover:bg-[var(--a-navy)] text-white font-dm font-semibold text-sm px-4 py-2.5 rounded-[var(--a-radius-control)] transition-colors disabled:opacity-50">
                  {reminderSending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                  {reminderSending ? "Sending…" : "Send Reminder"}
                </button>
                <button onClick={() => { setReminderModal(null); setReminderResult(""); }}
                  className="px-4 py-2.5 rounded-[var(--a-radius-control)] border border-[var(--a-border)] font-dm text-sm text-[var(--a-ink-2)] hover:bg-[var(--a-surface-2)] transition-colors">
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── EXPORT MODAL ──────────────────────────────────────────────────── */}
      {showExportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm px-4">
          <div className="bg-[var(--a-surface)] rounded-[var(--a-radius-card)] shadow-[var(--a-shadow-card)] shadow-2xl w-full max-w-sm overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--a-border)]">
              <h2 className="font-syne font-bold text-base text-[var(--a-ink)]">Export CSV</h2>
              <button onClick={() => setShowExportModal(false)} className="p-1.5 rounded-[var(--a-radius-control)] text-[var(--a-ink-3)] hover:bg-[var(--a-surface-2)]"><X size={16} /></button>
            </div>

            {/* Quick presets */}
            <div className="px-5 pt-4 pb-2">
              <p className="font-dm text-xs text-[var(--a-ink-3)] mb-2 uppercase tracking-wider font-semibold">Quick presets</p>
              <div className="flex gap-2 flex-wrap mb-4">
                {[
                  { label: "📱 WhatsApp numbers", cols: ["name","whatsapp"] as ExportKey[] },
                  { label: "📧 Email list",        cols: ["name","email"] as ExportKey[] },
                  { label: "📋 Full export",       cols: EXPORT_COLUMNS.map(c => c.key) as ExportKey[] },
                ].map(preset => (
                  <button key={preset.label} onClick={() => setExportCols(new Set(preset.cols))}
                    className="px-3 py-1.5 text-xs font-dm font-semibold rounded-full border border-[var(--a-border)] text-[var(--a-ink-2)] hover:border-[var(--a-blue)] hover:text-[var(--a-blue)] transition-colors whitespace-nowrap">
                    {preset.label}
                  </button>
                ))}
              </div>

              <p className="font-dm text-xs text-[var(--a-ink-3)] mb-2 uppercase tracking-wider font-semibold">Select columns</p>
              <div className="grid grid-cols-2 gap-1.5 mb-5">
                {EXPORT_COLUMNS.map(col => (
                  <label key={col.key} className="flex items-center gap-2 px-3 py-2 rounded-[var(--a-radius-control)] border border-[var(--a-border)] cursor-pointer hover:bg-[var(--a-surface-2)] transition-colors">
                    <input type="checkbox" checked={exportCols.has(col.key)}
                      onChange={e => {
                        const next = new Set(exportCols);
                        e.target.checked ? next.add(col.key) : next.delete(col.key);
                        setExportCols(next);
                      }}
                      className="rounded border-[var(--a-border)] text-[var(--a-blue)]"
                    />
                    <span className="font-dm text-xs text-[var(--a-ink)]">{col.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="px-5 pb-5 flex items-center gap-3">
              <button onClick={exportCSV} disabled={exportCols.size === 0}
                className="flex-1 inline-flex items-center justify-center gap-2 bg-[var(--a-navy)] hover:bg-[#162f5a] text-white font-dm font-semibold text-sm px-4 py-2.5 rounded-[var(--a-radius-control)] transition-colors disabled:opacity-50">
                <Download size={14} /> Export {filteredRegs.length} rows
              </button>
              <button onClick={() => setShowExportModal(false)}
                className="px-4 py-2.5 rounded-[var(--a-radius-control)] border border-[var(--a-border)] font-dm text-sm text-[var(--a-ink-2)] hover:bg-[var(--a-surface-2)] transition-colors">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
