# API App

FastAPI backend for the product foundation.

## Local commands

```bash
cd apps/api
python -m venv .venv
.venv\Scripts\activate
pip install -e ".[dev]"
copy .env.example .env
alembic upgrade head
uvicorn app.main:app --reload
```

Create the first internal admin through the operator-only CLI:

```bash
python -m app.devtools.bootstrap_admin --email admin@example.com --full-name "Internal Admin" --password "TemporaryPassword!23"
```

`bootstrap_admin.py` must not be exposed as an HTTP endpoint. Production images should exclude `app/devtools` unless an explicit operator-only bootstrap job needs it.

## Checks

```bash
python -m compileall app
pytest
```

## Security constraints

- SQL Server access is backend-only and read-only by customer account permission.
- Raw SQL Server passwords, raw connection strings, raw refresh tokens, and raw OTP codes must not be logged or returned.
- PostgreSQL app role must not be superuser and must not have `BYPASSRLS`.
- In-memory rate limiting is for single-worker local/MVP only; use Redis-backed storage before multi-worker production scaling.
