# Quickstart: Product Foundation

## Backend

```bash
cd apps/api
python -m venv .venv
.venv\Scripts\activate
pip install -e ".[dev]"
copy .env.example .env
alembic upgrade head
python -m app.devtools.bootstrap_admin --email admin@example.com --full-name "Internal Admin" --password "TemporaryPassword!23"
python -m app.devtools.seed_foundation
uvicorn app.main:app --reload
```

## Frontend

```bash
cd apps/web
npm install
npm run dev
```

Open `http://127.0.0.1:5173`.

## Validation Checks

- `GET /health` returns database status.
- Create tenant and initial tenant admin as internal admin.
- Login as internal admin requires Email OTP.
- Login as tenant admin requires Email OTP when `tenants.mfa_required_for_admin = true`.
- Add datasource metadata and confirm responses never include password, raw connection string, or secret reference.
- Test datasource connection with a read-only SQL Server account.
- List authorized reports and confirm unauthorized reports are hidden.
- Verify tenant users cannot access another tenant's users, datasources, report permissions, audit logs, or tenant-specific reports.
