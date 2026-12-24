// Helper 5 proofs: sign-in and the admin side. Rerunnable: node kit/proof.mjs
import {B,q,login,cookie,OWNER} from "./lib.mjs";
let ok=0,bad=0; const t=(n,c,x="")=>{c?ok++:bad++;console.log(c?"PASS":"FAIL",n,c?"":String(x).slice(0,300))};
let ip=0; const call=async(m,u,b,jar,h={})=>{const r=await fetch(B+u,{method:m,redirect:"manual",headers:{origin:B,"x-forwarded-for":`198.18.${ip>>8}.${ip++%250+1}`,...(b!==undefined?{"content-type":"application/json"}:{}),...(jar?{cookie:cookie(jar)}:{}),...h},body:b===undefined?undefined:JSON.stringify(b)});const x=await r.text();let j={};try{j=JSON.parse(x)}catch{}return{s:r.status,j,x}};
const wait=(ms)=>new Promise(r=>setTimeout(r,ms));
q('DELETE FROM "RateLimit"');
const mk=(id,email,role,grants,isAdmin=false)=>{q(`INSERT INTO "Collaborator"(id,name,email,"passwordHash",role,permissions,"isAdmin",active,"invitedBy","updatedAt") SELECT '${id}','${id}','${email}',"passwordHash",'${role}','{}',${isAdmin},true,'test',now() FROM "Collaborator" WHERE id='c1' ON CONFLICT (id) DO UPDATE SET active=true,"isAdmin"=${isAdmin},"passwordHash"=EXCLUDED."passwordHash"`);q(`INSERT INTO "StaffAccess"("collaboratorId","roleId","grants","revokes") VALUES('${id}','${role}','${JSON.stringify(grants)}'::jsonb,'[]'::jsonb) ON CONFLICT ("collaboratorId") DO UPDATE SET "roleId"=EXCLUDED."roleId",grants=EXCLUDED.grants,revokes='[]'::jsonb`)};
mk("c2","mgr@example.com","custom",["team:manage","blog:manage","shop:manage"]);   // team manager, not admin
mk("c3","adm@example.com","admin",[],true);
mk("c4","ops@example.com","custom",["shop:manage","events:manage"]);               // Store manager without "Publish store products"
mk("c5","pub@example.com","custom",["shop:manage","store.publish"]);               // Store manager with it
q(`DELETE FROM "Collaborator" WHERE email like 'inv%@example.com' OR email='victim@example.com'`);
await wait(3200); // staff state cache
const own=await login(OWNER,"Admin-pass-123"), mgr=await login("mgr@example.com","Team-pass-123"), adm=await login("adm@example.com","Team-pass-123"), ops=await login("ops@example.com","Team-pass-123"), pub=await login("pub@example.com","Team-pass-123"), ed=await login("editor@example.com","Team-pass-123");

// ── F1 A team manager must not receive the invitation link of someone else's address
let r=await call("POST","/api/admin/team/members",{emails:["victim@example.com"],roleId:"custom",grants:["blog:manage"]},mgr);
const url=r.j.results?.[0]?.inviteUrl;
t("F1 team manager invites: invitation still created",r.s===201&&r.j.results?.[0]?.ok===true,r.s+r.x);
t("F1 team manager is not handed the invitation link",!url&&!/token=/.test(r.x),r.x);
if(url){const tok=url.split("token=")[1];const a=await call("POST","/api/admin/collaborators/accept",{token:tok,password:"Sock-puppet-12345"});let in_=false;try{await login("victim@example.com","Sock-puppet-12345");in_=true}catch{}console.log("     (before the fix) manager set the password and signed in as victim@example.com:",a.s,in_)}
r=await call("POST","/api/admin/team/members",{emails:["inv-own@example.com"],roleId:"content_editor"},own);
t("F1 owner still gets the link to copy",/accept-invite\?token=[a-f0-9]{64}/.test(r.j.results?.[0]?.inviteUrl??""),r.x);

