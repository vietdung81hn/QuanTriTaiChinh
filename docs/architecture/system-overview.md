# System Overview

Target architecture:

```text
Browser
  |
React + Vite + TypeScript
  |
FastAPI Backend
  |
PostgreSQL SaaS Metadata DB
  |
Secret Manager / KMS or encrypted secret fallback
  |
Customer SQL Server databases
```

The backend is the only component that connects to customer SQL Server. PostgreSQL stores tenants, users, roles, permissions, datasources, report templates, mappings, forecast/P&L plans, and audit logs.
