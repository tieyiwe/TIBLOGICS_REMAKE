// Round 3 (helper 5): payments, refunds and customer emails. Rerunnable: node kit/r3.mjs
import {readFileSync} from "node:fs"; import {B,q,login,cookie,OWNER} from "./lib.mjs";
const S="__SITE__"; let ok=0,bad=0; const t=(n,c,x="")=>{c?ok++:bad++;console.log(c?"PASS":"FAIL",n,c?"":String(x).slice(0,300))};
const dec=(m)=>m.replace(/=\r?\n/g,"").replace(/(?:=[0-9A-F]{2})+/g,h=>Buffer.from(h.replace(/=/g,""),"hex").toString()); const mails=()=>readFileSync(S+"/mocks/mail.jsonl","utf8").trim().split("\n").filter(Boolean).map(l=>dec(JSON.parse(l).m)); const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
let ip=0; const call=async(m,u,b,jar,h={})=>{const r=await fetch(B+u,{method:m,redirect:"manual",headers:{origin:B,"x-forwarded-for":`198.19.${ip>>8}.${ip++%250+1}`,...(b!==undefined?{"content-type":"application/json"}:{}),...(jar?{cookie:cookie(jar)}:{}),...h},body:b===undefined?undefined:JSON.stringify(b)});const x=await r.text();let j={};try{j=JSON.parse(x)}catch{}return{s:r.status,j,x}};
q('DELETE FROM "RateLimit"'); q(`DELETE FROM "Appointment" WHERE email like '%@r3.example.com'`);
// R1 a free booking: the client gets the confirmation (with the calendar invite)
const day=(()=>{const d=new Date(Date.now()+24*864e5);while(d.getUTCDay()!==2)d.setUTCDate(d.getUTCDate()+1);return d.toISOString().slice(0,10)})();
let n=mails().length; let r=await call("POST","/api/appointments",{serviceType:"Project Discovery",topicId:"discovery",serviceId:"discovery",date:day,timeSlot:"11:00 AM",firstName:"Rita",lastName:"Three",email:"rita@r3.example.com",phone:"+15555550101",timezone:"America/New_York"});
await wait(2500); const st=q(`select status||'|'||"totalAmount" from "Appointment" where email='rita@r3.example.com'`); const got=mails().slice(n).filter(m=>/To: rita@r3\.example\.com/.test(m));
t("R1 booking saved",r.s<300,r.s+r.x.slice(0,200)); console.log("     status|amount:",st);
t("R1 the client receives the booking confirmation",got.length===1,`${got.length} email(s) to the client; status ${st}`);

// R2 a disputed order (the dispute can be won): staff can reopen it; a refunded one stays shut
const own=await login(OWNER,"Admin-pass-123");
q(`DELETE FROM "Order" WHERE id like 'r3-%'`); q(`DELETE FROM "ReversedPayment" WHERE "sessionId" like 'cs_r3_%'`);
const ord=(id,sid,status)=>q(`INSERT INTO "Order"(id,"orderNumber",email,items,subtotal,total,status,"stripeSessionId","updatedAt") VALUES('${id}','${id.toUpperCase()}','buyer@r3.example.com','[]'::jsonb,4900,4900,'${status}','${sid}',now())`);
ord("r3-disp","cs_r3_disp","refunded"); ord("r3-ref","cs_r3_ref","refunded");
q(`INSERT INTO "ReversedPayment"("sessionId",kind) VALUES('cs_r3_disp','dispute'),('cs_r3_ref','refund')`);
r=await call("PATCH","/api/admin/orders",{id:"r3-disp",status:"paid"},own); t("R2 order of a won dispute can be reopened by staff",r.s===200,r.s+r.x.slice(0,150));
r=await call("PATCH","/api/admin/orders",{id:"r3-ref",status:"paid"},own); t("R2 refunded order stays refunded",r.s===409,r.s+r.x.slice(0,150));

