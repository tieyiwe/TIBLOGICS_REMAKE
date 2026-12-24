// Helper 2 (AI-Empowered Youth): one PASS/FAIL line per finding. Rerunnable: every run makes new people.
import * as F from "./fx-children.mjs"; const {q,call,login,PW,child,parentAct,portalJar,hook,track,sid,tokenOf,N,since,wait,OWNER,Y}=F;
let ok=0,bad=0; const t=(n,c,x="")=>{c?ok++:bad++;console.log(c?"PASS":"FAIL",n,c?"":String(typeof x==="string"?x:JSON.stringify(x)).slice(0,300))};
const Z="k"+Date.now().toString(36); q(`DELETE FROM "RateLimit"`); q(`UPDATE "LearnTrack" SET status='live' WHERE slug like 'ai-empowered-youth%'`);
const L=(slug,prev)=>q(`select l.id from "Lesson" l join "LearnModule" m on m.id=l."moduleId" join "LearnTrack" t on t.id=m."trackId" where ${prev?"":"not "}l."isPreview" and t.slug='${slug}' order by m."sortOrder",l."sortOrder" limit 1`);
const yPrev=L("ai-empowered-youth-explorer",true), aPrev=L("ai-foundations",true);
const buy=async(c,slug)=>{const cs="cs_pf_"+c.id.slice(-6)+Date.now();return hook("checkout.session.completed",{id:cs,object:"checkout.session",mode:"payment",payment_status:"paid",amount_total:9900,currency:"usd",metadata:{product:"learn-track",studentId:c.id,trackId:track(slug)},payment_intent:"pi_"+cs,customer_details:{email:c.email}})};
const loc=(r)=>r.l||/NEXT_REDIRECT;replace;([^;]+)/.exec(r.x)?.[1]||"";

// ── 1. Before consent / after "turn off access": nothing opens, whatever else the account holds ──
const pend=await child(Z+"pend",{age:10,parent:`${Z}pp@fam.example.com`});                    // under 13, parent has not answered
const rev=await child(Z+"rev",{age:11,parent:`${Z}pr@fam.example.com`}); await parentAct(rev.email,{action:"consent",agree:true}); await parentAct(rev.email,{action:"revoke"});
const okid=await child(Z+"ok",{age:11,parent:`${Z}po@fam.example.com`}); await parentAct(okid.email,{action:"consent",agree:true});
let r=await call("POST","/api/learn/explain",{lessonId:yPrev,index:0,hash:"abc"},pend.jar); t("1a waiting child: 'Explain simpler' on a free lesson refused",r.s===403,r.s+r.x);
r=await call("POST","/api/learn/explain",{lessonId:yPrev,index:0,hash:"abc"},rev.jar); t("1b turned-off child: 'Explain simpler' refused",r.s===403,r.s+r.x);
for(const c of [pend,rev]) await buy(c,"ai-foundations");                                     // a second way in: another track
for(const [who,c] of [["waiting",pend],["turned-off",rev]]){
  const got=[]; for(const [m,u,b] of [["GET","/api/learn/tutor?kind=lesson&ref="+yPrev],["POST","/api/learn/tutor/chat",{kind:"lesson",ref:yPrev,message:"hi"}],["POST","/api/learn/practice",{lessonId:aPrev,prompt:"hi"}],["GET","/api/learn/community/threads"],["POST","/api/learn/lesson-read",{lessonId:aPrev}],["POST","/api/learn/explain",{lessonId:aPrev,index:0,hash:"abc"}],["POST","/api/learn/video/progress",{lessonId:aPrev,position:1,duration:10,coverage:"01"}]]){const x=await call(m,u,b,c.jar); if(![401,402,403].includes(x.s)) got.push(x.s+" "+u)}
  t(`1c ${who} child with another track: tutor, practice pad, community, lessons, explain all refused`,got.length===0,got);
  const pg=[]; for(const u of ["/learn","/learn/community","/learn/live","/learn/leaderboard","/learn/challenge","/learn/studio/game-forge","/learn/lesson/"+aPrev,"/learn/lesson/"+yPrev,"/learn/track/ai-foundations","/learn/tracks"]){const x=await call("GET",u,undefined,c.jar); if(!loc(x).startsWith("/learn/youth")) pg.push(x.s+" "+u)}
  t(`1d ${who} child with another track: every member page sends them to the "ask your parent" page`,pg.length===0,pg);
  const x=await call("GET","/learn/youth",undefined,c.jar); t(`1e ${who} child still sees the "ask your parent" page and the account page`,x.s===200&&(await call("GET","/learn/account",undefined,c.jar)).s===200,x.s);
}
r=await call("GET","/api/learn/tutor?kind=lesson&ref="+yPrev,undefined,okid.jar); const r2=await call("POST","/api/learn/explain",{lessonId:yPrev,index:0,hash:"abc"},okid.jar);
t("1f confirmed child: tutor and explain still open",r.s===200&&r2.s===409,r.s+" "+r2.s);
await parentAct(pend.email,{action:"consent",agree:true}); r=await call("GET","/api/learn/community/threads",undefined,pend.jar); const r3=await call("GET","/learn/track/ai-empowered-youth-explorer",undefined,pend.jar);
t("1g once the parent confirms, everything the child holds opens",r.s===200&&r3.s===200&&!loc(r3),r.s+" "+r3.s+loc(r3));
await parentAct(rev.email,{action:"consent",agree:true}); r=await call("GET","/api/learn/tutor?kind=lesson&ref="+aPrev,undefined,rev.jar); t("1h parent turns access back on: open again",r.s===200,r.s);
r=await call("POST","/api/learn/checkout",{trackSlug:"ai-foundations"},rev.jar); await parentAct(rev.email,{action:"revoke"}); const r4=await call("POST","/api/learn/checkout",{trackSlug:"ai-foundations"},rev.jar);
t("1i a locked child is not sold a track they already own",r4.s===409,r4.s+r4.x);
const adult=await login("ben@example.com","Learn-pass-123","student"); r=await call("POST","/api/learn/explain",{lessonId:aPrev,index:0,hash:"abc"},adult); t("1j adult learner unaffected",r.s===409,r.s);

