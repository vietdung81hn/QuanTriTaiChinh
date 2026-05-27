from uuid import uuid4

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.audit.hooks import FOUNDATION_AUDIT_EVENTS, write_foundation_event


def test_audit_writer_persists_required_foundation_event_types(db_session: Session) -> None:
    tenant_id = uuid4()
    actor_id = uuid4()
    db_session.execute(
        text("INSERT INTO tenants (id, name, slug) VALUES (:id, 'Audit Tenant', 'audit-tenant')"),
        {"id": tenant_id},
    )
    db_session.execute(text("SELECT set_config('app.tenant_id', :tenant_id, true)"), {"tenant_id": str(tenant_id)})
    db_session.execute(
        text(
            """
            INSERT INTO users (id, tenant_id, email, full_name, password_hash)
            VALUES (:id, :tenant_id, 'audit@example.com', 'Audit Actor', 'hash')
            """
        ),
        {"id": actor_id, "tenant_id": tenant_id},
    )

    for event_type in FOUNDATION_AUDIT_EVENTS:
        write_foundation_event(
            db_session,
            event_type,
            tenant_id=tenant_id,
            actor_user_id=actor_id,
            metadata={"event_type": event_type},
        )
    db_session.flush()

    written = set(db_session.scalars(text("SELECT event_type FROM audit_logs")).all())
    assert written == FOUNDATION_AUDIT_EVENTS
