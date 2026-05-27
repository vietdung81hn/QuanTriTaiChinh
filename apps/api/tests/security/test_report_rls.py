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


def test_report_templates_and_datasets_keep_global_visible_and_tenant_rows_isolated(
    db_session: Session,
) -> None:
    tenant_a = uuid4()
    tenant_b = uuid4()
    _insert_tenant(db_session, tenant_a, "tenant-report-a")
    _insert_tenant(db_session, tenant_b, "tenant-report-b")
    db_session.execute(
        text(
            """
            INSERT INTO report_templates
                (key, name, scope, required_permission, definition)
            VALUES
                ('global-cashflow', 'Global Cashflow', 'global', 'reports.view', '{}')
            """
        )
    )
    db_session.execute(
        text(
            """
            INSERT INTO datasets
                (key, name, handler_key, scope, definition)
            VALUES
                ('global-dataset', 'Global Dataset', 'global.handler', 'global', '{}')
            """
        )
    )
    db_session.commit()

    _set_tenant(db_session, tenant_a)
    db_session.execute(
        text(
            """
            INSERT INTO report_templates
                (tenant_id, key, name, scope, required_permission, definition)
            VALUES
                (:tenant_id, 'tenant-a-report', 'Tenant A Report', 'tenant', 'reports.view', '{}')
            """
        ),
        {"tenant_id": tenant_a},
    )
    db_session.execute(
        text(
            """
            INSERT INTO datasets
                (tenant_id, key, name, handler_key, scope, definition)
            VALUES
                (:tenant_id, 'tenant-a-dataset', 'Tenant A Dataset', 'tenant.handler', 'tenant', '{}')
            """
        ),
        {"tenant_id": tenant_a},
    )
    db_session.commit()

    _set_tenant(db_session, tenant_b)
    db_session.execute(
        text(
            """
            INSERT INTO report_templates
                (tenant_id, key, name, scope, required_permission, definition)
            VALUES
                (:tenant_id, 'tenant-b-report', 'Tenant B Report', 'tenant', 'reports.view', '{}')
            """
        ),
        {"tenant_id": tenant_b},
    )
    db_session.execute(
        text(
            """
            INSERT INTO datasets
                (tenant_id, key, name, handler_key, scope, definition)
            VALUES
                (:tenant_id, 'tenant-b-dataset', 'Tenant B Dataset', 'tenant.handler', 'tenant', '{}')
            """
        ),
        {"tenant_id": tenant_b},
    )
    db_session.commit()

    _set_tenant(db_session, tenant_a)
    assert db_session.scalars(text("SELECT key FROM report_templates ORDER BY key")).all() == [
        "global-cashflow",
        "tenant-a-report",
    ]
    assert db_session.scalars(text("SELECT key FROM datasets ORDER BY key")).all() == [
        "global-dataset",
        "tenant-a-dataset",
    ]

    _set_tenant(db_session, tenant_b)
    assert db_session.scalars(text("SELECT key FROM report_templates ORDER BY key")).all() == [
        "global-cashflow",
        "tenant-b-report",
    ]
    assert db_session.scalars(text("SELECT key FROM datasets ORDER BY key")).all() == [
        "global-dataset",
        "tenant-b-dataset",
    ]


def test_report_permissions_are_tenant_scoped(db_session: Session) -> None:
    tenant_a = uuid4()
    tenant_b = uuid4()
    role_a = uuid4()
    role_b = uuid4()
    report_id = uuid4()
    _insert_tenant(db_session, tenant_a, "tenant-perm-a")
    _insert_tenant(db_session, tenant_b, "tenant-perm-b")
    db_session.execute(
        text(
            """
            INSERT INTO report_templates
                (id, key, name, scope, required_permission, definition)
            VALUES
                (:id, 'global-report', 'Global Report', 'global', 'reports.view', '{}')
            """
        ),
        {"id": report_id},
    )
    db_session.commit()

    _set_tenant(db_session, tenant_a)
    db_session.execute(
        text("INSERT INTO roles (id, tenant_id, key, name) VALUES (:id, :tenant_id, 'viewer-a', 'Viewer A')"),
        {"id": role_a, "tenant_id": tenant_a},
    )
    db_session.execute(
        text(
            """
            INSERT INTO report_permissions (tenant_id, report_template_id, permission_key, role_id)
            VALUES (:tenant_id, :report_id, 'reports.view', :role_id)
            """
        ),
        {"tenant_id": tenant_a, "report_id": report_id, "role_id": role_a},
    )
    db_session.commit()

    _set_tenant(db_session, tenant_b)
    db_session.execute(
        text("INSERT INTO roles (id, tenant_id, key, name) VALUES (:id, :tenant_id, 'viewer-b', 'Viewer B')"),
        {"id": role_b, "tenant_id": tenant_b},
    )
    db_session.execute(
        text(
            """
            INSERT INTO report_permissions (tenant_id, report_template_id, permission_key, role_id)
            VALUES (:tenant_id, :report_id, 'reports.view', :role_id)
            """
        ),
        {"tenant_id": tenant_b, "report_id": report_id, "role_id": role_b},
    )
    db_session.commit()

    _set_tenant(db_session, tenant_a)
    assert db_session.scalar(text("SELECT count(*) FROM report_permissions")) == 1

    _set_tenant(db_session, tenant_b)
    assert db_session.scalar(text("SELECT count(*) FROM report_permissions")) == 1
