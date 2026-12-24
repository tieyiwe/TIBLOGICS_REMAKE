// Every page whose address holds a private token must have its rule in
// lib/analytics/paths.ts, so the token never reaches the page-view table.
//   node scripts/sweep/private-links.mjs     (exit 1 when one is missing)
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, "../..");
const rules = readFileSync(join(root, "lib/analytics/paths.ts"), "utf8").replace(/^\s*\/\/.*$/gm, "");
const list = (name) => rules.match(new RegExp(`const ${name}[^=]*= \\[([\\s\\S]*?)\\];`))?.[1] ?? "";
const res = [...(list("SKIP") + list("PATTERNS")).matchAll(/\/(\^(?:\\\/|[^/\n]|\/(?=\]))+)\/(?=[,\s]|$)/g)].map((m) => new RegExp(m[1]));
if (res.length < 20) throw new Error(`only ${res.length} rules read from lib/analytics/paths.ts: this check needs updating`);

const pages = [];
(function walk(dir, url) {
  for (const e of readdirSync(join(root, dir), { withFileTypes: true })) {
    if (!e.isDirectory() || (dir === "app" && e.name === "api")) continue;
    const seg = /^\(.*\)$/.test(e.name) ? "" : `/${e.name}`;
    if (/^\[.*token.*\]$/i.test(e.name)) pages.push(url + seg);
    walk(join(dir, e.name), url + seg);
  }
})("app", "");

// Words between dashes: the shape the generic rule takes for a readable name.
const missing = pages.filter((p) => !res.some((r) => r.test(p.replace(/\[[^\]]+\]/g, "Ab3x-word-Zk9"))));
if (missing.length) {
  console.error(`Private pages with no rule in lib/analytics/paths.ts:\n  ${missing.join("\n  ")}`);
  process.exit(1);
}
console.log(`private links: ${pages.length} pages with a token in their address, all masked`);
