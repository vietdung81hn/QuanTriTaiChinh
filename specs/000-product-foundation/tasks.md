# Tasks: Product Foundation

**Input**: Design documents from `/specs/000-product-foundation/`

**Prerequisites**: `spec.md`, `plan.md`, `research.md`, `data-model.md`

**Status**: Approved for implementation.

**Tests**: Required for tenant isolation, RLS, secrets, auth/session rotation, rate limiting, Email OTP, report authorization, and audit behavior because these are explicit validation requirements in `research.md`.

**Organization**: Tasks are grouped by independently testable foundation stories.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel because it touches different files or has no dependency on another task in the same phase.
- **[Story]**: Which foundation story the task belongs to.
- Paths use the current repository structure: `apps/api`, `apps/web`, `packages/contracts`, `infra`, and `docs`.

## Phase 1: Setup

**Purpose**: Create runnable backend/frontend/contract skeletons without implementing feature behavior.

- [x] T001 Create FastAPI project scaffold in `apps/api/pyproject.toml`, `apps/api/app/main.py`, `apps/api/app/__init__.py`, and `apps/api/tests/__init__.py`
- [x] T002 [P] Create React/Vite project scaffold in `apps/web/package.json`, `apps/web/index.html`, `apps/web/src/main.tsx`, and `apps/web/src/App.tsx`
- [x] T003 [P] Create shared contract directories in `packages/contracts/openapi/`, `packages/contracts/report-definitions/`, and `packages/contracts/shared-types/`
- [x] T004 [P] Add local Docker Compose placeholders for PostgreSQL, API, and web in `infra/docker/docker-compose.yml` and `infra/docker/README.md`
- [x] T005 [P] Create `apps/api/.env.example` documenting `DATABASE_URL`, `AES_ENCRYPTION_KEY`, `EMAIL_SMTP_*`, `ACCESS_TOKEN_TTL`, `REFRESH_TOKEN_TTL`, `CORS_ORIGINS`, `SECRET_PROVIDER_MODE`, CSRF settings, and rate-limit settings
- [x] T006 [P] Add backend test/lint/run commands documentation in `apps/api/README.md`
- [x] T007 [P] Add frontend test/lint/run commands documentation in `apps/web/README.md`

---

## Phase 2: Foundational Blocking Work

**Purpose**: Shared infrastructure that must exist before any story implementation begins.

**Critical**: No story implementation should start until this phase is complete.

- [x] T008 Create backend configuration module in `apps/api/app/core/config.py` with database URL, cookie settings, CSRF settings, token TTLs, secret provider mode, Email OTP settings, SMTP settings, and rate-limit settings
- [x] T009 Create structured logging and secret redaction helpers in `apps/api/app/core/logging.py` and `apps/api/app/security/redaction.py`
- [x] T010 [P] Create API error response types and exception handlers in `apps/api/app/core/errors.py`
- [x] T011 Create database engine/session setup in `apps/api/app/db/session.py`
- [x] T012 Create request context helper in `apps/api/app/db/context.py` for PostgreSQL transaction-local settings; system-table queries may run without `app.tenant_id`, tenant-scoped queries must set `app.tenant_id`, and missing tenant context must fail closed through RLS or a clear application error
- [x] T013 Create Alembic migration scaffold in `apps/api/alembic.ini`, `apps/api/alembic/env.py`, and `apps/api/alembic/versions/`
- [x] T014 Create base SQLAlchemy model utilities in `apps/api/app/models/base.py`
- [x] T015 Create schema migration `apps/api/alembic/versions/0001_product_foundation_schema.py` for `tenants`, `users`, `roles`, `permissions`, `role_permissions`, `user_roles`, `tenant_datasources`, `datasets`, `report_templates`, `report_permissions`, `audit_logs`, `refresh_tokens`, and `mfa_challenges`; include `tenants.allow_tenant_user_management` and `tenants.mfa_required_for_admin`
- [x] T016 Create separate RLS migration `apps/api/alembic/versions/0002_product_foundation_rls.py` enabling policies for tenant-scoped tables; `report_templates` policy must allow `scope = 'global'` for all tenants and `tenant_id = current_setting('app.tenant_id')::uuid` for tenant-scoped reports
- [x] T017 Add app database role documentation and non-`BYPASSRLS` requirement to `infra/postgres/README.md`
- [x] T018 [P] Implement health check endpoint returning app status and database connectivity in `apps/api/app/core/health.py`
- [x] T019 [P] Create pytest database fixtures and transaction helpers in `apps/api/tests/conftest.py`; include helpers for setting transaction-local RLS tenant context such as `app.tenant_id` so tenant-scoped table tests fail clearly when context is missing
- [x] T020 [P] Create OpenAPI base document in `packages/contracts/openapi/product-foundation.yaml`
- [x] T021 [P] Create seed report template folder and schema placeholder in `packages/contracts/report-definitions/README.md`
- [x] T022 [P] Implement secret provider interface and AES-256-GCM fallback in `apps/api/app/security/secrets.py`
- [x] T023 [P] Implement CLI or one-time bootstrap script for creating the first internal admin in `apps/api/app/devtools/bootstrap_admin.py` with mandatory password change on first login; it must not be exposed through an HTTP endpoint and must be excluded from production images unless explicitly needed for an operator-only bootstrap job

