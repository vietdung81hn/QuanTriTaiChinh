# PostgreSQL Metadata Database

- The backend application role must not be a PostgreSQL superuser.
- The backend application role must not have `BYPASSRLS`.
- Tenant-scoped tables must be accessed with transaction-local app context, especially `app.tenant_id`.
- System-level workflows, such as tenant creation by internal admins, use explicit application authorization rather than broad database bypass.

Example role hardening:

```sql
ALTER ROLE qtct_app NOSUPERUSER NOBYPASSRLS;
```

