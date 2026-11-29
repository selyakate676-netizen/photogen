#!/usr/bin/env bash
set -euo pipefail

APP_ROOT=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
ENV_FILE="$APP_ROOT/.env.local"
NODE_BIN=$(command -v node)
PORT=${PORT:-3001}

if [ ! -s "$ENV_FILE" ]; then
  echo "[production-env] BLOCKED: $ENV_FILE is missing or empty" >&2
  exit 1
fi

# Never trust stale managed values retained by PM2 between releases.
CLEAN_ENV=(
  /usr/bin/env
  -u SUPABASE_SERVICE_ROLE_KEY
  -u REPLICATE_API_TOKEN
  -u S3_ACCESS_KEY
  -u S3_SECRET_KEY
  -u NEXT_PUBLIC_SUPABASE_URL -u NEXT_PUBLIC_SUPABASE_ANON_KEY
  -u NEXT_PUBLIC_SITE_URL -u NEXT_PUBLIC_YANDEX_METRIKA_ID
  -u S3_ENDPOINT -u S3_REGION -u S3_BUCKET_NAME
  -u REPLICATE_WEBHOOK_SIGNING_SECRET -u CLOUDPAYMENTS_API_SECRET
  -u NEXT_PUBLIC_CLOUDPAYMENTS_PUBLIC_ID -u CLOUDPAYMENTS_GENERATION_CRON_SECRET
  -u CLOUDPAYMENTS_RUB_CHECKOUT_MODE -u CLOUDPAYMENTS_RUB_CHECKOUT_TEST_USER_IDS
  -u PINTEREST_FEED_HMAC_SECRET -u OPENAI_API_KEY -u DATABASE_URL
  -u AI_PIPELINE_MODE -u AI_GENERATION_MODEL
)

"${CLEAN_ENV[@]}" "$NODE_BIN" --env-file="$ENV_FILE" \
  "$APP_ROOT/scripts/verify-production-env.mjs"

cd "$APP_ROOT"
exec "${CLEAN_ENV[@]}" "$NODE_BIN" --env-file="$ENV_FILE" \
  "$APP_ROOT/node_modules/next/dist/bin/next" start --hostname 127.0.0.1 -p "$PORT"
