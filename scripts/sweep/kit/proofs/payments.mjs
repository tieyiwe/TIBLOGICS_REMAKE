// Money sweep (helper 3): rerunnable proofs. node kit/proof.mjs [section,...]
// Sections: fixes, mail, matrix, attacks, more. Prints PASS/FAIL per check.
import { q, call, st, sess, hook, deliver, payAndHook, nMail, since, to, subj, t, done, wait, OWNER, login, sidOf } from "./h.mjs";
import { D } from "./drivers.mjs";
const want = process.argv[2]?.split(","); const on = (s) => !want || want.includes(s);
const fresh = () => q('DELETE FROM "RateLimit"');
fresh();
// Fixtures of the test copy: youth tracks on sale, one paid event.
q(`UPDATE "LearnTrack" SET status='live' WHERE slug like 'ai-empowered-youth-%'`);
q(`INSERT INTO "Event"(id,slug,title,description,price,currency,location,date,"timeSlot","registrationOpen",published,spots,"updatedAt") VALUES('evmoney','money-workshop','Money Workshop','d',5000,'USD','Online',now()+interval '20 days','10:00 AM',true,true,500,now()) ON CONFLICT (slug) DO UPDATE SET price=5000, spots=500, "registrationOpen"=true, published=true`);
const status = async (id) => (await sess(id))?.status;

