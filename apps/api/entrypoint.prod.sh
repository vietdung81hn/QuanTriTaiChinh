#!/bin/bash
set -e

echo "==> Applying database migrations..."
python -m alembic upgrade head

echo "==> Starting API server (gunicorn, ${WEB_CONCURRENCY:-4} uvicorn workers)..."
# Gunicorn manages a pool of Uvicorn workers (real OS processes) — no --reload,
# no file watcher. --timeout must exceed the slowest report/AI query so workers
# are not killed mid-request (AI requests can run up to ai_request_timeout_seconds).
exec gunicorn app.main:app \
  --worker-class uvicorn.workers.UvicornWorker \
  --workers "${WEB_CONCURRENCY:-4}" \
  --bind 0.0.0.0:8000 \
  --timeout "${GUNICORN_TIMEOUT:-120}" \
  --graceful-timeout 30 \
  --keep-alive 5 \
  --access-logfile - \
  --error-logfile -
