#!/usr/bin/env bash
# One-time setup of a fresh Oracle Ubuntu 24.04 (ARM) server for the Yagnika website.
# Run as the default `ubuntu` user:  bash setup-server.sh
# Safe to run again: each step checks what is already done.
set -euo pipefail
[ "$(id -un)" = "ubuntu" ] || { echo "Run this as the ubuntu user."; exit 1; }
HERE=$(cd "$(dirname "$0")" && pwd)

echo "==> System updates, time zone, automatic security updates"
sudo timedatectl set-timezone Asia/Kolkata
sudo apt-get update -q
sudo DEBIAN_FRONTEND=noninteractive apt-get upgrade -yq
sudo DEBIAN_FRONTEND=noninteractive apt-get install -yq git curl gnupg ca-certificates unattended-upgrades iptables-persistent netfilter-persistent
sudo dpkg-reconfigure -f noninteractive unattended-upgrades

echo "==> Node.js 24"
if ! node -v 2>/dev/null | grep -q '^v24\.'; then
  curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
  sudo apt-get install -yq nodejs
fi
node -v

echo "==> Caddy (web server / HTTPS)"
if ! command -v caddy >/dev/null; then
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list >/dev/null
  sudo apt-get update -q
  sudo apt-get install -yq caddy
fi

echo "==> Open ports 80 and 443 in the server firewall (Oracle images block them by default)"
if ! sudo iptables -C INPUT -p tcp -m multiport --dports 80,443 -m conntrack --ctstate NEW -j ACCEPT 2>/dev/null; then
  sudo iptables -I INPUT -p tcp -m multiport --dports 80,443 -m conntrack --ctstate NEW -j ACCEPT
  sudo netfilter-persistent save
fi

echo "==> App user and folders"
id yagnika >/dev/null 2>&1 || sudo useradd --create-home --shell /bin/bash yagnika
sudo mkdir -p /srv/yagnika/releases /srv/yagnika/shared /etc/caddy/certs
sudo chown -R yagnika:yagnika /srv/yagnika
sudo touch /srv/yagnika/shared/.env.production.local
sudo chown yagnika:yagnika /srv/yagnika/shared/.env.production.local
sudo chmod 600 /srv/yagnika/shared/.env.production.local
# The app user may restart the website, nothing else
echo 'yagnika ALL=(root) NOPASSWD: /usr/bin/systemctl restart yagnika-web' | sudo tee /etc/sudoers.d/yagnika-web >/dev/null
sudo chmod 440 /etc/sudoers.d/yagnika-web
sudo visudo -cf /etc/sudoers.d/yagnika-web

echo "==> Website service and Caddy config"
sudo cp "$HERE/yagnika-web.service" /etc/systemd/system/yagnika-web.service
sudo systemctl daemon-reload
sudo systemctl enable yagnika-web >/dev/null
sudo cp "$HERE/Caddyfile" /etc/caddy/Caddyfile

echo
echo "Done. Next: guide step D3 (connect the server to GitHub)."
