// A cohort's seats under requests sent at the same moment, and the same
// count for the legitimate one-by-one case. Rerunnable.
import { q, call, mk, TRK } from "./fx-teams.mjs";
import { login } from "./lib.mjs";

let ok = 0, bad = 0;
const t = (n, c, x = "") => { c ? ok++ : bad++; console.log(c ? "PASS" : "FAIL", n, c ? "" : String(typeof x === "string" ? x : JSON.stringify(x)).slice(0, 300)); };
const people = Array.from({ length: 10 }, (_, i) => `hco${i}`);
q(`DELETE FROM "RateLimit"`);
for (const p of people) { mk(p); q(`INSERT INTO "LearnSubscription"(id,"studentId",status,plan,"updatedAt") VALUES('s${p}','${p}','comped','monthly',now()) ON CONFLICT DO NOTHING`); }
const cohort = (id, capacity) => {
  q(`DELETE FROM "CohortMember" WHERE "cohortId"='${id}'; DELETE FROM "Cohort" WHERE id='${id}';
     INSERT INTO "Cohort"(id,"trackId",name,"startDate","endDate","sessionWeekday","sessionTime",timezone,capacity)
     VALUES('${id}','${TRK}','Proof cohort',now()+interval '7 days',now()+interval '60 days',3,'15:00','UTC',${capacity})`);
};
const members = (id) => +q(`select count(*) from "CohortMember" where "cohortId"='${id}'`);
const jars = []; for (const p of people) jars.push(await login(`${p}@example.com`, "Learn-pass-123", "student"));
const join = (id, jar) => call("POST", `/api/learn/community/cohorts/${id}`, { action: "join" }, jar);

// 1. Ten learners at the same moment for two seats, five rounds.
let worst = 0, joinedSaid = 0;
for (let round = 0; round < 5; round++) {
  cohort("coproof", 2);
  const rs = await Promise.all(jars.map((j) => join("coproof", j)));
  worst = Math.max(worst, members("coproof")); joinedSaid = Math.max(joinedSaid, rs.filter((r) => r.s === 200).length);
}
t("1 ten learners at once for 2 seats: never more than 2 seated", worst === 2 && joinedSaid === 2, { seated: worst, toldJoined: joinedSaid });

// 2. One by one: the seats fill, the next is told it is full, a freed seat can be taken.
cohort("coproof", 2);
const a = await join("coproof", jars[0]), b = await join("coproof", jars[1]), c = await join("coproof", jars[2]);
t("2 one by one: two join, the third is told the cohort is full", a.s === 200 && b.s === 200 && c.s === 409 && members("coproof") === 2, [a.s, b.s, c.s]);
await call("POST", "/api/learn/community/cohorts/coproof", { action: "leave" }, jars[0]);
const d = await join("coproof", jars[2]);
t("2 a seat given up can be taken by the next learner", d.s === 200 && members("coproof") === 2, d.s);
const e = await join("coproof", jars[2]);
t("2 joining twice keeps one seat", members("coproof") === 2, e.s);

q(`DELETE FROM "CohortMember" WHERE "cohortId"='coproof'; DELETE FROM "Cohort" WHERE id='coproof'`);
console.log(ok, "passed", bad, "failed");
process.exit(0);
