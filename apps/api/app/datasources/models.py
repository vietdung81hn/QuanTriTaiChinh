from sqlalchemy import Boolean, ForeignKey, Integer, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin, UuidPkMixin


class TenantDatasource(UuidPkMixin, TimestampMixin, Base):
    __tablename__ = "tenant_datasources"

    tenant_id: Mapped[str] = mapped_column(UUID(as_uuid=True), ForeignKey("tenants.id"), nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    server_host: Mapped[str] = mapped_column(String(255), nullable=False)
    port: Mapped[int | None] = mapped_column(Integer)
    instance_name: Mapped[str | None] = mapped_column(String(255))
    database_name: Mapped[str] = mapped_column(String(255), nullable=False)
    username: Mapped[str] = mapped_column(String(255), nullable=False)
    secret_ref: Mapped[str | None] = mapped_column(String)
    encrypted_payload: Mapped[str | None] = mapped_column(String)
    encrypt_connection: Mapped[bool] = mapped_column(Boolean, default=True)
    trust_server_certificate: Mapped[bool] = mapped_column(Boolean, default=False)
    use_windows_auth: Mapped[bool] = mapped_column(Boolean, default=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

