// Shared helpers for the money proofs.
import { createHmac } from "node:crypto"; import { readFileSync } from "node:fs";
import { B, q, login, cookie, OWNER } from "./lib.mjs";
export { B, q, login, cookie, OWNER };
export const S = "__SITE__";
const WH = "whsec_test", SP = "http://127.0.0.1:__STRIPE__";
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let ip = Math.floor(Math.random() * 60000);
export const nextIp = () => `198.${18 + (ip >> 16) % 2}.${(ip >> 8) % 256}.${(ip++ % 250) + 1}`;
export async function call(m, u, b, jar, h = {}) {
  const r = await fetch(B + u, { method: m, redirect: "manual", headers: { origin: B, "x-forwarded-for": nextIp(), ...(b !== undefined ? { "content-type": "application/json" } : {}), ...(jar ? { cookie: typeof jar === "string" ? jar : cookie(jar) } : {}), ...h }, body: b === undefined ? undefined : JSON.stringify(b) });
  const x = await r.text(); let j = {}; try { j = JSON.parse(x); } catch {}
  return { s: r.status, j, x, l: r.headers.get("location"), set: r.headers.getSetCookie() };
}
/** Stripe stand-in control. */
export async function st(path, body) { const r = await fetch(SP + path, { method: body === undefined ? "GET" : "POST", body: body === undefined ? undefined : JSON.stringify(body) }); return r.json(); }
export const sessions = () => st("/__sessions");
export const sidOf = (url) => String(url || "").split("/").pop();
export const sess = async (id) => (await sessions()).find((s) => s.id === id);
/** Deliver one signed event; returns the HTTP status. */
export async function hook(event) {
  const p = JSON.stringify(event); const ts = Math.floor(Date.now() / 1000);
  const r = await fetch(B + "/api/stripe/webhook", { method: "POST", headers: { "stripe-signature": `t=${ts},v1=${createHmac("sha256", WH).update(ts + "." + p).digest("hex")}` }, body: p });
  return r.status;
}
export async function deliver(events) { const out = []; for (const e of events || []) out.push(await hook(e)); return out; }
/** Pay a session and deliver its events in order. */
export async function payAndHook(id, opts = {}) { const r = await st("/__pay", { id, ...opts }); if (r.error) throw new Error("pay: " + r.error.message); const codes = await deliver(r.events); return { ...r, codes }; }
const dec = (m) => m.replace(/=\r?\n/g, "").replace(/(?:=[0-9A-F]{2})+/g, (h) => Buffer.from(h.replace(/=/g, ""), "hex").toString());
export const mails = () => readFileSync(S + "/mocks/mail.jsonl", "utf8").trim().split("\n").filter(Boolean).map((l) => dec(JSON.parse(l).m));
export const nMail = () => mails().length; export const since = (n) => mails().slice(n);
export const to = (list, addr) => list.filter((m) => new RegExp("^To: .*" + addr.replace(/[.+]/g, "\\$&"), "mi").test(m));
export const subj = (m) => (/^Subject: (.*)$/mi.exec(m) || [])[1];
let ok = 0, bad = 0;
export const t = (n, c, x = "") => { c ? ok++ : bad++; console.log(c ? "PASS" : "FAIL", n, c ? "" : String(typeof x === "string" ? x : JSON.stringify(x)).slice(0, 400)); return c; };
export const done = () => { console.log(ok, "passed", bad, "failed"); process.exit(0); };
export const mkStudent = (id, mail, from = "cam@example.com") => q(`INSERT INTO "Student"(id,email,name,"passwordHash","updatedAt") SELECT '${id}','${mail}','Zed Test',"passwordHash",now() FROM "Student" WHERE email='${from}' ON CONFLICT (id) DO NOTHING`);
export const appLog = () => readFileSync(S + "/app.log", "utf8");