if (on("fixes")) {
  // ── F1 two tabs: one purchase, one open checkout ─────────────────────────
  for (const n of ["blueprint", "monitor", "calculator", "shop", "event", "sponsor"]) {
    fresh(); const d = await D[n](); const a = await d.open(), b = await d.open();
    t(`F1 ${n}: a second tab closes the first checkout`, (await status(a)) === "expired" && (await status(b)) === "open", `${await status(a)}/${await status(b)}`);
    const pa = await st("/__pay", { id: a, email: d.buyer }); t(`F1 ${n}: the closed checkout cannot be paid`, !!pa.error, JSON.stringify(pa).slice(0, 120));
    await payAndHook(b, { email: d.buyer }); await wait(400); t(`F1 ${n}: the open one is paid and delivered`, d.access());
  }
  { fresh(); const a = await D.sponsor(), b = await D.sponsor(); const sa = await a.open(), sb = await b.open({ childEmail: a.child });
    t("F1 sponsor: two sponsors, one young person, one track: only one checkout stays open", (await status(sa)) === "expired" && (await status(sb)) === "open", `${await status(sa)}/${await status(sb)}`);
    const c = await D.sponsor(), e = await D.sponsor(); const sc = await c.open(), se = await e.open(); t("F1 sponsor: different young people are not affected", (await status(sc)) === "open" && (await status(se)) === "open"); }
  { fresh(); const a = await D.event(), b = await D.event(); const sa = await a.open(), sb = await b.open(); t("F1 event: two different people both keep their checkout", (await status(sa)) === "open" && (await status(sb)) === "open");
    const s = await D.shop(); const s1 = await s.open(); const other = q(`select id from "Product" where published and price>0 and stock is null order by id limit 1 offset 2`); const r = await call("POST", "/api/shop/checkout", { items: [{ id: other, quantity: 1 }], email: s.buyer }); t("F1 shop: a different cart is a different purchase", (await status(s1)) === "open" && (await status(sidOf(r.j.checkoutUrl))) === "open");
    const g = await D.donation(); const g1 = await g.open(), g2 = await g.open(); t("F1 donation: giving twice stays possible (left as it was)", (await status(g1)) === "open" && (await status(g2)) === "open"); }
  // ── F2 one track bought two ways at once ─────────────────────────────────
  { fresh(); const d = await D.track(); let r = await call("POST", "/api/learn/checkout", { trackSlug: "vibe-coding-engineer" }, d.s.jar); const a = sidOf(r.j.url); r = await call("POST", "/api/learn/checkout", { plan: "monthly", track: "vibe-coding-engineer" }, d.s.jar); const b = sidOf(r.j.url);
    t("F2 one track, one-time and monthly checkouts: the first is closed", (await status(a)) === "expired" && (await status(b)) === "open", `${await status(a)}/${await status(b)}`);
    await payAndHook(b, { email: d.buyer }); t("F2 the monthly plan then opens the track", q(`select count(*) from "TrackSubscription" where "studentId"='${d.s.id}' and status='active'`) === "1"); }
  // ── F3 refunded before delivery, then the return link ────────────────────
  for (const n of ["calculator", "donation"]) { fresh(); const d = await D[n](); const s = await d.open(); const p = await st("/__pay", { id: s, email: d.buyer }); const r = await st("/__refund", { id: s }); await deliver(r.events); const m = nMail();
    await d.success(s); await deliver(p.events); await wait(500); t(`F3 ${n}: refunded before delivery, the return link and a late event give nothing`, !d.access() && to(since(m), d.buyer).length === 0, `access ${d.access()} mails ${to(since(m), d.buyer).length}`); }
  { fresh(); const d = await D.calculator(); const s = await d.open(); await st("/__pay", { id: s, email: d.buyer }); const x = await d.success(s); t("F3 calculator: a paid return link still opens the plan", x.s === 200 && x.j.full === true && d.access(), x.s + x.x.slice(0, 80)); }
  // ── F4 first monthly gift refunded or disputed ───────────────────────────
  for (const how of ["__refund", "__dispute"]) { fresh(); const d = await D.donation("monthly"); const s = await d.open(); await payAndHook(s, { email: d.buyer }); const was = d.access(); const r = await st("/" + how, { id: s }); const c = await deliver(r.events);
    t(`F4 monthly gift, first payment ${how === "__refund" ? "refunded" : "disputed"}: off the totals`, was && !d.access() && c.every((x) => x === 200), `before ${was} after ${d.access()} ${c}`); }
  { fresh(); const d = await D.donation("monthly"); const s = await d.open(); const p = await payAndHook(s, { email: d.buyer }); const rn = await st("/__renew", { id: p.session.subscription }); await deliver(rn.events); const r = await st("/__refund", { id: rn.invoice.id }); await deliver(r.events);
    t("F4 a refunded renewal leaves the first gift counted", q(`select count(*) filter (where "refundedAt" is null)||'/'||count(*) from "ScholarshipDonation" where email='${d.buyer}'`) === "1/2", q(`select count(*) filter (where "refundedAt" is null)||'/'||count(*) from "ScholarshipDonation" where email='${d.buyer}'`)); }
  // ── F5 group booking: finance records what was charged ───────────────────
  { fresh(); const a = await D.event(); const s = await a.open({ numSeats: 3, additionalParticipants: [{ firstName: "A", lastName: "B", email: "g1" + a.buyer }, { firstName: "C", lastName: "D", email: "g2" + a.buyer }] }); const ss = await sess(s); await payAndHook(s, { email: a.buyer });
    const rec = q(`select sum(price) from "EventRegistration" where "stripeSessionId"='${s}'`); t("F5 group of three: the seats add up to the payment", ss.amount_total === 13000 && rec === "13000", `charged ${ss.amount_total} recorded ${rec}`);
    const b = await D.event(); const s2 = await b.open(); await payAndHook(s2, { email: b.buyer }); t("F5 one seat is recorded at its price", q(`select sum(price) from "EventRegistration" where "stripeSessionId"='${s2}'`) === "5000"); }
  // ── F6 the last item sold twice ──────────────────────────────────────────
  { fresh(); const pid = q(`select id from "Product" where published and price>0 order by id limit 1 offset 1`); q(`UPDATE "Product" SET stock=1 WHERE id='${pid}'`); const o = [];
    for (const e of ["s1", "s2"]) { const r = await call("POST", "/api/shop/checkout", { items: [{ id: pid, quantity: 1 }], email: `${e}${Date.now()}@example.com` }); o.push(sidOf(r.j.checkoutUrl)); }
    const m = nMail(); for (const s of o) await payAndHook(s); await wait(900); const al = since(m).filter((x) => /no longer in stock when the payment arrived/.test(x));
    t("F6 last item paid for twice: sales is told once", al.length === 1, since(m).map(subj)); q(`UPDATE "Product" SET stock=null WHERE id='${pid}'`); }
}