// ── F2 Deleting a collection that is on the store needs "Publish store products"
r=await call("POST","/api/admin/collections",{name:"Proof Col "+Date.now()},own); const col=r.j.collection;
r=await call("DELETE","/api/admin/collections/"+col.id,undefined,ops);
t("F2 without publish right: live collection not deleted",r.s===403&&q(`select count(*) from "Collection" where id='${col.id}'`)==="1",r.s+r.x);
r=await call("POST","/api/admin/collections",{name:"Proof Draft "+Date.now(),published:false},ops); const dcol=r.j.collection;
r=await call("DELETE","/api/admin/collections/"+dcol?.id,undefined,ops); t("F2 own unpublished collection can still be deleted",r.s===200,r.s+r.x);
r=await call("DELETE","/api/admin/collections/"+col.id,undefined,pub); t("F2 with publish right: deleted",r.s===200,r.s+r.x);

// ── F3 Price and delivery of a product on sale need "Publish store products"
r=await call("POST","/api/admin/products",{name:"Proof Prod "+Date.now(),price:4900,published:true,description:"d"},own); const pr=r.j.product;
r=await call("PATCH","/api/admin/products/"+pr.id,{price:0},ops); t("F3 live product: price change refused",r.s===403,r.s+r.x.slice(0,120));
r=await call("PATCH","/api/admin/products/"+pr.id,{deliveryType:"external",externalUrl:"https://evil.example.com/x"},ops); t("F3 live product: delivery link change refused",r.s===403,r.s+r.x.slice(0,120));
t("F3 live product unchanged",q(`select price||'|'||"deliveryType"||'|'||coalesce("externalUrl",'') from "Product" where id='${pr.id}'`)==="4900|none|",q(`select price,"deliveryType","externalUrl" from "Product" where id='${pr.id}'`));
r=await call("PATCH","/api/admin/products/"+pr.id,{description:"Better words",price:4900,name:pr.name},ops); t("F3 live product: wording still editable (same price sent)",r.s===200&&r.j.product?.description==="Better words",r.s+r.x.slice(0,120));
r=await call("PATCH","/api/admin/products/"+pr.id,{price:5900},pub); t("F3 with publish right: price changes",r.s===200&&r.j.product?.price===5900,r.s+r.x.slice(0,120));
r=await call("POST","/api/admin/products",{name:"Proof Draft "+Date.now(),price:100},ops); const dp=r.j.product;
r=await call("PATCH","/api/admin/products/"+dp?.id,{price:200},ops); t("F3 unpublished product: price still editable",r.s===200&&r.j.product?.price===200,r.s+r.x.slice(0,120));
// a product taken off sale that people already bought
q(`UPDATE "Product" SET published=false,"deliveryType"='external',"externalUrl"='https://docs.example.com/real' WHERE id='${pr.id}'`);
q(`INSERT INTO "Order"(id,"orderNumber",email,items,subtotal,total,status,"updatedAt") VALUES('prf-ord5','PRF-H5-1','buyer@example.com','[]'::jsonb,4900,4900,'paid',now()) ON CONFLICT (id) DO NOTHING`);
q(`INSERT INTO "DownloadGrant"(id,token,"orderId","productId",email,"expiresAt") VALUES('prf-g5','prf-token-kit-0000000000000000000000000','prf-ord5','${pr.id}','buyer@example.com',now()+interval '30 days') ON CONFLICT (id) DO NOTHING`);
r=await call("PATCH","/api/admin/products/"+pr.id,{externalUrl:"https://evil.example.com/x"},ops); t("F3 bought product (off sale): link change refused",r.s===403,r.s+r.x.slice(0,120));
r=await call("GET","/api/shop/download/prf-token-kit-0000000000000000000000000"); t("F3 buyer's link still goes to the real resource",r.s===302||r.s===307,r.s+r.x.slice(0,100));
q(`DELETE FROM "DownloadGrant" WHERE id='prf-g5'`);q(`DELETE FROM "Order" WHERE id='prf-ord5'`);q(`DELETE FROM "Product" WHERE id in ('${pr.id}','${dp?.id}')`);

