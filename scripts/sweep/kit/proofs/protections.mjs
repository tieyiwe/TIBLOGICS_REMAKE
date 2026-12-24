// Older protections nothing else tests. Each line here stands for a bug that
// was planted to test the sweep and got past it, or for its close relatives.
import { B, q, call, t, done, wait, login, cookie, OWNER, nMail, since, to, mkStudent, hook, S } from "./h.mjs"; import { D } from "./drivers.mjs"; import { st, deliver, payAndHook } from "./h.mjs";
import { createRequire } from "node:module";
const fresh = () => q('DELETE FROM "RateLimit"'); const u = Date.now().toString(36), Y = new Date().getFullYear(); const own = await login(OWNER, "Admin-pass-123", "credentials");
const cron = (p) => call("GET", "/api/cron/" + p, undefined, null, { authorization: "Bearer cron-test" });

// ── A refund, then the payment replayed ───────────────────────────────────
{ fresh(); const d = await D.track(); const s = await d.open(); const p = await payAndHook(s, { email: d.buyer }); const had = d.access(); const r = await st("/__refund", { id: s }); await deliver(r.events); const gone = !d.access(); await deliver(p.events); if (d.success) await d.success(s); await wait(300);
  t("track refunded, payment replayed and success link reopened: still no access", had && gone && !d.access(), [had, gone, d.access()].join()); }

// ── A parent's "no" stays a no ────────────────────────────────────────────
{ fresh(); for (const [k, consent, ok] of [["revoked", "revoked", false], ["granted", "granted", false], ["pending", "pending", true]]) { const id = k + u; mkStudent(id, id + "@example.com"); q(`UPDATE "Student" SET name='Kid Test',"birthYear"=${Y - 11},"parentEmail"='par@example.com',"parentConsent"='${consent}' WHERE id='${id}'`);
    const j = await login(id + "@example.com", "Learn-pass-123", "student"); const r = await call("POST", "/api/learn/youth/profile", { birthYear: Y - 11, parentEmail: `own${id}@example.com` }, j); const now = q(`select "parentEmail"||','||"parentConsent" from "Student" where id='${id}'`);
    t(`child whose parent answered "${k}" ${ok ? "can correct" : "cannot swap"} the parent email`, ok ? now === `own${id}@example.com,pending` : now === `par@example.com,${consent}`, r.s + now); } }

// ── Download links: expired, used up, refunded, and a good one ────────────
{ fresh(); const pid = q(`select id from "Product" where published limit 1`); q(`UPDATE "Product" SET "deliveryType"='external',"externalUrl"='https://docs.example.com/real' WHERE id='${pid}'`);
  const mk = (k, exp, n, status) => { q(`INSERT INTO "Order"(id,"orderNumber",email,items,subtotal,total,status,"updatedAt") VALUES('o${k}${u}','P-${k}${u}','b@example.com','[]'::jsonb,100,100,'${status}',now())`); q(`INSERT INTO "DownloadGrant"(id,token,"orderId","productId",email,"downloadCount","expiresAt") VALUES('g${k}${u}','prot-${k}-${u}-0000000000000000000000','o${k}${u}','${pid}','b@example.com',${n},now()+interval '${exp}')`); return call("GET", `/api/shop/download/prot-${k}-${u}-0000000000000000000000`); };
  const [good, old, used, back] = [await mk("good", "1 day", 0, "paid"), await mk("old", "-1 day", 0, "paid"), await mk("used", "1 day", 10, "paid"), await mk("back", "1 day", 0, "refunded")];
  t("download link: a good one works", [302, 307].includes(good.s), good.s); t("download link: expired, used up and refunded ones do not", [old, used, back].every((r) => r.s >= 400 && r.s < 500), [old.s, used.s, back.s].join()); }

// ── Group booking: each guest gets their own email ────────────────────────
{ fresh(); const em = `lead${u}@example.com`, gu = `guest${u}@example.com`; const m = nMail(); const r = await call("POST", "/api/events/register", { firstName: "Lea", lastName: "Der", email: em, paymentMethod: "card", event: "Money Workshop", eventSlug: "money-workshop", numSeats: 2, additionalParticipants: [{ firstName: "Gus", lastName: "Est", email: gu }] });
  await payAndHook(r.j.checkoutUrl.split("/").pop(), { email: em }); await wait(1200); const w = since(m).filter((x) => /Money Workshop/.test(x)); t("group booking: one email to the booker, one to the guest", to(w, em).length === 1 && to(w, gu).length === 1, `${to(w, em).length} ${to(w, gu).length}`); }

// ── Jobs that overlap send once ───────────────────────────────────────────
{ const ny = new Date(Date.now() + 45 * 60_000); const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(ny).map((p) => [p.type, p.value])); const h = +parts.hour; const slot = `${h % 12 || 12}:${parts.minute} ${h < 12 ? "AM" : "PM"}`; const em = `rem${u}@example.com`;
  q(`INSERT INTO "Appointment"(id,"updatedAt","servicePrice",date,"totalAmount",status,"serviceType","serviceDuration","timeSlot","firstName","lastName",email,"alertSentAt") VALUES('ap${u}',now(),0,'${parts.year}-${parts.month}-${parts.day}',0,'CONFIRMED','Consultation',30,'${slot}','Re','Minder','${em}',now())`);
  const m = nMail(); await Promise.all(Array.from({ length: 6 }, () => cron("bookings"))); await cron("bookings"); await wait(800); t("six reminder jobs at once: one reminder", to(since(m), em).length === 1, to(since(m), em).length); q(`DELETE FROM "Appointment" WHERE id='ap${u}'`); }

