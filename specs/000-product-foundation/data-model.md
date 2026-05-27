# Data Model: Product Foundation

Initial entities:

- `tenants`
- `users`
- `roles`
- `permissions`
- `role_permissions`
- `user_roles`
- `tenant_datasources`
- `datasets`
- `report_templates`
- `report_permissions`
- `audit_logs`
- `refresh_tokens`
- `mfa_challenges`

Use UUID primary keys and tenant-scoped unique constraints where appropriate.

## Key Fields

- `tenants.allow_tenant_user_management`: enables tenant admins to manage users in their tenant.
- `tenants.mfa_required_for_admin`: requires Email OTP for tenant admins when enabled.
- `users.mfa_enabled`, `users.mfa_type`, `users.mfa_secret`: store MFA configuration; `mfa_secret` is nullable and encrypted for future TOTP support.
- `refresh_tokens.token_hash`: stores only refresh token hashes, never raw token values.
- `refresh_tokens.session_id` or `refresh_tokens.family_id`: supports rotation and family revocation on token reuse.
- `mfa_challenges.code_hash`: stores only OTP code hashes, never raw OTP codes.
- `tenant_datasources.secret_ref` or encrypted payload metadata: stores no plaintext SQL Server password.
