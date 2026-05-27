from typing import Any
from uuid import UUID

from pydantic import BaseModel


class AuditEventCreate(BaseModel):
    event_type: str
    tenant_id: UUID | None = None
    actor_user_id: UUID | None = None
    target_type: str | None = None
    target_id: UUID | None = None
    metadata: dict[str, Any] = {}