// ── "Saved" means every field is stored ───────────────────────────────────
const saves = async (what, url, table, id, fields) => { fresh(); const lost = []; for (const [k, v] of Object.entries(fields)) { const r = await call("PATCH", url, { [k]: v }, own); const now = q(`select to_jsonb("${k}")::text from "${table}" where id='${id}'`); if (r.s === 200 && JSON.stringify(JSON.parse(now || "null")) !== JSON.stringify(v)) lost.push(`${k}=${now}`); else if (r.s !== 200) lost.push(`${k}: ${r.s}`); } t(`${what}: every field that answers "saved" is stored`, !lost.length, lost.join(" | ")); };
{ const id = "ev" + u; q(`INSERT INTO "Event"(id,"updatedAt",title,slug,description,type,price,currency,location,timezone,featured,published,"registrationOpen") VALUES('${id}',now(),'Save Me','save-me-${u}','d','workshop',0,'usd','Online','America/New_York',false,false,true)`);
  await saves("event", "/api/admin/events/" + id, "Event", id, { title: "New title", description: "New words", content: "Long words", type: "training", price: 1200, currency: "cad", capacity: 12, spots: 9, location: "Toronto", timezone: "America/Toronto", timeSlot: "6:00 PM", coverImage: "https://img.example.com/a.png", tags: ["a", "b"], featured: true, registrationOpen: false, stripePaymentLink: "https://buy.stripe.com/test", zoomLink: "https://zoom.example.com/j/1" }); q(`DELETE FROM "Event" WHERE id='${id}'`);
  const r = await call("POST", "/api/admin/products", { name: "Save Me " + u, price: 100 }, own); const pid = r.j.product?.id; await saves("product", "/api/admin/products/" + pid, "Product", pid, { name: "New name", tagline: "New line", description: "New words", price: 700, category: "templates", stock: 4, featured: true }); q(`DELETE FROM "Product" WHERE id='${pid}'`); }

// ── The public never sees the meeting link ────────────────────────────────
{ q(`UPDATE "Event" SET "zoomLink"='https://zoom.example.com/secret-${u}' WHERE slug='money-workshop'`); const pages = ["/api/events", "/events", "/events/money-workshop", "/llms.txt", "/sitemap.xml"]; const leak = []; for (const p of pages) if ((await call("GET", p)).x.includes("secret-" + u)) leak.push(p); t("private meeting link is in no public answer", !leak.length, leak.join()); q(`UPDATE "Event" SET "zoomLink"=null WHERE slug='money-workshop'`); }

// ── Writes with an unreadable body answer 4xx, for someone signed in ──────
{ fresh(); const id = "bod" + u; mkStudent(id, id + "@example.com", "ana@example.com"); const j = cookie(await login(id + "@example.com", "Learn-pass-123", "student")); const bad = []; for (const p of ["/api/learn/inbox/nope", "/api/learn/progress", "/api/learn/drafts", "/api/learn/reminders", "/api/learn/youth/profile"]) for (const body of ["", "{bad", "null"]) { const r = await fetch(B + p, { method: "POST", headers: { origin: B, cookie: j, "content-type": "application/json" }, body }); if (r.status >= 500) bad.push(p + " " + r.status); } t("unreadable bodies never crash a learner's write", !bad.length, bad.join()); }

// ── One browser, two learners, no sign-out in between ─────────────────────
{ fresh(); const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? "playwright"); const b = await chromium.launch(), c = await b.newContext(); const as = async (e) => { await c.clearCookies(); await c.addCookies(Object.entries(await login(e, "Learn-pass-123", "student")).map(([name, value]) => ({ name, value, url: B }))); };
  await as("ana@example.com"); let p = await c.newPage(); await p.goto(B + "/learn"); await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); await p.waitForTimeout(2500);
  const saved = () => p.evaluate(async () => { let n = 0; for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()) if (/\/learn(\/|$|\?)/.test(new URL(r.url).pathname)) n += (await (await caches.match(r)).text()).includes("ana-was-here") ? 1 : 0; return n; });
  await p.evaluate(async () => { for (const k of await caches.keys()) if (/learn|page|offline|tib/i.test(k)) await (await caches.open(k)).put("/learn/kit-marker", new Response("ana-was-here")); }); const before = await saved(); await p.close();
  await as("ben@example.com"); p = await c.newPage(); await p.goto(B + "/learn"); await p.waitForTimeout(4000); const after = await saved(); t("a second learner on the same browser finds none of the first one's saved pages", before > 0 && after === 0, `${before} ${after}`); await b.close(); }
done();
