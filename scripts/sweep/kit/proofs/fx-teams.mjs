// Shared fixtures for the team proofs: two teams and their people.
import {B,q,login,cookie} from "./lib.mjs";
export {B,q,login,cookie};
let ip=0;
export const call=async(m,u,b,jar,h={})=>{const r=await fetch(B+u,{method:m,redirect:"manual",headers:{origin:B,"x-forwarded-for":`198.18.${(ip>>8)%250}.${ip++%250+1}`,...(b!==undefined?{"content-type":"application/json"}:{}),...(jar?{cookie:cookie(jar)}:{}),...h},body:b===undefined?undefined:JSON.stringify(b)});const x=await r.text();let j={};try{j=JSON.parse(x)}catch{}return{s:r.status,j,x,l:r.headers.get("location")}};
export const mk=(id,verified=true)=>q(`INSERT INTO "Student"(id,email,name,"passwordHash","emailVerified","updatedAt") SELECT '${id}','${id}@example.com','P ${id}',"passwordHash",${verified?"now()":"null"},now() FROM "Student" WHERE email='ana@example.com' ON CONFLICT (id) DO NOTHING`);
export const TRK=q(`select id from "LearnTrack" where slug='ai-foundations'`);
export function teams(){
  q(`DELETE FROM "TeamAssignment" WHERE "teamId" in ('tA','tB'); DELETE FROM "TeamInvitePlan" WHERE "teamId" in ('tA','tB'); DELETE FROM "TeamMember" WHERE "teamId" in ('tA','tB'); DELETE FROM "Team" WHERE id in ('tA','tB')`);
  for(const s of ["hoa","hma","hboth","hrem","hmtrack","hob","hmb","hout"]) mk(s);
  q(`DELETE FROM "LearnSubscription" WHERE "studentId" like 'h%'; DELETE FROM "TrackPurchase" WHERE "studentId" like 'h%'`);
  q(`INSERT INTO "Team"(id,name,"ownerStudentId",seats,status,"stripeSubscriptionId","updatedAt") VALUES('tA','Team A','hoa',6,'active','sub_tA',now()),('tB','Team B','hob',5,'active','sub_tB',now())`);
  const mem=(id,team,sid,role,status,extra="")=>q(`INSERT INTO "TeamMember"(id,"teamId","studentId",email,role,status,"joinedAt"${extra?',"removedAt"':''}) VALUES('${id}','${team}',${sid?`'${sid}'`:"null"},'${sid||id}@example.com','${role}','${status}',now()${extra})`);
  mem("mA_oa","tA","hoa","owner","active"); mem("mA_ma","tA","hma","manager","active"); mem("mA_both","tA","hboth","member","active"); mem("mA_rem","tA","hrem","member","removed",",now()"); mem("mA_mtrack","tA","hmtrack","member","active");
  mem("mB_ob","tB","hob","owner","active"); mem("mB_both","tB","hboth","member","active"); mem("mB_mb","tB","hmb","member","active");
  q(`INSERT INTO "LearnSubscription"(id,"studentId",status,plan,"currentPeriodEnd","updatedAt") VALUES('shma','hma','active','monthly',now()+interval '20 days',now())`);
  q(`INSERT INTO "TrackPurchase"(id,"studentId","trackId","amountCents") VALUES('tphm','hmtrack','${TRK}',100)`);
  q(`INSERT INTO "TeamAssignment"(id,"teamId","studentId","trackId") VALUES('asA1','tA','hmtrack','${TRK}'),('asB1','tB','hmb','${TRK}')`);
}
export const L=(id)=>login(id+"@example.com","Learn-pass-123","student");
