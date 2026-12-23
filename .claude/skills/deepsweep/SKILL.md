---
name: deepsweep
description: Deep sweep of the TIBLOGICS platform (site, tools, ARFA AI Academy, admin) for bugs, security holes, data leaks, money errors and broken features. Every finding is fixed, proven by a check that failed before and passes after, and reported in docs/sweeps. Use whenever the owner says "deepsweep", "deep sweep", "run a deepsweep" or any misspelling, optionally with an area ("deepsweep payments").
---

# deepsweep

**Run it:** "deepsweep" covers the whole platform; "deepsweep <area>" covers that area and everything that touches it.

**Goal:** find what is broken, fix it with proof, and leave the platform better tested. Trust nothing: not earlier reports, code comments, passing tests, or your own summaries.

**Offer it** (never start it unasked) after a large feature or a change to access, payments, deletion, new routes or new tables.

**This file grows.** When a bug turns up that no line here covers, add a general check under "Lessons learned" in the same commit as the fix.

## 0. Baseline first

1. Read `CLAUDE.md`, `docs/SECURITY-CHECKLIST.md` and the last report in `docs/sweeps/`. What it lists as not covered or not fixed comes first.
2. Write down, before changing anything: `npx tsc --noEmit -p .`, `npm run build`, `node scripts/audit-api-routes.mjs --strict`, `npm audit`, the database step (`/api/cron/db-prepare`), and the three sweep scripts below.
3. List what changed since the last sweep (`git log`). New code gets the hardest look.

## 1. The cast

Visitor · learner without a plan · learner with one track · learner with everything · suspended learner · youth learner and parent · organization manager · team member with a single permission · admin · owner. EN and FR, 1440 and 390 px.

## 2. The scripts (local test site only; they write and delete)

```
node scripts/sweep/api-matrix.mjs <visitor|noplan|learner|member|owner>
node scripts/sweep/crawl.mjs <visitor|learner|owner> <en|fr> <1440|390>
node --import ./scripts/sweep/ts-hooks.mjs scripts/sweep/hostile-pages.mjs
```

Accounts and options are described at the top of `scripts/sweep/lib.mjs`. Use a throwaway Postgres and stand-ins for Stripe, email and Claude. Empty the `RateLimit` table between runs. Run independent parts at the same time.

Green scripts are the floor. Most serious findings come from reading the code with these questions.

## 3. Questions for every feature

- **Access:** can someone reach another person's record by changing an id or a link? Does the page check access itself, or only its layout? Does access end when the plan, payment or role ends?
- **Money:** double click, two tabs, a late or repeated Stripe event, a refund and then the old success link, a failure after the money is taken.
- **Email:** can a stranger make us write to someone else? How often? With their words in it? What happens when the mail server is down? Does it go to people who cancelled, were refunded or suspended?
- **AI:** is the allowance counted after validation, given back on failure, and capped for everyone together?
- **Time:** time zones, events that ended, jobs that skipped a day, dates that do not exist.
- **Together:** the same action 10 times at once.
- **Lifecycle:** what survives deletion? Is it in the export?
- **Honesty:** does the screen say "saved", "sent", "confirmed" or "nothing found" when it is not true?
- **Outside pages:** a hostile website given to a scanner (size, nesting, redirects, private addresses).

## 4. Fix

1. Reproduce it: a check that fails.
2. Fix the cause, and every other place with the same pattern.
3. Run the check again, then look for what the fix could break.

## 5. Finish

Rerun everything in section 2 on a production build. Write `docs/sweeps/<date>.md`: findings with severity and proof, before and after numbers, what was not covered, what was not fixed, decisions for the owner. Then follow the delivery routine in `CLAUDE.md`.

## Lessons learned

- **A guard that lives only in a layout:** in-app navigation skips the layout. Each member page calls `requireMemberPage()`.
- **Stripe keeps `paid` for ever:** a refunded session still says paid. Ask `isReversed()` before giving access.
- **Two open checkouts for one thing:** `onlyOpenCheckout()` expires the earlier one.
- **Public lists built from whole rows:** the public events list returned the private meeting link. Select fields; never return the row.
- **Pages made static at build time:** an event created after the build answered 500. Open something created after the build.
- **Regular expressions on a stranger's HTML:** some froze the server for minutes. Use `lib/html/tame.ts` first and rerun the hostile pages.
- **`req.json()` on an empty, broken or `null` body:** use `jsonObject()` or `readBody()` from `lib/http/body.ts`; for writes, `refusedWrite()` from `lib/http/db-error.ts`.
- **Check then write:** "is this slot free?" followed by an insert lets two people in. Use a transaction with a lock.
- **Long sends that stop halfway:** record each recipient before sending, so a restart continues and never repeats.
- **Email limits per sender only:** also limit per recipient, for every address in the form.
- **Swallowed failures:** `.catch(() => {})` around a save the person is told succeeded.
- **An unreadable AI answer treated as "nothing found":** it must be an error.
- **Tests that lie:** a missing test secret, a stale `.next/types`, a script that reuses a deleted account. Check the harness before calling it a bug, and the other way round.
