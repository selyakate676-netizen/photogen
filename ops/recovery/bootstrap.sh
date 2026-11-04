#!/usr/bin/env bash
# Run explicitly as root on a clean Ubuntu 24.04 VPS. Does not deploy the app.
set -euo pipefail
[[ $EUID -eq 0 ]] || { echo 'Run as root' >&2; exit 1; }
source /etc/os-release
[[ $ID == ubuntu && $VERSION_ID == 24.04 ]] || {
  echo 'Supported target: Ubuntu 24.04' >&2; exit 1;
}
export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get install -y ca-certificates curl gnupg git build-essential nginx certbot openssh-server sudo iproute2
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
apt-get install -y nodejs
node -e 'if (process.versions.node.split(".")[0] !== "24") process.exit(1)'
node --env-file=/dev/null -e 'process.exit(0)'
npm install --global pm2@6
test -x /usr/bin/pm2
if ! id photogen >/dev/null 2>&1; then
  useradd --create-home --shell /bin/bash photogen
fi
install -d -o photogen -g photogen -m 0750 /srv/photogen \
  /srv/photogen/releases /srv/photogen/shared
install -d -o photogen -g photogen -m 0700 /home/photogen/.ssh /home/photogen/.pm2
# Never truncate an existing production env file.
if [[ ! -e /srv/photogen/shared/.env.local ]]; then
  install -o photogen -g photogen -m 0600 /dev/null /srv/photogen/shared/.env.local
fi
env PATH=/usr/bin:/bin /usr/bin/pm2 startup systemd -u photogen --hp /home/photogen
echo 'Bootstrap complete. Configure SSH keys, env and first release using README.md.'
