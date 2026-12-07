#!/bin/sh
# Container entrypoint (SCSI pattern, RNF-14):
# 1. wait for the database
# 2. apply migrations under a PostgreSQL advisory lock
# 3. create the cache table (DatabaseCache, RNF-07)
# 4. collect static files
# then hand over to the container command (runserver in dev, gunicorn in S8).
set -eu

python manage.py wait_for_db
python manage.py migrate_locked --no-input
python manage.py createcachetable
python manage.py collectstatic --no-input

exec "$@"
