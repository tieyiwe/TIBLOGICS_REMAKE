# Sweep reports

One report per deep sweep, named by date (add `-<area>` for a focused one). The method is in `.claude/skills/deepsweep/SKILL.md`; the scripts are in `scripts/sweep/`. Start a sweep from the last report's "Not covered" and "Not fixed" lists.

`ledger.json` is the sweep's memory: which files were swept, when, how deeply and with what evidence; which ways of looking were tried; every lesson; each sweep's scores. Read it with `node scripts/sweep/map.mjs` and change it only through that script.

The 23 December 2026 sweep came before the ledger. Only what its scripts and proofs demonstrably covered is marked. It has no scores, because no bugs were planted and escaped bugs were not counted.

The method is adapted from the owner's SolomonQuest project, last compared at its commit `96ec3cb` (24 December 2026).

Two parts were rewritten for this platform rather than copied: the school and database rules (now "Rules of this platform" and "Database and deploy") and the rule on helpers.
