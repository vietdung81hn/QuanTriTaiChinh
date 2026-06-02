"""RLS isolation for report_grid_cells (two-tenant)."""
from uuid import uuid4

import pytest
from sqlalchemy import text
from sqlalchemy.exc import ProgrammingError
from sqlalchemy.orm import Session


def _set_tenant(db: Session, tenant_id) -> None:
    db.execute(text("SELECT set_config('app.tenant_id', :tenant_id, true)"), {"tenant_id": str(tenant_id)})


def _insert_tenant(db: Session, tenant_id, slug: str) -> None:
    db.execute(
        text("INSERT INTO tenants (id, name, slug) VALUES (:id, :name, :slug)"),
        {"id": tenant_id, "name": slug.title(), "slug": slug},
    )


def _insert_user(db: Session, user_id, tenant_id, email: str) -> None:
    db.execute(
        text(
            "INSERT INTO users (id, tenant_id, email, full_name, password_hash)"
            " VALUES (:id, :tid, :email, 'U', 'hash')"
        ),
        {"id": user_id, "tid": tenant_id, "email": email},
    )


def _insert_cell(db: Session, tenant_id, user_id, row_key: str, value: str) -> None:
    db.execute(
        text(
            "INSERT INTO report_grid_cells"
            " (tenant_id, report_key, row_key, year, month, value, created_by)"
            " VALUES (:tid, 'rt1', :row_key, 2026, 1, :value, :uid)"
        ),
        {"tid": tenant_id, "row_key": row_key, "value": value, "uid": user_id},
    )


def test_report_grid_cells_isolated_by_tenant(db_session: Session) -> None:
    tenant_a, tenant_b = uuid4(), uuid4()
    user_a, user_b = uuid4(), uuid4()
    db_session.execute(text("SELECT set_config('app.tenant_id', '', true)"))
    _insert_tenant(db_session, tenant_a, "grid-a")
    _insert_tenant(db_session, tenant_b, "grid-b")
    db_session.commit()

    _set_tenant(db_session, tenant_a)
    _insert_user(db_session, user_a, tenant_a, "a@example.com")
    _insert_cell(db_session, tenant_a, user_a, "m1", "100")
    db_session.commit()

    _set_tenant(db_session, tenant_b)
    _insert_user(db_session, user_b, tenant_b, "b@example.com")
    _insert_cell(db_session, tenant_b, user_b, "m1", "200")
    db_session.commit()

    _set_tenant(db_session, tenant_a)
    assert db_session.scalars(text("SELECT value FROM report_grid_cells")).all() == [100]

    _set_tenant(db_session, tenant_b)
    assert db_session.scalars(text("SELECT value FROM report_grid_cells")).all() == [200]


def test_report_grid_cells_fail_closed_without_context(db_session: Session) -> None:
    tenant_a, user_a = uuid4(), uuid4()
    db_session.execute(text("SELECT set_config('app.tenant_id', '', true)"))
    _insert_tenant(db_session, tenant_a, "grid-noctx")
    db_session.commit()
    _set_tenant(db_session, tenant_a)
    _insert_user(db_session, user_a, tenant_a, "n@example.com")
    _insert_cell(db_session, tenant_a, user_a, "m1", "5")
    db_session.commit()

    db_session.execute(text("SELECT set_config('app.tenant_id', '', true)"))
    assert db_session.scalars(text("SELECT value FROM report_grid_cells")).all() == []


def test_report_grid_cells_with_check_blocks_cross_tenant_insert(db_session: Session) -> None:
    tenant_a, tenant_b, user_a = uuid4(), uuid4(), uuid4()
    db_session.execute(text("SELECT set_config('app.tenant_id', '', true)"))
    _insert_tenant(db_session, tenant_a, "grid-wc-a")
    _insert_tenant(db_session, tenant_b, "grid-wc-b")
    db_session.commit()
    _set_tenant(db_session, tenant_a)
    _insert_user(db_session, user_a, tenant_a, "wc@example.com")
    db_session.commit()

    # Under tenant_a context, writing a row tagged tenant_b must violate WITH CHECK.
    with pytest.raises((ProgrammingError, Exception)):
        _insert_cell(db_session, tenant_b, user_a, "m1", "9")
        db_session.flush()
    db_session.rollback()