**Checkpoint**: Backend can start, connect to PostgreSQL, run migrations, enforce RLS context primitives, return health status, and bootstrap the first internal admin.

---

## Phase 3: User Story 1 - Secure Login and Internal Admin MFA (Priority: P1)

**Goal**: A user can log in using HttpOnly cookies; internal admins must complete Email OTP; refresh tokens rotate, can be revoked, and sensitive auth endpoints are rate-limited.

**Independent Test**: Login as internal admin requires OTP, sets secure cookies after OTP verification, rotates refresh token on refresh, rejects reused refresh token, rate-limits login/OTP/refresh attempts, and never stores raw OTP or raw refresh token.

### Tests for User Story 1

- [x] T024 [P] [US1] Add auth contract tests for login, OTP verification, refresh, logout, and current user in `apps/api/tests/contract/test_auth_contract.py`
- [x] T025 [P] [US1] Add Email OTP challenge tests for expiry, attempt count, consumed state, and hash-only storage in `apps/api/tests/security/test_mfa_email_otp.py`
- [x] T026 [P] [US1] Add refresh token rotation and reuse-detection tests in `apps/api/tests/security/test_refresh_tokens.py`
- [x] T027 [P] [US1] Add CSRF/cookie behavior tests in `apps/api/tests/security/test_cookie_csrf.py`
- [x] T028 [P] [US1] Add rate-limit tests for login, OTP verification, and refresh endpoints in `apps/api/tests/security/test_auth_rate_limits.py`

### Implementation for User Story 1

- [x] T029 [US1] Implement password hashing and verification in `apps/api/app/security/passwords.py`
- [x] T030 [US1] Implement endpoint-level rate limiting middleware/dependency for auth, OTP, and refresh endpoints in `apps/api/app/core/rate_limit.py`; document that in-memory storage is acceptable only for single-worker local/MVP deployments and that Redis-backed storage is required before multi-worker production scaling
- [x] T031 [US1] Implement refresh token generation, hashing, rotation, reuse detection, and revocation in `apps/api/app/sessions/service.py`
- [x] T032 [US1] Implement Email OTP challenge creation, verification, service-level throttling, and audit hook in `apps/api/app/mfa/service.py`; service throttling limits attempts per user/challenge and complements, but does not replace, endpoint-level IP rate limiting from T030
- [x] T033 [US1] Implement SMTP Email OTP delivery adapter in `apps/api/app/mfa/adapters/smtp.py` with console logger fallback for local development
- [x] T034 [US1] Implement auth schemas in `apps/api/app/auth/schemas.py`
- [x] T035 [US1] Implement auth routes in `apps/api/app/auth/routes.py`; Phase 3 requires OTP for internal admins, and Phase 4 will extend the same login flow for tenant admins when `tenants.mfa_required_for_admin = true`
- [x] T036 [US1] Implement current-user dependency and permission context in `apps/api/app/auth/dependencies.py`
- [x] T037 [US1] Register auth routes, health route, rate-limit handling, and exception handlers in `apps/api/app/main.py`
- [x] T038 [US1] Update OpenAPI auth paths in `packages/contracts/openapi/product-foundation.yaml`

**Checkpoint**: Auth, internal admin MFA, cookie session, refresh rotation, rate limiting, logout, health, and current-user endpoint work independently.

---

## Phase 4: User Story 2 - Tenant and User Administration (Priority: P1)

**Goal**: Internal admins can create tenants and initial tenant admins; tenant admins can manage users only when tenant user management is enabled and tenant-admin MFA policy allows the workflow.

