// Every table created while the site runs is in prisma/schema.prisma. The database step
// (app/api/cron/db-prepare) then checks that the schema is in the database.
// A missing one makes Replit's publish offer to drop it from production.
//   node scripts/sweep/runtime-tables.mjs     (exit 1 when one is missing)
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const root = process.env.SWEEP_ROOT ?? join(import.meta.dirname, "../..");
const read = (f) => readFileSync(join(root, f), "utf8");
const schema = read("prisma/schema.prisma");
const known = new Set([...schema.matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm)].map((m) => m[2].match(/@@map\("([^"]+)"\)/)?.[1] ?? m[1]));
const files = ["app", "lib"].flatMap((d) => readdirSync(join(root, d), { recursive: true }).map((f) => `${d}/${f}`)).filter((f) => /\.tsx?$/.test(f));
const bad = [];
let seen = 0;
for (const f of files)
  for (const [, table] of read(f).matchAll(/CREATE TABLE IF NOT EXISTS "(\w+)"/g)) {
    seen++;
    if (!known.has(table)) bad.push(`${table} (${f})`);
  }
if (seen < 100) throw new Error(`only ${seen} runtime tables found: this check needs updating`);
if (bad.length) {
  console.error(`Tables made at runtime but not in prisma/schema.prisma:\n  ${bad.join("\n  ")}`);
  process.exit(1);
}
console.log(`runtime tables: ${seen}, all in the schema`);