// ── 2. A stranger's words in the platform's emails to other people ──
q(`DELETE FROM "RateLimit"`);
const spamE=`${Z}spam@kid.example.com`; await call("POST","/api/learn/auth/signup",{name:"www.win-prize.example.com/claim-now Bob",email:spamE,password:PW,track:"ai-empowered-youth-builder"}); const sj=await login(spamE,PW,"student");
let n=N(); for(let i=0;i<8;i++) await call("POST","/api/learn/youth/profile",{birthYear:Y-15,parentEmail:`${Z}victim${i}@x.example.com`},sj); await wait(1200);
let ms=since(n).filter(m=>m.includes(`${Z}victim`)); t("2a the email to a 'parent' cannot carry a link typed as the child's name",ms.length>0&&!ms.some(m=>/win-prize\.example\.com|claim-now Bob|\/claim/.test(m)),ms[0]?.match(/^Subject: .*$/m)?.[0]);
t("2b one free account cannot write to more than 3 addresses a day",ms.length<=3,ms.length);
await call("POST","/api/learn/auth/signup",{name:"12345 678",email:`${Z}num@kid.example.com`,password:PW}); r=await call("POST","/api/learn/youth/profile",{birthYear:Y-15,parentEmail:`${Z}v@x.example.com`},await login(`${Z}num@kid.example.com`,PW,"student")); t("2c a name with no letters is asked to be fixed first",r.s===400&&r.j.code==="name",r.s+r.x);
q(`DELETE FROM "RateLimit"`); const teen=await child(Z+"teen",{age:15,parent:`${Z}pteen@fam.example.com`,buy:false}); const pj=await portalJar(`${Z}pteen@fam.example.com`); n=N(); let last;
for(let i=0;i<6;i++){r=await call("POST","/api/portal/sponsors",{action:"add",studentId:teen.id,email:`${Z}one@x.example.com`,name:"Auntie"},pj.cookie); last=r; if(r.s===200) await call("POST","/api/portal/sponsors",{action:"remove",studentId:teen.id,guardianId:r.j.sponsor.id},pj.cookie)} await wait(1200);
ms=since(n).filter(m=>m.includes(`To: ${Z}one@`)); t("2d one address gets at most 3 sponsor invitations a day",ms.length===3&&last.s===429,ms.length+" "+last.s);
q(`DELETE FROM "RateLimit"`); r=await call("POST","/api/portal/sponsors",{action:"add",studentId:teen.id,email:`${Z}two@x.example.com`,name:"www.evil.com"},pj.cookie); t("2e a sponsor's display name shown to the child cannot be a link",r.s===200&&r.j.sponsor.name===null,r.x);
n=N(); const nia=await child(Z+"nia",{age:11,parent:`${Z}pn@fam.example.com`,name:"Nia Okafor-Smith",buy:false}); await wait(800); ms=since(n).filter(m=>m.includes(`To: ${Z}pn@`)); t("2f a normal child: the parent still gets the consent email by first name",ms.length===1&&/Subject: Please confirm Nia's ARFA account/.test(ms[0]),ms[0]?.match(/^Subject: .*$/m)?.[0]);

// ── 3. What is left after a child is deleted, and what the export holds ──
q(`DELETE FROM "RateLimit"`); const own=await login(OWNER,"Admin-pass-123");
const del=await child(Z+"del",{age:11,parent:`${Z}pd@fam.example.com`,name:"Delia Goneaway"}); await parentAct(del.email,{action:"consent",agree:true});
r=await call("POST","/api/learn/youth/sponsor",{sponsorName:"Stranger Person",sponsorEmail:`${Z}str@x.example.com`,relationship:"friend",childFirstName:"Delia",childAge:11,childEmail:`${Z}later@kid.example.com`,childLocale:"en",lane:"ai-empowered-youth-explorer",plan:"lifetime",parentEmail:`${Z}pd@fam.example.com`});
q(`UPDATE "YouthSponsorship" SET "childEmail"='${del.email}' WHERE "childEmail"='${Z}later@kid.example.com'`); // the form was filled in before the child had an account
const pd=await portalJar(`${Z}pd@fam.example.com`); await call("POST","/api/portal/sponsors",{action:"add",studentId:del.id,email:`${Z}aunt@fam.example.com`,name:"Aunt"},pd.cookie);
r=await call("GET",`/api/admin/learn/learners/${del.id}/export`,undefined,own); t("3a the data export holds the birth year, the parent's email and the consent",r.s===200&&r.j.youth?.birthYear===Y-11&&r.j.youth?.parentEmail===`${Z}pd@fam.example.com`&&r.j.youth?.parentConsent==="granted"&&!r.x.includes(tokenOf(del.email)),r.x.slice(0,200));
r=await call("POST",`/api/admin/learn/learners/${del.id}/actions`,{action:"delete",confirmEmail:del.email,reason:"proof"},own);
const left=q(`select (select count(*) from "YouthSponsorship" where "childEmail"='${del.email}' or "childFirstName"='Delia')||' forms, '||(select count(*) from "YouthPortalLogin" where email in ('${Z}pd@fam.example.com','${Z}aunt@fam.example.com'))||' links, '||(select count(*) from "Student" where "parentEmail"='${Z}pd@fam.example.com')||' parent'`);
t("3b deleted child: no unpaid sponsor form, no parent or sponsor sign-in link left",r.s===200&&left==="0 forms, 0 links, 0 parent",r.s+" "+left);
const sib1=await child(Z+"sib1",{age:14,parent:`${Z}ps@fam.example.com`,buy:false}), sib2=await child(Z+"sib2",{age:15,parent:`${Z}ps@fam.example.com`,buy:false}); await portalJar(`${Z}ps@fam.example.com`);
await call("POST",`/api/admin/learn/learners/${sib1.id}/actions`,{action:"delete",confirmEmail:sib1.email,reason:"proof"},own); t("3c a parent with another child keeps their sign-in",q(`select count(*) from "YouthPortalLogin" where email='${Z}ps@fam.example.com'`)!=="0"&&!!(await portalJar(`${Z}ps@fam.example.com`)));
q(`INSERT INTO "YouthSponsorship"("id","sponsorName","sponsorEmail","relationship","childFirstName","childEmail","childAge","lane","plan","amountCents","status","createdAt") VALUES ('${Z}old','S','s@x.example.com','friend','Kid','${Z}oldkid@kid.example.com',11,'ai-empowered-youth-explorer','lifetime',24700,'checkout',now()-interval '40 days'),('${Z}paid','S','s@x.example.com','friend','Kid','${Z}paidkid@kid.example.com',11,'ai-empowered-youth-explorer','lifetime',24700,'active',now()-interval '40 days'),('${Z}new','S','s@x.example.com','friend','Kid','${Z}newkid@kid.example.com',11,'ai-empowered-youth-explorer','lifetime',24700,'checkout',now()-interval '2 days')`);
r=await call("GET","/api/cron/maintenance",undefined,null,{authorization:"Bearer cron-test"}); t("3d unpaid sponsor forms are removed after 30 days; paid and recent ones stay",q(`select string_agg(id,',' order by id) from "YouthSponsorship" where id like '${Z}%'`)===`${Z}new,${Z}paid`,r.s+q(`select string_agg(id,',' order by id) from "YouthSponsorship" where id like '${Z}%'`));

// ── 4. Checks that held (kept here so a later change that breaks them shows) ──
q(`DELETE FROM "RateLimit"`); const A=okid, pa=await portalJar(`${Z}po@fam.example.com`), pb=await portalJar(`${Z}pn@fam.example.com`);
r=await call("POST","/api/portal/sponsors",{action:"add",studentId:A.id,email:"evil@x.example.com"},pb.cookie); const e1=await call("POST","/api/portal/encourage",{studentId:A.id,preset:"1"},pb.cookie); t("4a another parent cannot act on this child",r.s===403&&e1.s===403,r.s+" "+e1.s);
r=await call("POST","/api/portal/verify",{token:pa.tok}); t("4b a portal sign-in link works once",r.s===400,r.s);
r=await call("POST","/api/learn/youth/profile",{birthYear:Y-17,parentEmail:`${Z}po@fam.example.com`},A.jar); const c2=await call("POST","/api/learn/youth/profile",{birthYear:Y-11,parentEmail:`${Z}mine@kid.example.com`},A.jar); await call("PATCH","/api/learn/account",{birthYear:1990,parentConsent:"granted",parentEmail:"x@y.example.com"},A.jar);
t("4c a child cannot change their age or, once confirmed, their parent",r.s===409&&c2.s===409&&q(`select "birthYear"||"parentEmail" from "Student" where id='${A.id}'`)===`${Y-11}${Z}po@fam.example.com`,r.s+" "+c2.s);
r=await call("GET","/learn/account",undefined,A.jar); const yp=await call("GET","/learn/youth",undefined,nia.jar); t("4d the child's pages never show the parent link",!r.x.includes(tokenOf(A.email))&&!yp.x.includes(tokenOf(nia.email)));
r=await call("POST","/api/learn/game-forge/projects",{template:"quiz"},A.jar); const sh=await call("POST","/api/learn/game-forge/share",{projectId:r.j.project?.id},A.jar); let pl=await call("GET",sh.j.path??"/play/x");
t("4e a shared game shows no name and is sandboxed",pl.s===200&&!/Familyname|kid\.example/.test(pl.x)&&/sandbox/.test(pl.h.get("content-security-policy")??"")&&/default-src 'none'/.test(pl.h.get("content-security-policy")??""),pl.s);
await parentAct(A.email,{action:"revoke"}); pl=await call("GET",sh.j.path); t("4f the shared game stops when the parent turns access off",pl.s===404,pl.s); await parentAct(A.email,{action:"consent",agree:true});
// ── 5. A child under 13 is not written to before the parent confirms ──
q(`DELETE FROM "RateLimit"`); const spE=`${Z}gift@kid.example.com`; const sp=await F.sponsor({sponsorEmail:`${Z}gran@fam.example.com`,childFirstName:"Gifty",childEmail:spE,childAge:11,parentEmail:`${Z}pg@fam.example.com`});
n=N(); r=await call("POST","/api/learn/auth/forgot",{email:spE}); await wait(1000); t("5a sponsored child under 13, parent not confirmed: 'forgot password' sends the child nothing",sp.hook===200&&r.s===200&&!since(n).some(m=>m.includes(`To: ${spE}`)),sp.s+" "+r.s);
n=N(); await parentAct(spE,{action:"consent",agree:true}); await wait(1200); t("5b after the parent confirms, the child gets the welcome",since(n).some(m=>m.includes(`To: ${spE}`)));
n=N(); r=await call("POST","/api/learn/auth/forgot",{email:nia.email}); const fa=await call("POST","/api/learn/auth/forgot",{email:"ben@example.com"}); await wait(1000); t("5c other learners still get their reset email",since(n).some(m=>m.includes("To: ben@example.com"))&&since(n).some(m=>m.includes(`To: ${nia.email}`)),r.s+" "+fa.s);
// ── Decision for the owner (not changed): a 13 to 17 year old can replace the parent's email; the first parent is not told.
const tn=N(); await call("POST","/api/learn/youth/profile",{birthYear:Y-15,parentEmail:`${Z}swap@kid.example.com`},teen.jar); await wait(800);
console.log("INFO  teen replaced the parent email; first parent told:",since(tn).some(m=>m.includes(`To: ${Z}pteen@`)),"(decision for the owner)");
console.log(ok,"passed",bad,"failed"); process.exit(bad?1:0);
