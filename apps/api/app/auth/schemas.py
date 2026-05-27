from uuid import UUID

from pydantic import BaseModel, EmailStr, Field


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8)


class LoginResponse(BaseModel):
    mfa_required: bool
    challenge_id: UUID | None = None


class MfaVerifyRequest(BaseModel):
    challenge_id: UUID
    code: str = Field(min_length=6, max_length=12)


class CurrentUserResponse(BaseModel):
    id: UUID
    tenant_id: UUID | None
    email: EmailStr
    full_name: str
    is_internal_admin: bool
    is_tenant_admin: bool
    permissions: list[str] = Field(default_factory=list)