**Independent Test**: Internal admin must explicitly select tenant context before tenant data access; tenant admin cannot manage users when `allow_tenant_user_management` is false; tenant admin MFA behavior follows `tenants.mfa_required_for_admin` at login time; tenant users cannot see another tenant's users.

### Tests for User Story 2

- [x] T039 [P] [US2] Add tenant administration contract tests in `apps/api/tests/contract/test_tenants_contract.py`
- [x] T040 [P] [US2] Add user administration contract tests in `apps/api/tests/contract/test_users_contract.py`
- [x] T041 [P] [US2] Add tenant isolation and RLS tests for users, roles, and user roles in `apps/api/tests/security/test_tenant_user_rls.py`
- [x] T042 [P] [US2] Add internal admin explicit tenant-context tests in `apps/api/tests/security/test_internal_admin_context.py`
- [x] T043 [P] [US2] Add tenant-admin MFA flag tests for `tenants.mfa_required_for_admin` true/false behavior in `apps/api/tests/security/test_tenant_admin_mfa_policy.py`

### Implementation for User Story 2

- [x] T044 [US2] Implement tenant models and repository in `apps/api/app/tenants/models.py` and `apps/api/app/tenants/repository.py`
- [x] T045 [US2] Implement user, role, permission, role-permission, and user-role models in `apps/api/app/users/models.py` and `apps/api/app/rbac/models.py`
- [x] T046 [US2] Implement tenant service with create tenant and create initial tenant admin workflow in `apps/api/app/tenants/service.py`
- [x] T047 [US2] Implement user administration service with `allow_tenant_user_management` guard in `apps/api/app/users/service.py`; also extend the auth login flow from T035 so tenant-admin MFA is enforced at login when `tenants.mfa_required_for_admin = true`, not as step-up auth per admin operation in MVP
- [x] T048 [US2] Implement RBAC permission resolver in `apps/api/app/rbac/service.py`
- [x] T049 [US2] Implement tenant and user routes in `apps/api/app/tenants/routes.py` and `apps/api/app/users/routes.py`
- [x] T050 [US2] Add explicit tenant selector support for internal admins in `apps/api/app/tenants/context.py`
- [x] T051 [US2] Update OpenAPI tenant and user paths in `packages/contracts/openapi/product-foundation.yaml`

**Checkpoint**: Tenant creation, initial tenant admin creation, tenant-context selection, tenant-admin MFA policy, and tenant-scoped user management work independently.

---

## Phase 5: User Story 3 - Datasource Metadata and Secret Safety (Priority: P1)

**Goal**: Authorized admins can create datasource metadata and test connections without exposing SQL Server secrets to frontend, logs, audit records, or API responses.

**Independent Test**: Datasource response never includes password, raw connection string, or secret reference; logs and audit events are redacted; SQL Server access is backend-only and read-only.

### Tests for User Story 3

- [x] T052 [P] [US3] Add datasource contract tests in `apps/api/tests/contract/test_datasources_contract.py`
- [x] T053 [P] [US3] Add secret redaction tests for API responses, logs, and audit metadata in `apps/api/tests/security/test_datasource_secret_redaction.py`
- [x] T054 [P] [US3] Add RLS tests for `tenant_datasources` in `apps/api/tests/security/test_datasource_rls.py`
- [x] T055 [P] [US3] Add SQL Server read-only connection builder tests in `apps/api/tests/datasources/test_sqlserver_readonly.py` using mock SQL Server connections or test doubles, not a real SQL Server dependency

### Implementation for User Story 3

- [x] T056 [US3] Implement datasource models and schemas in `apps/api/app/datasources/models.py` and `apps/api/app/datasources/schemas.py`
- [x] T057 [US3] Implement datasource repository with tenant context in `apps/api/app/datasources/repository.py`
- [x] T058 [US3] Implement backend-only SQL Server connection builder with timeout handling in `apps/api/app/datasources/sqlserver.py`; read-only enforcement relies on customer SQL Server account permissions such as `db_datareader` plus denied write permissions, not a generic connection-level read-only flag
- [x] T059 [US3] Implement datasource service for CRUD metadata and test connection in `apps/api/app/datasources/service.py`
- [x] T060 [US3] Implement datasource routes in `apps/api/app/datasources/routes.py`
- [x] T061 [US3] Update OpenAPI datasource paths in `packages/contracts/openapi/product-foundation.yaml`

**Checkpoint**: Datasource metadata CRUD and test connection are secure, tenant-scoped, mock-testable, and secret-safe.

