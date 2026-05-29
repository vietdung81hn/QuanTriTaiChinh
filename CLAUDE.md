# CLAUDE.md — QuanTriTaiChinh

Multi-tenant SaaS platform for accounting data reporting and analysis. Each customer connects their own on-premise SQL Server (e.g. a MISA-style accounting DB with ~15 modules / ~467 tables — `KETOAN2026` is just a common example name, NOT the platform's database) via read-only credentials. The platform itself stores everything in a single PostgreSQL DB named `qtct`. Stack: FastAPI + React/Vite/TS + PostgreSQL + pyodbc.

> **Working environment**: the platform's metadata DB is PostgreSQL `qtct` — that's where all dashboards, scenarios, baselines, etc. live. Each tenant has a separate SQL Server datasource configured in `tenant_datasources` (the customer's DB name is whatever the customer set; do not assume `KETOAN2026`). When user says "the database we're working with", they mean the tenant context (currently MATECH MOBILE), not a specific DB name.

## Repo structure

```
apps/api/          FastAPI backend (Python 3.11+, SQLAlchemy 2.x, Alembic)
apps/web/          React 18 + Vite 5 + TypeScript frontend
packages/contracts/
  openapi/         OpenAPI spec (product-foundation.yaml)
  report-definitions/  Seed JSON templates loaded into PostgreSQL JSONB
  shared-types/    Shared type definitions
infra/
  docker/          docker-compose.yml (PostgreSQL + API + Web)
  postgres/        DB role docs + NOBYPASSRLS requirement
  secrets/         Secret provider config docs
database/          SQL Server source survey (15 modules, 467 tables, 69 views)
specs/             Feature specs (SDD — see workflow below)
  000-product-foundation/  ✅ Complete
  001-cashflow-dashboard-mvp/
  002-debt-reports/
  003-forecast-cashflow/
  004-financial-analysis/
  005-report-template-engine/
docs/              Architecture decision records (ADR), tenancy, security, reporting
tools/             Dev utilities
```

## Commands

### Backend (`apps/api/`)

```bash
# Setup
python -m venv .venv && .venv\Scripts\activate
pip install -e ".[dev]"
copy .env.example .env
alembic upgrade head

# Run
uvicorn app.main:app --reload

# Test & lint
# ⚠ pytest TRUNCATE CASCADE bảng tenants → xoá sạch dữ liệu thực. Bắt buộc dùng DB riêng;
# conftest.py refuse khởi chạy nếu DATABASE_URL không trỏ tới DB có tên chứa `test`.
DATABASE_URL=postgresql+psycopg://qtct_app:change-me@localhost:5432/qtct_test pytest
python -m ruff check app/

# Bootstrap first internal admin (CLI only — never via HTTP)
python -m app.devtools.bootstrap_admin --email admin@example.com --full-name "Admin" --password "TemporaryPassword!23"

# Seed demo data
python -m app.devtools.seed_foundation
```

### Frontend (`apps/web/`)

```bash
npm install
npm run dev        # Vite dev server on :5173, proxies /api → :8000
npm test           # Vitest
npm run build
```

### Infrastructure

```bash
docker-compose -f infra/docker/docker-compose.yml up
```

## Spec-Driven Development (SDD) workflow

**Do not build a feature until its spec is approved.** Each spec lives in `specs/<nnn>-<feature>/` and must have `spec.md`, `plan.md`, `research.md`, `data-model.md`, and `tasks.md` before implementation starts. `tasks.md` is the authoritative checklist — mark tasks `[x]` only when code is verified, not just written.

Current state:
- `000-product-foundation` — ✅ complete (T001–T092, 37 backend tests, 2 frontend tests pass)
- `001`–`005` — specs written, **awaiting approval before any code**

## Security non-negotiables

These are hard stops — never work around them:

- **No BYPASSRLS**: PostgreSQL app role (`qtct_app`) must be `NOSUPERUSER NOBYPASSRLS`. Tenant isolation relies on RLS policies in migrations 0002–0005.
- **No secrets in responses/logs/audit**: SQL Server passwords, raw connection strings, raw refresh tokens, and raw OTP codes must never appear in API responses, log output, audit events, or test fixtures. `app/security/redaction.py` handles log-level redaction; `sqlserver.py` wraps `pyodbc` exceptions with `from None`.
- **Tenant context required**: All tenant-scoped operations must set `app.tenant_id` via `db/context.py` before query execution. Use `db.scalar(select(Model).where(...))`, not `db.get(Model, pk)` — the latter bypasses RLS via SQLAlchemy's Identity Map.
- **Internal admin must select tenant context explicitly**: `/tenants/context` (POST, CSRF-protected) sets `app.tenant_id` for internal admins. Every internal admin cross-tenant access is audited as `internal_admin_tenant_context_selected`.
- **No raw SQL from users**: Reports are metadata-driven (JSONB templates + dataset handlers). Never accept or execute raw SQL submitted by users.
- **SQL Server is read-only**: Backend is the only layer that connects to customer SQL Server. Read-only enforcement is via the customer-side account permissions (`db_datareader` + denied writes), not a connection flag.
- **bootstrap_admin.py is CLI-only**: Must not be reachable via any HTTP endpoint. Exclude from production images unless it is an explicit operator-only bootstrap job.

## Auth architecture

- **Cookies**: HttpOnly, Secure, SameSite=Lax. Three cookies: `qtct_access` (short TTL), `qtct_refresh` (longer TTL), `qtct_csrf` (non-HttpOnly, readable by JS for double-submit CSRF).
- **CSRF**: All mutating endpoints depend on `verify_csrf`. Frontend sets `X-CSRF-Token` header only for `POST/PUT/PATCH/DELETE` (see `apps/web/src/lib/api.ts`).
- **Refresh token rotation**: Every `POST /auth/refresh` revokes the used token and issues a new one in the same `family_id`. Reuse of a revoked token revokes all siblings in the family.
- **MFA**: Internal admins always require Email OTP. Tenant admins require it when `tenants.mfa_required_for_admin = true`. MFA is enforced at login, not step-up.
- **OTP/token storage**: Only hashes stored (`hashlib.sha256`). Raw values exist only in-process during the request.
- **Access token format**: Custom HMAC-SHA256 signed (not JWT). Carries `user_id` and expiry. Permissions resolved fresh on each `/auth/me` call via `RbacService.resolve_all_permissions()`.
- **Rate limiting**: `app/core/rate_limit.py` — in-memory, single-process. Redis-backed storage required before multi-worker production scaling.

## RBAC

`RbacService.resolve_all_permissions(user)` returns a set of permission keys. Internal admins receive all permissions. For other users, it JOINs `user_roles → role_permissions → permissions` filtering by `tenant_id` OR global (`tenant_id IS NULL`) roles. Cache is per-service-instance (per-request, not cross-request).

## Audit

`app/audit/hooks.py` defines 24 foundation audit events. Each event must be called at its respective call site — never defer to a post-commit hook. The audit service applies `redact_mapping()` before writing to DB.

## Frontend state management

- `App.tsx`: fetches `/auth/me` on mount, listens for `auth:unauthorized` event to return to login.
- `AppShell.tsx`: internal admin tenant selector uses two states — `selectValue` (optimistic display in `<select>`) and `confirmedTenant` (passed to child components, set only after `selectTenantContext()` resolves successfully). Children re-fetch when `confirmedTenant` changes.
- `apiFetch`: auto-retries after `POST /auth/refresh` on 401; dispatches `auth:unauthorized` if refresh also fails.

## Alembic migrations (current: 0005)

| Migration | Purpose |
|---|---|
| 0001 | All 13 foundation tables (tenants, users, roles, RBAC, datasources, reports, audit, sessions, MFA) |
| 0002 | RLS policies for tenant-scoped tables; `report_templates` allows `scope='global'` for all tenants |
| 0003 | RLS policy on `users` — separates SELECT (auth lookup via `app.auth_lookup=true`) from DML (tenant-scoped) |
| 0004 | Same separation for `refresh_tokens` and `mfa_challenges` |
| 0005 | RLS for global roles (`tenant_id IS NULL`) |

Auth lookups (login, token rotation, OTP verify) set `app.auth_lookup=true` transiently to bypass tenant RLS for read-only user/session lookups before a session exists.

## Open questions (from spec.md)

- Production Secret Manager/KMS provider not yet decided
- Email OTP delivery provider for production not yet decided
- SQL Server account mapping rules for P&L, fund balance, debt source authoritative tables not yet resolved

---

## Working principles

### 1. Think before coding

Don't assume. Don't hide confusion. Surface tradeoffs.

Before implementing:
- State assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them — don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

### 2. Simplicity first

Minimum code that solves the problem. Nothing speculative.

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.
- Ask: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

### 3. Surgical changes

Touch only what you must. Clean up only your own mess.

When editing existing code:
- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it — don't delete it.

When your changes create orphans:
- Remove imports/variables/functions that YOUR changes made unused.
- Don't remove pre-existing dead code unless asked.

The test: every changed line should trace directly to the user's request.

### 4. Goal-driven execution

Define success criteria. Loop until verified.

Transform tasks into verifiable goals:
- "Add validation" → "Write tests for invalid inputs, then make them pass"
- "Fix the bug" → "Write a test that reproduces it, then make it pass"
- "Refactor X" → "Ensure tests pass before and after"

For multi-step tasks, state a brief plan:
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]

Strong success criteria allow independent looping. Weak criteria ("make it work") require constant clarification.
