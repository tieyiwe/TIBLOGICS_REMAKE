// Round three proofs. Rerunnable: node kit/r3.mjs
import { t, totals, call, wait, q, randomUUID } from "./fx-links.mjs";
import { login, cookie } from "./lib.mjs";

const sid = (email) => q(`select id from "Student" where email='${email}'`);
function plan(email, plan, used) {
  const id = sid(email);
  q(`DELETE FROM "ToolkitRun" WHERE "studentId"='${id}'; DELETE FROM "ToolkitSubscription" WHERE "studentId"='${id}';
     INSERT INTO "ToolkitSubscription"(id,"updatedAt","studentId",plan,status) VALUES('${randomUUID()}',now(),'${id}','${plan}','comped');
     INSERT INTO "ToolkitRun"(id,"studentId",kind,title,input,output) SELECT gen_random_uuid()::text,'${id}','deep-check','seed','','' FROM generate_series(1,${used});
     DELETE FROM "RateLimit" WHERE key LIKE 'toolkit-%'`);
  return id;
}
const metered = (id) => +q(`select count(*) from "ToolkitRun" where "studentId"='${id}' and kind in ('generate','deep-check')`);

// 1. Monthly allowance: parallel deep checks at 298/300 must not go past 300.
{
  const id = plan("ana@example.com", "guard", 298);
  const jar = await login("ana@example.com", "Learn-pass-123", "student");
  const h = { cookie: cookie(jar) };
  const rs = await Promise.all(Array.from({ length: 12 }, (_, i) => call("POST", "/api/toolkit/check", { text: `Our plan is fine. SLOWREPLY1500 ${i}`, vertical: "general", deep: true }, h)));
  const ok = rs.filter((r) => r.s === 200).length;
  t("1a deep checks: 12 at once with 2 runs left, only 2 reach the model", ok === 2 && metered(id) === 300, { ok, statuses: rs.map((r) => r.s).join(","), metered: metered(id) });
  const r = await call("POST", "/api/toolkit/check", { text: "Our plan is fine.", vertical: "general", deep: false }, h);
  t("1b the free rule check still works at the cap", r.s === 200, r.s);
}
// 2. Generation: runs started 3 s apart while earlier ones are still writing.
{
  const id = plan("ben@example.com", "toolkit", 299);
  const jar = await login("ben@example.com", "Learn-pass-123", "student");
  const h = { cookie: cookie(jar) };
  const lib = await call("GET", "/api/toolkit/search?q=email", undefined, h);
  const promptId = JSON.stringify(lib.j).match(/"id":"([^"]+)"/)?.[1];
  const fire = () => call("POST", "/api/toolkit/generate", { promptId, fields: {}, extra: "SLOWREPLY8000" }, h);
  const ps = [fire()]; await wait(3200); ps.push(fire()); await wait(3200); ps.push(fire());
  const rs = await Promise.all(ps);
  const ok = rs.filter((r) => r.s === 200).length;
  t("2a generation: 3 overlapping runs with 1 left, only 1 is written", ok === 1 && metered(id) === 300, { promptId, statuses: rs.map((r) => r.s).join(","), metered: metered(id) });
  // A run that fails gives its place back.
  plan("ben@example.com", "toolkit", 299);
  const bad = await call("POST", "/api/toolkit/generate", { promptId: "no-such-prompt" }, h);
  const failed = await call("POST", "/api/toolkit/generate", { promptId, fields: {}, extra: "TOOLKITFAIL" }, h);
  const mid = metered(id);
  const good = await call("POST", "/api/toolkit/generate", { promptId, fields: {}, extra: "" }, h);
  const row = q(`select length(output)>0, "inputTokens">0 from "ToolkitRun" where id='${good.j.id}'`);
  t("2b a refused or failed run is not counted; the last run still works and is saved", bad.s === 400 && failed.s === 502 && mid === 299 && good.s === 200 && good.j.runsLeft === 0 && metered(id) === 300 && row === "t|t", { bad: bad.s, failed: failed.s, mid, good: good.s, left: good.j.runsLeft, metered: metered(id), row });
  const over = await call("POST", "/api/toolkit/generate", { promptId, fields: {}, extra: "" }, h);
  t("2c at the cap the next run is refused", over.s === 429, over.s);
}
totals();
