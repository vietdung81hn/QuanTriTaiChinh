# Implementation Plan: Product Foundation

## Technical Direction

- Backend: FastAPI modules for auth, tenants, datasources, reports, audit.
- Metadata database: PostgreSQL with Alembic migrations.
- Security: HttpOnly Secure cookie auth with short-lived access session, PostgreSQL-backed refresh token rotation, CSRF protection, and server-side revocation.
- MFA: Internal SaaS admins must use Email OTP in MVP. Tenant admin MFA is configurable per tenant and enforced at login in MVP. TOTP and per-operation step-up auth are deferred, but schema fields should allow future encrypted TOTP secrets.
- Rate limiting: login, MFA verification, and refresh endpoints require brute-force protection.
- Tenant isolation: backend tenant guards and PostgreSQL RLS are both required in MVP for tenant-scoped metadata tables.
- Secrets: production uses Secret Manager/KMS. Local/MVP fallback may use AES-256-GCM only if encryption keys are outside PostgreSQL.
- Reports: source-controlled JSON files seed base templates; runtime report templates and tenant customizations are stored in PostgreSQL JSONB with versioning.

## Backend Modules

- `auth`: login, logout, current user.
- `tenants`: current tenant and internal admin tenant management.
- `datasources`: datasource CRUD and test connection.
- `reports`: report list, report definition, report run.
- `security`: password hashing, token handling, secret masking.
- `audit`: audit event writer.
- `mfa`: Email OTP challenge creation, verification, throttling, and audit events.
- `sessions`: refresh token hash storage, rotation, reuse detection, and revocation.

## Database and RLS Plan

- Use UUID primary keys.
- Add tenant-scoped unique constraints where appropriate.
- Add `allow_tenant_user_management` to `tenants`.
- Add `mfa_required_for_admin` to `tenants`.
- Store SQL Server credentials through `secret_ref` or encrypted payload metadata only; never store plaintext secrets.
- Add `refresh_tokens` table with token hash, session/family id, expiry, revocation, and reuse metadata.
- Add Email OTP challenge table storing code hashes, expiry, attempt count, and consumed timestamp.
- Enable RLS for tenant-scoped tables:
  - `users` tenant records
  - `roles`
  - `user_roles`
  - tenant-specific `role_permissions`
  - `tenant_datasources`
  - tenant-specific `datasets`
  - tenant-specific `report_templates`
  - `report_permissions`
  - tenant-scoped `audit_logs`
  - forecast and financial planning/scenario tables introduced for reports
- Keep system-level authorization separate for:
  - `tenants`
  - global permission catalog
  - base/global report templates
  - internal admin records
  - system audit logs
- The backend database role must not be a PostgreSQL superuser and must not have `BYPASSRLS`.
- Each request transaction sets explicit app context such as user id, tenant id, and internal-admin status before data access.
- Internal admins must explicitly select tenant context for tenant data access; cross-tenant access must be audited.

## Frontend Areas

- Login.
- App shell.
- Tenant/user menu.
- Datasource settings.
- Report navigation.
- Internal admin Email OTP verification flow.
- Tenant selector for internal admin workflows that require explicit tenant context.

## Approval Gate

Foundation decisions are approved for task generation. Create detailed tasks before implementation.

Remaining items that still need product/data approval before report implementation:

- Production Secret Manager/KMS provider.
- Email provider for MVP Email OTP.
- Official fund balance book/filter rules.
- Branch/department filter scope.
- Debt module authoritative source.
- P&L account mappings.
