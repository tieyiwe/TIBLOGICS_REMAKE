// Shared fixtures for proof.mjs: two live receptionists, helpers.
import { createHash, createHmac, randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { B, q } from "./lib.mjs";
export const S = "__SITE__";
export const SECRET = "testsecrettestsecrettestsecret123";
let ok = 0, bad = 0;
export const t = (n, c, x = "") => { c ? ok++ : bad++; console.log(c ? "PASS" : "FAIL", n, c ? "" : String(typeof x === "string" ? x : JSON.stringify(x)).slice(0, 400)); };
export const totals = () => console.log(ok, "passed", bad, "failed");
let ipn = Math.floor(Math.random() * 60000);
export const newIp = () => { ipn++; return `198.18.${(ipn >> 8) % 250}.${(ipn % 250) + 1}`; };
export const call = async (m, u, b, h = {}) => {
  const r = await fetch(B + u, { method: m, redirect: "manual", headers: { origin: B, "x-forwarded-for": newIp(), ...(b !== undefined ? { "content-type": "application/json" } : {}), ...h }, body: b === undefined ? undefined : JSON.stringify(b) });
  const x = await r.text(); let j = {}; try { j = JSON.parse(x); } catch {}
  return { s: r.status, j, x, h: r.headers };
};
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const dec = (m) => m.replace(/=\r?\n/g, "").replace(/(?:=[0-9A-F]{2})+/g, (h) => Buffer.from(h.replace(/=/g, ""), "hex").toString());
export const mails = () => { try { return readFileSync(S + "/mocks/mail.jsonl", "utf8").trim().split("\n").filter(Boolean).map((l) => dec(JSON.parse(l).m)); } catch { return []; } };
export const sql = (s) => s.replace(/'/g, "''");
export const KNOW = { businessName: "", summary: "A test business.", services: [{ name: "Cut", description: "A haircut", price: "$20", url: "" }], hours: "Mon-Fri 9-5", locations: [], contact: { phone: "+1 555 0100", email: "", whatsapp: "", bookingUrl: "" }, faqs: [], policies: [], languages: [], greeting: "Hello", audience: "", highlights: [], offers: [], process: "", topics: [] };
/** A receptionist with a known manage token. */
export function mkBot({ domain, live = true, owner = null, name = null, know = KNOW }) {
  const id = randomUUID(), publicId = randomBytes(16).toString("base64url");
  let token; do { token = randomBytes(32).toString("base64url"); } while (/-[a-z]+-/.test(token));
  const hash = createHash("sha256").update(token).digest("hex");
  q(`INSERT INTO "ReceptionistBot"(id,"publicId","manageHash",status,plan,locale,website,domain,"businessName",knowledge,"ownerEmail","subscriptionStatus","currentPeriodEnd","activatedAt","stripeCustomerId","createdAt")
     VALUES('${id}','${publicId}','${hash}','ready','${live ? "live" : "demo"}','en','https://${domain}/','${domain}',${name ? `'${sql(name)}'` : "NULL"},'${sql(JSON.stringify(know))}'::jsonb,${owner ? `'${owner}'` : "NULL"},${live ? "'active'" : "NULL"},${live ? "now()+interval '20 days'" : "NULL"},${live ? "now()" : "NULL"},${live ? `'cus_${id.slice(0, 8)}'` : "NULL"},now()-interval '2 days')`);
  return { id, publicId, token };
}
export const monitorToken = (id, salt) => createHmac("sha256", SECRET).update(`monitor:${id}:${salt}`).digest("base64url").slice(0, 32);
export const blueprintToken = (id, salt) => createHmac("sha256", SECRET).update(`blueprint:${id}:${salt}`).digest("base64url").slice(0, 32);
export const sha = (s) => createHash("sha256").update(s).digest("hex");
export { B, q, randomUUID, randomBytes };
