#!/usr/bin/env bash
# Prepared only. Never run before explicit switching approval.
set -Eeuo pipefail
[[ ${1:-} == --approved-switch ]] || { echo 'Explicit switch approval required' >&2; exit 1; }
[[ $EUID -eq 0 && ( $# -eq 3 || $# -eq 4 ) ]] || exit 1
target=$(realpath -e -- "$2")
[[ $(dirname -- "$target") == /srv/photogen/releases ]] || exit 1
[[ ! -L "$2" && -d "$target" ]] || exit 1
[[ -f "$target/.next/BUILD_ID" && $(cat "$target/.next/BUILD_ID") == "$3" ]] || exit 1
# A temporary bind mount used by the RC test is NOT a permanent release dependency.
test -f "$target/node_modules/next/dist/bin/next"
test -s /srv/photogen/shared/.env.local
test "$(readlink -f -- "$target/.env.local")" = /srv/photogen/shared/.env.local
previous=$(readlink -f /srv/photogen/current || true)
if [[ -z "$previous" || $(dirname -- "$previous") != /srv/photogen/releases ]]; then
  [[ $# -eq 4 ]] || { echo 'Initial promotion requires explicit fourth rollback-release argument' >&2; exit 1; }
  previous=$(realpath -e -- "$4")
fi
[[ $(dirname -- "$previous") == /srv/photogen/releases && "$previous" != "$target" ]] || exit 1
test -f "$previous/node_modules/next/dist/bin/next"
test -f "$previous/.next/BUILD_ID"
for release in "$target" "$previous"; do
  test ! -L "$release/node_modules"
  case "$(readlink -f "$release/node_modules/next/dist/bin/next")" in
    "$release/node_modules/"*) ;;
    *) echo 'Dependencies must be self-contained' >&2; exit 1 ;;
  esac
  test "$(readlink -f "$release/.env.local")" = /srv/photogen/shared/.env.local
done
pm2_as_app() { /usr/sbin/runuser -u photogen -- /usr/bin/env -i HOME=/home/photogen PATH=/usr/bin:/bin PM2_HOME=/home/photogen/.pm2 RECOVERY_GENERATION_MODE= /usr/bin/pm2 "$@"; }
switch_link() {
  ln -sfn "$1" /srv/photogen/.current.next
  mv -Tf /srv/photogen/.current.next /srv/photogen/current
}
start_loopback() {
  pm2_as_app delete photogen >/dev/null 2>&1 || true
  pm2_as_app start /usr/bin/node --name photogen --interpreter none --cwd /srv/photogen/current \
    --max-restarts 3 --restart-delay 5000 \
    --output /dev/null --error /dev/null -- \
    --env-file=/srv/photogen/shared/.env.local \
    /srv/photogen/current/node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3001
}
healthy() {
  for attempt in $(seq 1 30); do
    if curl --fail --silent --max-time 3 http://127.0.0.1:3001/login >/dev/null; then return 0; fi
    sleep 1
  done
  return 1
}
rollback() {
  trap - ERR INT TERM
  switch_link "$previous"
  if ! start_loopback; then
    echo 'ROLLBACK_START_FAILED; keep public access closed' >&2
    exit 1
  fi
  if healthy; then
    echo 'Previous release restored and healthy; inspect before any further action' >&2
  else
    echo 'ROLLBACK_HEALTH_FAILED; keep public access closed' >&2
  fi
  exit 1
}
trap rollback ERR INT TERM
switch_link "$target"
start_loopback
healthy
trap - ERR INT TERM
echo 'Release switched on loopback only; persistence and public access not enabled'
