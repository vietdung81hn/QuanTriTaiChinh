"""report_grid_cells table (manual + formula cells for plan_table reports)

Revision ID: 0037_report_grid_cells
Revises: 0036_report_builder_permissions
Create Date: 2026-06-01
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import UUID

revision = "0037_report_grid_cells"
down_revision = "0036_report_builder_permissions"
branch_labels = None
depends_on = None

TENANT_EXPR = "NULLIF(current_setting('app.tenant_id', true), '')::uuid"


def upgrade() -> None:
    op.create_table(
        "report_grid_cells",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("tenant_id", UUID(as_uuid=True), sa.ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False),
        sa.Column("report_key", sa.String(160), nullable=False),
        sa.Column("row_key", sa.String(200), nullable=False),
        sa.Column("year", sa.Integer, nullable=False),
        sa.Column("month", sa.Integer, nullable=False),
        sa.Column("value", sa.Numeric(18, 2), nullable=False, server_default="0"),
        sa.Column("formula", sa.Text, nullable=True),
        sa.Column("created_by", UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("updated_by", UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.CheckConstraint("month BETWEEN 1 AND 12", name="ck_report_grid_cells_month"),
        sa.UniqueConstraint("tenant_id", "report_key", "row_key", "year", "month", name="uq_report_grid_cells"),
    )
    op.create_index(
        "ix_report_grid_cells_lookup",
        "report_grid_cells",
        ["tenant_id", "report_key", "year", "month"],
    )

    op.execute("ALTER TABLE report_grid_cells ENABLE ROW LEVEL SECURITY")
    op.execute("ALTER TABLE report_grid_cells FORCE ROW LEVEL SECURITY")
    op.execute(
        f"CREATE POLICY report_grid_cells_tenant_isolation ON report_grid_cells "
        f"USING (tenant_id = {TENANT_EXPR}) WITH CHECK (tenant_id = {TENANT_EXPR})"
    )


def downgrade() -> None:
    op.execute("DROP POLICY IF EXISTS report_grid_cells_tenant_isolation ON report_grid_cells")
    op.execute("ALTER TABLE report_grid_cells DISABLE ROW LEVEL SECURITY")
    op.drop_index("ix_report_grid_cells_lookup", table_name="report_grid_cells")
    op.drop_table("report_grid_cells")
