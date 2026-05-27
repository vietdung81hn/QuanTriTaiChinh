from uuid import UUID

from pydantic import BaseModel, EmailStr, Field


class TenantCreate(BaseModel):
    name: str
    slug: str
    allow_tenant_user_management: bool = False
    mfa_required_for_admin: bool = False
    admin_email: EmailStr
    admin_full_name: str
    admin_password: str = Field(min_length=12)


class TenantUpdate(BaseModel):
    name: str | None = None
    status: str | None = None
    allow_tenant_user_management: bool | None = None
    mfa_required_for_admin: bool | None = None


class TenantRead(BaseModel):
    id: UUID
    name: str
    slug: str
    status: str
    allow_tenant_user_management: bool
    mfa_required_for_admin: bool

    model_config = {"from_attributes": True}


class TenantContextSelect(BaseModel):
    tenant_id: UUID
