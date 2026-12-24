// Helper 4 proofs: public tools, receptionist, AI spend. Rerunnable: node kit/proof.mjs
import { B, q, t, totals, call, wait, mails, mkBot, newIp, monitorToken, blueprintToken, sha, randomUUID, randomBytes } from "./fx-links.mjs";
q('DELETE FROM "RateLimit"');
const Z = "p" + Date.now().toString(36);

// ── 1. "Email me my link" (monitor, blueprint): a failed email must not kill the working link
{
  const mkMon = (email) => { const id = randomUUID(), salt = randomBytes(16).toString("hex"); const tok = monitorToken(id, salt);
    q(`INSERT INTO "MonitorSubscription"(id,"updatedAt",email,"siteUrl",competitors,status,"tokenSalt","tokenHash") VALUES('${id}',now(),'${email}','https://mon.example/','{}','active','${salt}','${sha(tok)}')`); return { id, tok }; };
  const mkBp = (email) => { const id = randomUUID(), salt = randomBytes(16).toString("hex"); const tok = blueprintToken(id, salt);
    q(`INSERT INTO "Blueprint"(id,"updatedAt",email,name,company,status,intake,"creditCode","tokenSalt","tokenHash") VALUES('${id}',now(),'${email}','Fay Mail','LinkCo','ready','{}'::jsonb,'BP-${randomBytes(4).toString("hex")}','${salt}','${sha(tok)}')`); return { id, tok }; };
  // the stand-in mail server refuses addresses containing "failmail"
  const bad = `${Z}@failmail.example`, good = `${Z}@okmail.example`;
  const m1 = mkMon(bad), b1 = mkBp(bad), m2 = mkMon(good), b2 = mkBp(good);
  let r = await call("POST", "/api/monitor/link", { email: bad }); const okM = r.s === 200;
  r = await call("POST", "/api/blueprint/link", { email: bad }); await wait(1500);
  t("monitor: email fails, the old link still opens", okM && (await call("GET", "/monitor/" + m1.tok)).s === 200);
  t("blueprint: email fails, the old link still opens", r.s === 200 && (await call("GET", "/blueprint/" + b1.tok)).s === 200);
  const n = mails().length;
  await call("POST", "/api/monitor/link", { email: good }); await call("POST", "/api/blueprint/link", { email: good }); await wait(1500);
  const got = mails().slice(n).filter((x) => x.includes(good)).join("\n");
  const newM = /\/monitor\/([A-Za-z0-9_-]{32})/.exec(got)?.[1], newB = /\/blueprint\/([A-Za-z0-9_-]{32})/.exec(got)?.[1];
  t("monitor: email sent, new link opens and the old one is retired", !!newM && newM !== m2.tok && (await call("GET", "/monitor/" + newM)).s === 200 && (await call("GET", "/monitor/" + m2.tok)).s === 404, got.slice(0, 200));
  t("blueprint: email sent, new link opens and the old one is retired", !!newB && newB !== b2.tok && (await call("GET", "/blueprint/" + newB)).s === 200 && (await call("GET", "/blueprint/" + b2.tok)).s === 404);
  const a = await call("POST", "/api/monitor/link", { email: `${Z}-nobody@okmail.example` });
  t("link form answers the same for a stranger's address", a.s === 200 && a.x === (await call("POST", "/api/monitor/link", { email: good })).x);
}

// ── 2. Receptionist: hanging up before the first word must still count
const A = mkBot({ domain: `alpha-${Z}.example`, owner: `a-${Z}@alpha.example`, name: "Alpha Salon" });
const Bb = mkBot({ domain: `beta-${Z}.example`, owner: `b-${Z}@beta.example`, name: "Beta Dental" });
const month = (b) => Number(q(`select "monthMessages" from "ReceptionistBot" where id='${b.id}'`));
const chat = (bot, text, extra = {}, h = {}) => call("POST", "/api/receptionist/chat", { bot: bot.publicId, surface: "embed", messages: [{ role: "user", content: text }], ...extra }, h);
{
  const before = month(A);
  for (let i = 0; i < 4; i++) {
    const c = new AbortController();
    const p = fetch(B + "/api/receptionist/chat", { method: "POST", signal: c.signal, headers: { origin: B, "content-type": "application/json", "x-forwarded-for": newIp() }, body: JSON.stringify({ bot: A.publicId, surface: "embed", stream: true, messages: [{ role: "user", content: "SLOWREPLY hours?" }] }) }).catch(() => null);
    await wait(400); c.abort(); await p;
  }
  await wait(3500);
  t("4 chats hung up before the first word are counted (model was asked each time)", month(A) === before + 4, month(A) - before);
  let r = await chat(A, "FAILALWAYS please");
  t("a reply that fails is still given back", r.s === 502 && month(A) === before + 4, r.s + " " + month(A));
  r = await chat(A, "what are your hours?", { stream: true });
  t("a normal streamed reply works and counts once", r.s === 200 && /"done":true/.test(r.x) && month(A) === before + 5, r.x.slice(0, 200));
}

