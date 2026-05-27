from sqlalchemy.orm import Session

from app.audit.models import AuditLog
from app.audit.repository import AuditRepository
from app.audit.schemas import AuditEventCreate
from app.security.redaction import redact_mapping


class AuditService:
    def __init__(self, db: Session) -> None:
        self.repo = AuditRepository(db)

    def write(self, event: AuditEventCreate) -> AuditLog:
        return self.repo.add(
            AuditLog(
                tenant_id=event.tenant_id,
                actor_user_id=event.actor_user_id,
                event_type=event.event_type,
                target_type=event.target_type,
                target_id=event.target_id,
                metadata_json=redact_mapping(event.metadata),
            )
        )

