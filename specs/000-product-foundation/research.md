# Research: Product Foundation

## Resolved Decisions

- Production secrets must use a Secret Manager/KMS. MVP/local fallback may use AES-256-GCM only when encryption keys are stored outside PostgreSQL.
- Auth uses HttpOnly Secure cookies with short-lived access sessions.
- Refresh tokens are rotated on every use and stored as hashes in PostgreSQL for server-side revocation.
- CSRF protection is required for cookie-authenticated state-changing requests.
- Internal SaaS admins must use MFA in MVP.
- MVP MFA method is Email OTP. TOTP can be added later.
- Email OTP uses a challenge table with hashed code, expiry, attempt count, and consumed timestamp.
- Login, MFA verification, and refresh endpoints require rate limiting.
- Internal admins create tenants and initial tenant admins.
- Tenant admins can manage users only when `tenant.allow_tenant_user_management` is enabled.
- Tenant admin MFA is configurable per tenant through `tenant.mfa_required_for_admin` and is enforced at login in MVP.
- Base report templates can be seeded from JSON files, but runtime templates and tenant customizations are stored in PostgreSQL JSONB with versioning.
- PostgreSQL RLS is mandatory in MVP for tenant-scoped metadata tables.
- Backend PostgreSQL role must not be superuser and must not bypass RLS.
- Internal admin access to tenant data must require explicit tenant context and audit logging.

## Decisions Still Needed

- Production Secret Manager/KMS provider.
- Email provider for MVP Email OTP delivery.
- Official fund balance formula: financial book or management book, posted-document filter, `DisplayOnBook` filter, and cash account mapping.
- Whether branch/department filters are required in MVP.
- Authoritative debt source for MVP: GeneralLedger 131/331, Debt module tables/functions, or hybrid.
- Debt schedule due-date source.
- Forecast plan ownership: internal-only configured plans or tenant admin editable plans.
- P&L account mapping for revenue, COGS, OPEX, financial income, financial expense, and tax.
- Whether financial scenarios are frontend-only simulations in MVP or tenant-persisted records.

## Risks

- Secret leakage through logs, API responses, audit metadata, traces, exception messages, or frontend state.
- Tenant isolation bugs caused by missing backend tenant context or incorrect RLS policy.
- Internal admin workflows accidentally becoming implicit cross-tenant access.
- RLS policies blocking legitimate internal admin workflows if explicit tenant context and system-level authorization are not designed carefully.
- Refresh token replay if token family/session revocation is incomplete.
- Email OTP abuse if rate limits, expiry, attempt count, and audit logging are weak.
- Report permissions becoming inconsistent between frontend navigation and backend authorization.
- Runtime report template JSONB drifting from source-controlled seed files without versioning and migration rules.

## Validation Requirements

- Tests must prove tenant users cannot access another tenant's users, datasources, report permissions, audit logs, or tenant-specific reports.
- Tests must prove app DB role cannot bypass RLS.
- Tests must prove internal admin tenant access requires explicit tenant context and writes audit events.
- Tests must prove SQL Server secrets and raw connection strings are never returned by API responses or written to logs.
- Tests must prove refresh token rotation revokes old tokens and detects reuse.
- Tests must prove Email OTP challenge expiry, attempt limits, and consumed-state behavior.
- Tests must prove report listing and report run endpoints enforce backend permissions regardless of frontend navigation state.
