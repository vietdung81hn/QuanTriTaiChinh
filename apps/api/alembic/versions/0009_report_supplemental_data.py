"""report supplemental data table

Revision ID: 0009_report_supplemental_data
Revises: 0008_ds_windows_auth
Create Date: 2026-05-16
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB, UUID

revision = "0009_report_supplemental_data"
down_revision = "0008_ds_windows_auth"
branch_labels = None
depends_on = None

TENANT_EXPR = "NULLIF(current_setting('app.tenant_id', true), '')::uuid"


def upgrade() -> None:
    op.create_table(
        "report_supplemental_data",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("tenant_id", UUID(as_uuid=True), sa.ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False),
        sa.Column("report_key", sa.String(160), nullable=False),
        sa.Column("scope", sa.String(20), nullable=False),
        sa.Column("period", sa.String(20), nullable=False, server_default=""),
        sa.Column("row_key", sa.String(500), nullable=False, server_default=""),
        sa.Column("data", JSONB, nullable=False, server_default="{}"),
        sa.Column("created_by", UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("updated_by", UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.CheckConstraint("scope IN ('period', 'row')", name="ck_report_supplemental_data_scope"),
        sa.UniqueConstraint("tenant_id", "report_key", "scope", "period", "row_key", name="uq_report_supplemental_data"),
    )
    op.create_index("ix_report_supplemental_data_lookup", "report_supplemental_data", ["tenant_id", "report_key", "period"])

    op.execute("ALTER TABLE report_supplemental_data ENABLE ROW LEVEL SECURITY")
    op.execute("ALTER TABLE report_supplemental_data FORCE ROW LEVEL SECURITY")
    op.execute(
        f"CREATE POLICY report_supplemental_data_tenant_isolation ON report_supplemental_data "
        f"USING (tenant_id = {TENANT_EXPR}) WITH CHECK (tenant_id = {TENANT_EXPR})"
    )


def downgrade() -> None:
    op.execute("DROP POLICY IF EXISTS report_supplemental_data_tenant_isolation ON report_supplemental_data")
    op.execute("ALTER TABLE report_supplemental_data DISABLE ROW LEVEL SECURITY")
    op.drop_index("ix_report_supplemental_data_lookup", table_name="report_supplemental_data")
    op.drop_table("report_supplemental_data")
