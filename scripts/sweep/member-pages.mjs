// Every page of the learner area asks for itself who may open it. The shared
// layout does not run again when a learner moves between pages in the app.
//   node scripts/sweep/member-pages.mjs     (exit 1 when a page has no guard)
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const dir = join(process.env.SWEEP_ROOT ?? join(import.meta.dirname, "../.."), "app/learn/(member)");
// A locked child or a learner without a plan still manages their own account.
const OPEN = ["account/page.tsx"];
const pages = readdirSync(dir, { recursive: true }).filter((f) => /(^|\/)page\.tsx$/.test(f));
if (pages.length < 25) throw new Error(`only ${pages.length} member pages found: this check needs updating`);
const bad = pages.filter((f) => !OPEN.includes(f) && !/await (requireMemberPage|requireOpenPage)\(\)/.test(readFileSync(join(dir, f), "utf8").replace(/^\s*\/\/.*$/gm, "")));
if (bad.length) {
  console.error(`Learner pages without requireMemberPage() or requireOpenPage():\n  ${bad.join("\n  ")}`);
  process.exit(1);
}
console.log(`member pages: ${pages.length}, each with its own guard`);
