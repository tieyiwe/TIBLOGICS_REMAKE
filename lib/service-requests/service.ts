import { randomBytes } from "crypto";
import prisma from "@/lib/prisma";
import { mailTransport, MAIL_FROM } from "@/lib/resend";
import { ensureRequestTables } from "./db";
import { normalizeStage, STAGES, stageOf, type StageKey } from "./stages";

// Service requests as a pipeline (Admin › Requests): list with filters and
// counts, one request with its timeline, stage changes, notes, a follow-up
// date, and replies sent from the admin (which mark the request replied).

export interface RequestRow {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  company: string | null;
  service: string;
  description: string;
  budget: string | null;
  timeline: string | null;
  tiboAssisted: boolean;
  aiSummary: string | null;
  status: StageKey;
  createdAt: string;
  repliedAt: string | null;
  stageAt: string | null;
  followUpAt: string | null;
}

export interface RequestEvent {
  id: string;
  kind: "reply" | "note" | "stage";
  fromStage: string | null;
  toStage: string | null;
  body: string | null;
  actor: string | null;
  at: string;
}

export interface RequestFilters {
  stage?: string;
  q?: string;
  service?: string;
  days?: number;
  waiting?: boolean;
  sort?: "new" | "old";
}

type Raw = Omit<RequestRow, "status" | "createdAt" | "repliedAt" | "stageAt" | "followUpAt"> & {
  status: string;
  createdAt: Date;
  repliedAt: Date | null;
  stageAt: Date | null;
  followUpAt: Date | null;
};

const iso = (d: Date | null) => (d ? new Date(d).toISOString() : null);
const toRow = (r: Raw): RequestRow => ({
  ...r,
  status: normalizeStage(r.status),
  createdAt: new Date(r.createdAt).toISOString(),
  repliedAt: iso(r.repliedAt),
  stageAt: iso(r.stageAt),
  followUpAt: iso(r.followUpAt),
});

const COLS = `"id","firstName","lastName","email","phone","company","service","description","budget","timeline","tiboAssisted","aiSummary","status","createdAt","repliedAt","stageAt","followUpAt"`;

export async function listRequests(f: RequestFilters): Promise<{ rows: RequestRow[]; counts: Record<string, number>; services: string[]; waiting: number }> {
  await ensureRequestTables();
  const where: string[] = [];
  const args: unknown[] = [];
  const arg = (v: unknown) => {
    args.push(v);
    return `$${args.length}`;
  };
  if (f.q) {
    const like = arg(`%${f.q.slice(0, 100).replace(/[\\%_]/g, (m) => `\\${m}`)}%`);
    where.push(`("firstName" || ' ' || "lastName" ILIKE ${like} OR "email" ILIKE ${like} OR COALESCE("company",'') ILIKE ${like} OR "service" ILIKE ${like} OR "description" ILIKE ${like})`);
  }
  if (f.service) where.push(`"service" = ${arg(f.service.slice(0, 200))}`);
  if (f.days && f.days > 0) where.push(`"createdAt" > now() - make_interval(days => ${arg(Math.min(3650, Math.floor(f.days)))}::int)`);
  const base = where.length ? `WHERE ${where.join(" AND ")}` : "";
  // Counts per stage for the tabs, with the other filters applied.
  const countRows = await prisma.$queryRawUnsafe<{ status: string; n: bigint }[]>(`SELECT "status", count(*) AS n FROM "ServiceRequest" ${base} GROUP BY "status"`, ...args);
  const counts: Record<string, number> = { ALL: 0 };
  for (const s of STAGES) counts[s.key] = 0;
  for (const c of countRows) {
    const k = normalizeStage(c.status);
    counts[k] += Number(c.n);
    counts.ALL += Number(c.n);
  }
  counts.OPEN = STAGES.filter((s) => s.open).reduce((n, s) => n + counts[s.key], 0);
  const stageWhere = [...where];
  // Filter on stages the way the counts above read them: older words
  // (CONTACTED, pending) and unknown values count as the stage they mean.
  const stageSql = (keys: string[]): string => {
    const raw = new Set<string>(keys);
    if (keys.includes("REPLIED")) raw.add("CONTACTED");
    if (keys.includes("NEW")) raw.add("PENDING");
    const known = [...STAGES.map((x) => x.key), "CONTACTED", "PENDING"].map((k) => `'${k}'`).join(",");
    const list = [...raw].map((k) => `'${k}'`).join(",");
    return keys.includes("NEW") ? `(UPPER("status") IN (${list}) OR UPPER("status") NOT IN (${known}))` : `UPPER("status") IN (${list})`;
  };
  if (f.waiting) stageWhere.push(stageSql(["NEW"]));
  else if (f.stage === "OPEN") stageWhere.push(stageSql(STAGES.filter((x) => x.open).map((x) => x.key)));
  else if (f.stage && f.stage !== "ALL") stageWhere.push(stageSql([normalizeStage(f.stage)]));
  const rows = await prisma.$queryRawUnsafe<Raw[]>(
    `SELECT ${COLS} FROM "ServiceRequest" ${stageWhere.length ? `WHERE ${stageWhere.join(" AND ")}` : ""}
     ORDER BY "createdAt" ${f.sort === "old" || f.waiting ? "ASC" : "DESC"} LIMIT 200`,
    ...args,
  );
  const services = (await prisma.$queryRawUnsafe<{ service: string }[]>(`SELECT DISTINCT "service" FROM "ServiceRequest" ORDER BY "service" LIMIT 100`)).map((r) => r.service);
  return { rows: rows.map(toRow), counts, services, waiting: counts.NEW };
}

