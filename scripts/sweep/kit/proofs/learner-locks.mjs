// Round 3: learners, children, quizzes, offline completions. Rerunnable.
//   node kit/r3.mjs
import { B, q, login, call as call0, st, sidOf, sess, payAndHook, t, done, mkStudent, wait, nMail, since, to } from "./h.mjs";

const call = async (...a) => { const r = await call0(...a); return { status: r.s, body: r.j }; };
const Y = new Date().getUTCFullYear();
const PW = "Learn-pass-123";
const LANE = "ai-empowered-youth-explorer";
const clear = () => q(`DELETE FROM "RateLimit"`);
const jar = (e) => login(e, PW, "student");
const sub = (id) => q(`INSERT INTO "LearnSubscription"(id,"studentId",status,plan,"currentPeriodEnd","updatedAt") VALUES ('ls${id}','${id}','active','monthly',now()+interval '20 days',now()) ON CONFLICT DO NOTHING`);
const wipe = (id) => {
  for (const tb of ["QuizAttempt", "QuizSession", "PointsLedger", "LessonProgress", "TrackPurchase", "LearnSubscription", "MicroCheckAttempt"]) q(`DELETE FROM "${tb}" WHERE "studentId"='${id}'`);
  q(`DELETE FROM "OpenCheckout" WHERE "key" LIKE '%${id}%'`);
};

clear();
const preview = q(`SELECT l.id FROM "Lesson" l JOIN "LearnModule" m ON m.id=l."moduleId" JOIN "LearnTrack" t ON t.id=m."trackId" WHERE l."isPreview" AND t.status='live' AND t.slug NOT LIKE 'ai-empowered-youth-%' LIMIT 1`);
const adultTrack = q(`SELECT slug FROM "LearnTrack" WHERE status='live' AND slug NOT LIKE 'ai-empowered-youth-%' AND "priceCents" > 0 LIMIT 1`);

// ── A. A child waiting for the parent's OK ─────────────────────────────────
// r3kid: 10 years old, parent email given, not confirmed. No plan yet.
for (const id of ["r3kid", "r3kid2", "r3teen", "r3adult", "r3quiz", "r3quiz2"]) { await mkStudent(id, `${id}@example.com`); wipe(id); }
q(`UPDATE "Student" SET "birthYear"=${Y - 11}, "parentEmail"='r3parent@example.com', "parentConsent"='pending', "parentToken"='r3tok-'||id, "lastLoginAt"=now() WHERE id IN ('r3kid','r3kid2')`);
q(`UPDATE "Student" SET "birthYear"=${Y - 16}, "parentEmail"='r3parent@example.com', "parentConsent"='none', "lastLoginAt"=now() WHERE id='r3teen'`);
q(`UPDATE "Student" SET "birthYear"=NULL, "parentEmail"=NULL, "parentConsent"='none', "lastLoginAt"=now() WHERE id IN ('r3adult','r3quiz','r3quiz2')`);

