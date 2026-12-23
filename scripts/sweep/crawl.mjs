// Opens every page of the app in a real browser as one role.
//   node scripts/sweep/crawl.mjs <visitor|learner|owner> <en|fr> <width>
// Reports server errors, page errors, sideways scrolling, "undefined"/"NaN" on
// screen, and visible buttons or links without a name. Pages with an id in the
// address are opened with "nope" (their not-found state must hold too); give
// real ones with SWEEP_IDS='{"/learn/lesson/[id]":"<id>"}'. Learner pages use
// the learner's saved language, not the argument.
import { readdirSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { BASE, OUT, ROOT, signIn } from "./lib.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT ?? "playwright");
const [role = "visitor", lang = "en", width = "1440"] = process.argv.slice(2);
const APP = join(ROOT, "app");
const pages = [];
(function walk(dir) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) walk(p);
    else if (n === "page.tsx") pages.push(dir.slice(APP.length).replace(/\/\([^)]+\)/g, "") || "/");
  }
})(APP);

const ids = JSON.parse(process.env.SWEEP_IDS ?? "{}");
const urls = pages
  .map((p) => (ids[p] ? p.replace(/\[\w+\]/, ids[p]) : p.replace(/\[\w+\]/g, "nope")))
  .filter((u) => (role === "owner" ? u.startsWith("/admin_pro") : role === "learner" ? u.startsWith("/learn") : !u.startsWith("/admin_pro") && !u.startsWith("/learn/")));

const jar = await signIn(role);
const browser = await chromium.launch();
const found = [];
let i = 0;
await Promise.all(Array.from({ length: 3 }, async () => {
  const ctx = await browser.newContext({
    viewport: { width: Number(width), height: 900 },
    extraHTTPHeaders: { "x-forwarded-for": `203.0.113.${1 + Math.floor(Math.random() * 250)}` },
  });
  await ctx.addCookies([{ name: "locale", value: lang, url: BASE }, ...Object.entries(jar ?? {}).map(([name, value]) => ({ name, value, url: BASE }))]);
  await ctx.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (r) => r.abort());
  while (i < urls.length) {
    const u = urls[i++];
    const page = await ctx.newPage();
    const notes = [];
    page.on("pageerror", (e) => notes.push("page error: " + String(e).slice(0, 200)));
    try {
      const r = await page.goto(BASE + u, { waitUntil: "load", timeout: 25000 });
      if (r.status() >= 500) notes.push("HTTP " + r.status());
      if (r.status() >= 400 && !u.includes("nope")) notes.push("HTTP " + r.status());
      await page.waitForTimeout(600);
      const look = () => page.evaluate(() => {
        const text = document.body.innerText;
        const el = document.documentElement;
        const named = (e) => e.innerText.trim() || e.getAttribute("aria-label") || e.getAttribute("aria-labelledby") || e.title || e.labels?.length || e.querySelector("[alt]:not([alt='']),[aria-label],title,.sr-only");
        return {
          over: el.scrollWidth - el.clientWidth,
          bad: (text.match(/.{0,25}(\bundefined\b|\bNaN\b|\[object Object\]|Invalid Date).{0,25}/g) ?? []).slice(0, 3),
          unnamed: [...document.querySelectorAll("button,a[href]")].filter((e) => e.offsetParent && e.checkVisibility({ visibilityProperty: true }) && !named(e)).length,
        };
      });
      // A page that forwards elsewhere is read where it lands.
      const d = await look().catch(async () => { await page.waitForLoadState("load"); await page.waitForTimeout(600); return look(); });
      if (d.over > 0) notes.push(`scrolls sideways by ${d.over}px`);
      if (d.bad.length) notes.push("shows " + JSON.stringify(d.bad));
      if (d.unnamed) notes.push(`${d.unnamed} buttons or links without a name`);
    } catch (e) {
      notes.push("did not open: " + String(e).slice(0, 150));
    }
    if (notes.length) found.push({ u, notes });
    await page.close();
  }
}));
await browser.close();
writeFileSync(join(OUT, `crawl-${role}-${lang}-${width}.json`), JSON.stringify(found, null, 1));
console.log(role, lang, width, urls.length, "pages,", found.length, "with something to look at");
for (const f of found) console.log(" ", f.u, "|", f.notes.join(" | "));
process.exit(found.length ? 1 : 0);
