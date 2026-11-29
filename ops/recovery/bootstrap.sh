#!/usr/bin/env bash
# Run explicitly as root on a prepared Ubuntu 24.04/26.04 VPS. Does not deploy the app.
set -euo pipefail
[[ $EUID -eq 0 ]] || { echo 'Run as root' >&2; exit 1; }
source /etc/os-release
[[ $ID == ubuntu && ( $VERSION_ID == 24.04 || $VERSION_ID == 26.04 ) ]] || {
  echo 'Supported target: Ubuntu 24.04/26.04' >&2; exit 1;
}
# Base security is already prepared: validate, never recreate users/swap/UFW.
test "$(dpkg --print-architecture)" = amd64
id photogen >/dev/null
if id -nG photogen | tr ' ' '\n' | grep -qx sudo; then exit 1; fi
swapon --noheadings --show=NAME | grep -qx /swapfile
test "$(stat -c %s /swapfile)" -eq 2147483648
ufw status | grep -q '^Status: active'
# Firewall rules must already allow only SSH. This script never changes them.
# Reserve space for OS tools; build/release capacity is checked separately.
test "$(df -Pk / | awk 'NR==2 {print $4}')" -ge 6291456
export DEBIAN_FRONTEND=noninteractive
apt-get -o APT::Update::Error-Mode=any update
apt-get install -y --no-install-recommends ca-certificates curl gnupg git build-essential python3 nginx certbot
systemctl disable --now nginx
install -d -m 0755 /etc/apt/keyrings
key_file=$(mktemp)
trap 'rm -f "$key_file"' EXIT
curl --fail --silent --show-error --location \
  https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key -o "$key_file"
gpg --batch --yes --dearmor -o /etc/apt/keyrings/nodesource.gpg "$key_file"
chmod 0644 /etc/apt/keyrings/nodesource.gpg
printf '%s\n' 'deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_24.x nodistro main' \
  > /etc/apt/sources.list.d/nodesource.list
apt-get update
apt-get install -y --no-install-recommends nodejs
node -e 'if (process.versions.node.split(".")[0] !== "24") process.exit(1)'
node --env-file=/dev/null -e 'process.exit(0)'
npm install --global pm2@6
test -x /usr/bin/pm2
install -d -o photogen -g photogen -m 0750 /srv/photogen \
  /srv/photogen/releases /srv/photogen/shared
install -d -o photogen -g photogen -m 0700 /home/photogen/.ssh /home/photogen/.pm2
# Never truncate an existing production env file.
if [[ ! -e /srv/photogen/shared/.env.local ]]; then
  install -o photogen -g photogen -m 0600 /dev/null /srv/photogen/shared/.env.local
fi
env PATH=/usr/bin:/bin /usr/bin/pm2 startup systemd -u photogen --hp /home/photogen
echo 'Bootstrap complete. Configure SSH keys, env and first release using README.md.'