// R3 held: shop order paid while the mail server is down: receipt with the link goes out once, later
import {createHmac,randomUUID} from "node:crypto"; import {execSync,spawn} from "node:child_process";
const env=execSync(`bash -c '. ${S}/env.sh; env'`).toString().split("\n").reduce((o,l)=>{const i=l.indexOf("=");o[l.slice(0,i)]=l.slice(i+1);return o},{});
const hook=async(type,obj)=>{const p=JSON.stringify({id:"evt_"+randomUUID(),object:"event",type,data:{object:obj},created:Math.floor(Date.now()/1000)});const ts=Math.floor(Date.now()/1000);const x=await fetch(B+"/api/stripe/webhook",{method:"POST",headers:{"stripe-signature":`t=${ts},v1=${createHmac("sha256",env.STRIPE_WEBHOOK_SECRET).update(ts+"."+p).digest("hex")}`},body:p});return x.status};
const smtpDown=()=>{try{process.kill(Number(readFileSync(S+"/mocks/smtp.pid","utf8").trim()))}catch{}}; const smtpUp=async()=>{const p=spawn("node",[S+"/mocks/smtp.cjs"],{detached:true,stdio:"ignore"});p.unref();(await import("node:fs")).writeFileSync(S+"/mocks/smtp.pid",String(p.pid));await wait(900)};
q(`DELETE FROM "DownloadGrant" WHERE "orderId" like 'r3-%'`); q(`DELETE FROM "Product" WHERE id='r3-prod'`); q(`DELETE FROM "MailRetry" WHERE ref like 'r3-%'`);
q(`INSERT INTO "Product"(id,slug,name,description,price,published,"deliveryType","externalUrl","updatedAt") VALUES('r3-prod','r3-prod','R3 Guide','d',4900,true,'external','https://docs.example.com/r3',now())`);
q(`INSERT INTO "Order"(id,"orderNumber",email,items,subtotal,total,status,"updatedAt") VALUES('r3-mail','R3-MAIL','buyer@r3.example.com','[{"productId":"r3-prod","slug":"r3-prod","name":"R3 Guide","price":4900,"quantity":1}]'::jsonb,4900,4900,'pending',now())`);
smtpDown(); await wait(400); n=mails().length;
let hs=await hook("checkout.session.completed",{id:"cs_r3_mail",object:"checkout.session",mode:"payment",payment_status:"paid",status:"complete",amount_total:4900,currency:"usd",metadata:{orderId:"r3-mail",orderNumber:"R3-MAIL"},payment_intent:"pi_r3_mail",customer_details:{email:"buyer@r3.example.com",name:"Buyer"}});
await wait(2500); const noted=q(`select count(*) from "MailRetry" where id='order:r3-mail' and "closedAt" is null`);
t("R3 mail down: order paid and the email is noted for later",hs===200&&q(`select status from "Order" where id='r3-mail'`)==="paid"&&noted==="1",hs+" noted "+noted);
await smtpUp(); q(`UPDATE "MailRetry" SET "nextAt"=now()-interval '1 minute' WHERE id='order:r3-mail'`);
const cron=()=>fetch(B+"/api/cron/blueprints",{headers:{authorization:"Bearer cron-test"}}).then(x=>x.text());
let c1=await cron(); await wait(800); let rec=mails().slice(n).filter(m=>/To: buyer@r3\.example\.com/.test(m));
t("R3 mail back: the receipt with the download link is sent",rec.length===1&&/api\/shop\/download\//.test(rec[0]),rec.length+" "+c1.slice(0,200));
await cron(); await wait(600); t("R3 and only once",mails().slice(n).filter(m=>/To: buyer@r3\.example\.com/.test(m)).length===1&&q(`select count(*) from "MailRetry" where id='order:r3-mail'`)==="0");
// refunded while the email waits: nothing is sent
q(`INSERT INTO "Order"(id,"orderNumber",email,items,subtotal,total,status,"updatedAt") VALUES('r3-gone','R3-GONE','gone@r3.example.com','[]'::jsonb,100,100,'refunded',now())`);
q(`INSERT INTO "MailRetry"(id,kind,ref,"nextAt") VALUES('order:r3-gone','order','r3-gone',now()-interval '1 minute')`);
n=mails().length; await cron(); await wait(600); t("R3 refunded meanwhile: no receipt, note cleared",mails().slice(n).filter(m=>/gone@r3/.test(m)).length===0&&q(`select count(*) from "MailRetry" where id='order:r3-gone'`)==="0");
q(`DELETE FROM "DownloadGrant" WHERE "orderId" like 'r3-%'`); q(`DELETE FROM "Order" WHERE id like 'r3-%'`); q(`DELETE FROM "Product" WHERE id='r3-prod'`); q(`DELETE FROM "ReversedPayment" WHERE "sessionId" like 'cs_r3_%'`); q(`DELETE FROM "Appointment" WHERE email like '%@r3.example.com'`);
console.log(ok,"passed",bad,"failed");process.exit(0);