// ── Held up (recorded as tested)
const P=async(n,m,u,b,jar,want)=>{const r=await call(m,u,b,jar);t("held: "+n,want.includes(r.s),r.s+r.x.slice(0,120))};
await P("blog-only staff cannot read orders","GET","/api/admin/orders",undefined,ed,[403]);
await P("blog-only staff cannot read learners","GET","/api/admin/learn/learners/search?q=a",undefined,ed,[403]);
await P("team manager cannot invite an Admin","POST","/api/admin/team/members",{emails:["inv1@example.com"],roleId:"admin"},mgr,[403]);
await P("team manager cannot give access they lack","POST","/api/admin/team/members",{emails:["inv1@example.com"],roleId:"custom",grants:["finance:view"]},mgr,[403]);
await P("team manager cannot grant team management","POST","/api/admin/team/members",{emails:["inv1@example.com"],roleId:"custom",grants:["team:manage"]},mgr,[403]);
await P("team manager cannot change own access","PATCH","/api/admin/team/members/c2",{grants:["finance:manage"]},mgr,[403]);
await P("team manager cannot touch an Admin","PATCH","/api/admin/team/members/c3",{active:false},mgr,[403]);
await P("nobody can touch the owner","PATCH","/api/admin/team/members/owner",{active:false},adm,[403]);
await P("admin cannot create another Admin","POST","/api/admin/team/members",{emails:["inv3@example.com"],roleId:"admin"},adm,[403]);
await P("admin cannot change the owner password","POST","/api/admin/change-password",{currentPassword:"Admin-pass-123",newPassword:"Hacked-pass-123"},adm,[403]);
r=await call("POST","/api/admin/team/members/c1/invite",{},mgr); t("held: password reset link of a colleague is not shown to the manager",r.s===200&&!r.j.inviteUrl,r.x);
const cam=await login("cam@example.com","Learn-pass-123","student");
await P("learner session refused on admin API","GET","/api/admin/orders",undefined,cam,[403]);
await P("no session refused on admin API","GET","/api/admin/orders",undefined,null,[401]);
r=await call("GET","/api/admin/%6frders",undefined,ed); t("held: encoded admin path refused",r.s===400,r.s);
r=await call("POST","/api/admin/orders",{},own,{origin:"https://evil.example.com"}); t("held: cross-site write refused",r.s===403,r.s);
// invitation: single use, expiry, deactivation ends the session
r=await call("POST","/api/admin/team/members",{emails:["inv9@example.com"],roleId:"content_editor"},own); const tok=r.j.results?.[0]?.inviteUrl?.split("token=")[1];
const two=await Promise.all([call("POST","/api/admin/collaborators/accept",{token:tok,password:"First-pass-12345"}),call("POST","/api/admin/collaborators/accept",{token:tok,password:"Second-pass-12345"})]);
t("held: invitation link works once (two at the same moment)",two.filter(x=>x.s===200).length===1,two.map(x=>x.s));
const pw=two[0].s===200?"First-pass-12345":"Second-pass-12345"; const j9=await login("inv9@example.com",pw); const id9=q(`select id from "Collaborator" where email='inv9@example.com'`);
await call("PATCH","/api/admin/team/members/"+id9,{active:false},own);
r=await call("GET","/api/admin/blog/translations",undefined,j9); t("held: deactivated staff session ends at once",r.s===401,r.s);
let again=false;try{await login("inv9@example.com",pw);again=true}catch{} t("held: deactivated staff cannot sign in",!again);
r=await call("POST","/api/admin/team/members",{emails:["inv8@example.com"],roleId:"content_editor"},own); const tok8=r.j.results?.[0]?.inviteUrl?.split("token=")[1]; q(`UPDATE "Collaborator" SET "inviteExpires"=now()-interval '1 hour' WHERE email='inv8@example.com'`);
r=await call("POST","/api/admin/collaborators/accept",{token:tok8,password:"Fourth-pass-12345"}); t("held: expired invitation refused",r.s===400,r.s+r.x);

// ── D1 (decision, not fixed): anyone can keep a known address locked out of sign-in
q('DELETE FROM "RateLimit"');
for(let i=0;i<10;i++){try{await login(OWNER,"wrong-"+i,"credentials","203.0.113.9")}catch{}}
let locked=false;try{await login(OWNER,"Admin-pass-123","credentials","198.51.100.7")}catch{locked=true}
console.log(locked?"NOTE D1 reproduced: 10 wrong guesses from one address lock the owner out for 15 minutes, even with the right password from elsewhere":"NOTE D1 not reproduced");
q('DELETE FROM "RateLimit"');
q(`DELETE FROM "Collaborator" WHERE email like 'inv%@example.com' OR email='victim@example.com'`);
console.log(ok,"passed",bad,"failed");process.exit(0);
