from uuid import UUID

from pydantic import BaseModel


class RoleRead(BaseModel):
    id: UUID
    key: str
    name: str
    is_system: bool

    model_config = {"from_attributes": True}
