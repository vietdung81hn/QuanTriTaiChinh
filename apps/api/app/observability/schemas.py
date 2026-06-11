from __future__ import annotations

from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel


class ErrorLogRead(BaseModel):
    id: UUID
    created_at: datetime
    level: str
    source: str
    error_type: str | None
    message: str
    path: str | None
    status_code: int | None
    tenant_id: UUID | None
    actor_user_id: UUID | None
    traceback: str | None
    context: dict[str, Any]
    request_id: str | None
    resolved: bool
    resolved_at: datetime | None
    resolved_by: UUID | None
    resolution_note: str | None

    model_config = {"from_attributes": True}


class ErrorLogPage(BaseModel):
    items: list[ErrorLogRead]
    total: int


class ErrorLogResolve(BaseModel):
    resolved: bool = True
    resolution_note: str | None = None


class HealthReport(BaseModel):
    status: str
    uptime_seconds: int
    version: str
    database_ok: bool
    database_latency_ms: float | None
    errors_1h: int
    errors_24h: int
    errors_unresolved: int


class DatasourceHealth(BaseModel):
    datasource_id: UUID
    datasource_name: str
    tenant_id: UUID | None
    tenant_name: str | None
    connection_type: str
    ok: bool
    message: str
    latency_ms: float | None