if (on("mail")) {
  // ── F7 mail server down when the payment arrives: the receipt follows ────
  const { spawn } = await import("node:child_process"); const { readFileSync, writeFileSync } = await import("node:fs"); const pidFile = "__SITE__/mocks/smtp.pid";
  fresh(); const c = await D.calculator(), g = await D.donation(); const sc = await c.open(), sg = await g.open();
  try { process.kill(Number(readFileSync(pidFile, "utf8").trim())); } catch {} await wait(400);
  const m = nMail(); const pc = await payAndHook(sc, { email: c.buyer }); const pg = await payAndHook(sg, { email: g.buyer }); await wait(1500);
  const p = spawn("node", ["__SITE__/mocks/smtp.cjs"], { detached: true, stdio: "ignore" }); p.unref(); writeFileSync(pidFile, String(p.pid)); await wait(900);
  t("F7 mail down: the purchases still go through", c.access() && g.access() && [...pc.codes, ...pg.codes].every((x) => x === 200) && to(since(m), c.buyer).length + to(since(m), g.buyer).length === 0);
  q(`UPDATE "ScholarshipDonation" SET "createdAt"=now()-interval '10 minutes' WHERE email='${g.buyer}'`);
  const job = () => call("GET", "/api/cron/blueprints", undefined, null, { authorization: "Bearer cron-test" });
  let r = await job(); await wait(800); t("F7 the hourly job sends the missing plan email and thank-you", to(since(m), c.buyer).length === 1 && to(since(m), g.buyer).length === 1, r.x + ` plan ${to(since(m), c.buyer).length} gift ${to(since(m), g.buyer).length}`);
  r = await job(); await wait(600); t("F7 and sends them once only", to(since(m), c.buyer).length === 1 && to(since(m), g.buyer).length === 1, r.x);
}

if (on("matrix")) {
  // Every product through the same life: pay with the webhook five times and
  // the return page at the same instant, refunds, a delayed method, a
  // dispute, an expired checkout, an unpaid return.
  const kinds = { track: [], monthly: [], trackMonthly: [], team: [], toolkit: [], sponsor: ["lifetime"], sponsorM: ["monthly"], donation: ["once"], shop: [], event: [], blueprint: [], monitor: [], calculator: [], scanner: [], agent: ["report"], agentKit: ["kit"], answers: [], policy: [], receptionist: [] };
  const mk = (n) => D[n.replace(/M$|Kit$/, "")](...kinds[n]);
  for (const n of Object.keys(kinds)) {
    fresh(); const bad = [];
    try {
      let d = await mk(n); const a = await d.open({ price: 1, amount: 1, amountCents: d.repeatable ? 2500 : 1, unit_amount: 1, currency: "xof", quantity: 5, priceCents: 1, total: 1, discount: 100, coupon: "FREE", metadata: { product: "learn" } });
      const sa = await sess(a); if (sa.currency !== "usd" || sa.amount_total < 1900 || (d.amount && sa.amount_total !== d.amount)) bad.push(`amount ${sa.amount_total} ${sa.currency}`);
      const m = nMail(); const p = await st("/__pay", { id: a, email: d.buyer }); const main = p.events.find((e) => e.type === "checkout.session.completed");
      const rs = await Promise.all([d.success ? d.success(a) : null, ...Array.from({ length: 5 }, () => hook(main))]); await deliver(p.events.filter((e) => e !== main)); for (let i = 0; i < 4 && rs.slice(1).includes(500); i++) { rs[1] = await hook(main); if (rs[1] === 200) break; } await wait(1500);
      if (!d.access()) bad.push("paid: no access"); const ms = since(m); const mine = to(ms, d.buyer).map(subj); if (new Set(mine).size !== mine.length) bad.push("receipt twice: " + mine); if (to(ms, "sales@").filter((x) => !/Paid twice/.test(x)).length !== 1) bad.push("sale alerts: " + to(ms, "sales@").length);
      if (!d.sub) { let r = await st("/__refund", { id: a, amount: 100 }); await deliver(r.events); if (!d.access()) bad.push("partial refund removed access"); r = await st("/__refund", { id: a }); await deliver(r.events); await deliver(r.events); if (d.access()) bad.push("full refund kept access"); if (d.success) await d.success(a); await hook(main); await wait(300); if (d.access()) bad.push("refund undone by replay"); }
      else { const r = await st("/__sub", { id: p.session.subscription, status: "canceled" }); await deliver(r.events); if (d.access()) bad.push("cancelled kept access"); if (d.success) await d.success(a); await hook(main); await wait(300); if (d.access()) bad.push("cancel undone by replay"); }
      d = await mk(n); let s1 = await d.open(); let p1 = await st("/__pay", { id: s1, method: "delayed", email: d.buyer }); await deliver(p1.events); if (d.success) await d.success(s1); if (d.access()) bad.push("access before a delayed payment settled"); let f = await st("/__settle", { id: s1, ok: false }); await deliver(f.events); if (d.success) await d.success(s1); if (d.access()) bad.push("access after a failed payment");
      d = await mk(n); s1 = await d.open(); p1 = await st("/__pay", { id: s1, method: "delayed", email: d.buyer }); await deliver(p1.events); f = await st("/__settle", { id: s1, ok: true }); await deliver(f.events); await wait(300); if (!d.access()) bad.push("no access after a delayed payment settled");
      const dp = await st("/__dispute", { id: s1 }); await deliver(dp.events); if (d.sub) { const sub = (await st("/__state")).subs[p1.session.subscription]; if (sub.status !== "canceled") bad.push("dispute did not cancel the subscription"); await deliver([await st("/__event", { type: "customer.subscription.deleted", object: sub })]); } if (d.access()) bad.push("dispute kept access");
      d = await mk(n); s1 = await d.open(); const ex = await st("/__expire", { id: s1 }); await deliver(ex.events); if (d.success) await d.success(s1); if (d.access()) bad.push("expired checkout gave access");
      d = await mk(n); s1 = await d.open(); if (d.success) await d.success(s1); if (d.access()) bad.push("unpaid return gave access");
    } catch (e) { bad.push("error " + String(e.message).slice(0, 200)); }
    t(`matrix ${n}: price from the server, paid once, refunds, delayed, failed, dispute, expired`, bad.length === 0, bad.join("; "));
  }
}

