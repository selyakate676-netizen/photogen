#!/usr/bin/env bash
# Run as photogen from the built release. No PM2 persistence or cron.
set -euo pipefail
test "$(id -un)" = photogen
test -f .next/BUILD_ID
test -s .env.local
node --env-file=.env.local scripts/verify-production-env.mjs
exec node --env-file=.env.local node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3002
