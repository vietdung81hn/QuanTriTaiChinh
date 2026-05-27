# Product Foundation Validation

## T079 Audit Hooks

Foundation audit event hooks are centralized in `apps/api/app/audit/hooks.py`.
Existing implemented workflows call these hooks from auth, tenant, user,
datasource, report, and internal-admin tenant-context flows.

Events without approved public write workflows in feature 000, such as
`tenant_updated`, `datasource_deleted`, `permission_granted`, and
`role_removed`, are exposed as internal audit helper hooks only. No public
write API was added for these events in this feature.

## T091 Secret Safety

Confirmed scope: no frontend response shape, runtime log helper, audit writer,
or non-test fixture should contain SQL Server passwords, raw connection strings,
raw refresh token values, or raw OTP codes.

Allowed test-only literals:

- Redaction tests intentionally include synthetic passwords, connection strings,
  refresh-token markers, and OTP markers to verify masking.
- Auth and MFA tests intentionally force deterministic OTP values so the flow can
  verify hash-only storage and OTP verification behavior.

Validation commands:

```powershell
rg -n --hidden -i "SqlPassword|raw-refresh-token|projects/prod/secrets|Password=|Pwd=|refresh_token.*[=:].*[A-Za-z0-9_-]{8,}|otp_code|123456" apps packages infra specs -g "!apps/api/tests/**" -g "!apps/web/node_modules/**"
python -m pytest tests/security/test_audit_secret_safety.py tests/security/test_datasource_secret_redaction.py tests/security/test_secret_provider.py
```

## T092 Scope Guard

Confirmed scope: feature 000 remains a SaaS foundation only. It does not add
SQL Server accounting writeback, a report builder, raw user SQL execution,
subdomain routing, or cashflow/debt/P&L dataset handlers and UI.

Allowed metadata:

- `seed_foundation.py` includes permission keys such as `cashflow.view` so the
  foundation RBAC/report-catalog layer can authorize future report templates.
  These are metadata-only seeds and do not implement accounting report behavior.
- RLS tests use a `global-cashflow` report key only as a global-template
  visibility fixture.

Validation commands:

```powershell
rg -n --hidden -i "insert\s+into\s+.*(gl|ca|ba|pu|sa|in|fa|debt|contract|tax)|update\s+.*transactions|delete\s+from\s+.*transactions|raw sql|report builder|subdomain|p&l|profit|loss" apps/api/app apps/web/src packages infra -g "!apps/web/node_modules/**"
rg -n --hidden -i "cashflow|debt|p&l|profit|loss" apps/api/app apps/web/src packages infra -g "!apps/web/node_modules/**"
```
