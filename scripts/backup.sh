#!/bin/sh
# Daily backups (PRD 12.6, RNF-14): database (pg_dump custom, 03:00) and
# media (tar+gzip, 03:15), with automatic verification, 7-day local
# retention and optional off-site copy via rclone crypt.
#
# Cron (host, entrypoints in docs/backup.md):
#   0 3 * * *   /srv/engendrar/scripts/backup.sh db     >> /var/log/engendrar/backup.log 2>&1
#   15 3 * * *  /srv/engendrar/scripts/backup.sh media  >> /var/log/engendrar/backup.log 2>&1
#
# Required env (from /home/deploy/engendrar/.env): POSTGRES_USER, POSTGRES_DB.
# Optional: BACKUP_DIR, BACKUP_KEEP_LOCAL (default 7), BACKUP_OFFSITE_REMOTE
# (rclone remote name for `rclone copy`), BACKUP_ALERT_EMAIL (fails loudly
# in the cron log; the SMTP alert wiring lands with the mail provider).
set -eu

MODE=${1:?usage: backup.sh db|media}
BACKUP_DIR=${BACKUP_DIR:-/var/backups/engendrar}
BACKUP_KEEP_LOCAL=${BACKUP_KEEP_LOCAL:-7}
STACK_NAME=${STACK_NAME:-engendrar}
cd "$(dirname "$0")/.."
. "$(dirname "$0")/load-env.sh" "${ENV_FILE:-.env}"
mkdir -p "$BACKUP_DIR"
STAMP=$(date +%Y%m%d-%H%M%S)

# Dump the database (pg_dump custom format) and verify it with pg_restore --list.
# Exits 1 when the db task is missing or the dump is unreadable.
db_backup() {
    DB_TASK=$(docker ps --filter "name=${STACK_NAME}_db" -q | head -n 1)
    [ -n "$DB_TASK" ] || { echo "[backup] db task not found" >&2; exit 1; }
    OUT="$BACKUP_DIR/db-$STAMP.dump"
    echo "[backup] database -> $OUT"
    docker exec "$DB_TASK" pg_dump --format=custom \
        -U "${POSTGRES_USER:-engendrar}" "${POSTGRES_DB:-engendrar}" > "$OUT"
    # Verification (12.6): pg_restore --list must read the dump.
    if docker exec -i "$DB_TASK" pg_restore --list < "$OUT" > /dev/null 2>&1; then
        echo "[backup] verified: pg_restore --list ok"
    else
        echo "[backup] VERIFICATION FAILED: dump unreadable" >&2
        rm -f "$OUT"
        exit 1
    fi
}

# Archive the media volume (tar + gzip) and verify it with gzip -t.
# Exits 1 when the volume is missing or the archive is corrupt.
media_backup() {
    MEDIA_TASK=$(docker ps --filter "name=${STACK_NAME}_media" -q | head -n 1)
    VOLUME=$(docker volume ls -q | grep "${STACK_NAME}_media_data" | head -n 1)
    [ -n "$VOLUME" ] || { echo "[backup] media volume not found" >&2; exit 1; }
    OUT="$BACKUP_DIR/media-$STAMP.tar.gz"
    echo "[backup] media ($VOLUME) -> $OUT"
    docker run --rm -v "$VOLUME:/data:ro" -v "$BACKUP_DIR:/backups" \
        alpine sh -c "cd /data && tar -czf /backups/$(basename "$OUT") ."
    # Verification: gzip integrity.
    if gzip -t "$OUT"; then
        echo "[backup] verified: gzip -t ok"
    else
        echo "[backup] VERIFICATION FAILED: archive corrupt" >&2
        rm -f "$OUT"
        exit 1
    fi
}

case "$MODE" in
    db) db_backup ;;
    media) media_backup ;;
    *) echo "usage: backup.sh db|media" >&2; exit 1 ;;
esac

# Local retention: keep the last N of this mode.
ls -1t "$BACKUP_DIR"/${MODE}-* 2>/dev/null | tail -n +$((BACKUP_KEEP_LOCAL + 1)) | while read -r old; do
    rm -f "$old"
done

# Off-site (12.6): rclone copy to a crypt remote, best effort unless set.
if [ -n "${BACKUP_OFFSITE_REMOTE:-}" ] && command -v rclone >/dev/null 2>&1; then
    LAST=$(ls -1t "$BACKUP_DIR"/${MODE}-* | head -n 1)
    if rclone copy "$LAST" "${BACKUP_OFFSITE_REMOTE}/engendrar/$MODE"; then
        echo "[backup] off-site copy ok -> $BACKUP_OFFSITE_REMOTE"
    else
        echo "[backup] off-site copy FAILED (rclone exit $?)" >&2
        exit 1
    fi
else
    echo "[backup] off-site not configured (BACKUP_OFFSITE_REMOTE unset) — local retention only"
fi

echo "[backup] done ($MODE)"
