// Rerunnable: node --import <code>/scripts/sweep/ts-hooks.mjs kit/proof.mjs [names...]
import { createHmac, randomUUID } from "node:crypto"; import { readFileSync, writeFileSync } from "node:fs"; import { execSync, spawn } from "node:child_process"; import net from "node:net"; import { registerHooks } from "node:module";
import { B, q, login, cookie } from "./lib.mjs";
registerHooks({ resolve: (s, c, n) => /^next-auth\/providers\//.test(s) ? { url: "data:text/javascript,export default (o) => o", shortCircuit: true } : n(/^next\/(server|headers|cache|navigation)$/.test(s) ? s + ".js" : s, c) });
const S = "__SITE__";
const env = Object.fromEntries(execSync(`bash -c '. ${S}/env.sh; env'`).toString().split("\n").map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
Object.assign(process.env, env);
const only = process.argv.slice(2); const Z = Date.now().toString(36); let ok = 0, bad = 0;
const t = (n, c, x = "") => { c ? ok++ : bad++; console.log(c ? "PASS" : "FAIL", n, c ? "" : String(x).slice(0, 400)); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const dec = (m) => m.replace(/=\n/g, "").replace(/(?:=[0-9A-F]{2})+/g, (h) => Buffer.from(h.replace(/=/g, ""), "hex").toString());
const mails = () => readFileSync(S + "/mocks/mail.jsonl", "utf8").trim().split("\n").filter(Boolean).map((l) => dec(JSON.parse(l).m));
const to = (a, n = 0) => mails().slice(n).filter((m) => m.includes(`To: ${a}`));
const smtp = {
  pid: () => Number(readFileSync(S + "/mocks/smtp.pid", "utf8")),
  down: async () => { try { process.kill(smtp.pid()); } catch {} await wait(300); },
  up: async () => { const p = spawn("node", [S + "/mocks/smtp.cjs"], { detached: true, stdio: "ignore" }); p.unref(); writeFileSync(S + "/mocks/smtp.pid", String(p.pid)); await wait(700); },
};
const cron = async (p) => { const r = await fetch(B + "/api/cron/" + p, { headers: { authorization: "Bearer cron-test" } }); const x = await r.text(); let j = {}; try { j = JSON.parse(x); } catch {} return { s: r.status, x, j }; };
const hook = async (type, obj) => { const p = JSON.stringify({ id: "evt_" + randomUUID(), object: "event", type, data: { object: obj }, created: Math.floor(Date.now() / 1000) }); const ts = Math.floor(Date.now() / 1000); return (await fetch(B + "/api/stripe/webhook", { method: "POST", headers: { "stripe-signature": `t=${ts},v1=${createHmac("sha256", env.STRIPE_WEBHOOK_SECRET).update(ts + "." + p).digest("hex")}` }, body: p })).status; };
const sess = (id, email, metadata) => ({ id, object: "checkout.session", mode: "payment", status: "complete", payment_status: "paid", amount_total: 7900, currency: "usd", metadata, payment_intent: "pi_" + id, customer_details: { email, name: "Zed" } });
const due = () => { try { q(`UPDATE "MailRetry" SET "nextAt"=now()-interval '1 minute'`); } catch {} };
const T = {};

T.paidmail = async () => {
  // A paid order, seat, meeting, blueprint while the mail server is down.
  const pid = q(`select id from "Product" where slug='the-realtor-ai-toolkit'`);
  const m = (k) => `${k}${Z}@proof.example.com`;
  q(`INSERT INTO "Order"(id,"updatedAt","orderNumber",email,items,total,status) VALUES('o${Z}',now(),'ON${Z}','','[{"productId":"${pid}","name":"Realtor Toolkit","quantity":1,"price":7900}]',7900,'pending')`);
  q(`INSERT INTO "Event"(id,"updatedAt",title,slug,description,published) VALUES('e${Z}',now(),'Proof Event','pe-${Z}','d',true)`);
  q(`INSERT INTO "EventRegistration"(id,"eventSlug","eventName","firstName","lastName",email,"paymentMethod",price,status,"confirmationNumber") VALUES('r${Z}','pe-${Z}','Proof Event','A','B','${m("reg")}','card',7900,'pending','C${Z}')`);
  const appt = (id, em) => q(`INSERT INTO "Appointment"(id,"updatedAt","serviceType","serviceDuration","servicePrice",date,"timeSlot","firstName","lastName",email,"totalAmount",status,"paymentStatus") VALUES('${id}',now(),'discovery','60 min',7900,date_trunc('day',now()+interval '9 days'),'10:00 AM','A','B','${em}',7900,'PENDING','pending')`);
  appt("a" + Z, m("appt")); appt("ac" + Z, m("gone"));
  q(`INSERT INTO "Blueprint"(id,"updatedAt",email,name,company,intake,"creditCode","tokenSalt","tokenHash") VALUES('b${Z}',now(),'${m("bp")}','A','Co','{}','BP-${Z}','s${Z}','h${Z}')`);
  await smtp.down();
  const st = [await hook("checkout.session.completed", sess("cs_o" + Z, m("ord"), { orderId: "o" + Z })), await hook("checkout.session.completed", sess("cs_r" + Z, m("reg"), { registrationId: "r" + Z })), await hook("checkout.session.completed", sess("cs_a" + Z, m("appt"), { appointmentId: "a" + Z })), await hook("checkout.session.completed", sess("cs_ac" + Z, m("gone"), { appointmentId: "ac" + Z })), await hook("checkout.session.completed", sess("cs_b" + Z, m("bp"), { product: "automation-blueprint", blueprintId: "b" + Z }))];
  await wait(2500); await smtp.up(); const n = mails().length;
  q(`UPDATE "Appointment" SET status='CANCELLED' WHERE id='ac${Z}'`);
  due(); await cron("blueprints"); due(); await cron("blueprints"); await wait(800);
  const o = to(m("ord"), n);
  t("order: download link arrives once mail is back", o.length === 1 && /\/api\/shop\/download\/[\w-]{40}/.test(o[0]), `hook ${st} mails ${o.length}`);
  const l = o[0]?.match(/\/api\/shop\/download\/[\w-]+/)?.[0]; if (l) { const r = await fetch(B + l, { redirect: "manual" }); t("order: the late link works", r.status < 400, r.status); }
  t("event seat: welcome arrives once", to(m("reg"), n).length === 1, to(m("reg"), n).length);
  t("meeting: confirmation arrives once", to(m("appt"), n).length === 1, to(m("appt"), n).length);
  t("meeting cancelled meanwhile: not confirmed late", to(m("gone"), n).filter((x) => /confirmed/i.test(x)).length === 0);
  t("blueprint: link and credit code arrive", to(m("bp"), n).filter((x) => x.includes("BP-" + Z)).length === 1, to(m("bp"), n).length);
  // Mail up: exactly one, and none from the retry job.
  q(`INSERT INTO "Order"(id,"updatedAt","orderNumber",email,items,total,status) VALUES('p${Z}',now(),'OP${Z}','','[{"productId":"${pid}","name":"Realtor Toolkit","quantity":1,"price":7900}]',7900,'pending')`);
  await hook("checkout.session.completed", sess("cs_p" + Z, m("up"), { orderId: "p" + Z })); await wait(1200); due(); await cron("blueprints"); t("order with mail working: one email", to(m("up")).length === 1, to(m("up")).length);
};
T.giveup = async () => {
  // Overlapping runs: one email. Two days of failures: the owner hears once, then it stops.
  q(`INSERT INTO "Order"(id,"updatedAt","orderNumber",email,items,total,status) VALUES('q${Z}',now(),'OQ${Z}','lap${Z}@proof.example.com','[]',100,'paid')`);
  q(`INSERT INTO "MailRetry"(id,kind,ref,"nextAt") VALUES('order:q${Z}','order','q${Z}',now()-interval '1 minute')`);
  await Promise.all([1, 2, 3, 4].map(() => cron("blueprints"))); await wait(500); t("overlapping runs send one email", to(`lap${Z}@proof.example.com`).length === 1, to(`lap${Z}@proof.example.com`).length);
  q(`INSERT INTO "Blueprint"(id,"updatedAt",email,name,company,intake,"creditCode","tokenSalt","tokenHash",status) VALUES('g${Z}',now(),'g${Z}@proof.example.com','A','Co','{}','BG-${Z}','sg${Z}','hg${Z}','ready')`);
  q(`INSERT INTO "MailRetry"(id,kind,ref,"nextAt","createdAt") VALUES('blueprint-ready:g${Z}','blueprint-ready','g${Z}',now()-interval '1 minute',now()-interval '3 days')`);
  const n = mails().length; await cron("blueprints"); due(); await cron("blueprints"); await wait(300); t("after two days the owner is told once", mails().slice(n).filter((m) => /NOT delivered/.test(m) && m.includes(`g${Z}`)).length === 1);
  q(`DELETE FROM "Blueprint" WHERE id='g${Z}'`);
};
T.stuck = async () => {
  q(`INSERT INTO "Blueprint"(id,"updatedAt",email,name,company,intake,"creditCode","tokenSalt","tokenHash",status,attempts,"paidAt","amountPaid") VALUES('bs${Z}',now(),'stuck${Z}@proof.example.com','A','Stuck Co ${Z}','{}','BS-${Z}','ss${Z}','hs${Z}','failed',3,now(),29900)`);
  q(`INSERT INTO "AiPolicy"(id,"tokenHash",status,"orgName",email,answers,attempts,"paidAt","amountPaid") VALUES('ps${Z}','ph${Z}','failed','Stuck Org ${Z}','stuck${Z}@proof.example.com','{}',3,now(),9900)`);
  q(`INSERT INTO "AnswerCheck"(id,"tokenHash",kind,status,business,location,category,questions,email,attempts,"paidAt","amountPaid") VALUES('as${Z}','ah${Z}','full','failed','Stuck Biz ${Z}','x','x','[]','stuck${Z}@proof.example.com',3,now(),4900)`);
  const n = mails().length; await cron("blueprints"); await cron("blueprints"); await wait(500);
  for (const k of ["Co", "Org", "Biz"]) t(`paid order that failed for good: owner told once (Stuck ${k})`, mails().slice(n).filter((m) => m.includes(`Stuck ${k} ${Z}`)).length === 1);
  q(`DELETE FROM "Blueprint" WHERE id='bs${Z}'`); q(`DELETE FROM "AiPolicy" WHERE id='ps${Z}'`); q(`DELETE FROM "AnswerCheck" WHERE id='as${Z}'`);
};
T.dbprep = async () => {
  const had = q(`select count(*) from information_schema.columns where table_name='Event' and column_name='zoomLink'`) === "1"; if (!had) q(`ALTER TABLE "Event" ADD COLUMN "zoomLink" TEXT`);
  let r = await cron("db-prepare"); t("dbprep: complete database is OK", r.s === 200 && r.j.ok, r.x);
  q(`ALTER TABLE "Event" RENAME COLUMN "zoomLink" TO "zoomLink_proof"`);
  try { r = await cron("db-prepare"); t("dbprep: a missing column says do not publish", r.s === 500 && r.x.includes("Event.zoomLink"), r.s + r.x); const o = execSync(`cd ${S}/code; CRON_SECRET=cron-test CRON_BASE_URL=${B} node scripts/cron.mjs dbprep 2>&1 || true`).toString(); t("cron.mjs names the column, no 'Safe to Republish'", !/Safe to Republish/.test(o) && /Event\.zoomLink/.test(o), o); }
  finally { q(`ALTER TABLE "Event" RENAME COLUMN "zoomLink_proof" TO "zoomLink"`); }
};
T.reminder = async () => {
  const { runBookingJobs } = await import(S + "/code/lib/booking/cron.ts");
  q(`UPDATE "Appointment" SET "reminder24At"=now(),"reminder1At"=now()`);
  const mk = (id, day) => q(`INSERT INTO "Appointment"(id,"updatedAt","serviceType","serviceDuration","servicePrice",date,"timeSlot","firstName","lastName",email,"totalAmount",status,"alertSentAt") VALUES('${id}',now(),'discovery','60 min',0,'${day}','4:00 PM','A','B','${id}@proof.example.com',0,'CONFIRMED',now())`);
  mk("today" + Z, "2027-03-02"); mk("tom" + Z, "2027-03-03");
  await runBookingJobs(new Date("2027-03-02T14:00:00Z")); await runBookingJobs(new Date("2027-03-02T21:30:00Z")); await wait(300);
  const a = to(`today${Z}@proof`)[0] ?? "", b = to(`tom${Z}@proof`)[0] ?? "";
  t("same-day meeting: reminder says today", /today/i.test(a) && !/tomorrow/i.test(a), a.match(/Subject:.*/)?.[0]); t("next-day meeting: reminder says tomorrow", /tomorrow/i.test(b), b.match(/Subject:.*/)?.[0]);
  q(`DELETE FROM "Appointment" WHERE email like '%${Z}@proof.example.com'`);
};
T.translate = async () => {
  process.env.TRANSLATE_DEMAND_DELAY_MS = "150";
  const { onTableWrite } = await import(S + "/code/lib/db/write-events.ts").then((m) => m); void onTableWrite;
  const we = await import(S + "/code/lib/db/write-events.ts"); const { startTranslateOnDemand } = await import(S + "/code/lib/i18n/translate-on-demand.ts");
  const { default: prisma } = await import(S + "/code/lib/prisma.ts"); void we;
  const real = globalThis.fetch; let calls = 0; globalThis.fetch = async (u, o) => { if (String(u).includes("/api/cron/translate")) { calls++; return new Response('{"complete":true}'); } return real(u, o); };
  startTranslateOnDemand(); const slug = q(`select slug from "BlogPost" limit 1`);
  await prisma.$executeRaw`UPDATE "BlogPost" SET "viewCount" = "viewCount" + 1 WHERE "slug" = ${slug} AND "published" = true`; await wait(700);
  t("an article view starts no translation run", calls === 0, calls);
  await prisma.$executeRaw`UPDATE "BlogPost" SET "excerpt" = "excerpt" WHERE "slug" = ${slug}`; await wait(700); t("an article edit still starts one", calls === 1, calls); globalThis.fetch = real;
};
T.support = async () => {
  const sid = q(`select id from "Student" where email='ana@example.com'`);
  q(`INSERT INTO "InboxThread"(id,"studentId",subject) VALUES('th${Z}','${sid}','Help')`); q(`INSERT INTO "SupportTicket"(id,"studentId","threadId",name,email,subject,"notifyPending","pendingSince","notifiedAt") VALUES('tk${Z}','${sid}','th${Z}','Ana','ana@example.com','Help',true,now(),now()-interval '1 hour')`);
  q(`INSERT INTO "InboxMessage"(id,"threadId","studentId",sender,body) VALUES('im${Z}','th${Z}','${sid}','learner','urgent question ${Z}')`);
  await smtp.down(); await cron("comms"); await smtp.up(); await cron("comms"); await wait(400);
  t("support follow-up reaches the team after a mail failure", mails().filter((m) => m.includes(`urgent question ${Z}`)).length === 1, q(`select "notifyPending","notifiedAt" from "SupportTicket" where id='tk${Z}'`));
};
T.weekly = async () => {
  const { maybeSendWeeklyEmail } = await import(S + "/code/lib/analytics/weekly-email.ts"); q(`DELETE FROM "AdminSettings" WHERE key like '%weekly%sent%'`);
  const R = Date; const mon = R.parse("2027-03-01T15:00:00Z"); globalThis.Date = class extends R { constructor(...a) { a.length ? super(...a) : super(mon); } static now() { return mon; } };
  let a, b, c; try { await smtp.down(); a = await maybeSendWeeklyEmail(); await smtp.up(); b = await maybeSendWeeklyEmail(); c = await maybeSendWeeklyEmail(); } finally { globalThis.Date = R; }
  t("weekly report: sent on the next run after a mail failure, then once", a === "failed" && b === "sent" && c === "already", [a, b, c]);
};
T.timeout = async () => {
  const held = []; const srv = net.createServer((s) => held.push(s)).listen(12199, "127.0.0.1"); await wait(100);
  const p0 = process.env.TITAN_SMTP_PORT; process.env.TITAN_SMTP_PORT = "12199"; const { mailTransport } = await import(S + "/code/lib/resend.ts"); const t0 = Date.now();
  const r = await Promise.race([mailTransport().sendMail({ from: "a@b.co", to: "c@d.co", subject: "x", text: "x" }).then(() => "sent", () => "error"), wait(25000).then(() => "still waiting")]);
  t("a mail server that hangs is given up within 25 s", r === "error", `${r} after ${Math.round((Date.now() - t0) / 1000)}s`); process.env.TITAN_SMTP_PORT = p0; held.forEach((s) => s.destroy()); srv.close();
};
T.plan = async () => {
  const { runDueJobs, effectiveCadence, PLAN } = await import(S + "/code/lib/cron/in-process.ts"); void effectiveCadence;
  const k = "cron_plan", old = q(`select value from "AdminSettings" where key='${k}'`); q(`DELETE FROM "AdminSettings" WHERE key in ('${k}','cron_plan_off_2026_12')`); q(`INSERT INTO "AdminSettings"(id,key,value,"updatedAt") VALUES('x1${Z}','${k}','{"comms":"off"}',now()),('x2${Z}','cron_plan_off_2026_12','x',now())`);
  // As after a start whose read failed: nothing loaded in this process.
  const hit = []; await runDueJobs(new Date().getUTCHours(), "http://x", "s", async (u) => { hit.push(u); return new Response("{}"); });
  t("a job the owner switched off stays off after a failed read at start", PLAN.length > 0 && hit.length > 0 && !hit.some((u) => u.includes("/comms")), hit.join(" "));
  q(`DELETE FROM "AdminSettings" WHERE key='${k}'`); if (old) q(`INSERT INTO "AdminSettings"(id,key,value,"updatedAt") VALUES('x3${Z}','${k}','${old}',now())`);
};
T.pwa = async () => {
  const { chromium } = await import(S + "/code/node_modules/playwright/index.mjs").catch(() => import("/opt/node22/lib/node_modules/playwright/index.mjs"));
  const b = await chromium.launch(); const ck = (j) => Object.entries(j).map(([name, value]) => ({ name, value, url: B }));
  const ana = await login("ana@example.com", "Learn-pass-123", "student"), ben = await login("ben@example.com", "Learn-pass-123", "student");
  const idb = (p, f, a) => p.evaluate(([f, a]) => new Promise((res, rej) => { const r = indexedDB.open("tib-learn-offline", 1); r.onsuccess = () => { const s = r.result.transaction(f === "put" ? a.store : a, f === "put" ? "readwrite" : "readonly").objectStore(f === "put" ? a.store : a); const o = f === "put" ? s.put(a.v) : s.getAll(); o.onsuccess = () => { r.result.close(); res(o.result); }; o.onerror = () => rej(o.error); }; r.onerror = () => rej(r.error); }), [f, a]);
  const saved = (p) => p.evaluate(async () => { const c = await caches.open("tib-learn-pages-v1"); return (await c.keys()).map((k) => new URL(k.url).pathname); });
  const start = async (jar) => { const c = await b.newContext(); await c.addCookies(ck(jar)); const p = await c.newPage(); await p.goto(B + "/learn"); await p.evaluate(() => navigator.serviceWorker.ready); await wait(1500); await p.goto(B + "/learn"); await wait(1500); return { c, p }; };
  const lesson = q(`select l.id from "Lesson" l where not exists(select 1 from "LessonProgress" p join "Student" s on s.id=p."studentId" where p."lessonId"=l.id and s.email in ('ben@example.com','ana@example.com')) order by l."isPreview" desc, l."sortOrder", l.id limit 1`);
  const aid = q(`select id from "Student" where email='ana@example.com'`), bid = q(`select id from "Student" where email='ben@example.com'`);
  { // session lost without the sign-out button
    const { c, p } = await start(ana); const before = await saved(p); await idb(p, "put", { store: "queue", v: { lessonId: "keep" + Z, queuedAt: 1, owner: aid } });
    await c.clearCookies(); await p.goto(B + "/learn/tracks").catch(() => {}); await p.goto(B + "/learn"); await p.waitForURL(/login/, { timeout: 8000 }).catch(() => {}); await wait(1500); const after = await saved(p);
    await c.setOffline(true); await p.goto(B + "/learn").catch(() => {}); const html = await p.content(); t("signed out by expiry: the last learner's pages are not shown offline", before.includes("/learn") && after.length === 0 && !/Ana/.test(html), JSON.stringify({ before, after, ana: /Ana/.test(html), url: p.url() }));
    await c.setOffline(false); await wait(6000); await p.goto(B + "/learn/login"); await wait(2000); t("expiry keeps the learner's own offline completions", (await idb(p, "all", "queue")).length === 1); await c.close();
  }
  for (const [name, second, sid, want] of [["another learner's", ben, bid, 0], ["the learner's own", ana, aid, 1]]) {
    const { c, p } = await start(ana); await c.setOffline(true); await idb(p, "put", { store: "queue", v: { lessonId: lesson, queuedAt: Date.now(), owner: aid } });
    await c.clearCookies(); await c.addCookies(ck(second)); await c.setOffline(false); await p.goto(B + "/learn"); await wait(3500);
    const n = q(`select count(*) from "LessonProgress" where "lessonId"='${lesson}' and "studentId"='${sid}'`); t(`queued completion: ${name} ${want ? "is sent" : "is not credited to me"}`, Number(n) === want, n + " " + lesson); await c.close();
    q(`DELETE FROM "LessonProgress" WHERE "lessonId"='${lesson}' and "studentId"='${sid}'`);
  }
  await b.close();
};
q('DELETE FROM "RateLimit"');
try { for (const [n, f] of Object.entries(T)) if (!only.length || only.includes(n)) await f().catch((e) => t(n + " ran", false, e.stack ?? e)); } finally { try { process.kill(smtp.pid(), 0); } catch { await smtp.up(); } }
console.log(ok, "passed", bad, "failed"); process.exit(bad ? 1 : 0);