---

## Phase 6: User Story 4 - Report Catalog and Authorization (Priority: P2)

**Goal**: Users can list and open only reports they are allowed to view; global reports apply to all tenants and tenant reports apply to exactly one tenant.

**Independent Test**: A user sees a global report only with required permission, sees tenant-specific reports only within their tenant, and cannot run or view unauthorized reports even if calling the API directly.

### Tests for User Story 4

- [x] T062 [P] [US4] Add report catalog contract tests in `apps/api/tests/contract/test_reports_contract.py`
- [x] T063 [P] [US4] Add report permission tests in `apps/api/tests/security/test_report_permissions.py`
- [x] T064 [P] [US4] Add RLS tests for tenant-specific `report_templates`, `report_permissions`, and `datasets`, including explicit `scope = 'global'` visibility for all tenants, in `apps/api/tests/security/test_report_rls.py`
- [x] T065 [P] [US4] Add report seed/versioning tests in `apps/api/tests/reports/test_report_template_seed.py`

### Implementation for User Story 4

- [x] T066 [US4] Implement dataset, report template, and report permission models in `apps/api/app/reports/models.py`
- [x] T067 [US4] Implement report template JSONB schema validation in `apps/api/app/reports/template_schema.py`
- [x] T068 [US4] Implement report seed loader from `packages/contracts/report-definitions/` into PostgreSQL JSONB in `apps/api/app/reports/seed.py`
- [x] T069 [US4] Implement report authorization service in `apps/api/app/reports/authorization.py`
- [x] T070 [US4] Implement report catalog service and repository in `apps/api/app/reports/service.py` and `apps/api/app/reports/repository.py`
- [x] T071 [US4] Implement report list and report definition routes in `apps/api/app/reports/routes.py`
- [x] T072 [US4] Update OpenAPI report paths in `packages/contracts/openapi/product-foundation.yaml`

**Checkpoint**: Report catalog metadata and permission filtering work independently without implementing accounting dataset handlers.

**Production Readiness Note**: Security-sensitive actions from Phases 3-6 are not production-ready until Phase 7 audit hooks are complete.

---

## Phase 7: User Story 5 - Audit Logs and Foundation UI Shell (Priority: P2)

**Goal**: Important foundation actions write secret-safe audit logs, and the web app exposes the basic login/app shell/navigation states needed to exercise the APIs.

**Independent Test**: Login/logout, tenant/user changes, datasource changes, test connection, report view, permission changes, session events, OTP events, and internal admin tenant access write audit events without secrets.

### Tests for User Story 5

- [x] T073 [P] [US5] Add audit log tests for required foundation events in `apps/api/tests/audit/test_audit_events.py`
- [x] T074 [P] [US5] Add audit secret-safety tests in `apps/api/tests/security/test_audit_secret_safety.py`
- [x] T075 [P] [US5] Add frontend smoke tests for login, OTP, app shell, datasource settings, and report navigation in `apps/web/src/__tests__/foundation-shell.test.tsx`
- [x] T076 [P] [US5] Add frontend auth flow tests for OTP screen states, CSRF header behavior, and auth error states in `apps/web/src/__tests__/auth-flow.test.tsx`

### Implementation for User Story 5

- [x] T077 [US5] Implement audit models, schemas, and repository in `apps/api/app/audit/models.py`, `apps/api/app/audit/schemas.py`, and `apps/api/app/audit/repository.py`
- [x] T078 [US5] Implement audit writer service with redaction in `apps/api/app/audit/service.py`
- [x] T079 [US5] Add explicit audit hooks for `login_success`, `login_failed`, `logout`, `otp_sent`, `otp_verified`, `otp_failed`, `otp_expired`, `token_refreshed`, `token_revoked`, `reuse_detected`, `tenant_created`, `tenant_updated`, `user_created`, `user_updated`, `role_assigned`, `role_removed`, `datasource_created`, `datasource_updated`, `datasource_deleted`, `connection_tested`, `report_viewed`, `permission_granted`, `permission_revoked`, and `internal_admin_tenant_context_selected`
- [x] T080 [US5] Implement frontend API client with cookie/CSRF support in `apps/web/src/lib/api.ts`
- [x] T081 [US5] Implement login and Email OTP screens in `apps/web/src/features/auth/`
- [x] T082 [US5] Implement app shell, tenant/user menu, and internal admin tenant selector in `apps/web/src/features/shell/`
- [x] T083 [US5] Implement datasource settings placeholder UI with loading, success, empty, and error states in `apps/web/src/features/datasources/`
- [x] T084 [US5] Implement report navigation placeholder UI with loading, success, empty, and error states in `apps/web/src/features/reports/`

