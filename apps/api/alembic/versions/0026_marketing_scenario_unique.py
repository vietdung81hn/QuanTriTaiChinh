"""marketing_scenarios: enforce per-tenant name uniqueness and single active scenario

Revision ID: 0026_mkt_scenario_unique
Revises: 0025_app_kpi_checkpoints
Create Date: 2026-05-26

Adds two constraints to make the new 'Kịch Bản' tab safe:

  * `uq_marketing_scenarios_tenant_name` — no two scenarios in the same tenant
    can share a name.
  * `ux_marketing_scenarios_active` — at most one `is_active=true` row per
    tenant (partial unique index).

Existing duplicates (e.g. when seed_foundation was run twice in dev) are
renamed to preserve data: the oldest keeps the original name, subsequent
duplicates get " (N)" appended (ordered by created_at). FORCE RLS is
toggled off briefly so the dedupe UPDATE can see all rows; the table is
owned by qtct_app so this requires no superuser.
"""

from alembic import op

revision = "0026_mkt_scenario_unique"
down_revision = "0025_app_kpi_checkpoints"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Rename duplicate (tenant_id, name) pairs so the new unique constraint can
    # be added without losing data. Keeps the earliest row's name intact and
    # appends " (2)", " (3)"... to later rows.
    op.execute("ALTER TABLE marketing_scenarios NO FORCE ROW LEVEL SECURITY")
    try:
        op.execute(
            """
            WITH ranked AS (
                SELECT id,
                       row_number() OVER (
                           PARTITION BY tenant_id, name
                           ORDER BY created_at, id
                       ) AS rn
                FROM marketing_scenarios
            )
            UPDATE marketing_scenarios s
            SET name = s.name || ' (' || ranked.rn || ')'
            FROM ranked
            WHERE s.id = ranked.id AND ranked.rn > 1
            """
        )
    finally:
        op.execute("ALTER TABLE marketing_scenarios FORCE ROW LEVEL SECURITY")

    op.create_unique_constraint(
        "uq_marketing_scenarios_tenant_name",
        "marketing_scenarios",
        ["tenant_id", "name"],
    )
    op.execute(
        "CREATE UNIQUE INDEX ux_marketing_scenarios_active "
        "ON marketing_scenarios (tenant_id) WHERE is_active = true"
    )


def downgrade() -> None:
    op.execute("DROP INDEX IF EXISTS ux_marketing_scenarios_active")
    op.drop_constraint(
        "uq_marketing_scenarios_tenant_name",
        "marketing_scenarios",
        type_="unique",
    )
