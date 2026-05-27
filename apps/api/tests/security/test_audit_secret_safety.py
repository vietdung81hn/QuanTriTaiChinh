from uuid import uuid4

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.audit.schemas import AuditEventCreate
from app.audit.service import AuditService


def test_audit_metadata_redacts_secret_values_recursively(db_session: Session) -> None:
    tenant_id = uuid4()
    db_session.execute(
        text("INSERT INTO tenants (id, name, slug) VALUES (:id, 'Secret Audit Tenant', 'secret-audit')"),
        {"id": tenant_id},
    )
    db_session.execute(text("SELECT set_config('app.tenant_id', :tenant_id, true)"), {"tenant_id": str(tenant_id)})

    AuditService(db_session).write(
        AuditEventCreate(
            event_type="datasource_created",
            tenant_id=tenant_id,
            metadata={
                "password": "SqlPassword123!",
                "refresh_token": "raw-refresh-token",
                "otp_code": "123456",
                "connection_string": "Server=db;Database=acct;User Id=reader;Password=SqlPassword123!",
                "nested": {"secret_ref": "projects/prod/secrets/sql-password"},
            },
        )
    )
    db_session.flush()

    metadata = db_session.scalar(text("SELECT metadata FROM audit_logs WHERE tenant_id = :tenant_id"), {"tenant_id": tenant_id})
    metadata_text = str(metadata)

    assert metadata["password"] == "***redacted***"
    assert metadata["refresh_token"] == "***redacted***"
    assert metadata["otp_code"] == "***redacted***"
    assert metadata["connection_string"] == "***redacted***"
    assert metadata["nested"]["secret_ref"] == "***redacted***"
    assert "SqlPassword123!" not in metadata_text
    assert "raw-refresh-token" not in metadata_text
    assert "123456" not in metadata_text
    assert "projects/prod/secrets/sql-password" not in metadata_text
