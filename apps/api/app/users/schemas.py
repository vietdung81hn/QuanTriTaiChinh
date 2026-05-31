from uuid import UUID

from pydantic import BaseModel, EmailStr, Field


class UserCreate(BaseModel):
    email: EmailStr
    full_name: str
    password: str = Field(min_length=12)
    is_tenant_admin: bool = False


class UserUpdate(BaseModel):
    full_name: str | None = None
    is_active: bool | None = None
    is_tenant_admin: bool | None = None


class UserRoleChange(BaseModel):
    role_id: UUID


class PasswordChange(BaseModel):
    current_password: str
    new_password: str = Field(min_length=12)


class PasswordReset(BaseModel):
    new_password: str = Field(min_length=12)


class RoleInfo(BaseModel):
    id: UUID
    key: str
    name: str

    model_config = {"from_attributes": True}


class UserRead(BaseModel):
    id: UUID
    tenant_id: UUID | None
    email: EmailStr
    full_name: str
    is_internal_admin: bool
    is_tenant_admin: bool
    is_active: bool
    roles: list[RoleInfo] = []

    model_config = {"from_attributes": True}
