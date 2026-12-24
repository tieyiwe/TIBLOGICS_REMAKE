// Fixture: families created the way the app does (sign-up, payment webhook, youth set-up, parent link).
import {createHmac,randomUUID} from "node:crypto"; import {readFileSync} from "node:fs"; import {execSync} from "node:child_process";
import {B,q,login,cookie,OWNER} from "./lib.mjs";
export {B,q,login,cookie,OWNER};
export const S="__SITE__";
export const env=execSync(`bash -c '. ${S}/env.sh; env'`).toString().split("\n").reduce((o,l)=>{const i=l.indexOf("=");o[l.slice(0,i)]=l.slice(i+1);return o},{});
let ip=Math.floor(Math.random()*60000);
export const call=async(m,u,b,jar,h={})=>{const r=await fetch(B+u,{method:m,redirect:"manual",headers:{origin:B,"x-forwarded-for":`198.18.${(ip>>8)%250}.${ip++%250+1}`,...(b!==undefined?{"content-type":"application/json"}:{}),...(jar?{cookie:typeof jar==="string"?jar:cookie(jar)}:{}),...h},body:b===undefined?undefined:JSON.stringify(b)});const x=await r.text();let j={};try{j=JSON.parse(x)}catch{}return{s:r.status,j,x,l:r.headers.get("location"),h:r.headers}};
const dec=(m)=>m.replace(/=\r?\n/g,"").replace(/(?:=[0-9A-F]{2})+/g,h=>Buffer.from(h.replace(/=/g,""),"hex").toString());
export const mails=()=>readFileSync(S+"/mocks/mail.jsonl","utf8").trim().split("\n").filter(Boolean).map(l=>dec(JSON.parse(l).m)); export const N=()=>mails().length; export const since=(n)=>mails().slice(n); export const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
export const hook=async(type,obj)=>{const p=JSON.stringify({id:"evt_"+randomUUID(),object:"event",type,data:{object:obj},created:Math.floor(Date.now()/1000)});const ts=Math.floor(Date.now()/1000);const r=await fetch(B+"/api/stripe/webhook",{method:"POST",headers:{"stripe-signature":`t=${ts},v1=${createHmac("sha256",env.STRIPE_WEBHOOK_SECRET).update(ts+"."+p).digest("hex")}`},body:p});return r.status};
export const Y=new Date().getUTCFullYear();
export const PW="Kid-pass-12345";
export const track=(slug)=>q(`select id from "LearnTrack" where slug='${slug}'`);
export const sid=(email)=>q(`select id from "Student" where email='${email}'`);
export const tokenOf=(email)=>q(`select "parentToken" from "Student" where email='${email}'`);
/** Sign up, buy the Explorer lane (webhook), give birth year and parent email. */
export async function child(tag,{age=11,parent,name,buy=true,lane="ai-empowered-youth-explorer"}={}){
  const email=`${tag}@kid.example.com`; name??=`${tag[0].toUpperCase()+tag.slice(1)} Familyname`;
  if(!sid(email)){const r=await call("POST","/api/learn/auth/signup",{name,email,password:PW,track:lane});if(r.s!==200)throw new Error("signup "+r.s+r.x)}
  const id=sid(email); const jar=await login(email,PW,"student");
  if(buy&&q(`select count(*) from "TrackPurchase" where "studentId"='${id}'`)==="0"){const cs="cs_fx_"+tag+Date.now();const s=await hook("checkout.session.completed",{id:cs,object:"checkout.session",mode:"payment",payment_status:"paid",amount_total:24700,currency:"usd",metadata:{product:"learn-track",studentId:id,trackId:track(lane)},payment_intent:"pi_"+cs,customer_details:{email}});if(s!==200)throw new Error("hook "+s)}
  let r; if(parent){r=await call("POST","/api/learn/youth/profile",{birthYear:Y-age,parentEmail:parent},jar)}
  return {email,id,jar,name,parent,profile:r};
}
export const parentAct=(email,body)=>call("POST",`/api/parent/${tokenOf(email)}`,body);
export async function portalJar(parentEmail){ // sign in to the portal the real way: emailed one-time link
  const n=N(); await call("POST","/api/portal/login",{email:parentEmail}); await wait(600);
  const m=since(n).filter(x=>x.includes("To: "+parentEmail)).pop(); const tok=m&&/portal\/signin\?token=([A-Za-z0-9_-]+)/.exec(m)?.[1]; if(!tok)return null;
  const r=await call("POST","/api/portal/verify",{token:tok}); const c=r.h.getSetCookie().map(c=>c.split(";")[0]).join("; "); return {cookie:c,tok};
}
export async function sponsor({sponsorEmail,sponsorName="Gran Oldname",relationship="grandparent",childFirstName,childEmail,childAge=11,parentEmail,note,parentAttested}){
  const r=await call("POST","/api/learn/youth/sponsor",{sponsorName,sponsorEmail,relationship,childFirstName,childAge,childEmail,childLocale:"en",lane:"ai-empowered-youth-explorer",plan:"lifetime",parentEmail,note,parentAttested});
  if(r.s!==200)return r; const id=q(`select id from "YouthSponsorship" where "childEmail"='${childEmail}' order by "createdAt" desc limit 1`);
  const cs="cs_sp_"+Date.now(); const s=await hook("checkout.session.completed",{id:cs,object:"checkout.session",mode:"payment",payment_status:"paid",amount_total:24700,currency:"usd",metadata:{product:"youth-sponsor",sponsorshipId:id},payment_intent:"pi_"+cs,customer_details:{email:sponsorEmail}});
  return {s:r.s,hook:s,id};
}
