from uuid import uuid4

from sqlalchemy import text
from sqlalchemy.orm import Session


def _set_tenant(db: Session, tenant_id) -> None:
    db.execute(text("SELECT set_config('app.tenant_id', :tenant_id, true)"), {"tenant_id": str(tenant_id)})


def _insert_tenant(db: Session, tenant_id, slug: str) -> None:
    db.execute(
        text("INSERT INTO tenants (id, name, slug) VALUES (:id, :name, :slug)"),
        {"id": tenant_id, "name": slug.title(), "slug": slug},
    )


def test_users_roles_and_user_roles_are_isolated_by_tenant_context(db_session: Session) -> None:
    tenant_a = uuid4()
    tenant_b = uuid4()
    user_a = uuid4()
    user_b = uuid4()
    role_a = uuid4()
    role_b = uuid4()
    db_session.execute(text("SELECT set_config('app.tenant_id', '', true)"))
    _insert_tenant(db_session, tenant_a, "tenant-a")
    _insert_tenant(db_session, tenant_b, "tenant-b")
    db_session.commit()

    _set_tenant(db_session, tenant_a)
    db_session.execute(
        text(
            """
            INSERT INTO users (id, tenant_id, email, full_name, password_hash)
            VALUES (:user_id, :tenant_id, 'a@example.com', 'Tenant A User', 'hash')
            """
        ),
        {"user_id": user_a, "tenant_id": tenant_a},
    )
    db_session.execute(
        text("INSERT INTO roles (id, tenant_id, key, name) VALUES (:id, :tenant_id, 'admin-a', 'Admin A')"),
        {"id": role_a, "tenant_id": tenant_a},
    )
    db_session.execute(
        text("INSERT INTO user_roles (tenant_id, user_id, role_id) VALUES (:tenant_id, :user_id, :role_id)"),
        {"tenant_id": tenant_a, "user_id": user_a, "role_id": role_a},
    )
    db_session.commit()

    _set_tenant(db_session, tenant_b)
    db_session.execute(
        text(
            """
            INSERT INTO users (id, tenant_id, email, full_name, password_hash)
            VALUES (:user_id, :tenant_id, 'b@example.com', 'Tenant B User', 'hash')
            """
        ),
        {"user_id": user_b, "tenant_id": tenant_b},
    )
    db_session.execute(
        text("INSERT INTO roles (id, tenant_id, key, name) VALUES (:id, :tenant_id, 'admin-b', 'Admin B')"),
        {"id": role_b, "tenant_id": tenant_b},
    )
    db_session.execute(
        text("INSERT INTO user_roles (tenant_id, user_id, role_id) VALUES (:tenant_id, :user_id, :role_id)"),
        {"tenant_id": tenant_b, "user_id": user_b, "role_id": role_b},
    )
    db_session.commit()

    _set_tenant(db_session, tenant_a)
    assert db_session.scalars(text("SELECT email FROM users ORDER BY email")).all() == ["a@example.com"]
    assert db_session.scalars(text("SELECT key FROM roles ORDER BY key")).all() == ["admin-a"]
    assert db_session.scalar(text("SELECT count(*) FROM user_roles")) == 1

    _set_tenant(db_session, tenant_b)
    assert db_session.scalars(text("SELECT email FROM users ORDER BY email")).all() == ["b@example.com"]
    assert db_session.scalars(text("SELECT key FROM roles ORDER BY key")).all() == ["admin-b"]
    assert db_session.scalar(text("SELECT count(*) FROM user_roles")) == 1


def test_tenant_scoped_users_fail_closed_without_tenant_context(db_session: Session) -> None:
    tenant_id = uuid4()
    _insert_tenant(db_session, tenant_id, "tenant-no-context")
    db_session.commit()

    assert db_session.scalars(text("SELECT email FROM users")).all() == []