{
  const kid = await jar("r3kid@example.com");
  // A1: the locked child is sold the monthly plan and a track, then opens nothing.
  let r = await call("POST", "/api/learn/checkout", { plan: "monthly" }, kid);
  t("A1 child waiting for a parent is not sold the monthly plan", r.status === 409 && r.body?.code === "youth_profile" && r.body?.setup === "/learn/youth", `${r.status} ${JSON.stringify(r.body).slice(0, 120)}`);
  if (r.body?.url) {
    await payAndHook(sidOf(r.body.url));
    const p = await call("POST", "/api/learn/lesson-read", { lessonId: preview }, kid);
    console.log("   (old build) paid plan, then lesson-read answers", p.status);
  }
  clear();
  r = await call("POST", "/api/learn/checkout", { trackSlug: adultTrack }, kid);
  t("A2 ...nor a track", r.status === 409 && r.body?.code === "youth_profile" && r.body?.setup === "/learn/youth", `${r.status} ${JSON.stringify(r.body).slice(0, 120)}`);
  clear();
  r = await call("POST", "/api/learn/checkout", { plan: "monthly", track: adultTrack }, kid);
  t("A3 ...nor any monthly choice made from a track", r.status === 409 && r.body?.code === "youth_profile" && r.body?.setup === "/learn/youth", `${r.status} ${JSON.stringify(r.body).slice(0, 120)}`);

  // Legitimate: the youth lane itself is still sold while waiting (held, opened by the parent's OK)...
  clear();
  r = await call("POST", "/api/learn/checkout", { trackSlug: LANE }, kid);
  t("legit: the waiting child can still buy the youth lane", r.status === 200 && !!r.body?.url, `${r.status} ${JSON.stringify(r.body).slice(0, 100)}`);
  // ...but not once the parent turned access off.
  q(`UPDATE "Student" SET "parentConsent"='revoked' WHERE id='r3kid'`);
  clear();
  r = await call("POST", "/api/learn/checkout", { trackSlug: LANE }, kid);
  t("A4 a child the parent turned off is sold nothing", r.status === 409, `${r.status} ${JSON.stringify(r.body).slice(0, 100)}`);
  q(`UPDATE "Student" SET "parentConsent"='pending' WHERE id='r3kid'`);

  // Held: with a plan, the locked child opens nothing (previews included).
  sub("r3kid2");
  const k2 = await jar("r3kid2@example.com");
  const a = await call("POST", "/api/learn/explain", { lessonId: preview, index: 0, hash: "abc" }, k2);
  const b = await call("POST", "/api/learn/lesson-read", { lessonId: preview }, k2);
  const c = await call("POST", "/api/learn/video/progress", { lessonId: preview, position: 5, duration: 60, coverage: "1" }, k2);
  const d = await fetch(B + "/learn/lesson/" + preview, { redirect: "manual", headers: { cookie: Object.entries(k2).map(([k, v]) => k + "=" + v).join("; ") } });
  t("held: locked child with a plan opens no preview (explain, read, video, page)", [a.status, b.status, c.status].every((s) => s === 402 || s === 403) && d.status >= 300 && d.status < 400, `${a.status} ${b.status} ${c.status} ${d.status}`);

  // Legitimate: the parent confirms, the plan opens; a teen (13+) is never locked.
  q(`UPDATE "Student" SET "parentConsent"='granted' WHERE id='r3kid2'`);
  const ok = await call("POST", "/api/learn/lesson-read", { lessonId: preview }, k2);
  t("legit: after the parent's OK the same child reads the lesson", ok.status === 200, ok.status);
  clear();
  const teen = await jar("r3teen@example.com");
  r = await call("POST", "/api/learn/checkout", { plan: "monthly" }, teen);
  t("legit: a 15 year old can still buy the plan", r.status === 200 && !!r.body?.url, `${r.status} ${JSON.stringify(r.body).slice(0, 100)}`);
  clear();
  const adult = await jar("r3adult@example.com");
  r = await call("POST", "/api/learn/checkout", { trackSlug: adultTrack }, adult);
  t("legit: an adult can still buy a track", r.status === 200 && !!r.body?.url, `${r.status} ${JSON.stringify(r.body).slice(0, 100)}`);
}