// ── 3. Receptionist chat page: one encoded letter must not drop the framing rule
{
  const enc = "%" + A.publicId.charCodeAt(0).toString(16).toUpperCase() + A.publicId.slice(1);
  const plain = await call("GET", `/receptionist/${A.publicId}`), odd = await call("GET", `/receptionist/${enc}`);
  const fa = (r) => /frame-ancestors[^;]*/.exec(r.h.get("content-security-policy") ?? "")?.[0] ?? null;
  t("chat page names who may frame it (own site only)", plain.s === 200 && fa(plain)?.includes(`https://alpha-${Z}.example`) && !fa(plain)?.includes("*.example "), fa(plain));
  t("encoded address is not served without a framing rule", odd.s === 400 || !!fa(odd), `${odd.s} csp=${odd.h.get("content-security-policy")}`);
}

// ── 4. Private links never reach the page-view table, whatever the token looks like
{
  const sid = "sess-" + Z;
  // tokens holding a "-word-" run, which the generic rule reads as a slug
  const secrets = [`/tools/ai-agent-ready/r/Ab3-secret-${Z}Q9xYz0123456789`, `/security-report/Zk7-hidden-${Z}Q9xYz01234`, `/book/attend/cmbooking${Z}.Hm4-private-AbCdEfGhIjKl`];
  for (const page of secrets) await call("POST", "/api/analytics/track", { page, sessionId: sid });
  await wait(600);
  const rows = q(`select page from "PageView" where "sessionId"='${sid}'`);
  t("agent-ready, security report and attendance tokens are masked in analytics", rows.split("\n").filter(Boolean).length === 3 && !rows.includes(Z), rows);
  q(`DELETE FROM "PageView" WHERE "sessionId"='${sid}'`);
}

// ── 5. "Email me my way back in" (receptionist): strangers cannot use up the day's allowance for everyone
{
  q(`DELETE FROM "RateLimit" WHERE key like 'rcp-open%'`);
  for (let i = 0; i < 31; i++) await Promise.all(Array.from({ length: 10 }, (_, j) => call("POST", "/api/receptionist/open", { email: `nobody-${Z}-${i}-${j}@junk.example` })));
  await wait(1500);
  const n = mails().length;
  const r = await call("POST", "/api/receptionist/open", { email: `b-${Z}@beta.example` }); await wait(1500);
  const got = mails().slice(n).filter((x) => x.includes(`b-${Z}@beta.example`));
  t("after 310 requests for made-up addresses, a real owner still gets the email", r.s === 200 && got.length === 1 && /open#k=/.test(got[0].replace(/=3D/g, "=")), got.length);
  const key = /open#k=([A-Za-z0-9._-]+)/.exec((got[0] ?? "").replace(/=3D/g, "="))?.[1];
  const red = key ? await call("POST", "/api/receptionist/open", { key }) : { s: 0, j: {} };
  t("the emailed key opens a new private link and retires the old one", red.s === 200 && /\/m\/[A-Za-z0-9_-]{43}$/.test(red.j.path ?? "") && (await call("GET", `/tools/ai-receptionist/m/${Bb.token}`)).s === 404 && (await call("GET", red.j.path)).s === 200, red.s);
  t("the key works once", key && (await call("POST", "/api/receptionist/open", { key })).s === 410);
}

// ── 6. AI budget: public tools pause, a paid receptionist keeps answering, and a paused estimate does not cost a try
{
  const D = mkBot({ domain: `demo-${Z}.example`, live: false });
  q(`INSERT INTO "AiUsage"(id,task,model,"costCents",ref) VALUES('budget-${Z}','chat-sales','mock',520,'kit-proof')`);
  try {
    await wait(62000); // the spend figure is read once a minute
    const tries = () => q(`select count(*) from "RateLimit" where key like 'calc-estimate:%'`);
    const before = tries();
    const est = await call("POST", "/api/tools/calculator/estimate", { description: "A chatbot for a bakery that answers customers" });
    t("estimate paused by the budget does not use one of the visitor's 3 tries", est.s === 503 && est.j.code === "ai_budget" && tries() === before, `${est.s} ${before}->${tries()}`);
    const pub = await Promise.all([
      call("POST", "/api/claude/float", { messages: [{ role: "user", content: "hi" }] }),
      call("POST", "/api/claude/advisor", { messages: [{ role: "user", content: "hi" }] }),
      call("POST", "/api/receptionist/chat", { bot: D.publicId, surface: "demo", stream: true, messages: [{ role: "user", content: "hours?" }] }),
      call("POST", "/api/tools/ai-answers/check", { business: "Acme " + Z, website: "", location: "Testville", category: "dentist", question: `Who is the best dentist in Testville ${Z}?` }),
    ]);
    t("public budget reached: sales chat, advisor, demo receptionist and answer check all pause", pub.every((r) => r.s === 503), pub.map((r) => r.s).join());
    t("a paused demo message is not counted", q(`select "demoMessages" from "ReceptionistBot" where id='${D.id}'`) === "0");
    t("a paying customer's receptionist keeps answering", (await chat(A, "hours?")).s === 200);
  } finally {
    q(`DELETE FROM "AiUsage" WHERE id='budget-${Z}'`);
  }
}

totals();
