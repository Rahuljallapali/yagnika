#!/usr/bin/env bash
# Build one commit of the website into a new release folder, switch the site to it, and check it.
# If the new release does not answer, the site goes back to the previous release by itself.
#
# Runs on the Oracle server as the `yagnika` user:
#   bash /srv/yagnika/repo/deploy/oracle/deploy.sh            # latest main
#   bash /srv/yagnika/repo/deploy/oracle/deploy.sh <commit>   # a given commit
set -euo pipefail

APP=/srv/yagnika
KEEP=5                      # releases kept on disk (for rollback)

exec 9>"$APP/deploy.lock"   # one deploy at a time
flock -n 9 || { echo "Another deploy is running. Try again in a few minutes."; exit 1; }

cd "$APP/repo"
git fetch --quiet origin main
SHA=$(git rev-parse "${1:-origin/main}")
REL="$APP/releases/$(date +%Y%m%d-%H%M%S)-${SHA:0:7}"
PREV=$(readlink -f "$APP/current" 2>/dev/null || true)

echo "==> Building ${SHA:0:7} in $REL"
mkdir -p "$REL"
git archive "$SHA" | tar -x -C "$REL"

cd "$REL/apps/web"
ln -s "$APP/shared/.env.production.local" .env.production.local   # secrets, kept outside the releases
# Version shown on Admin > Errors (the variable names are the ones Vercel uses)
printf 'VERCEL_GIT_COMMIT_SHA=%s\nNEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA=%s\n' "$SHA" "$SHA" > .env.production

npm ci --no-audit --no-fund --loglevel=error
npm run build

echo "==> Switching the site to ${SHA:0:7}"
ln -sfn "$REL" "$APP/current"
sudo -n systemctl restart yagnika-web

ok=0
for _ in $(seq 1 30); do
  if curl -fsS -o /dev/null --max-time 10 http://127.0.0.1:3000/; then ok=1; break; fi
  sleep 2
done

if [ "$ok" != 1 ]; then
  echo "!!  The new release did not answer."
  if [ -n "$PREV" ] && [ -d "$PREV" ]; then
    echo "==> Going back to $(basename "$PREV")"
    ln -sfn "$PREV" "$APP/current"
    sudo -n systemctl restart yagnika-web
  fi
  exit 1
fi

echo "==> Live: ${SHA:0:7}"
# Keep the newest $KEEP releases
ls -1dt "$APP"/releases/*/ | tail -n +$((KEEP + 1)) | xargs -r rm -rf