// ── B. Quiz sessions ───────────────────────────────────────────────────────
{
  clear();
  const quiz = q(`SELECT q.id||'|'||q."moduleId" FROM "Quiz" q JOIN "LearnModule" m ON m.id=q."moduleId" JOIN "LearnTrack" t ON t.id=m."trackId" WHERE t.status='live' AND t.slug NOT LIKE 'ai-empowered-youth-%' LIMIT 1`).split("|");
  const [quizId, moduleId] = quiz;
  for (const id of ["r3quiz", "r3quiz2"]) {
    sub(id);
    q(`INSERT INTO "LessonProgress"("studentId","lessonId") SELECT '${id}', id FROM "Lesson" WHERE "moduleId"='${moduleId}' ON CONFLICT DO NOTHING`);
  }
  const serve = async (j) => (await call("GET", `/api/learn/quiz/serve?mode=quiz&id=${quizId}`, undefined, j)).body;
  const check = (j, s, questionId, choice) => call("POST", "/api/learn/quiz/check", { mode: "quiz", id: quizId, session: s, questionId, choice }, j);
  const submit = (j, s) => call("POST", "/api/learn/quiz/submit", { mode: "quiz", id: quizId, session: s, answers: {} }, j);
  // Learn the key the way a learner could (check shows the right option), then forget those sessions.
  const learn = async (j, sid) => {
    const key = {};
    for (let i = 0; i < 12; i++) {
      const s = await serve(j);
      for (const qu of s.questions ?? []) if (!(qu.id in key)) key[qu.id] = (await check(j, s.session, qu.id, 0)).body.correctIndex;
      q(`DELETE FROM "RateLimit" WHERE "key" LIKE 'quiz-%'`);
    }
    q(`DELETE FROM "QuizSession" WHERE "studentId"='${sid}'`);
    return key;
  };
  const perfect = async (j, key) => {
    const s = await serve(j);
    for (const qu of s.questions) await check(j, s.session, qu.id, key[qu.id]);
    return s.session;
  };

  const j1 = await jar("r3quiz@example.com");
  const key = await learn(j1, "r3quiz");
  // B1: the same session sent ten times at once is one attempt.
  const s1 = await perfect(j1, key);
  const rs = await Promise.all(Array.from({ length: 10 }, () => submit(j1, s1)));
  const okN = rs.filter((r) => r.status === 200).length;
  t("held: one session sent 10 times at once records 1 attempt", okN === 1 && q(`SELECT count(*) FROM "QuizAttempt" WHERE "studentId"='r3quiz'`) === "1", `${okN} ok, statuses ${rs.map((r) => r.status)}`);
  t("held: first clean pass is a perfect first try", q(`SELECT count(*) FROM "PointsLedger" WHERE "studentId"='r3quiz' AND source='quiz_perfect'`) === "1", q(`SELECT source||':'||points FROM "PointsLedger" WHERE "studentId"='r3quiz'`));

  // B2: two sessions scored at the same moment earn the first-pass points once.
  const j2 = await jar("r3quiz2@example.com");
  const key2 = await learn(j2, "r3quiz2");
  const [a, b] = [await perfect(j2, key2), await perfect(j2, key2)];
  await Promise.all([submit(j2, a), submit(j2, b)]);
  t("held: two sessions at once earn first-pass points once", q(`SELECT count(*) FROM "PointsLedger" WHERE "studentId"='r3quiz2' AND source IN ('quiz_perfect','quiz_pass')`) === "1", q(`SELECT source||':'||points FROM "PointsLedger" WHERE "studentId"='r3quiz2'`));
}

// ── C. Offline completions made by someone else on the device ─────────────
{
  clear();
  sub("r3adult");
  const j = await jar("r3adult@example.com");
  const other = await call("POST", "/api/learn/lesson-read", { lessonId: preview, owner: "someone-else" }, j);
  const mine = await call("POST", "/api/learn/lesson-read", { lessonId: preview, owner: "r3adult" }, j);
  const none = await call("POST", "/api/learn/lesson-read", { lessonId: preview }, j);
  t("held: a completion queued by another learner is refused, one's own is taken", other.status === 403 && mine.status === 200 && none.status === 200, `${other.status} ${mine.status} ${none.status}`);
}

// ── D. Forgot password ────────────────────────────────────────────────────
{
  clear();
  q(`UPDATE "Student" SET "lastLoginAt"=NULL WHERE id='r3kid'`);
  q(`UPDATE "Student" SET "lastLoginAt"=NULL WHERE id='r3teen'`);
  const n = nMail();
  await call("POST", "/api/learn/auth/forgot", { email: "r3kid@example.com" });
  await call("POST", "/api/learn/auth/forgot", { email: "r3teen@example.com" });
  await wait(1500);
  const got = since(n);
  t("held: no reset mail to an unconfirmed under-13 who never signed in; a teen gets one", to(got, "r3kid@example.com").length === 0 && to(got, "r3teen@example.com").length === 1, `${to(got, "r3kid@example.com").length} ${to(got, "r3teen@example.com").length}`);
  q(`UPDATE "Student" SET "lastLoginAt"=now() WHERE id IN ('r3kid','r3teen')`);
}
clear();
done();
