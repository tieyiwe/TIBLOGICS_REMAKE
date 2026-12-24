// Calls every API handler as one role with empty, broken and hostile bodies.
//   node scripts/sweep/api-matrix.mjs <visitor|noplan|learner|member|owner>
// Fails on any 5xx except 503 ("not configured"). Lists admin routes that did
// not refuse a visitor or learner: check each one by hand. Clear the RateLimit
// table between roles. Local test site only (see lib.mjs).
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { BASE, OUT, ROOT, header, signIn } from "./lib.mjs";

const role = process.argv[2] ?? "visitor";
const API = join(ROOT, "app/api");
const files = [];
(function walk(dir) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) walk(p);
    else if (/^route\.tsx?$/.test(n)) files.push(p);
  }
})(API);

// Would sign the tester out, change its password or start a job.
const SKIP = /\/auth\/|logout|sign-?out|\/cron\/|indexnow|video|sync-db|change-password|recover-password|revoke|sessions/;
const BODIES = [
  "{}",
  "null",
  "[1]",
  '{"id":5,"email":{"a":1},"name":["x"],"title":7,"slug":{},"status":"zz","items":"x","amount":-5,"action":"nope","message":9,"text":[],"url":{},"ids":"x","key":5}',
  "{bad",
];

const jobs = [];
for (const f of files) {
  const src = readFileSync(f, "utf8");
  const route = "/api" + f.slice(API.length).replace(/\/route\.tsx?$/, "");
  if (SKIP.test(route) && role !== "visitor") continue;
  const methods = new Set([
    ...[...src.matchAll(/export\s+(?:async\s+function\s+|const\s+)(GET|POST|PUT|PATCH|DELETE)\b/g)].map((m) => m[1]),
    ...[...src.matchAll(/export \{([^}]*)\}/g)].flatMap((m) => m[1].match(/GET|POST|PUT|PATCH|DELETE/g) ?? []),
  ]);
  const url = route.replace(/\[\.\.\.\w+\]/g, "x").replace(/\[\w+\]/g, "nope-id");
  for (const m of methods) for (const b of m === "GET" ? [undefined] : BODIES) jobs.push({ route, m, url, b });
}

const jar = await signIn(role);
const out = [];
let n = 0;
async function one({ route, m, url, b }) {
  const k = n++;
  try {
    const r = await fetch(BASE + url, {
      method: m,
      redirect: "manual",
      signal: AbortSignal.timeout(20000),
      headers: {
        "x-forwarded-for": `198.51.${k % 250}.${((k >> 8) % 250) + 1}`,
        origin: BASE,
        ...(jar ? { cookie: header(jar) } : {}),
        ...(b !== undefined ? { "content-type": "application/json" } : {}),
      },
      body: b,
    });
    out.push({ route, m, b: b?.slice(0, 12), s: r.status, t: (await r.text()).slice(0, 160) });
  } catch (e) {
    out.push({ route, m, b: b?.slice(0, 12), s: 0, t: String(e) });
  }
}
let i = 0;
await Promise.all(Array.from({ length: 8 }, async () => { while (i < jobs.length) await one(jobs[i++]); }));
writeFileSync(join(OUT, `api-${role}.json`), JSON.stringify(out));

const count = {};
for (const o of out) count[o.s] = (count[o.s] ?? 0) + 1;
console.log(role, out.length, "calls", JSON.stringify(count));
const broken = out.filter((o) => (o.s >= 500 && o.s !== 503) || o.s === 0);
for (const o of broken) console.log("BROKEN", o.s, o.m, o.route, o.b ?? "", o.t);
if (role !== "owner" && role !== "member") {
  const open = new Set(out.filter((o) => o.route.startsWith("/api/admin") && ![401, 403].includes(o.s)).map((o) => `${o.m} ${o.route} ${o.s}`));
  for (const o of open) console.log("CHECK (admin route did not refuse)", o);
}
process.exit(broken.length ? 1 : 0);
