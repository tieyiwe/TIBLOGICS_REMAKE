// Three money rules, checked on every push:
//  - code that opens a checkout closes the buyer's earlier one (onlyOpenCheckout)
//  - code that acts on "paid" asks whether the money went back (isReversed)
//  - code that gives a track asks the same, whoever called it
// Stripe keeps saying "paid" after a refund. A file that needs neither is
// listed here with the reason, so a new one cannot slip in unseen.
//   node scripts/sweep/payment-guards.mjs     (exit 1 when one is missing)
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const root = process.env.SWEEP_ROOT ?? join(import.meta.dirname, "../..");
const RULES = [
  { when: /checkout\.sessions\.create\(/, needs: /onlyOpenCheckout\(/, what: "opens a checkout without onlyOpenCheckout()", except: {
    "app/api/appointments/route.ts": "one booking per time slot, held by the slot lock",
    "lib/learn/scholarship/donations.ts": "a gift may be given twice on purpose",
  } },
  { when: /payment_status/, needs: /isReversed\(/, what: "acts on a paid checkout without isReversed()", except: {
    "app/api/learn/team/confirm/route.ts": "a subscription: access follows its own status",
    "app/api/learn/youth/sponsor/confirm/route.ts": "opens nothing itself: fulfillSponsorship() does",
    "app/api/learn/checkout/confirm/route.ts": "opens nothing itself: recordTrackPurchase() and the subscription status do",
    "lib/learn/youth-sponsor.ts": "the refund marks the sponsorship, and a marked one is never fulfilled",
    "lib/payments/sale-alert.ts": "an email to the team, no access",
  } },
  { when: /INSERT INTO "TrackPurchase"|trackPurchase\.(create|upsert)/, needs: /isReversed\(/, what: "gives a track without isReversed()", except: {} },
];
const files = ["app", "lib"].flatMap((d) => readdirSync(join(root, d), { recursive: true }).map((f) => `${d}/${f}`)).filter((f) => /\.tsx?$/.test(f));
const bad = [];
let seen = 0;
for (const f of files) {
  // Comments and imports do not count.
  const code = readFileSync(join(root, f), "utf8").replace(/^\s*(\/\/|\*|\/\*).*$/gm, "");
  for (const r of RULES) {
    if (!r.when.test(code)) continue;
    seen++;
    if (!r.needs.test(code) && !(f in r.except)) bad.push(`${f}: ${r.what}`);
  }
}
if (seen < 25) throw new Error(`only ${seen} payment files recognised: this check needs updating`);
if (bad.length) {
  console.error(bad.join("\n"));
  process.exit(1);
}
console.log(`payment guards: ${seen} payment steps, all guarded`);
