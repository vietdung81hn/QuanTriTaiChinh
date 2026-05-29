"""marketing_scenarios: baseline columns + per-(tenant, year) uniqueness

Revision ID: 0027_mkt_baseline_scenario
Revises: 0026_mkt_scenario_unique
Create Date: 2026-05-27

Adds 4 columns to `marketing_scenarios` so a scenario can be tagged as the
authoritative "Baseline" snapshot for a given year. The Baseline is what
the rest of Marketing Analytics compares against when the user changes plans
in the Nhập Liệu tab.

  * `is_baseline` (bool, default false)
  * `baseline_for_year` (smallint, null) — year this baseline applies to
  * `baseline_locked_at` (timestamptz, null) — when the snapshot was taken
  * `baseline_locked_by_user_id` (uuid, null) — who took the snapshot

A partial unique index enforces at most one `is_baseline=true` row per
(tenant_id, baseline_for_year). Existing rows default to is_baseline=false,
so no data migration is required.
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID as PG_UUID


revision = "0027_mkt_baseline_scenario"
down_revision = "0026_mkt_scenario_unique"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "marketing_scenarios",
        sa.Column("is_baseline", sa.Boolean(), nullable=False, server_default=sa.text("false")),
    )
    op.add_column(
        "marketing_scenarios",
        sa.Column("baseline_for_year", sa.SmallInteger(), nullable=True),
    )
    op.add_column(
        "marketing_scenarios",
        sa.Column("baseline_locked_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.add_column(
        "marketing_scenarios",
        sa.Column(
            "baseline_locked_by_user_id",
            PG_UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
    )
    op.execute(
        "CREATE UNIQUE INDEX uq_marketing_scenarios_baseline_per_year "
        "ON marketing_scenarios (tenant_id, baseline_for_year) "
        "WHERE is_baseline = true"
    )


def downgrade() -> None:
    op.execute("DROP INDEX IF EXISTS uq_marketing_scenarios_baseline_per_year")
    op.drop_column("marketing_scenarios", "baseline_locked_by_user_id")
    op.drop_column("marketing_scenarios", "baseline_locked_at")
    op.drop_column("marketing_scenarios", "baseline_for_year")
    op.drop_column("marketing_scenarios", "is_baseline")
