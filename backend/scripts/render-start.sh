#!/bin/sh
set -eu

# Run committed Django migrations only (never run makemigrations in production).
# Prefer direct DATABASE_URL_UNPOOLED for Neon migration DDL locks when provided.
echo "[careerpilot-api] Running database migrations..."
if [ -n "${DATABASE_URL_UNPOOLED:-}" ]; then
  echo "[careerpilot-api] Using DATABASE_URL_UNPOOLED for migrations."
  DATABASE_URL="$DATABASE_URL_UNPOOLED" python manage.py migrate --noinput
else
  echo "[careerpilot-api] Using DATABASE_URL for migrations."
  python manage.py migrate --noinput
fi

echo "[careerpilot-api] Starting Gunicorn (1 worker, 2 threads, 120s timeout)..."
exec gunicorn config.wsgi:application \
  --bind "0.0.0.0:${PORT:-10000}" \
  --workers 1 \
  --threads 2 \
  --timeout 120 \
  --max-requests 500 \
  --max-requests-jitter 50 \
  --access-logfile - \
  --error-logfile -