if (on("attacks")) {
  // A paid checkout of one product or person offered to every other return page.
  { fresh(); const kinds = ["track", "monthly", "trackMonthly", "team", "sponsor", "donation", "calculator", "scanner", "agent", "answers", "receptionist"]; const paid = {};
    for (const n of kinds) { const d = await D[n](); const s = await d.open(); await st("/__pay", { id: s, email: d.buyer }); paid[n] = s; }
    for (const n of kinds) { fresh(); const v = await D[n](); await v.open().catch(() => {}); let leak = null; for (const [m, s] of Object.entries(paid)) { q(`DELETE FROM "RateLimit" where key like '%confirm%'`); await v.success(s).catch(() => {}); if (v.access()) { leak = m; break; } } t(`attack: someone else's paid checkout does not open ${n}`, !leak, leak); } }
  // A limited code under a race.
  { fresh(); const own = await login(OWNER, "Admin-pass-123"); const code = "RACE" + Date.now().toString(36).toUpperCase().slice(-6);
    let r = await call("POST", "/api/admin/promotions", { name: "Race " + code, kind: "percent", percentOff: 50, duration: "once", scope: [{ key: "tracks" }], mode: "code", code, startsAt: null, endsAt: null, maxRedemptions: 2 }, own); const pid = r.j.promotion?.id; await call("POST", `/api/admin/promotions/${pid}/action`, { action: "publish" }, own);
    const ds = []; for (let i = 0; i < 8; i++) ds.push(await D.track()); const opened = await Promise.all(ds.map((d) => call("POST", "/api/learn/checkout", { trackSlug: "ai-foundations", promoCode: code }, d.s.jar)));
    const ss = []; for (const o of opened) if (o.j.url) ss.push(await sess(sidOf(o.j.url))); for (const s of ss) { const p = await st("/__pay", { id: s.id }); if (p.events) await deliver(p.events); }
    t("attack: a code limited to 2, used by 8 at once, discounts 2", ss.filter((s) => s.total_details.amount_discount > 0).length === 2 && q(`select count(*) from "PromotionRedemption" where "promotionId"='${pid}'`) === "2", opened.map((o) => o.s));
    const tk = await D.toolkit(); r = await call("POST", "/api/toolkit/checkout", { plan: "toolkit", promoCode: code }, tk.s.jar); t("attack: a track code does not discount another product", (await sess(sidOf(r.j.url)))?.amount_total === 4900);
    await call("POST", `/api/admin/promotions/${pid}/action`, { action: "end" }, own); }
  // Shop quantities and hidden products.
  { fresh(); const pid = q(`select id from "Product" where published and price>0 and stock is null order by id limit 1`); const price = Number(q(`select price from "Product" where id='${pid}'`)); const got = [];
    for (const qty of [-5, 0, 0.5, 1e9, "2; drop", null]) { const r = await call("POST", "/api/shop/checkout", { items: [{ id: pid, quantity: qty, price: 1 }] }); const s = r.j.checkoutUrl ? await sess(sidOf(r.j.checkoutUrl)) : null; got.push(s?.amount_total); }
    t("attack: shop quantities are clamped and priced by the server", got.join() === [price, price, price, price * 99, price, price].join(), got);
    const unp = q(`select id from "Product" where not published limit 1`); const r = await call("POST", "/api/shop/checkout", { items: [{ id: unp, quantity: 1 }] }); t("attack: an unpublished product cannot be bought", r.s === 400, r.s); }
  // Downloads stop after a refund.
  { fresh(); const d = await D.shop(); const s = await d.open(); await payAndHook(s, { email: d.buyer }); await wait(600); const tok = q(`select g.token from "DownloadGrant" g join "Order" o on o.id=g."orderId" where o.email='${d.buyer}' limit 1`);
    const before = tok ? (await call("GET", "/api/shop/download/" + tok)).s : 0; const r = await st("/__refund", { id: s }); await deliver(r.events); const after = tok ? (await call("GET", "/api/shop/download/" + tok)).s : 0; t("attack: a download link dies with the refund", !!tok && before !== 404 && after === 404, `${tok ? "grant" : "no grant"} ${before}->${after}`); }
  // A failure between the payment and the access: the webhook asks for a retry.
  { fresh(); const d = await D.monthly(); const s = await d.open(); const p = await st("/__pay", { id: s, email: d.buyer }); const main = p.events.filter((e) => e.type === "checkout.session.completed");
    await st("/__fail", { path: "^/v1/subscriptions/", times: 50 }); const c1 = await deliver(main); const mid = d.access(); await st("/__fail", { clear: true }); const c2 = await deliver(main);
    t("attack: payment service unreachable while a plan is activated: a retry is asked, and the retry gives access", c1[0] === 500 && !mid && c2[0] === 200 && d.access(), `${c1} ${mid} ${c2} ${d.access()}`); }
}

