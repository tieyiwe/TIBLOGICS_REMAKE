#!/bin/bash
# Every admin and learner page with years of data behind it. LOCAL ONLY.
#   years-of-data.sh <site folder made by site.sh>/h<n>      (its app must be running)
# Adds 20,000 learners, 200,000 finished lessons, 20,000 orders and 400,000
# page views to that site's database, opens every page, and fails when one
# does not answer 200 within 20 seconds. Throw the database away afterwards.
set -e
SITE=$1; . "$SITE/env.sh"
[[ $DATABASE_URL == *127.0.0.1* ]] || { echo "local databases only"; exit 1; }
psql -q "${DATABASE_URL%%\?*}" <<'SQL'
insert into "Student"(id,email,name,"passwordHash","createdAt","updatedAt") select 'L'||g,'l'||g||'@big.example.com','Learner '||g,'x',now()-(g%900||' days')::interval,now() from generate_series(1,20000) g on conflict do nothing;
insert into "TrackPurchase"(id,"studentId","trackId","amountCents",currency,"stripeSessionId","createdAt") select 'tp'||g,'L'||g,(select id from "LearnTrack" where slug='ai-foundations'),29700,'usd','csb'||g,now()-(g%700||' days')::interval from generate_series(1,8000) g on conflict do nothing;
insert into "LessonProgress"("studentId","lessonId","completedAt") select 'L'||s,l.id,now()-(s%400||' days')::interval from generate_series(1,8000) s cross join (select id from "Lesson" order by id limit 25) l on conflict do nothing;
insert into "Order"(id,"orderNumber",email,items,subtotal,total,status,"createdAt","updatedAt") select 'O'||g,'B-'||g,'l'||g||'@big.example.com','[]'::jsonb,4900,4900,(array['paid','fulfilled','pending','refunded'])[1+g%4],now()-(g%900||' days')::interval,now() from generate_series(1,20000) g on conflict do nothing;
insert into "NewsletterSubscriber"(id,email,active,source) select 'ns'||g,'n'||g||'@big.example.com',true,'t' from generate_series(1,20000) g on conflict do nothing;
insert into "PageView"(id,page,origin,device,"sessionId",country,"createdAt",landing,"returning") select 'big'||g,(array['/','/arfa','/store','/tools','/ai-times'])[1+g%5],'direct','desktop','s'||(g/3),'CA',now()-(g%380||' days')::interval,g%3=0,false from generate_series(1,400000) g on conflict do nothing;
analyze;
SQL
cd "$SITE/code"; cat > "$SITE/kit/all-pages.mjs" <<'JS'
import { readdirSync } from "node:fs"; const { login, cookie, OWNER, B } = await import("./lib.mjs");
const own = cookie(await login(OWNER, "Admin-pass-123")), ana = cookie(await login("ana@example.com", "Learn-pass-123", "student"));
const list = (d) => readdirSync("app/" + d, { recursive: true }).filter((f) => f.endsWith("page.tsx") && !f.includes("[")).map((f) => "/" + (d + "/" + f).replace(/\([^)]*\)\//g, "").replace(/\/page\.tsx$/, ""));
const L = [...list("(admin)/admin_pro").map((u) => [u, own]), ...list("learn").map((u) => [u, ana])], out = []; let i = 0;
await Promise.all([0, 1].map(async () => { while (i < L.length) { const [u, c] = L[i++], a = Date.now(); let s; try { const r = await fetch(B + u, { headers: { cookie: c }, signal: AbortSignal.timeout(20000) }); s = r.status; await r.text(); } catch (e) { s = e.name; } out.push([Date.now() - a, s, u]); } }));
out.sort((a, b) => b[0] - a[0]); const bad = out.filter((o) => o[1] !== 200); console.log(`${L.length} pages, ${bad.length} failed`); [...bad, ...out.slice(0, 8)].forEach((o) => console.log(o.join(" "))); process.exit(bad.length ? 1 : 0);
JS
node "$SITE/kit/all-pages.mjs"
