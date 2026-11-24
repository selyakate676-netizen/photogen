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
apt-get install -y ca-certificates curl gnupg git build-essential nginx certbot openssh-server sudo iproute2 ufw util-linux
# Refuse to replace unknown swap configuration or files.
if ! swapon --noheadings --show=NAME | grep -qx /swapfile; then
  if [[ -e /swapfile ]] || swapon --noheadings --show=NAME | grep -q .; then
    echo 'Inspect existing swap manually; refusing to replace it.' >&2; exit 1
  fi
  test "$(df -Pk / | awk 'NR==2 {print $4}')" -ge 4194304
  dd if=/dev/zero of=/swapfile bs=1M count=2048 status=none
  chmod 0600 /swapfile
  mkswap /swapfile >/dev/null
  swapon /swapfile
fi
test "$(stat -c %s /swapfile)" -eq 2147483648
grep -Eq '^/swapfile[[:space:]]+none[[:space:]]+swap[[:space:]]' /etc/fstab || \
  printf '/swapfile none swap sw 0 0\n' >> /etc/fstab
# Preserve existing rules. Permit every configured SSH port and this session's
# destination port BEFORE enabling UFW. Keep the console and session open.
sshd -t
mapfile -t ssh_ports < <(sshd -T | awk '$1=="port" {print $2}')
test "${#ssh_ports[@]}" -gt 0
if [[ -n ${SSH_CONNECTION:-} ]]; then
  read -r _ _ _ session_port <<< "$SSH_CONNECTION"
  ssh_ports+=("$session_port")
fi
for ssh_port in "${ssh_ports[@]}"; do
  [[ $ssh_port =~ ^[0-9]+$ ]]
  case "$ssh_port" in 80|443|3001|3002) echo 'SSH port conflicts with recovery firewall' >&2; exit 1;; esac
  ufw insert 1 allow "$ssh_port/tcp"
done
# Fail closed even if old broad allow rules exist (IPv4 and IPv6).
ufw insert 1 deny 3001:3002/tcp
ufw insert 1 deny 80/tcp
ufw insert 1 deny 443/tcp
ufw default deny incoming
ufw default allow outgoing
ufw --force enable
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
