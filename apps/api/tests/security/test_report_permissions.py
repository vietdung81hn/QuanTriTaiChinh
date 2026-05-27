from uuid import uuid4

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.reports.authorization import ReportAuthorizationService
from app.reports.models import ReportTemplate
from app.users.models import User


def test_report_authorization_requires_rbac_permission(db_session: Session) -> None:
    tenant_id = uuid4()
    allowed_user_id = uuid4()
    denied_user_id = uuid4()
    role_id = uuid4()
    permission_id = uuid4()
    report_id = uuid4()
    db_session.execute(
        text("INSERT INTO tenants (id, name, slug) VALUES (:id, 'Report Tenant', 'report-tenant')"),
        {"id": tenant_id},
    )
    db_session.execute(text("SELECT set_config('app.tenant_id', :tenant_id, true)"), {"tenant_id": str(tenant_id)})
    db_session.execute(
        text(
            """
            INSERT INTO users (id, tenant_id, email, full_name, password_hash)
            VALUES
                (:allowed_user_id, :tenant_id, 'allowed@example.com', 'Allowed User', 'hash'),
                (:denied_user_id, :tenant_id, 'denied@example.com', 'Denied User', 'hash')
            """
        ),
        {"allowed_user_id": allowed_user_id, "denied_user_id": denied_user_id, "tenant_id": tenant_id},
    )
    db_session.execute(
        text("INSERT INTO roles (id, tenant_id, key, name) VALUES (:id, :tenant_id, 'viewer', 'Viewer')"),
        {"id": role_id, "tenant_id": tenant_id},
    )
    db_session.execute(
        text("INSERT INTO permissions (id, key, description) VALUES (:id, 'reports.view', 'View reports')"),
        {"id": permission_id},
    )
    db_session.execute(
        text(
            """
            INSERT INTO role_permissions (tenant_id, role_id, permission_id)
            VALUES (:tenant_id, :role_id, :permission_id)
            """
        ),
        {"tenant_id": tenant_id, "role_id": role_id, "permission_id": permission_id},
    )
    db_session.execute(
        text("INSERT INTO user_roles (tenant_id, user_id, role_id) VALUES (:tenant_id, :user_id, :role_id)"),
        {"tenant_id": tenant_id, "user_id": allowed_user_id, "role_id": role_id},
    )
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
    db_session.flush()

    allowed_user = db_session.get(User, allowed_user_id)
    denied_user = db_session.get(User, denied_user_id)
    report = db_session.get(ReportTemplate, report_id)

    assert allowed_user is not None
    assert denied_user is not None
    assert report is not None
    assert ReportAuthorizationService(db_session).can_view(allowed_user, report) is True
    assert ReportAuthorizationService(db_session).can_view(denied_user, report) is False
