# Feature 000: Product Foundation

## Status

Foundation security and architecture decisions approved for planning. Do not implement until detailed tasks are generated and approved.

## Scope

Build the SaaS foundation for a multi-tenant finance reporting platform:

- Tenants.
- Users.
- Roles and permissions.
- Tenant datasources.
- Report catalog and report permissions.
- Audit logs.
- Secret handling policy.
- HttpOnly cookie auth with refresh token rotation.
- Internal admin MFA.
- PostgreSQL RLS for tenant-scoped SaaS metadata tables.

## Requirements

- A user belongs to a tenant unless explicitly marked as internal SaaS admin.
- A tenant has one or more SQL Server datasource configurations.
- SQL Server credentials are stored securely and never returned to the frontend.
- Users see only reports they are allowed to view.
- Global reports can apply to all tenants.
- Tenant-specific reports can apply to exactly one tenant.
- Important actions are written to audit logs without secrets.
- Production secrets use Secret Manager/KMS. MVP fallback may use AES-256-GCM only when the encryption key is stored outside PostgreSQL.
- Authentication uses HttpOnly Secure cookies, short-lived access sessions, PostgreSQL-backed refresh token rotation, server-side revocation, and CSRF protection.
- Internal SaaS admins must use MFA in MVP. MVP MFA method is Email OTP; TOTP can be added later.
- Internal admins must explicitly select tenant context before viewing or managing tenant data. Cross-tenant access is audited separately.
- Tenant admins may manage tenant users only when `tenant.allow_tenant_user_management` is enabled.
- Tenant user management uses four system role presets: Tenant Admin, Manager, Accountant/Operator, and Viewer.
- Tenant Admin assignment is restricted to internal SaaS admins; tenant admins may assign only non-admin system roles and tenant custom roles that do not contain `admin.*` permissions.
- Internal SaaS admins may create, update, and delete tenant custom roles and configure role permissions. System role presets remain read-only in the role-permission UI.
- Forecast read and write access are separate permissions: `forecast.view` allows viewing forecast plans, while `forecast.edit` is required to save or delete forecast plans.
- Tenant admin MFA is configurable per tenant through `tenant.mfa_required_for_admin`; in MVP this is enforced at login, not as step-up auth per admin operation.
- Login, MFA verification, and refresh endpoints must have brute-force/rate-limit protection.
- Base report templates may be seeded from source-controlled JSON files, but runtime report templates and tenant customizations are stored in PostgreSQL JSONB with versioning.
- PostgreSQL RLS is required in MVP for tenant-scoped metadata tables, alongside backend tenant guards.

## Tenant Isolation

- Backend services and repositories must require authenticated user context and tenant context for every tenant-scoped operation.
- PostgreSQL RLS policies must protect tenant-scoped metadata tables such as `users`, `roles`, `user_roles`, tenant-specific `role_permissions`, `tenant_datasources`, tenant-specific `datasets`, tenant-specific `report_templates`, `report_permissions`, tenant-scoped `audit_logs`, forecast plans, and financial scenarios.
- System-level tables such as `tenants`, global permission catalog, base/global report templates, internal admin records, and system audit logs are not tenant-scoped and must use explicit admin authorization instead of tenant RLS.
- The application backend must not connect to PostgreSQL with a superuser or a role that bypasses RLS.
- Internal admin cross-tenant workflows must be explicit, tenant-selected, permission-checked, and audited.

## Auth and MFA

- Auth uses HttpOnly Secure cookies with `SameSite=Lax`.
- Access token/session lifetime should be short, expected 15-30 minutes.
- Refresh tokens are rotated on every use.
- Refresh token raw values are never stored; PostgreSQL stores token hashes with `user_id`, `session_id` or `family_id`, `expires_at`, and `revoked_at`.
- Email OTP is required for internal admins in MVP.
- Email OTP is required at login for tenant admins when `tenant.mfa_required_for_admin` is enabled.
- Email OTP challenges store only hashed codes with expiry, attempt count, and consumed timestamp.
- User records include MFA configuration fields such as `mfa_enabled`, `mfa_type`, and nullable encrypted `mfa_secret` for future TOTP support.

## Out Of Scope

- Accounting writeback.
- Report builder drag-and-drop.
- Native mobile app.
- Per-tenant subdomain.

## Resolved Foundation Decisions

- Secret Manager/KMS is required for production; AES-256-GCM is allowed only as MVP/local fallback with keys outside PostgreSQL.
- Internal admin MFA is required in MVP using Email OTP.
- Internal admin creates tenant and initial tenant admin. Tenant admin can create tenant users only when tenant-level user management is enabled. Tenant admin MFA is configurable per tenant.
- Report configuration runtime source of truth is PostgreSQL JSONB. JSON files are seed/source-controlled base templates only.
- PostgreSQL RLS is mandatory in MVP for tenant-scoped metadata tables.

## Remaining Open Questions

- Which production Secret Manager/KMS provider will be used?
- What email provider will deliver Email OTP in MVP?
- Which official SQL Server book/filter rules are used for fund balance calculations?
- Are branch/department filters required in MVP?
- Which debt source is authoritative for MVP: GeneralLedger 131/331 or Debt module tables/functions?
- Which account mappings are authoritative for P&L actuals?
