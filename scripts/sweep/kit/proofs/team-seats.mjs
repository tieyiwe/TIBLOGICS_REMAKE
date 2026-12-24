// A team's seats when the owner lowers the count while invitations go out at
// the same moment, and the one-by-one cases. Rerunnable.
import { q, call, mk, L } from "./fx-teams.mjs";
import { st } from "./h.mjs";

let ok = 0, bad = 0;
const t = (n, c, x = "") => { c ? ok++ : bad++; console.log(c ? "PASS" : "FAIL", n, c ? "" : String(typeof x === "string" ? x : JSON.stringify(x)).slice(0, 300)); };
const T = "tSeat", SUB = "sub_tSeat";
mk("hso");
const used = () => +q(`select count(*) from "TeamMember" where "teamId"='${T}' and (status='active' or (status='invited' and "inviteExpiresAt">now()))`);
const seats = () => +q(`select seats from "Team" where id='${T}'`);
const billed = async () => (await st("/__state")).subs?.[SUB]?.items?.data?.[0]?.quantity;
async function team(n) {
  q(`DELETE FROM "RateLimit"; DELETE FROM "TeamInvitePlan" WHERE "teamId"='${T}'; DELETE FROM "TeamMember" WHERE "teamId"='${T}'; DELETE FROM "Team" WHERE id='${T}';
     INSERT INTO "Team"(id,name,"ownerStudentId",seats,status,"stripeSubscriptionId","updatedAt") VALUES('${T}','Seat proof','hso',${n},'active','${SUB}',now());
     INSERT INTO "TeamMember"(id,"teamId","studentId",email,role,status,"joinedAt") VALUES('mSeat_o','${T}','hso','hso@example.com','owner','active',now())`);
  await st("/__put", { object: "subscription", id: SUB, status: "active", customer: "cus_tSeat", metadata: { product: "learn-team", teamId: T }, cancel_at_period_end: false,
    current_period_end: Math.floor(Date.now() / 1000) + 20 * 86400, items: { data: [{ id: "si_tSeat", quantity: n, price: { id: "price_tSeat", unit_amount: 1900, currency: "usd", recurring: { interval: "month" } } }] } });
}
const owner = await L("hso");
const invite = (emails) => call("POST", "/api/learn/team/invites", { emails }, owner);
const setSeats = (n) => call("POST", "/api/learn/team/seats", { seats: n }, owner);
const min = 5;

// 1. Ten seats, one in use. The owner drops to the minimum while inviting 8
//    people in 8 requests, ten rounds: never more seats in use than the team has.
let worst = 0, shape = "";
for (let round = 0; round < 10; round++) {
  await team(10);
  await Promise.all([setSeats(min), ...Array.from({ length: 8 }, (_, i) => invite([`seat${round}x${i}@example.com`]))]);
  const over = used() - seats();
  if (over > worst) { worst = over; shape = `${used()} in use on ${seats()} seats, Stripe bills ${await billed()}`; }
}
t("1 lowering the seats while inviting: never more in use than the team has", worst <= 0, shape);

// 2. One by one: lowering below the seats in use is refused, a legitimate lowering and raising work.
await team(10);
await invite(["seata@example.com", "seatb@example.com", "seatc@example.com", "seatd@example.com", "seate@example.com"]);
const low = await setSeats(5);
t("2 one by one: fewer seats than are in use is refused, nothing changes", used() === 6 && low.s === 409 && seats() === 10 && (await billed()) === 10, [low.s, seats(), await billed()]);
const fit = await setSeats(7);
t("2 lowering to a count that fits is saved and billed", fit.s === 200 && seats() === 7 && (await billed()) === 7, [fit.s, seats(), await billed()]);
const up = await setSeats(12);
t("2 raising still works", up.s === 200 && seats() === 12 && (await billed()) === 12, [up.s, seats(), await billed()]);
// 3. Stripe refuses the lowering: the earlier count is put back.
await st("/__fail", { path: "/v1/subscriptions/" + SUB, times: 1, status: 400, method: "POST" });
const fail = await setSeats(7);
t("3 when Stripe refuses, the seat count stays as billed", fail.s === 500 && seats() === 12 && (await billed()) === 12, [fail.s, seats(), await billed()]);
await st("/__fail", { clear: true });

q(`DELETE FROM "TeamInvitePlan" WHERE "teamId"='${T}'; DELETE FROM "TeamMember" WHERE "teamId"='${T}'; DELETE FROM "Team" WHERE id='${T}'`);
console.log(ok, "passed", bad, "failed");
