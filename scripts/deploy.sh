#!/bin/sh
# Deploy of the Swarm stack (PRD 12.2/12.7, RNF-14).
#
# Usage (VPS / local Swarm manager):
#   IMAGE_TAG=engendrar-system:<sha> DOMAIN=engendrar.localhost ENV_FILE=/home/deploy/engendrar/.env \
#     scripts/deploy.sh
#
# Reads the deployment .env (permission 600) into the shell for stack
# substitution; the app container also mounts the same file read-only and
# django-environ loads it (12.4). Takes a pre-deploy database snapshot
# (12.7) before touching the stack. Phase 1: no ACME (default self-signed
# certificate). Phase 2: ACME_EMAIL set in the .env.
set -eu

: "${IMAGE_TAG:?IMAGE_TAG is required (e.g. engendrar-system:<git-sha>)}"
: "${DOMAIN:?DOMAIN is required (Fase 1: engendrar.localhost)}"
ENV_FILE=${ENV_FILE:-.env}
STACK_NAME=${STACK_NAME:-engendrar}

cd "$(dirname "$0")/.."

# 12.4: load the deployment .env into the shell (never printed).
. "$(dirname "$0")/load-env.sh" "$ENV_FILE"

# 12.3: inside the container network the database host is the `db` service
# (the host .env points to localhost). RUNTIME_* are injected in the app
# environment (os.environ keeps precedence over the mounted .env in
# django-environ). The raw URL is never printed.
# postgres://user:pass@HOST[:port]/name -> postgres://user:pass@db[:port]/name
case "$DATABASE_URL" in
    *@*)
        DB_HOST=$(printf '%s' "$DATABASE_URL" | sed -e 's|^postgres://[^@]*@||' -e 's|/.*||' -e 's|:[0-9]*$||')
        RUNTIME_DATABASE_URL=$(printf '%s' "$DATABASE_URL" | sed -e "s|@$DB_HOST|@db|")
        ;;
    *)
        echo "ERROR: DATABASE_URL missing from $ENV_FILE" >&2
        exit 1
        ;;
esac
RUNTIME_ALLOWED_HOSTS="${DOMAIN},www.${DOMAIN}"
RUNTIME_CSRF_ORIGINS="https://${DOMAIN},https://www.${DOMAIN}"
export RUNTIME_DATABASE_URL RUNTIME_ALLOWED_HOSTS RUNTIME_CSRF_ORIGINS

echo "==> Stack $STACK_NAME · image $IMAGE_TAG · domain $DOMAIN"

# Pre-requisites (idempotent).
docker node ls >/dev/null 2>&1 || docker swarm init
docker network inspect traefik_public >/dev/null 2>&1 \
    || docker network create -d overlay traefik_public
docker config inspect engendrar_media_config >/dev/null 2>&1 \
    || docker config create engendrar_media_config infra/nginx/media.conf

# Traefik static configuration (12.1): ACME only in Phase 2 (ACME_EMAIL set);
# Phase 1 serves the default self-signed certificate.
TMPOUT=$(mktemp -d)
sed -e 's|^# {{ACME_BLOCK}}|# {{ACME_BLOCK}}|' infra/traefik/traefik.yml > "$TMPOUT/traefik.yml"
if [ -n "${ACME_EMAIL:-}" ]; then
    sed -i.bak \
        -e "s|^# certificatesResolvers:|certificatesResolvers:|" \
        -e "s|^#   letsencrypt:|  letsencrypt:|" \
        -e "s|^#     acme:|    acme:|" \
        -e "s|^#       email: <ACME_EMAIL>|      email: ${ACME_EMAIL}|" \
        -e "s|^#       storage: /letsencrypt/acme.json|      storage: /letsencrypt/acme.json|" \
        -e "s|^#       tlsChallenge: {}|      tlsChallenge: {}|" \
        "$TMPOUT/traefik.yml"
    rm -f "$TMPOUT/traefik.yml.bak"
    echo "==> ACME enabled for $ACME_EMAIL (Let's Encrypt TLS-ALPN)"
else
    echo "==> ACME disabled (Fase 1): default self-signed certificate"
fi
# Swarm configs are immutable: version by timestamp and let deploy prune
# the previous name once the stack stops using it.
TRAEFIK_CONFIG_NAME="engendrar-traefik-config-$(date +%s)"
export TRAEFIK_CONFIG_NAME
docker config create "$TRAEFIK_CONFIG_NAME" "$TMPOUT/traefik.yml" > /dev/null
rm -rf "$TMPOUT"
# Best-effort prune of the previous Traefik config (fails silently while
# the old service still references it; kept for the next deploy).
docker config ls --format '{{.Name}}' | grep '^engendrar-traefik-config-' \
    | grep -v "$TRAEFIK_CONFIG_NAME" | while read -r old; do
        docker config rm "$old" >/dev/null 2>&1 || true
    done

# Pre-deploy database snapshot (12.7 item 3) — best effort, warns on failure.
if docker stack services "$STACK_NAME" 2>/dev/null | grep -q "$STACK_NAME"; then
    DB_TASK=$(docker ps --filter "name=${STACK_NAME}_db" -q | head -n 1 || true)
    if [ -n "$DB_TASK" ]; then
        BACKUP_DIR=${BACKUP_DIR:-/tmp/engendrar-backups}
        mkdir -p "$BACKUP_DIR"
        STAMP=$(date +%Y%m%d-%H%M%S)
        if docker exec "$DB_TASK" pg_dump --format=custom -U "${POSTGRES_USER:-engendrar}" \
            "${POSTGRES_DB:-engendrar}" > "$BACKUP_DIR/db-predeploy-$STAMP.dump" 2>/dev/null; then
            echo "    pre-deploy snapshot: db-predeploy-$STAMP.dump"
        else
            echo "    WARNING: pre-deploy snapshot failed; continuing (12.7 requires it only for risky migrations)" >&2
        fi
    fi
fi

echo "==> docker stack deploy"
docker stack deploy -c docker-stack.yml --prune "$STACK_NAME"

echo "==> services"
docker stack services "$STACK_NAME"

echo "==> waiting for https://$DOMAIN/health/ ..."
ATTEMPTS=0
while [ "$ATTEMPTS" -lt 60 ]; do
    # Self-signed default cert in Phase 1: -k required; --resolve pins the
    # domain to this manager without touching /etc/hosts.
    if curl -fsSk --resolve "$DOMAIN:443:127.0.0.1" \
        "https://$DOMAIN/health/" >/dev/null 2>&1; then
        echo "    healthy"
        break
    fi
    ATTEMPTS=$((ATTEMPTS + 1))
    sleep 5
done
[ "$ATTEMPTS" -lt 60 ] || { echo "    healthcheck did not pass within 5 min" >&2; exit 1; }

echo "==> deploy complete. Verify: docker stack ps $STACK_NAME"
