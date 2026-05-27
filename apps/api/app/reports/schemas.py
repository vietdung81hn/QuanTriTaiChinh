from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel


class ReportRead(BaseModel):
    id: UUID
    tenant_id: UUID | None
    key: str
    name: str
    scope: str
    required_permission: str
    version: int

    model_config = {"from_attributes": True}


class ReportDefinition(ReportRead):
    definition: dict[str, Any]


class ReportPermissionGrant(BaseModel):
    permission_key: str
    role_id: UUID | None = None
    user_id: UUID | None = None


class SupplementalDataUpsert(BaseModel):
    scope: Literal["period", "row"]
    period: str | None = None
    row_key: str | None = None
    data: dict[str, Any]


class SupplementalDataRead(BaseModel):
    id: UUID
    tenant_id: UUID
    report_key: str
    scope: str
    period: str
    row_key: str
    data: dict[str, Any]
    created_by: UUID
    updated_by: UUID | None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
