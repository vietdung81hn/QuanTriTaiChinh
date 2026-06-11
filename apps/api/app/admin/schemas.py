from __future__ import annotations

from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel


class AuditLogRead(BaseModel):
    id: UUID
    created_at: datetime
    event_type: str
    tenant_id: UUID | None
    tenant_name: str | None
    actor_user_id: UUID | None
    actor_email: str | None
    target_type: str | None
    target_id: UUID | None
    metadata: dict[str, Any]


class AuditLogPage(BaseModel):
    items: list[AuditLogRead]
    total: int


class SessionRead(BaseModel):
    """Active login session (one row per refresh-token family).

    Never exposes token_hash or any raw token material.
    """

    family_id: UUID
    user_id: UUID
    user_email: str | None
    tenant_id: UUID | None
    tenant_name: str | None
    created_at: datetime
    expires_at: datetime


class TenantActivity(BaseModel):
    event_type: str
    count: int


class AdminOverview(BaseModel):
    tenants_total: int
    tenants_active: int
    tenants_suspended: int
    tenants_mfa_required: int
    users_active: int
    datasources_active: int
    tenants_with_active_datasource: int
    activity_24h: list[TenantActivity]
    recent_events: list[AuditLogRead]
