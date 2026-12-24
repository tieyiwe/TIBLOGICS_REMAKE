# Test sites and proofs for the deep sweep

Local only. A site is a throwaway copy of the platform with its own database, ports and stand-ins for Stripe, email, Claude and outside websites. It writes, deletes, refunds and stops its own mail server. Never point it at the live site or a real key.

```
scripts/sweep/kit/site.sh /tmp/sites 1 make HEAD <template database>
scripts/sweep/kit/site.sh /tmp/sites 1 proofs             # all, or name some
scripts/sweep/kit/site.sh /tmp/sites 1 refresh <commit>   # try another commit
```

Needs Postgres on port 5433 (`PGPORT`), user `postgres`, no password, and Playwright (`PLAYWRIGHT` when it is not found by name). `make` copies the template database; keep the template itself clean.

**The template database holds:** the schema (`npx prisma db push`), the database step run once, the course seed (`POST /api/admin/learn/seed`), and
- learners `ana@example.com` and `ben@example.com` (ids `lrna`, `lrnb`, active plan) and `cam@example.com` (no plan), password `Learn-pass-123`;
- team member `editor@example.com` (id `c1`, `Team-pass-123`) with only `blog:manage` in `StaffAccess`;
- the owner account, password `Admin-pass-123`;
- a published product with a price, a published article, and the published paid event `money-workshop` (5000 cents).

| Proof | What it covers |
|---|---|
| `teams-and-records` | teams, invitations, quizzes, certificates, public pages of suspended learners |
| `children` | parental consent, parent and sponsor links and emails, deletion, export |
| `payments` | every product: pay, repeat, delay, fail, refund, dispute, two tabs |
| `follow-up`, `orders-and-mail` | refunds before delivery, emails when the mail server is down, campaigns |
| `learner-locks` | what a locked child can open or buy, quiz races |
| `links-and-receptionist` | private links, the public chat window, shared ceilings |
| `toolkit` | the monthly allowance under overlapping requests |
| `cohort-seats` | a cohort's seats when learners join at the same moment |
| `team-seats` | a team's seats when the owner lowers the count while invitations go out |
| `admin` | staff permissions, store publishing, invitations |
| `jobs-and-database` | jobs run twice or late, translations, the database step |
| `protections` | older protections that nothing else tests |
| `blind-look` | the news agent's dry run needs a credential; lead details need the Leads permission |
| `news-agent` | the news agent never deletes a published article |
| `outside-sites` | active security tests stay on approved hosts; broken news feeds |

A proof prints `PASS` or `FAIL` per line. One that stops halfway has not passed. When a proof fails, check first that the site runs the commit you think it runs.

`years-of-data.sh <folder>/h<n>` fills a site with 20,000 learners and 400,000 page views and opens every admin and learner page.
