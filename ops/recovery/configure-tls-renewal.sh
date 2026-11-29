#!/usr/bin/env bash
# FUTURE ONLY. Run verified root-owned kit from /root after public HTTP01 approval.
set -euo pipefail
[[ $EUID -eq 0 && $# -eq 1 && $1 == --approved-http01 ]] || exit 1
kit=$(dirname -- "$(realpath -e -- "$0")")
[[ "$kit" == /root/* ]] || { echo 'Use a verified root-owned kit under /root' >&2; exit 1; }
hook="$kit/tls-renewed.sh"
test "$(stat -c %u "$hook")" = 0
test -d /var/www/letsencrypt
test -s /etc/letsencrypt/renewal/photogenlab.ru.conf
/usr/sbin/nginx -t
# This script never opens a port, installs a site or modifies DNS/private-key modes.
install -d -m 0755 /etc/letsencrypt/renewal-hooks/deploy
install -o root -g root -m 0755 "$hook" /etc/letsencrypt/renewal-hooks/deploy/photogen-nginx
certbot reconfigure --cert-name photogenlab.ru --webroot \
  --webroot-path /var/www/letsencrypt --non-interactive
certbot renew --cert-name photogenlab.ru --dry-run --run-deploy-hooks --non-interactive
# Enable only after external ACME validation and deploy-hook test succeed.
systemctl enable --now certbot.timer
systemctl is-enabled --quiet certbot.timer
systemctl is-active --quiet certbot.timer
echo 'TLS_RENEWAL_CONFIGURED_AND_STAGING_TESTED'
