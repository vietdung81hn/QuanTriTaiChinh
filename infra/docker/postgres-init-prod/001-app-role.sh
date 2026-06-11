#!/bin/bash
# Runs only on a FRESH postgres volume (docker-entrypoint-initdb.d). Creates the
# application role from $QTCT_APP_PASSWORD instead of the hard-coded dev password.
# NOSUPERUSER + NOBYPASSRLS is a hard security requirement — tenant isolation
# (RLS policies in migrations 0002–0005) depends on it. Do not relax.
set -e

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<-EOSQL
	DO \$\$
	BEGIN
	  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'qtct_app') THEN
	    CREATE ROLE qtct_app
	      LOGIN
	      PASSWORD '${QTCT_APP_PASSWORD}'
	      NOSUPERUSER
	      NOCREATEDB
	      NOCREATEROLE
	      NOBYPASSRLS;
	  END IF;
	END
	\$\$;

	GRANT CONNECT ON DATABASE ${POSTGRES_DB} TO qtct_app;
	GRANT CREATE, USAGE ON SCHEMA public TO qtct_app;

	CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
	CREATE EXTENSION IF NOT EXISTS "citext";
EOSQL
