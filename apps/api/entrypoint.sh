#!/bin/bash
set -e

echo "==> Applying database migrations..."
python -m alembic upgrade head

echo "==> Starting API server..."
exec uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload --reload-dir app
