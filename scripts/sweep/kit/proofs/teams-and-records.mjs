// Teams, organizations and learning records. Rerunnable.
//   node kit/proof.mjs
import {q,call,teams,L,TRK,mk,login} from "./fx-teams.mjs"; import {OWNER} from "./lib.mjs"; import {readFileSync} from "node:fs";
const S="__SITE__";
let ok=0,bad=0; const t=(n,c,x="")=>{c?ok++:bad++;console.log(c?"PASS":"FAIL",n,c?"":String(typeof x==="string"?x:JSON.stringify(x)).slice(0,300))};
const dec=(m)=>m.replace(/=\r?\n/g,"").replace(/(?:=[0-9A-F]{2})+/g,h=>Buffer.from(h.replace(/=/g,""),"hex").toString()); const mails=()=>readFileSync(S+"/mocks/mail.jsonl","utf8").trim().split("\n").filter(Boolean).map(l=>dec(JSON.parse(l).m));
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
q('DELETE FROM "RateLimit"');
const own=await login(OWNER,"Admin-pass-123");

// ── A. Quizzes: a session is scored once; answers seen first are not a "first try" ──
const mod=q(`select id from "LearnModule" where "trackId"='${TRK}' order by "sortOrder" limit 1`);
const quiz=q(`select id from "Quiz" where "moduleId"='${mod}'`);
const bank=JSON.parse(q(`select json_agg(json_build_object('id',id,'options',options,'c',"correctIndex")) from "QuizQuestion" where "quizId"='${quiz}'`));
const right=(sq)=>{const b=bank.find(x=>x.id===sq.id);return sq.options.indexOf(b.options[b.c])};
const fresh=(sid)=>{for(const tb of ["QuizAttempt","PointsLedger","QuizSession","LessonProgress"]) q(`DELETE FROM "${tb}" WHERE "studentId"='${sid}'`); q(`INSERT INTO "LessonProgress"("studentId","lessonId") SELECT '${sid}',l.id FROM "Lesson" l WHERE l."moduleId"='${mod}' ON CONFLICT DO NOTHING`)};
const serve=(j)=>call("GET",`/api/learn/quiz/serve?mode=quiz&id=${quiz}`,undefined,j);
const check=(j,s,x,choice)=>call("POST","/api/learn/quiz/check",{mode:"quiz",id:quiz,session:s.j.session,questionId:x.id,choice},j);
const submit=(j,s)=>call("POST","/api/learn/quiz/submit",{mode:"quiz",id:quiz,session:s.j.session,answers:{}},j);
const led=(sid)=>q(`select coalesce(string_agg(source||'='||points,',' order by source),'') from "PointsLedger" where "studentId"='${sid}' and "refId"='${quiz}'`);
const ben=await L("ben"), ana=await L("ana");
{ // legitimate: a real first try at 100% still earns the perfect bonus, once
  fresh("lrna"); const s=await serve(ana); for(const x of s.j.questions) await check(ana,s,x,right(x));
  const rs=await Promise.all(Array.from({length:10},()=>submit(ana,s)));
  t("A1 one quiz session sent 10 times at once records one attempt",q(`select count(*) from "QuizAttempt" where "studentId"='lrna' and "quizId"='${quiz}'`)==="1"&&rs.filter(r=>r.s===200).length===1,rs.map(r=>r.s));
  t("A1 legit: genuine first try at 100% keeps the perfect bonus",led("lrna")==="quiz_perfect=75",led("lrna"));
  const again=await submit(ana,s); t("A1 a scored session cannot be sent again",again.s===409||again.s===400,again.s);
  const s2=await serve(ana); for(const x of s2.j.questions) await check(ana,s2,x,right(x)); const r2=await submit(ana,s2); t("A1 legit: a retake still works and earns nothing more",r2.s===200&&r2.j.pointsAwarded===0&&led("lrna")==="quiz_perfect=75",r2.x);
}
{ // attack: read the answers in sessions never submitted, then "first try" 100%
  fresh("lrnb"); const key={}; let full=null;
  for(let i=0;i<12&&!full;i++){ const s=await serve(ben); if(s.j.questions.every(x=>x.id in key)){full=s;break} for(const x of s.j.questions) if(!(x.id in key)){const r=await check(ben,s,x,0); key[x.id]=r.j.correctIndex} }
  for(const x of full.j.questions) await check(ben,full,x,key[x.id]); const r=await submit(ben,full);
  t("A2 answers harvested from abandoned sessions: no perfect-first-try bonus",r.s===200&&r.j.score===100&&led("lrnb")==="quiz_pass=50",r.s+" "+led("lrnb"));
}
{ // two sessions scored at the same moment: one first-pass award only
  fresh("lrnb"); const a=await serve(ben), b=await serve(ben);
  for(const x of a.j.questions) await check(ben,a,x,right(x)); let miss=1; for(const x of b.j.questions) await check(ben,b,x,miss-->0?(right(x)+1)%x.options.length:right(x));
  await Promise.all([submit(ben,a),submit(ben,b)]); const n=q(`select count(*) from "PointsLedger" where "studentId"='lrnb' and "refId"='${quiz}'`);
  t("A3 two sessions submitted together earn the first-pass points once",n==="1",led("lrnb"));
}
{ const s=await serve(ben); t("A4 served questions carry no answers",s.s===200&&!/correctIndex|explanation/.test(s.x)); const r=await check(ana,s,s.j.questions[0],0); t("A4 another learner cannot use the session",r.s===409,r.s); }
fresh("lrnb"); fresh("lrna"); q(`DELETE FROM "LessonProgress" WHERE "studentId" in ('lrna','lrnb')`);

