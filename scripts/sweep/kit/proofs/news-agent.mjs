// Round 5 (blind look): the news agent never deletes a published article.
// Its clean-up pass removed, for good, any AI-written article whose title
// named 2024 or 2025, on every authorised call. Rerunnable.
import { B, q, t, done } from "./h.mjs";

const ids = ["r5stale", "r5staff"];
const clean = () => q(`DELETE FROM "BlogPost" WHERE id IN ('r5stale','r5staff'); DELETE FROM "AdminSettings" WHERE key='blog_refresh_lock'`);
clean();
q(`INSERT INTO "BlogPost"(id,slug,title,excerpt,content,category,"readingTime",published,"aiGenerated","sourceUrl","updatedAt") VALUES
   ('r5stale','r5-chip-rules','Court overturns the 2025 chip export rules','x','<p>Body</p><div class="tips-section"></div>','industry',1,true,true,'https://news.example/r5',now()),
   ('r5staff','r5-staff-2025','What we learned in 2025','x','<p>Body</p><div class="tips-section"></div>','industry',1,true,false,NULL,now())`);
try {
  const r = await fetch(B + "/api/blog/auto-refresh", { headers: { authorization: "Bearer cron-test" } });
  t("A1 the scheduled run answers", r.status === 200, r.status);
  const left = q(`SELECT id||':'||published FROM "BlogPost" WHERE id IN ('r5stale','r5staff') ORDER BY id`).split("\n");
  t("A2 an article whose title names 2025 is still there and still published", left.some((x) => /^r5stale:t/.test(x)), left);
  t("A3 so is the staff-written one", left.some((x) => /^r5staff:t/.test(x)), left);
  const page = await fetch(B + "/ai-times/r5-chip-rules");
  t("A4 its page still opens", page.status === 200, page.status);
} finally {
  clean();
}
done();
