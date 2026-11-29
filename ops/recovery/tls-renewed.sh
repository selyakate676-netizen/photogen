#!/usr/bin/env bash
# Deploy hook only, installed as root after renewal configuration approval.
set -euo pipefail
/usr/sbin/nginx -t
/usr/bin/systemctl reload nginx