if (on("more")) {
  // Team seats: only the owner, only whole seats, and not granted when the charge fails.
  { fresh(); const d = await D.team(); const s = await d.open(); const p = await payAndHook(s, { email: d.buyer }); const seats = () => q(`select seats from "Team" where "ownerStudentId"='${d.s.id}'`);
    const bad = []; for (const v of [0, -1, 2.5, 1e6, "9"]) { const r = await call("POST", "/api/learn/team/seats", { seats: v }, d.s.jar); if (r.s !== 400) bad.push(`${v}:${r.s}`); } t("team seats: nonsense counts refused", bad.length === 0 && seats() === "3", bad + " " + seats());
    const other = await D.track(); let r = await call("POST", "/api/learn/team/seats", { seats: 50 }, other.s.jar); t("team seats: a stranger cannot change them", r.s >= 400 && seats() === "3", r.s);
    await st("/__fail", { path: "^/v1/subscriptions/", times: 50, method: "POST" }); r = await call("POST", "/api/learn/team/seats", { seats: 6 }, d.s.jar); await st("/__fail", { clear: true }); t("team seats: a failed charge adds no seats", r.s === 500 && seats() === "3", r.s + " " + seats());
    r = await call("POST", "/api/learn/team/seats", { seats: 6 }, d.s.jar); const sub = (await st("/__state")).subs[p.session.subscription]; const up = sub.__updates?.at(-1)?.params ?? {};
    t("team seats: added seats are charged at once", r.s === 200 && seats() === "6" && sub.items.data[0].quantity === 6 && up.proration_behavior === "always_invoice" && up.payment_behavior === "error_if_incomplete", JSON.stringify(up));
    const c = await st("/__sub", { id: p.session.subscription, status: "canceled" }); await deliver(c.events); r = await call("POST", "/api/learn/team/seats", { seats: 9 }, d.s.jar); t("team seats: an ended plan cannot add seats", r.s >= 400 && seats() === "6", r.s); }
  // Renewal fails: seven days of grace, started once, then the plan ends.
  { fresh(); const d = await D.monthly(); const s = await d.open(); const p = await payAndHook(s, { email: d.buyer }); const grace = () => q(`select status||' '||coalesce(to_char("graceUntil",'YYYY-MM-DD'),'-') from "LearnSubscription" where "studentId"='${d.s.id}'`);
    let f = await st("/__renew", { id: p.session.subscription, ok: false }); await deliver(f.events); const g1 = grace(); q(`UPDATE "LearnSubscription" SET "graceUntil"="graceUntil" - interval '3 days' WHERE "studentId"='${d.s.id}'`); const g2 = grace();
    for (let i = 0; i < 3; i++) { f = await st("/__renew", { id: p.session.subscription, ok: false }); await deliver(f.events); }
    t("renewal fails: grace starts once and later failures do not extend it", /^past_due 2/.test(g1) && grace() === g2, `${g1} | ${g2} | ${grace()}`);
    const c = await st("/__sub", { id: p.session.subscription, status: "unpaid" }); await deliver(c.events); t("renewal never paid: the plan ends", !d.access() && /^canceled/.test(grace()), grace()); }
}
done();
