# ADR-0001: Initial Tech Stack

Status: proposed

Decision:

- Backend: FastAPI, SQLAlchemy, Alembic, Pydantic, pyodbc.
- Frontend: React, Vite, TypeScript, Tailwind, shadcn/ui, TanStack Query.
- Charts: Recharts by default unless ECharts is approved for complex charts.
- Metadata DB: PostgreSQL.

Rationale: this stack matches the existing implementation plan and keeps the MVP fast to build while leaving room for metadata-driven reporting.
