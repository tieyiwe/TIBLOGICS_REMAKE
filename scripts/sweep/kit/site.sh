#!/bin/bash
# One throwaway test site, for the sweep's proofs. LOCAL ONLY: fake keys, its
# own worktree, database, ports and stand-ins for Stripe, email and Claude.
#
#   site.sh <folder> <n> make <git ref> <template database>   worktree, database copy, build, start
#   site.sh <folder> <n> refresh <git ref>                    move to another commit, build, start
#   site.sh <folder> <n> start                                stand-ins (if down) and the app
#   site.sh <folder> <n> proofs [name ...]                    run the proofs (all when none is named)
#   site.sh <folder> <n> stop                                 stop what this site started
#
# n is 1 to 9: app on 510n, stand-ins on 122n0, 123n0 and 121n5. PGPORT is
# the throwaway Postgres (default 5433, user postgres, no password). What the
# template database must hold is in README.md. Never uses pkill: other sites
# may be running beside this one.
set -e
HOME_DIR=$(realpath -m "$1"); N=$2; CMD=$3; shift 3
KIT=$(cd "$(dirname "$0")" && pwd); REPO=$(cd "$KIT/../../.." && pwd); PG=${PGPORT:-5433}
[[ $N =~ ^[1-9]$ ]] || { echo "n is 1 to 9"; exit 1; }
D=$HOME_DIR/h$N; DB=h$N; mkdir -p "$D"
fill() { sed "s#__SITE__#$D#g; s/__PORT__/510$N/g; s/__STRIPE__/122${N}0/g; s/__CLAUDE__/123${N}0/g; s/__SMTP__/121${N}5/g; s/__PGPORT__/$PG/g; s/__DB__/$DB/g" "$1"; }
kit() { mkdir -p "$D/mocks" "$D/kit"; for f in "$KIT"/mocks/*; do fill "$f" > "$D/mocks/$(basename "$f")"; done; for f in "$KIT"/proofs/*; do fill "$f" > "$D/kit/$(basename "$f")"; done; fill "$KIT/env.sh" > "$D/env.sh"; }
halt() { for p in app claude smtp stripe; do f=$D/$p.pid; [ $p = app ] || f=$D/mocks/$p.pid; [ -f "$f" ] && kill "$(cat "$f")" 2>/dev/null; rm -f "$f"; done
  # Whatever still holds this site's own ports (a proof restarts the mail server itself).
  for p in 510$N 122${N}0 123${N}0 121${N}5; do fuser -k "$p/tcp"; done; sleep 1; } > /dev/null 2>&1
start() {
  kit; halt || true; . "$D/env.sh"
  for m in claude stripe smtp; do setsid nohup node "$D/mocks/$m.cjs" > "$D/mocks/$m.log" 2>&1 & echo $! > "$D/mocks/$m.pid"; done
  sleep 1; for m in claude stripe smtp; do kill -0 "$(cat "$D/mocks/$m.pid")" || { echo "stand-in $m did not start"; tail -5 "$D/mocks/$m.log"; exit 1; }; done
  touch "$D/mocks/mail.jsonl"; cd "$D/code"
  NODE_OPTIONS="--require $D/mocks/net.cjs" NODE_ENV=production setsid nohup node scripts/serve.mjs > "$D/app.log" 2>&1 & echo $! > "$D/app.pid"
  for _ in $(seq 60); do curl -s -o /dev/null "localhost:510$N/" && break; sleep 1; done
  curl -s -m 100 -H "Authorization: Bearer $CRON_SECRET" "localhost:510$N/api/cron/db-prepare" | cut -c1-200; echo
}
build() {
  kit; . "$D/env.sh"; cd "$D/code"; npx prisma generate > /dev/null 2>&1
  # Two builds at a time across all sites, so the machine stays usable.
  exec 8> "$HOME_DIR/l1" 9> "$HOME_DIR/l2"; flock -n 8 || flock 9
  rm -rf .next/types; npm run build > "$D/build.log" 2>&1 || { tail -20 "$D/build.log"; exit 1; }
  exec 8>&- 9>&-; echo "h$N built $(git rev-parse --short HEAD)"
}
case $CMD in
  make)
    git -C "$REPO" worktree add -q --detach "$D/code" "$(git -C "$REPO" rev-parse "$1")"; cp -r "$REPO/node_modules" "$D/code/node_modules"
    psql -qh 127.0.0.1 -p "$PG" -U postgres postgres -c "CREATE DATABASE $DB TEMPLATE $2"
    build; start ;;
  refresh) git -C "$D/code" checkout -q --detach "$(git -C "$REPO" rev-parse "$1")"; build; start ;;
  start) start ;;
  stop) halt || true ;;
  proofs)
    [ $# -gt 0 ] || set -- teams-and-records children payments follow-up learner-locks links-and-receptionist toolkit cohort-seats team-seats admin orders-and-mail jobs-and-database protections blind-look news-agent outside-sites
    for p in "$@"; do
      psql -qh 127.0.0.1 -p "$PG" -U postgres "$DB" -c 'DELETE FROM "RateLimit"'; cd "$D/code"
      timeout 280 node --import ./scripts/sweep/ts-hooks.mjs "$D/kit/$p.mjs" > "$D/$p.out" 2>&1 && r=0 || r=$?
      # A proof that stops halfway has not passed, whatever it printed.
      echo "$p: $(grep -c ^PASS "$D/$p.out") passed, $(grep -c ^FAIL "$D/$p.out") failed$(grep -qE "[0-9]+ passed" "$D/$p.out" && [ $r = 0 ] || echo ", STOPPED EARLY (exit $r)")"
      grep -E "^FAIL|Error:" "$D/$p.out" | cut -c1-300 || true
    done ;;
  *) echo "unknown command $CMD"; exit 1 ;;
esac