// ── B. Public pages ──
q(`DELETE FROM "LearnerAccount" WHERE "studentId"='hpub'`); q(`DELETE FROM "Student" WHERE id in ('hpub','hpub2')`); mk("hpub"); mk("hpub2");
for(const s of ["hpub","hpub2"]) q(`INSERT INTO "LearnSubscription"(id,"studentId",status,plan,"updatedAt") VALUES('s${s}','${s}','comped','monthly',now()) ON CONFLICT DO NOTHING`);
q(`UPDATE "Student" SET name='Paula Publique',"leaderboardOptIn"=true,"birthYear"=1990 WHERE id='hpub'`);
const T2=q(`select id from "LearnTrack" where slug='ai-practitioner'`),T3=q(`select id from "LearnTrack" where slug='ai-governance'`);
q(`INSERT INTO "LearnCertificate"(id,"studentId","trackId","verificationId","recipientName","certificateName",reference,"nameConfirmedAt",revoked) VALUES
 ('c1','hpub','${TRK}','11111111-1111-4111-8111-111111111111','Paula Publique','Cert One','ARFA-AF-2026-AAAAAAA2',now(),false),
 ('c2','hpub','${T2}','22222222-2222-4222-8222-222222222222','Paula Publique','Cert Two','ARFA-AP-2026-BBBBBBB2',null,false),
 ('c3','hpub','${T3}','33333333-3333-4333-8333-333333333333','Paula Publique','Cert Three','ARFA-AG-2026-CCCCCCC2',now(),true)`);
q(`INSERT INTO "PointsLedger"(id,"studentId",source,"refId",points) VALUES('plhpub','hpub','lesson_complete','x',9999) ON CONFLICT DO NOTHING`);
const P=await L("hpub"), P2=await L("hpub2");
let r=await call("PUT","/api/learn/portfolio",{isPublic:true,includeWork:true,hidden:[]},P); const slug=r.j.settings?.slug;
r=await call("POST","/api/learn/game-forge/projects",{template:"platformer"},P); const pid=r.j.project?.id; r=await call("POST","/api/learn/game-forge/share",{projectId:pid},P); const tok=r.j.share?.token;
const get=(u,j)=>call("GET",u,undefined,j,{accept:"text/html"}); const st=async(u)=>(await fetch("http://localhost:__PORT__"+u)).status;
r=await get("/certificates/ARFA-AG-2026-CCCCCCC2"); t("B1 revoked certificate: no holder name anywhere on the page or its link preview",r.s===200&&!/Paula|Publique/.test(r.x)&&/revoked/i.test(r.x),(r.x.match(/<title>[^<]*/)||[])[0]);
r=await get("/certificates/ARFA-AF-2026-AAAAAAA2"); t("B1 legit: valid certificate still shows the name and preview",/<title>Cert One: Paula Publique/.test(r.x)&&await st("/certificates/ARFA-AF-2026-AAAAAAA2/image")===200);
r=await get("/certificates/ARFA-AP-2026-BBBBBBB2"); t("B2 certificate with unconfirmed name is not public (page, image, PDF)",!/Paula/.test(r.x)&&await st("/certificates/ARFA-AP-2026-BBBBBBB2/image")===404&&await st("/certificates/ARFA-AP-2026-BBBBBBB2/pdf")===404&&await st("/certificates/ARFA-AG-2026-CCCCCCC2/pdf")===404);
r=await call("POST","/api/learn/certificates/ARFA-AP-2026-BBBBBBB2/confirm",{name:"Evil Name",nameAgain:"Evil Name",agree:true},P2); const r2=await call("GET","/api/learn/certificates/ARFA-AP-2026-BBBBBBB2/preview?name=Evil%20Name",undefined,P2); t("B2 another learner cannot claim or preview the certificate",r.s===404&&r2.s===404&&q(`select "recipientName" from "LearnCertificate" where id='c2'`)==="Paula Publique");
const rs=[await call("GET",`/api/learn/game-forge/projects/${pid}`,undefined,P2),await call("POST","/api/learn/game-forge/share",{projectId:pid},P2),await call("DELETE","/api/learn/game-forge/share",{token:tok},P2),await call("GET",`/api/learn/game-forge/projects/${pid}/versions/1`,undefined,P2)]; t("B3 another learner cannot read, share or unshare the game",rs.every(x=>x.s===404),rs.map(x=>x.s));
const seen=async()=>({p:(await get(`/p/${slug}`)).s, name:/Paula/.test((await get(`/p/${slug}`)).x), play:await st(`/play/${tok}`), lb:/Paula P/.test((await get("/learn/leaderboard",P2)).x)});
let v=await seen(); t("B4 legit: active learner's portfolio, shared game and leaderboard row show",v.p===200&&v.name&&v.play===200&&v.lb,v);
await call("POST","/api/admin/learn/learners/hpub/actions",{action:"suspend",reason:"test"},own); v=await seen(); t("B4 suspended learner: portfolio, shared game and leaderboard row are off",v.p===404&&!v.name&&v.play===404&&!v.lb,v);
await call("POST","/api/admin/learn/learners/hpub/actions",{action:"unsuspend"},own); await call("POST","/api/admin/learn/learners/hpub/actions",{action:"block",reason:"test"},own); v=await seen(); t("B4 blocked learner: portfolio, shared game and leaderboard row are off",v.p===404&&!v.name&&v.play===404&&!v.lb,v);
await call("POST","/api/admin/learn/learners/hpub/actions",{action:"unblock"},own); v=await seen(); t("B4 legit: back on once the account is restored",v.p===200&&v.play===200&&v.lb,v);
await call("POST","/api/admin/learn/learners/hpub/actions",{action:"delete",confirmEmail:"hpub@example.com",reason:"r"},own); v=await seen(); r=await get("/certificates/ARFA-AF-2026-AAAAAAA2");
t("B5 deleted learner: portfolio and game gone, certificate verifiable without the name",v.p===404&&v.play===404&&!v.lb&&r.s===200&&!/Paula/.test(r.x)&&/Name removed/.test(r.x),v);

