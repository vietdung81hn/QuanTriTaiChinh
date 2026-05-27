# Local Docker

This compose file is a local development placeholder for PostgreSQL, API, and web.

PostgreSQL starts with a bootstrap admin role (`qtct_admin`) and creates the application
role (`qtct_app`) from `postgres-init/001-app-role.sql`. The app role is explicitly
`NOSUPERUSER` and `NOBYPASSRLS` so local RLS behavior matches the MVP security model.

The API image must not expose `apps/api/app/devtools/bootstrap_admin.py` through HTTP. For production images, exclude devtools unless an operator-only bootstrap job explicitly needs it.
