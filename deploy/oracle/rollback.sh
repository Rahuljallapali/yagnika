#!/usr/bin/env bash
# Put the site back on the release before the current one (no build, takes seconds).
#   bash /srv/yagnika/repo/deploy/oracle/rollback.sh
set -euo pipefail
APP=/srv/yagnika
CUR=$(readlink -f "$APP/current")
PREV=$(ls -1dt "$APP"/releases/*/ | sed 's:/*$::' | grep -vxF "$CUR" | head -n 1 || true)
[ -n "$PREV" ] || { echo "No earlier release on disk."; exit 1; }
echo "==> $(basename "$CUR")  ->  $(basename "$PREV")"
ln -sfn "$PREV" "$APP/current"
sudo -n systemctl restart yagnika-web
echo "==> Done. Check https://www.yagnika.co.in"
