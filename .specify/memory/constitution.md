# Project Constitution: QuanTriTaiChinh

## Core Principles

1. Multi-tenant from the first implementation. Every user, datasource, report, role, permission, query, and audit event must be scoped to a tenant unless explicitly global.

2. Customer accounting databases are read-only. The SaaS must not insert, update, delete, alter, or drop data in customer SQL Server databases.

3. Backend-only datasource access. Frontend code must never receive SQL Server passwords, secret references, raw connection strings, or direct SQL execution capability.

4. Secure secrets by default. Prefer Secret Manager/KMS with `secret_ref`; encrypted password fallback is allowed only for an approved MVP path with keys stored outside PostgreSQL.

5. Reports are metadata-driven where practical. Global and tenant-specific reports are represented as versioned templates with datasets, filters, visuals, layout, and required permissions.

6. No raw SQL from users. Backend dataset handlers own all SQL and must use parameterized queries, query timeouts, pagination for detail tables, and safe date ranges.

7. Audit meaningful access and configuration changes. Do not log passwords, full connection strings, tokens, or sensitive secret metadata.

8. Finance dashboard UI must match the HCW survey references. Every report view must support loading, success with data, success empty, and error states.

## Architecture Baseline

- Frontend: React + Vite + TypeScript.
- Backend: FastAPI + SQLAlchemy + Pydantic.
- SaaS metadata database: PostgreSQL.
- Customer data source: SQL Server through read-only credentials.
- Report modules: cashflow, funds, debt, forecast, financial analysis.

## MVP Boundaries

MVP starts read-only for accounting data. Write-capable UI such as adding transactions, transferring funds, locking months, saving plans, or persisting scenarios must remain hidden, disabled, or mocked until an approved spec explicitly enables the relevant write path.

## Approval Gate

Implementation must follow Spec Kit order:

1. Specify
2. Clarify
3. Plan
4. Tasks
5. Implement

Do not implement code from open questions. Move unresolved decisions to `research.md` or the spec's open questions section.
