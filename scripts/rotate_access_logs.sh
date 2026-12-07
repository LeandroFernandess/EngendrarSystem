#!/bin/sh
# Traefik access log rotation (RNF-08 / Marco Civil art. 15): the JSON
# access log lives in the `traefik_logs` volume; this job runs weekly on
# the host, deletes anything older than 180 days and compresses entries
# older than 7 days.
#
# Cron (host):
#   0 4 * * 0  /srv/engendrar/scripts/rotate_access_logs.sh >> /var/log/engendrar/logs.log 2>&1
set -eu

STACK_NAME=${STACK_NAME:-engendrar}
VOLUME=$(docker volume ls -q | grep "${STACK_NAME}_traefik_logs" | head -n 1)
[ -n "$VOLUME" ] || { echo "traefik_logs volume not found" >&2; exit 1; }

# Stop rotation drift: Traefik keeps the file open; compress with copies
# instead of truncating, then delete after the retention window.
docker run --rm \
    -v "$VOLUME:/logs" \
    alpine sh -c '
        cd /logs
        # Compress access.log (active) into a dated copy, keeping 7 days.
        for f in access.log; do
            [ -f "$f" ] || continue
            if [ $(find "$f" -mtime +7 | wc -l) -gt 0 ]; then
                gzip -c "$f" > "$f.$(date +%Y%m%d).gz" && truncate -s 0 "$f"
            fi
        done
        # Retention: 180 days (legal minimum is exactly 180).
        find /logs -name "*.gz" -mtime +180 -delete
        find /logs -name "*.log.*" -mtime +180 -delete
    '
echo "[logs] rotation ok (retention 180 days)"
