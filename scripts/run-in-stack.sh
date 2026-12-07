#!/bin/sh
# Run a management command inside the running app task of the Swarm stack.
# Usage: run-in-stack.sh manage.py resend_pending_notifications
set -eu

STACK_NAME=${STACK_NAME:-engendrar}
cd "$(dirname "$0")/.."
. "$(dirname "$0")/load-env.sh" "${ENV_FILE:-.env}"

APP_TASK=$(docker ps --filter "name=${STACK_NAME}_app" --filter "status=running" -q | head -n 1)
[ -n "$APP_TASK" ] || { echo "no running ${STACK_NAME}_app task" >&2; exit 1; }

# `manage.py <cmd>` shorthand: the image WORKDIR is /app but docker exec
# does not run in it, so resolve the absolute path.
if [ "$1" = "manage.py" ]; then
    shift
    docker exec "$APP_TASK" python /app/manage.py "$@"
else
    docker exec "$APP_TASK" "$@"
fi
