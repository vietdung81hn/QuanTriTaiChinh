# ADR-0002: Datasource Secret Strategy

Status: open

Preferred decision: store SQL Server passwords in Secret Manager/KMS and store only `secret_ref` in PostgreSQL.

MVP fallback: encrypted password in PostgreSQL with AES-256-GCM or equivalent authenticated encryption, with encryption keys outside PostgreSQL.

Open question: choose the target cloud/KMS provider before production deployment.