**Checkpoint**: Foundation API actions are audited and the frontend can exercise auth, tenant context, datasource metadata, and report navigation.

---

## Phase 8: Hardening and Validation

**Purpose**: Cross-cutting validation before marking feature 000 ready.

- [x] T085 [P] Add seed data script for local foundation demo in `apps/api/app/devtools/seed_foundation.py`
- [x] T086 [P] Add quickstart validation script or documented command sequence in `specs/000-product-foundation/quickstart.md`
- [x] T087 Run backend tests for auth, rate limiting, RLS, tenant isolation, secrets, reports, and audit
- [x] T088 Run frontend tests and verify login/OTP/app shell/datasource/report navigation states
- [x] T089 Generate or validate OpenAPI contract in `packages/contracts/openapi/product-foundation.yaml`
- [x] T090 Update `apps/api/README.md`, `apps/web/README.md`, and `infra/README.md` with local run instructions
- [x] T091 Confirm no frontend response, log, audit event, or test fixture contains SQL Server password, raw connection string, refresh token raw value, or OTP raw code
- [x] T092 Confirm feature remains within scope: no accounting writeback, no report builder, no raw user SQL, no subdomain work, no cashflow/debt/P&L implementation
- [ ] T093 [US2] Extend RBAC role administration so internal admins can manage tenant custom roles, tenant admins can assign only non-admin roles, and regular users cannot access user/role management APIs
- [ ] T094 [US2] Seed system role presets for Tenant Admin, Manager, Accountant/Operator, and Viewer; grant `forecast.edit` to write-capable presets and require it on forecast write endpoints
- [ ] T095 [US5] Update the Quản Lý Quyền UI with user-type assignment, role badges, loading/empty/error states, and an internal-admin-only role permission matrix

---

## Dependencies and Execution Order

### Phase Dependencies

- Phase 1 has no dependencies.
- Phase 2 depends on Phase 1 and blocks all user stories.
- Phases 3, 4, and 5 are P1 and should be completed before P2 stories.
- Phase 6 depends on RBAC from Phase 4.
- Phase 7 depends on Phases 3-6 for audit hooks and frontend API flows.
- Phase 8 depends on all selected implementation phases.

### Story Dependencies

- **US1 Secure Login and Internal Admin MFA**: depends on Phase 2 only.
- **US2 Tenant and User Administration**: depends on Phase 2 and current-user dependency from US1 for route protection.
- **US3 Datasource Metadata and Secret Safety**: depends on Phase 2 and RBAC primitives from US2.
- **US4 Report Catalog and Authorization**: depends on Phase 2 and RBAC primitives from US2.
- **US5 Audit Logs and Foundation UI Shell**: depends on US1-US4 for complete audit coverage and API integration.

### Parallel Opportunities

- T002-T007 can run in parallel after T001 is assigned.
- T010, T018-T023 can run in parallel with T008-T017 where file ownership does not conflict.
- T022 secret provider work can start after T008 defines the configuration shape and does not need to wait for datasource tasks.
- Test tasks within each user story can run in parallel.
- US3 datasource work and US4 report catalog work can proceed in parallel after US2 RBAC primitives are stable.
- Frontend shell tasks T080-T084 can begin after auth contract paths are stable, but final validation waits for API implementation.

## Implementation Strategy

### MVP Foundation First

1. Complete Phase 1 and Phase 2.
2. Complete US1, US2, and US3.
3. Validate login, internal admin MFA, rate limiting, tenant/user creation, RLS, datasource metadata, test connection, and secret safety.
4. Complete US4 and US5.
5. Run Phase 8 hardening checks.

### Stop Conditions

- Stop if RLS cannot be enforced without `BYPASSRLS`.
- Stop if global report templates are hidden from tenant users who have the required permission.
- Stop if SQL Server credentials, raw refresh tokens, or raw OTP codes appear in API responses, logs, audit events, or frontend state.
- Stop if auth, OTP, or refresh endpoints cannot be rate-limited.
- Stop if `bootstrap_admin.py` can be invoked through an HTTP endpoint or is included in a production container image without explicit operator-only exclusion/approval.
- Stop if any tenant isolation test fails.