// ── C. Teams (held up; kept as regression checks) ──
q('DELETE FROM "RateLimit"'); teams(); for(const s of ["hpinv","hx1","hx2","hx3","hx4","hx5","hx6"]) mk(s);
q(`DELETE FROM "TeamMember" WHERE email like 'hx%' or email like 'hpinv%' or email like 'r%@race.example.com'`);
const J={}; for(const s of ["hoa","hma","hboth","hrem","hmtrack","hob","hmb","hout","hpinv","hx1","hx2","hx3","hx4","hx5","hx6"]) J[s]=await L(s);
const attack=(j)=>Promise.all([call("GET","/api/learn/team/members/mA_mtrack",undefined,j),call("POST","/api/learn/team/members/mA_mtrack",{action:"role",role:"manager"},j),call("POST","/api/learn/team/members/mA_mtrack",{action:"remove"},j),call("POST","/api/learn/team/members/mA_rem",{action:"resend"},j),call("POST","/api/learn/team/assignments",{studentIds:["hmtrack","hoa"],trackId:TRK},j),call("DELETE","/api/learn/team/assignments?id=asA1",undefined,j)]);
for(const who of ["hob","hmb","hrem","hout","hmtrack","hboth"]){ const a=await attack(J[who]); t(`C1 ${who} cannot read or change team A's member, invitation or assignment`,a.every(x=>[403,404].includes(x.s)),a.map(x=>x.s)); q('DELETE FROM "RateLimit"'); }
r=await call("POST","/api/learn/team/nudge",{studentIds:["hmtrack"]},J.hob); t("C1 other team's manager cannot nudge team A's member",r.j.sent===0,r.x);
r=await call("GET","/api/learn/team/export",undefined,J.hob); t("C1 other manager's export holds only their team",r.s===200&&!/hmtrack|hoa@|hma@/.test(r.x));
t("C1 team A untouched",q(`select string_agg(id||role||status,',' order by id) from "TeamMember" where "teamId"='tA'`)==="mA_bothmemberactive,mA_mamanageractive,mA_mtrackmemberactive,mA_oaowneractive,mA_remmemberremoved"&&q(`select count(*) from "TeamAssignment" where id='asA1'`)==="1");
const OTHER=q(`select id from "LearnTrack" where slug='ai-practitioner'`); const qz=(trk)=>q(`select z.id from "Quiz" z join "LearnModule" m on m.id=z."moduleId" where m."trackId"='${trk}' order by m."sortOrder" limit 1`);
const probe=async(w)=>{const a=await call("GET","/api/learn/studio/progress",undefined,J[w]);const b=await call("GET",`/api/learn/quiz/serve?mode=quiz&id=${qz(TRK)}`,undefined,J[w]);const c=await call("GET",`/api/learn/quiz/serve?mode=quiz&id=${qz(OTHER)}`,undefined,J[w]);return `${a.s}/${b.s}${b.j.locked??""}/${c.s}${c.j.locked??""}`};
let n=mails().length; await call("POST","/api/learn/team/invites",{emails:["hpinv@example.com"]},J.hoa); await wait(1200); let tk=(mails().slice(n).join("\n").match(/join-team\/([A-Za-z0-9_-]{20,64})/)||[])[1];
r=await call("POST","/api/learn/team/accept",{token:tk},J.hout); t("C2 invitation refused for another address",r.s===403,r.s);
const acc=await Promise.all(Array.from({length:6},()=>call("POST","/api/learn/team/accept",{token:tk},J.hpinv))); t("C2 invitation accepted 6 times at once: one seat",acc.filter(x=>x.s===200).length===1&&q(`select count(*) from "TeamMember" where email='hpinv@example.com' and status='active'`)==="1",acc.map(x=>x.s));
n=mails().length; await call("POST","/api/learn/team/invites",{emails:["hx1@example.com"]},J.hoa); await wait(1200); tk=(mails().slice(n).join("\n").match(/join-team\/([A-Za-z0-9_-]{20,64})/)||[])[1];
await call("POST",`/api/learn/team/members/${q(`select id from "TeamMember" where email='hx1@example.com'`)}`,{action:"remove"},J.hma); r=await call("POST","/api/learn/team/accept",{token:tk},J.hx1); t("C2 withdrawn invitation no longer works",r.s===404&&(await probe("hx1")).startsWith("402"),r.s);
q('DELETE FROM "RateLimit"'); const rr=await Promise.all(Array.from({length:10},(_,i)=>call("POST","/api/learn/team/invites",{emails:[`r${i}@race.example.com`]},i%2?J.hoa:J.hma))); t("C3 10 invitations at once for 1 free seat: 1 sent",rr.filter(x=>x.j.results?.[0]?.ok).length===1,rr.map(x=>x.s)); q(`DELETE FROM "TeamMember" WHERE email like 'r%@race.example.com'`);
q(`UPDATE "Team" SET settings=jsonb_set(coalesce(settings,'{}'),'{joinLink}','{"token":"LINKTOKENLINKTOKENLINKTOKEN12","domain":"example.com","trackIds":[],"dueAt":null,"createdById":"hoa","createdAt":"2026-01-01T00:00:00Z"}') WHERE id='tA'`);
const lr=await Promise.all(["hx1","hx2","hx3","hx4","hx5","hx6"].map(w=>call("POST","/api/learn/team/link/join",{token:"LINKTOKENLINKTOKENLINKTOKEN12"},J[w]))); t("C3 6 people use the join link at once for 1 free seat: 1 joins",lr.filter(x=>x.s===200).length===1&&Number(q(`select count(*) from "TeamMember" where "teamId"='tA' and status='active'`))<=6,lr.map(x=>x.s));
r=await call("POST","/api/learn/team/link/join",{token:"LINKTOKENLINKTOKENLINKTOKEN12"},J.hrem); t("C3 removed member cannot rejoin with the link",r.s===403,r.s);
await call("POST","/api/learn/team/members/mA_mtrack",{action:"remove"},J.hoa); t("C4 removed member keeps the track they bought, loses the rest at once",(await probe("hmtrack"))==="200/403true/403track",await probe("hmtrack"));
await call("POST","/api/learn/team/leave",{},J.hmb); t("C4 member who leaves loses access at once",(await probe("hmb")).startsWith("402"),await probe("hmb"));
q(`UPDATE "Team" SET status='canceled' WHERE id='tA'`); t("C4 team ended: members and owner lose access, the manager's own plan stays",(await probe("hpinv")).startsWith("402")&&(await probe("hoa")).startsWith("402")&&(await probe("hma")).startsWith("200"),[await probe("hpinv"),await probe("hoa"),await probe("hma")]);
t("C4 member of two teams keeps access through the other team",(await probe("hboth")).startsWith("200")); q(`UPDATE "Team" SET status='past_due',"graceUntil"=now()-interval '1 minute' WHERE id='tB'`); t("C4 unpaid team past its grace: access ends",(await probe("hboth")).startsWith("402"),await probe("hboth"));
q(`DELETE FROM "TeamAssignment" WHERE "teamId" in ('tA','tB'); DELETE FROM "TeamInvitePlan" WHERE "teamId" in ('tA','tB'); DELETE FROM "TeamMember" WHERE "teamId" in ('tA','tB'); DELETE FROM "Team" WHERE id in ('tA','tB')`);
console.log(ok,"passed",bad,"failed"); process.exit(0);
