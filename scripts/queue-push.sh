#!/bin/bash
# Pusht den Branch `queue` (freigegebene Beiträge) automatisch auf GitHub.
# Läuft per launchd (scripts/launchd/de.wattbuero.queue-push.plist), veröffentlicht selbst NICHTS:
# sonntags übernimmt der Workflow "Garmin Sync" die Queue in main (ein Push = ein Deploy).
# Arbeitsordner der Queue: <Repo>/.queue (git worktree, in .gitignore). Claude legt freigegebene
# Beiträge dort ab. Nie nach main pushen.
set -euo pipefail
export PATH="/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin"
REPO="/Volumes/HUB/03_Projekte/01_wattbuero/01_website/wattbuero-site-v3"
WT="$REPO/.queue"

[ -d "$REPO/.git" ] || { echo "$(date) Repo nicht erreichbar (HUB nicht eingehängt?)"; exit 0; }
cd "$REPO"
git fetch -q origin

if [ ! -d "$WT" ]; then
  if git ls-remote --exit-code --heads origin queue >/dev/null 2>&1; then
    git worktree add -q -B queue "$WT" origin/queue
  else
    git worktree add -q -b queue "$WT" origin/main
  fi
fi

cd "$WT"
git add -A
if ! git diff --cached --quiet; then
  git commit -q -m "Queue: freigegebene Beiträge $(date +%F)"
fi

# Nichts Neues gegenüber main -> nichts pushen
if [ "$(git rev-list --count origin/main..HEAD)" = "0" ]; then
  exit 0
fi

# main (Garmin-Daten) einarbeiten, damit der Sonntags-Merge sauber bleibt
if ! git merge -q --no-edit origin/main; then
  git merge --abort
  echo "$(date) Konflikt mit main, Queue nicht gepusht"
  exit 1
fi

git push -q origin queue
echo "$(date) queue gepusht"
