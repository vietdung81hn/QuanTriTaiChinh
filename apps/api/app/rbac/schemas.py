from uuid import UUID

from pydantic import BaseModel, Field


class PermissionRead(BaseModel):
    id: UUID
    key: str
    description: str
    group: str


class RoleRead(BaseModel):
    id: UUID
    tenant_id: UUID | None = None
    key: str
    name: str
    is_system: bool
    permissions: list[PermissionRead] = Field(default_factory=list)
    user_count: int = 0

    model_config = {"from_attributes": True}


class RoleCreate(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    permission_keys: list[str] = Field(default_factory=list)


class RoleUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=255)
    permission_keys: list[str] | None = None
