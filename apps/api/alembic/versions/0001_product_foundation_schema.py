"""product foundation schema

Revision ID: 0001_product_foundation_schema
Revises:
Create Date: 2026-05-14
"""

from alembic import op

revision = "0001_product_foundation_schema"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"')
    op.execute('CREATE EXTENSION IF NOT EXISTS "citext"')
    op.execute(
        """
        CREATE TABLE tenants (
            id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
            name text NOT NULL,
            slug text NOT NULL UNIQUE,
            status text NOT NULL DEFAULT 'active',
            allow_tenant_user_management boolean NOT NULL DEFAULT false,
            mfa_required_for_admin boolean NOT NULL DEFAULT false,
            created_at timestamptz NOT NULL DEFAULT now(),
            updated_at timestamptz NOT NULL DEFAULT now()
        );

        CREATE TABLE users (
            id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
            tenant_id uuid REFERENCES tenants(id),
            email citext NOT NULL,
            full_name text NOT NULL,
            password_hash text NOT NULL,
            is_internal_admin boolean NOT NULL DEFAULT false,
            is_tenant_admin boolean NOT NULL DEFAULT false,
            must_change_password boolean NOT NULL DEFAULT false,
            is_active boolean NOT NULL DEFAULT true,
            mfa_enabled boolean NOT NULL DEFAULT false,
            mfa_type text,
            mfa_secret text,
            created_at timestamptz NOT NULL DEFAULT now(),
            updated_at timestamptz NOT NULL DEFAULT now(),
            CONSTRAINT users_tenant_required_for_non_internal
                CHECK (is_internal_admin OR tenant_id IS NOT NULL)
        );
        CREATE UNIQUE INDEX users_tenant_email_idx ON users (tenant_id, lower(email))
            WHERE tenant_id IS NOT NULL;
        CREATE UNIQUE INDEX users_internal_email_idx ON users (lower(email))
            WHERE tenant_id IS NULL;

        CREATE TABLE roles (
            id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
            tenant_id uuid REFERENCES tenants(id),
            key text NOT NULL,
            name text NOT NULL,
            is_system boolean NOT NULL DEFAULT false,
            created_at timestamptz NOT NULL DEFAULT now(),
            updated_at timestamptz NOT NULL DEFAULT now(),
            UNIQUE (tenant_id, key)
        );

        CREATE TABLE permissions (
            id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
            key text NOT NULL UNIQUE,
            description text NOT NULL DEFAULT '',
            created_at timestamptz NOT NULL DEFAULT now()
        );

        CREATE TABLE role_permissions (
            id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
            tenant_id uuid REFERENCES tenants(id),
            role_id uuid NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
            permission_id uuid NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
            created_at timestamptz NOT NULL DEFAULT now(),
            UNIQUE (role_id, permission_id)
        );

        CREATE TABLE user_roles (
            id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
            tenant_id uuid NOT NULL REFERENCES tenants(id),
            user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            role_id uuid NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
            created_at timestamptz NOT NULL DEFAULT now(),
            UNIQUE (user_id, role_id)
        );

        CREATE TABLE tenant_datasources (
            id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
            tenant_id uuid NOT NULL REFERENCES tenants(id),
            name text NOT NULL,
            server_host text NOT NULL,
            port integer,
            instance_name text,
            database_name text NOT NULL,
            username text NOT NULL,
            secret_ref text,
            encrypted_payload text,
            encrypt_connection boolean NOT NULL DEFAULT true,
            trust_server_certificate boolean NOT NULL DEFAULT false,
            is_active boolean NOT NULL DEFAULT true,
            created_at timestamptz NOT NULL DEFAULT now(),
            updated_at timestamptz NOT NULL DEFAULT now(),
            UNIQUE (tenant_id, name)
        );

        CREATE TABLE datasets (
            id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
            tenant_id uuid REFERENCES tenants(id),
            key text NOT NULL,
            name text NOT NULL,
            handler_key text NOT NULL,
            scope text NOT NULL CHECK (scope IN ('global', 'tenant')),
            definition jsonb NOT NULL DEFAULT '{}'::jsonb,
            version integer NOT NULL DEFAULT 1,
            created_at timestamptz NOT NULL DEFAULT now(),
            updated_at timestamptz NOT NULL DEFAULT now(),
            UNIQUE (tenant_id, key)
        );

        CREATE TABLE report_templates (
            id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
            tenant_id uuid REFERENCES tenants(id),
            key text NOT NULL,
            name text NOT NULL,
            scope text NOT NULL CHECK (scope IN ('global', 'tenant')),
            required_permission text NOT NULL,
            definition jsonb NOT NULL DEFAULT '{}'::jsonb,
            version integer NOT NULL DEFAULT 1,
            is_active boolean NOT NULL DEFAULT true,
            created_at timestamptz NOT NULL DEFAULT now(),
            updated_at timestamptz NOT NULL DEFAULT now(),
            CONSTRAINT report_tenant_scope_check
                CHECK ((scope = 'global' AND tenant_id IS NULL) OR (scope = 'tenant' AND tenant_id IS NOT NULL)),
            UNIQUE (tenant_id, key)
        );

        CREATE TABLE report_permissions (
            id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
            tenant_id uuid NOT NULL REFERENCES tenants(id),
            report_template_id uuid NOT NULL REFERENCES report_templates(id) ON DELETE CASCADE,
            permission_key text NOT NULL,
            role_id uuid REFERENCES roles(id) ON DELETE CASCADE,
            user_id uuid REFERENCES users(id) ON DELETE CASCADE,
            created_at timestamptz NOT NULL DEFAULT now(),
            CONSTRAINT report_permission_target_check CHECK (role_id IS NOT NULL OR user_id IS NOT NULL)
        );

        CREATE TABLE audit_logs (
            id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
            tenant_id uuid REFERENCES tenants(id),
            actor_user_id uuid REFERENCES users(id),
            event_type text NOT NULL,
            target_type text,
            target_id uuid,
            metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
            created_at timestamptz NOT NULL DEFAULT now()
        );

        CREATE TABLE refresh_tokens (
            id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
            user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            tenant_id uuid REFERENCES tenants(id),
            token_hash text NOT NULL UNIQUE,
            session_id uuid NOT NULL,
            family_id uuid NOT NULL,
            expires_at timestamptz NOT NULL,
            revoked_at timestamptz,
            reused_at timestamptz,
            created_at timestamptz NOT NULL DEFAULT now()
        );

        CREATE TABLE mfa_challenges (
            id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
            user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            tenant_id uuid REFERENCES tenants(id),
            code_hash text NOT NULL,
            purpose text NOT NULL,
            attempt_count integer NOT NULL DEFAULT 0,
            expires_at timestamptz NOT NULL,
            consumed_at timestamptz,
            created_at timestamptz NOT NULL DEFAULT now()
        );

        CREATE INDEX audit_logs_tenant_created_idx ON audit_logs (tenant_id, created_at DESC);
        CREATE INDEX refresh_tokens_user_session_idx ON refresh_tokens (user_id, session_id);
        CREATE INDEX mfa_challenges_user_created_idx ON mfa_challenges (user_id, created_at DESC);
        """
    )


def downgrade() -> None:
    op.execute(
        """
        DROP TABLE IF EXISTS mfa_challenges;
        DROP TABLE IF EXISTS refresh_tokens;
        DROP TABLE IF EXISTS audit_logs;
        DROP TABLE IF EXISTS report_permissions;
        DROP TABLE IF EXISTS report_templates;
        DROP TABLE IF EXISTS datasets;
        DROP TABLE IF EXISTS tenant_datasources;
        DROP TABLE IF EXISTS user_roles;
        DROP TABLE IF EXISTS role_permissions;
        DROP TABLE IF EXISTS permissions;
        DROP TABLE IF EXISTS roles;
        DROP TABLE IF EXISTS users;
        DROP TABLE IF EXISTS tenants;
        """
    )
