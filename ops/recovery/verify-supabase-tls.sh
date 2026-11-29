#!/usr/bin/env bash
# No password/API key. Supply only the CA downloaded through the trusted Dashboard.
set -euo pipefail
[[ $# -eq 1 && -r "$1" ]] || { echo 'Usage: verify-supabase-tls.sh /trusted/path/root.crt' >&2; exit 1; }
host=aws-1-eu-west-1.pooler.supabase.com
if output=$(timeout 15 openssl s_client -starttls postgres -connect "$host:5432" \
  -servername "$host" -verify_hostname "$host" -CAfile "$1" -verify_return_error </dev/null 2>&1); then
  if [[ "$output" == *'Verify return code: 0 (ok)'* ]]; then
    echo 'POOLER_TLS_CHAIN_AND_HOSTNAME=PASS'; exit 0
  fi
fi
echo 'POOLER_TLS_VERIFY_FAILED; do not bypass verification' >&2
exit 1
