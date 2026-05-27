from uuid import uuid4

import pytest
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session


def _set_tenant(db: Session, tenant_id) -> None:
    db.execute(text("SELECT set_config('app.tenant_id', :tenant_id, true)"), {"tenant_id": str(tenant_id)})


def _insert_tenant(db: Session, tenant_id, slug: str) -> None:
    db.execute(
        text("INSERT INTO tenants (id, name, slug) VALUES (:id, :name, :slug)"),
        {"id": tenant_id, "name": slug.title(), "slug": slug},
    )


def _insert_datasource(db: Session, tenant_id, name: str) -> None:
    db.execute(
        text(
            """
            INSERT INTO tenant_datasources
                (tenant_id, name, server_host, database_name, username, encrypted_payload)
            VALUES
                (:tenant_id, :name, 'sql.example.local', 'Accounting', 'reader', 'ciphertext')
            """
        ),
        {"tenant_id": tenant_id, "name": name},
    )


def test_tenant_datasources_are_isolated_by_rls(db_session: Session) -> None:
    tenant_a = uuid4()
    tenant_b = uuid4()
    _insert_tenant(db_session, tenant_a, "tenant-ds-a")
    _insert_tenant(db_session, tenant_b, "tenant-ds-b")
    db_session.commit()

    _set_tenant(db_session, tenant_a)
    _insert_datasource(db_session, tenant_a, "ERP A")
    db_session.commit()

    _set_tenant(db_session, tenant_b)
    _insert_datasource(db_session, tenant_b, "ERP B")
    db_session.commit()

    _set_tenant(db_session, tenant_a)
    assert db_session.scalars(text("SELECT name FROM tenant_datasources ORDER BY name")).all() == ["ERP A"]

    _set_tenant(db_session, tenant_b)
    assert db_session.scalars(text("SELECT name FROM tenant_datasources ORDER BY name")).all() == ["ERP B"]


def test_tenant_datasource_insert_fails_without_tenant_context(db_session: Session) -> None:
    tenant_id = uuid4()
    _insert_tenant(db_session, tenant_id, "tenant-ds-no-context")
    db_session.commit()

    with pytest.raises(SQLAlchemyError):
        _insert_datasource(db_session, tenant_id, "ERP Hidden")
        db_session.flush()
