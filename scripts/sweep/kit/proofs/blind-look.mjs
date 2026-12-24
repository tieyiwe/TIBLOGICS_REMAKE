// Round 4 (blind look): the open news dry run, and lead details behind the
// content permission. Rerunnable.
import { B, q, login, call, t, done, wait } from "./h.mjs";

q(`DELETE FROM "RateLimit"`);

// ── A. The news agent's dry run is not the open status check ───────────────
const open = await call("GET", "/api/blog/auto-refresh?check=true");
t("A1 status check stays open", open.s === 200 && "needsRefresh" in (open.j ?? {}), open);
const dry = await call("GET", "/api/blog/auto-refresh?check=true&dryRun=true");
t("A2 a stranger cannot start a dry run (it reads every outside source)", dry.s === 401 || dry.s === 403, dry);
const dry2 = await call("GET", "/api/blog/auto-refresh?dryRun=true");
t("A3 nor without check", dry2.s === 401 || dry2.s === 403, dry2);
const cron = await fetch(B + "/api/blog/auto-refresh?check=true&dryRun=true", { headers: { authorization: "Bearer cron-test" } });
t("A4 the scheduled job still can", cron.status === 200 && (await cron.json()).dryRun === true, cron.status);

// ── B. A content seat (no Leads permission) does not see leads ─────────────
// Access is read from StaffAccess and cached for 3 s (lib/admin/team/state.ts).
const who = `(SELECT id FROM "Collaborator" WHERE email='editor@example.com')`;
const before = q(`SELECT grants::text FROM "StaffAccess" WHERE "collaboratorId"=${who}`);
const setPerms = async (list) => { q(`UPDATE "StaffAccess" SET grants='${typeof list === "string" ? list : JSON.stringify(list)}'::jsonb WHERE "collaboratorId"=${who}`); await wait(3500); };
q(`DELETE FROM "GrowthLead" WHERE id IN ('r4lead','r4new'); DELETE FROM "GrowthCampaign" WHERE id='r4camp'`);
q(`INSERT INTO "GrowthLead"(id,"companyName",email,stage,"repliedAt","updatedAt") VALUES ('r4lead','Secret Prospect Ltd','boss@secret-prospect.example','replied',now(),now()), ('r4new','Quiet Prospect Ltd','owner@quiet-prospect.example','new',NULL,now())`);
q(`INSERT INTO "GrowthCampaign"(id,slug,name,"goalType","goalTarget","goalLabel","startDate","endDate","leadFilter","updatedAt") VALUES ('r4camp','r4camp','R4','leads',5,'leads',now(),now()+interval '7 days','{"stages":["new"],"industries":[],"areas":[],"minScore":0,"hasEmail":false}',now())`);
try {
  await setPerms(["blog:manage", "growth_content:manage"]);
  const ed = await login("editor@example.com", "Team-pass-123");
  const own = await call("GET", "/api/admin/growth/leads", undefined, ed);
  t("B1 the lead workspace refuses the content seat", own.s === 403, own);
  const camp = await call("GET", "/api/admin/growth/campaigns", undefined, ed);
  t("B2 it still reads campaigns", camp.s === 200 && camp.j?.campaigns?.some((c) => c.id === "r4camp"), camp);
  const leads = await call("GET", "/api/admin/growth/campaigns/r4camp/leads", undefined, ed);
  t("B3 a campaign's matching leads are refused too", leads.s === 403 && !JSON.stringify(leads.j ?? leads.x ?? "").includes("quiet-prospect"), leads);
  const mission = await call("GET", "/api/admin/growth/mission", undefined, ed);
  t("B4 mission control (it names leads) is refused as well", mission.s === 403, mission);

  await setPerms(["blog:manage", "growth_content:manage", "growth:view"]);
  const both = await login("editor@example.com", "Team-pass-123");
  const l2 = await call("GET", "/api/admin/growth/campaigns/r4camp/leads", undefined, both);
  t("B5 with the Leads permission the list is there", l2.s === 200 && l2.j?.leads?.some((l) => l.id === "r4new"), l2);
  const m2 = await call("GET", "/api/admin/growth/mission", undefined, both);
  t("B6 and mission control names the reply", m2.s === 200 && JSON.stringify(m2.j).includes("Secret Prospect"), m2);
} finally {
  await setPerms(before);
  q(`DELETE FROM "GrowthLead" WHERE id IN ('r4lead','r4new'); DELETE FROM "GrowthCampaign" WHERE id='r4camp'`);
}
done();
