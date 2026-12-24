// One driver per product: how to open a checkout, how to see the access it
// gives, and how the buyer comes back from the payment page.
import { createHash, randomBytes } from "node:crypto";
import { q, login, call, sidOf, mkStudent } from "./h.mjs";
const uid = (p) => p + Date.now().toString(36) + randomBytes(3).toString("hex");
const sha = (s) => createHash("sha256").update(s).digest("hex");
const tok43 = () => randomBytes(32).toString("base64url");
const url = (r, k = "url") => { if (!r.j[k]) throw new Error(`open failed ${r.s} ${r.x.slice(0, 200)}`); return sidOf(r.j[k]); };
const esc = (s) => s.replace(/'/g, "''");
async function learner() { const id = uid("s"); mkStudent(id, `${id}@example.com`); return { id, email: `${id}@example.com`, jar: await login(`${id}@example.com`, "Learn-pass-123", "student") }; }
const confirm = (jar) => (sid) => call("GET", "/api/learn/checkout/confirm?session_id=" + sid, undefined, jar);

export const D = {
  track: async () => { const s = await learner(); return { buyer: s.email, amount: 29700, s,
    open: async (extra = {}) => url(await call("POST", "/api/learn/checkout", { trackSlug: "ai-foundations", ...extra }, s.jar)),
    access: () => q(`select count(*) from "TrackPurchase" where "studentId"='${s.id}'`) !== "0", success: confirm(s.jar) }; },
  monthly: async () => { const s = await learner(); return { buyer: s.email, amount: 8900, sub: true, s,
    open: async (extra = {}) => url(await call("POST", "/api/learn/checkout", { plan: "monthly", ...extra }, s.jar)),
    access: () => ["active", "trialing"].includes(q(`select status from "LearnSubscription" where "studentId"='${s.id}'`)), success: confirm(s.jar) }; },
  trackMonthly: async () => { const s = await learner(); return { buyer: s.email, amount: 9900, sub: true, s,
    open: async (extra = {}) => url(await call("POST", "/api/learn/checkout", { plan: "monthly", track: "vibe-coding-engineer", ...extra }, s.jar)),
    access: () => q(`select count(*) from "TrackSubscription" where "studentId"='${s.id}' and status in ('active','trialing')`) !== "0", success: confirm(s.jar) }; },
  team: async () => { const s = await learner(); return { buyer: s.email, sub: true, s,
    open: async (extra = {}) => url(await call("POST", "/api/learn/team/checkout", { seats: 3, name: "Team " + s.id, ...extra }, s.jar)),
    access: () => q(`select count(*) from "Team" where "ownerStudentId"='${s.id}' and status='active'`) !== "0",
    success: (sid) => call("GET", "/api/learn/team/confirm?session_id=" + sid, undefined, s.jar) }; },
  toolkit: async () => { const s = await learner(); return { buyer: s.email, amount: 4900, sub: true, s,
    open: async (extra = {}) => url(await call("POST", "/api/toolkit/checkout", { plan: "toolkit", ...extra }, s.jar)),
    access: () => ["active", "trialing"].includes(q(`select status from "ToolkitSubscription" where "studentId"='${s.id}'`)), success: null }; },
  sponsor: async (plan = "lifetime") => { const k = uid("y"); const sponsor = `${k}@example.com`, child = `kid${k}@example.com`; return { buyer: sponsor, sub: plan === "monthly", child,
    open: async (extra = {}) => url(await call("POST", "/api/learn/youth/sponsor", { sponsorName: "Sam Sponsor", sponsorEmail: sponsor, relationship: "parent", childFirstName: "Kid", childAge: 15, childEmail: child, childLocale: "en", lane: "ai-empowered-youth-explorer", plan, parentAttested: true, ...extra })),
    access: () => q(`select count(*) from "Student" s where s.email='${child}' and (exists(select 1 from "TrackPurchase" p where p."studentId"=s.id) or exists(select 1 from "TrackSubscription" p where p."studentId"=s.id and p.status in ('active','trialing')))`) !== "0",
    state: () => q(`select status from "YouthSponsorship" where "sponsorEmail"='${sponsor}' order by "createdAt" desc limit 1`),
    success: (sid) => call("GET", "/api/learn/youth/sponsor/confirm?session_id=" + sid) }; },
  donation: async (frequency = "once") => { const k = uid("d"); const em = `${k}@example.com`; return { buyer: em, amount: 2500, sub: frequency === "monthly", repeatable: true,
    open: async (extra = {}) => url(await call("POST", "/api/scholarship/donate", { amountCents: 2500, frequency, name: "Dee Donor", email: em, ...extra })),
    access: () => q(`select count(*) from "ScholarshipDonation" where email='${em}' and "refundedAt" is null`) !== "0",
    success: (sid) => call("GET", "/tilo-vision-scholarship/thank-you?session_id=" + sid) }; },
  shop: async () => { const k = uid("o"); const em = `${k}@example.com`; const pid = q(`select id from "Product" where published and price>0 and stock is null order by id limit 1`); let order = null; return { buyer: em, amount: 7900, perCart: true,
    open: async (extra = {}) => { const r = await call("POST", "/api/shop/checkout", { items: [{ id: pid, quantity: 1, price: 1 }], email: em, ...extra }); const sid = url(r, "checkoutUrl"); order = q(`select id from "Order" order by "createdAt" desc limit 1`); return sid; },
    access: () => q(`select count(*) from "Order" where email='${em}' and status in ('paid','fulfilled')`) !== "0",
    success: () => call("GET", "/store/success?order=" + q(`select "orderNumber" from "Order" where id='${order}'`)) }; },
  event: async () => { const k = uid("e"); const em = `${k}@example.com`; return { buyer: em, amount: 5000,
    open: async (extra = {}) => url(await call("POST", "/api/events/register", { firstName: "Eve", lastName: "Ent", email: em, paymentMethod: "card", event: "Money Workshop", eventSlug: "money-workshop", numSeats: 1, ...extra }), "checkoutUrl"),
    access: () => q(`select count(*) from "EventRegistration" where email='${em}' and status in ('paid','confirmed')`) !== "0",
    success: () => call("GET", `/events/money-workshop/confirmed?conf=${q(`select "confirmationNumber" from "EventRegistration" where email='${em}' order by "createdAt" desc limit 1`)}`) }; },
  blueprint: async () => { const k = uid("b"); const em = `${k}@example.com`; return { buyer: em, amount: 29900,
    open: async (extra = {}) => url(await call("POST", "/api/blueprint/start", { name: "Zed", email: em, company: "Co " + k, industry: "Retail", teamSize: "2-5", tools: "Sheets, Gmail", goals: "Save time on invoices", budget: "not-sure", processes: [{ name: "Invoicing", steps: "We copy orders into a sheet then email invoices by hand.", timesPer: 5, per: "week", minutesEach: 30, people: 1 }], ...extra })),
    access: () => q(`select count(*) from "Blueprint" where email='${em}' and status not in ('draft','refunded')`) !== "0",
    rows: () => q(`select status||':'||count(*) from "Blueprint" where email='${em}' group by status order by 1`), success: null }; },
  monitor: async () => { const k = uid("n"); const em = `${k}@example.com`; return { buyer: em, amount: 9900, sub: true,
    open: async (extra = {}) => url(await call("POST", "/api/monitor/checkout", { email: em, name: "Zed", siteUrl: "https://cafe.example", competitors: [], ...extra })),
    access: () => q(`select count(*) from "MonitorSubscription" where email='${em}' and status='active'`) !== "0", success: null }; },
  calculator: async () => { const k = uid("c"); const em = `${k}@example.com`; return { buyer: em, amount: 1900,
    open: async (extra = {}) => url(await call("POST", "/api/tools/calculator/checkout", { email: em, ...extra })),
    access: () => q(`select count(*) from "CalculatorPass" where email='${em}' and status='paid'`) !== "0",
    success: (sid) => call("POST", "/api/tools/calculator/plan", { sessionId: sid }) }; },
  scanner: async () => { const id = uid("sl"), token = randomBytes(18).toString("base64url"), em = `${id}@example.com`;
    q(`INSERT INTO "ScannerLead"(id,url,"overallScore","seoScore","perfScore","uxScore","aiScore",findings,"aiDescription",email,domain,token,locale) VALUES('${id}','https://shop${id}.example',50,50,50,50,50,'[]','d','${em}','shop${id}.example','${token}','en')`);
    return { buyer: em, amount: 2900,
      open: async (extra = {}) => url(await call("POST", `/api/scanner/report/${token}/checkout`, { ...extra })),
      access: () => q(`select count(*) from "ScannerLead" where id='${id}' and "unlockedAt" is not null`) !== "0",
      success: (sid) => call("GET", `/tools/scanner/report/${token}?paid=1&session_id=${sid}`) }; },
  agent: async (buy = "report") => { const id = "ar" + randomBytes(12).toString("hex"), token = randomBytes(18).toString("base64url"), em = `${id}@example.com`;
    const result = { host: "h.example", url: "https://h.example", score: 40, verdict: "partial", scannedAt: new Date().toISOString(), platform: null, shop: false, checks: [], agents: [], testedPaths: [], cdn: null, product: null };
    q(`INSERT INTO "AgentReadyScan"(id,token,url,host,result,score,verdict,tier) VALUES('${id}','${token}','https://h${id}.example','h${id}.example','${esc(JSON.stringify(result))}',40,'partial','free')`);
    return { buyer: em, id,
      open: async (extra = {}) => url(await call("POST", `/api/tools/agent-ready/${token}/checkout`, { buy, email: em, ...extra })),
      access: () => q(`select tier from "AgentReadyScan" where id='${id}'`) !== "free", tier: () => q(`select tier from "AgentReadyScan" where id='${id}'`),
      success: (sid) => call("GET", `/tools/ai-agent-ready/r/${token}?paid=1&session_id=${sid}`) }; },
  answers: async () => { const id = uid("ac"), token = tok43(), em = `${id}@example.com`;
    q(`INSERT INTO "AnswerCheck"(id,"tokenHash",kind,status,business,location,category,questions) VALUES('${id}','${sha(token)}','free','done','Cafe ${id}','Testville','cafe','["best cafe in Testville?"]')`);
    return { buyer: em,
      open: async (extra = {}) => url(await call("POST", `/api/tools/ai-answers/${token}/checkout`, { email: em, questions: ["Where is the best cafe in Testville?"], ...extra })),
      access: () => q(`select count(*) from "AnswerCheck" where "parentId"='${id}' and status not in ('draft','refunded')`) !== "0",
      rows: () => q(`select status||':'||count(*) from "AnswerCheck" where "parentId"='${id}' group by status order by 1`),
      success: async (sid) => { const s = (await (await fetch("http://127.0.0.1:__STRIPE__/__sessions")).json()).find((x) => x.id === sid); return call("GET", s.success_url.replace("http://localhost:__PORT__", "").replace("{CHECKOUT_SESSION_ID}", sid)); } }; },
  policy: async () => { const id = uid("ap"), token = tok43(), em = `${id}@example.com`;
    q(`INSERT INTO "AiPolicy"(id,"tokenHash",status,"orgName",email,answers,preview) VALUES('${id}','${sha(token)}','preview','Org ${id}','${em}','{}','{}')`);
    return { buyer: em, amount: 7900,
      open: async (extra = {}) => url(await call("POST", `/api/tools/ai-policy/${token}/checkout`, { ...extra })),
      access: () => !["preview", "refunded"].includes(q(`select status from "AiPolicy" where id='${id}'`)), success: null }; },
  receptionist: async () => { const id = uid("rb"), token = tok43(), em = `${id}@example.com`;
    q(`INSERT INTO "ReceptionistBot"(id,"publicId","manageHash",status,plan,website,domain,"businessName",knowledge,"ownerEmail") VALUES('${id}','${randomBytes(16).toString("base64url")}','${sha(token)}','ready','demo','https://cafe.example','cafe.example','Cafe','{"summary":"x"}','${em}')`);
    return { buyer: em, amount: 3900, sub: true,
      open: async (extra = {}) => url(await call("POST", `/api/receptionist/m/${token}/checkout`, { ...extra })),
      access: () => q(`select plan||':'||coalesce("subscriptionStatus",'') from "ReceptionistBot" where id='${id}'`) === "live:active",
      success: (sid) => call("POST", `/api/receptionist/m/${token}/confirm`, { session: sid }) }; },
};