export async function getRequest(id: string): Promise<{ request: RequestRow; events: RequestEvent[] } | null> {
  await ensureRequestTables();
  const [r] = await prisma.$queryRawUnsafe<Raw[]>(`SELECT ${COLS} FROM "ServiceRequest" WHERE "id" = $1`, id);
  if (!r) return null;
  const events = await prisma.$queryRawUnsafe<(Omit<RequestEvent, "at"> & { at: Date })[]>(
    `SELECT "id","kind","fromStage","toStage","body","actor","at" FROM "ServiceRequestEvent" WHERE "requestId" = $1 ORDER BY "at" DESC LIMIT 200`,
    id,
  );
  return { request: toRow(r), events: events.map((e) => ({ ...e, at: new Date(e.at).toISOString() })) };
}

async function logEvent(requestId: string, e: { kind: RequestEvent["kind"]; fromStage?: string | null; toStage?: string | null; body?: string | null; actor: string }) {
  await prisma.$executeRawUnsafe(
    `INSERT INTO "ServiceRequestEvent" ("id","requestId","kind","fromStage","toStage","body","actor") VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    randomBytes(12).toString("hex"),
    requestId,
    e.kind,
    e.fromStage ?? null,
    e.toStage ?? null,
    e.body ?? null,
    e.actor.slice(0, 200),
  );
}

/** Move a request to a stage (logged). "Replied" also stamps the reply time. */
export async function setStage(id: string, stage: StageKey, actor: string): Promise<boolean> {
  await ensureRequestTables();
  const [cur] = await prisma.$queryRawUnsafe<{ status: string }[]>(`SELECT "status" FROM "ServiceRequest" WHERE "id" = $1`, id);
  if (!cur) return false;
  const from = normalizeStage(cur.status);
  if (from === stage) return true;
  await prisma.$executeRawUnsafe(
    `UPDATE "ServiceRequest" SET "status" = $2, "stageAt" = now(), "updatedAt" = now()${stage === "REPLIED" ? `, "repliedAt" = COALESCE("repliedAt", now())` : ""} WHERE "id" = $1`,
    id,
    stage,
  );
  await logEvent(id, { kind: "stage", fromStage: from, toStage: stage, actor });
  return true;
}

export async function addNote(id: string, body: string, actor: string): Promise<void> {
  await ensureRequestTables();
  await logEvent(id, { kind: "note", body: body.slice(0, 4000), actor });
  await prisma.$executeRawUnsafe(`UPDATE "ServiceRequest" SET "updatedAt" = now() WHERE "id" = $1`, id);
}

export async function setFollowUp(id: string, at: Date | null): Promise<void> {
  await ensureRequestTables();
  await prisma.$executeRawUnsafe(`UPDATE "ServiceRequest" SET "followUpAt" = $2, "updatedAt" = now() WHERE "id" = $1`, id, at);
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Email the client from the admin; logged, and a new request becomes "Replied". */
export async function sendReply(id: string, subject: string, message: string, actor: { email: string; name?: string | null }): Promise<boolean> {
  const found = await getRequest(id);
  if (!found) return false;
  const r = found.request;
  const replyTo = process.env.ADMIN_NOTIFY_EMAIL?.trim() || process.env.TITAN_SMTP_USER || "info@tiblogics.com";
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#0B1726;font-size:15px;line-height:1.65;">
    ${message
      .split(/\n{2,}/)
      .map((p) => `<p style="margin:0 0 14px;">${esc(p).replace(/\n/g, "<br>")}</p>`)
      .join("")}
    <p style="margin:24px 0 0;color:#6B7889;font-size:12.5px;border-top:1px solid #E7E0D5;padding-top:12px;">About your ${esc(r.service)} request, sent ${new Date(r.createdAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })}. Reply to this email to answer.</p>
  </div>`;
  await mailTransport().sendMail({ from: MAIL_FROM, to: r.email, replyTo, subject: subject.slice(0, 200), html, text: message });
  await logEvent(id, { kind: "reply", body: `${subject}\n\n${message}`.slice(0, 8000), actor: actor.name || actor.email });
  if (r.status === "NEW") await setStage(id, "REPLIED", actor.name || actor.email);
  else await prisma.$executeRawUnsafe(`UPDATE "ServiceRequest" SET "repliedAt" = COALESCE("repliedAt", now()), "updatedAt" = now() WHERE "id" = $1`, id);
  return true;
}

export { stageOf };
