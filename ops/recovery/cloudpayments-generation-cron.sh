#!/usr/bin/env bash
# Inert until the operator explicitly creates the enable marker.
set -euo pipefail
base=/srv/photogen/shared
test -f "$base/run/cloudpayments-generation.enabled" || exit 0
exec 9>"$base/run/cloudpayments-generation.lock"
/usr/bin/flock -n 9 || exit 0
cd "$base"
# Parse env with Node, never source a backup env as shell code. Pass the
# Authorization header to curl over stdin, not via argv or logs.
/usr/bin/node --env-file=.env.local --input-type=module -e '
const secret = process.env.CLOUDPAYMENTS_GENERATION_CRON_SECRET;
if (!secret || !/^[A-Za-z0-9_-]{32,}$/.test(secret)) process.exit(1);
process.stdout.write(`header = "Authorization: Bearer ${secret}"\n`);
' | /usr/bin/curl --config - --fail --silent --show-error \
  --connect-timeout 5 --max-time 55 --request POST \
  --output /dev/null http://127.0.0.1:3001/api/internal/cloudpayments-generation
