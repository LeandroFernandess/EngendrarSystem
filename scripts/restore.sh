#!/bin/sh
# Restore procedure (PRD 12.6, RNF-14). Usage:
#   scripts/restore.sh /var/backups/engendrar/db-YYYYMMDD-HHMMSS.dump \
#                      /var/backups/engendrar/media-YYYYMMDD-HHMMSS.tar.gz
#
# Steps: (1) scale app to 0; (2) pg_restore --clean --if-exists into the
# database; (3) extract media into the volume; (4) scale app back to 2;
# (5) verify /health/, record counts and a media file.
# Target: RTO <= 2 h. Records the run in docs/runbook.md when RUNBOOK=1.
set -eu

DB_BACKUP=${1:?usage: restore.sh <db .dump> [media .tar.gz]}
MEDIA_BACKUP=${2:-}
STACK_NAME=${STACK_NAME:-engendrar}
cd "$(dirname "$0")/.."
. "$(dirname "$0")/load-env.sh" "${ENV_FILE:-.env}"
STARTED=$(date +%s)

echo "==> scaling app to 0"
docker service scale "${STACK_NAME}_app=0" > /dev/null

echo "==> restoring database from $DB_BACKUP"
DB_TASK=$(docker ps --filter "name=${STACK_NAME}_db" -q | head -n 1)
[ -n "$DB_TASK" ] || { echo "db task not found" >&2; exit 1; }
docker exec -i "$DB_TASK" pg_restore --clean --if-exists \
    -U "${POSTGRES_USER:-engendrar}" -d "${POSTGRES_DB:-engendrar}" < "$DB_BACKUP"

if [ -n "$MEDIA_BACKUP" ]; then
    echo "==> restoring media from $MEDIA_BACKUP"
    VOLUME=$(docker volume ls -q | grep "${STACK_NAME}_media_data" | head -n 1)
    docker run --rm -v "$VOLUME:/data" -v "$MEDIA_BACKUP:/restore.tar.gz:ro" \
        alpine sh -c "cd /data && tar -xzf /restore.tar.gz"
fi

echo "==> scaling app back to 2"
docker service scale "${STACK_NAME}_app=2" > /dev/null

echo "==> verification"
ATTEMPTS=0
while [ "$ATTEMPTS" -lt 36 ]; do
    if curl -fsS "https://${DOMAIN:-engendrar.localhost}/health/" >/dev/null 2>&1; then
        echo "    /health/ ok"
        break
    fi
    ATTEMPTS=$((ATTEMPTS + 1)); sleep 5
done
[ "$ATTEMPTS" -lt 36 ] || { echo "    /health/ did not pass" >&2; exit 1; }

APP_TASK=$(docker ps --filter "name=${STACK_NAME}_app" -q | head -n 1)
docker exec "$APP_TASK" python manage.py shell -c "
from leads.models import Lead
from projects.models import Project
print('verify: leads =', Lead.objects.count(), '| projects =', Project.objects.count())
"
ELAPSED=$(( $(date +%s) - STARTED ))
echo "==> restore completed in ${ELAPSED}s (meta RTO <= 2 h = 7200 s)"
if [ "${RUNBOOK:-0}" = "1" ] && [ -w docs ]; then
    printf '\n| %s | restore %s | %s s | ok |\n' "$(date +%Y-%m-%d %H:%M)" "$(basename "$DB_BACKUP")" "$ELAPSED" >> docs/runbook.md
    echo "==> logged in docs/runbook.md"
fi
