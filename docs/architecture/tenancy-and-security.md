# Tenancy And Security

Every request must resolve a user and tenant before accessing tenant-scoped data.

Required guarantees:

- Tenant A cannot read tenant B users, datasource metadata, report templates, or report results.
- SQL Server passwords are not returned to the frontend.
- SQL queries are executed only through approved dataset handlers.
- Important access and configuration changes are audited without secrets.
