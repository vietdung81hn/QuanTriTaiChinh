"""debt_plans: kế hoạch công nợ phải thu / phải trả + payments + attachments

Revision ID: 0028_debt_plans
Revises: 0027_marketing_baseline_scenario
Create Date: 2026-05-28
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy import text
from sqlalchemy.dialects.postgresql import UUID

revision = "0028_debt_plans"
down_revision = "0027_mkt_baseline_scenario"
branch_labels = None
depends_on = None

TENANT_EXPR = "NULLIF(current_setting('app.tenant_id', true), '')::uuid"

PERMISSIONS = [
    ("debt.plans.view", "View debt plans"),
    ("debt.plans.write", "Create, update and delete debt plans"),
]


def upgrade() -> None:
    # ── debt_plans ────────────────────────────────────────────────────────────
    op.create_table(
        "debt_plans",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("tenant_id", UUID(as_uuid=True), sa.ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False),
        sa.Column("plan_type", sa.String(16), nullable=False),
        sa.Column("account_object_id", sa.String(64), nullable=False),
        sa.Column("account_object_code", sa.String(64), nullable=True),
        sa.Column("account_object_name", sa.String(255), nullable=True),
        sa.Column("expense_item_id", sa.String(64), nullable=True),
        sa.Column("expense_item_code", sa.String(64), nullable=True),
        sa.Column("expense_item_name", sa.String(255), nullable=True),
        sa.Column("description", sa.Text, nullable=False),
        sa.Column("ref_code", sa.String(64), nullable=True),
        sa.Column("currency", sa.String(8), nullable=False, server_default="VND"),
        sa.Column("amount_original", sa.Numeric(20, 2), nullable=False),
        sa.Column("exchange_rate", sa.Numeric(20, 6), nullable=False, server_default="1"),
        sa.Column("amount_vnd", sa.Numeric(20, 2), nullable=False),
        sa.Column("issue_date", sa.Date, nullable=False),
        sa.Column("due_date", sa.Date, nullable=False),
        sa.Column("actual_payment_date", sa.Date, nullable=True),
        sa.Column("reminder_days_before", sa.SmallInteger, nullable=False, server_default="3"),
        sa.Column("payment_status", sa.String(16), nullable=False, server_default="unpaid"),
        sa.Column("paid_amount", sa.Numeric(20, 2), nullable=False, server_default="0"),
        sa.Column("note", sa.Text, nullable=True),
        sa.Column("assignee_account_object_id", sa.String(64), nullable=True),
        sa.Column("assignee_account_object_name", sa.String(255), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("created_by", UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("updated_by", UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.CheckConstraint("plan_type IN ('receivable','payable')", name="ck_debt_plans_type"),
        sa.CheckConstraint(
            "payment_status IN ('unpaid','partial','paid','overdue')",
            name="ck_debt_plans_payment_status",
        ),
        sa.CheckConstraint("amount_original >= 0", name="ck_debt_plans_amount_nonneg"),
        sa.CheckConstraint("paid_amount >= 0", name="ck_debt_plans_paid_nonneg"),
    )
    op.create_index("ix_debt_plans_tenant_type", "debt_plans", ["tenant_id", "plan_type"])
    op.create_index("ix_debt_plans_tenant_due", "debt_plans", ["tenant_id", "due_date"])
    op.create_index("ix_debt_plans_tenant_status", "debt_plans", ["tenant_id", "payment_status"])
    op.create_index("ix_debt_plans_tenant_object", "debt_plans", ["tenant_id", "account_object_id"])

    # ── debt_plan_payments ────────────────────────────────────────────────────
    op.create_table(
        "debt_plan_payments",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("tenant_id", UUID(as_uuid=True), sa.ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False),
        sa.Column(
            "plan_id",
            UUID(as_uuid=True),
            sa.ForeignKey("debt_plans.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("payment_date", sa.Date, nullable=False),
        sa.Column("amount", sa.Numeric(20, 2), nullable=False),
        sa.Column("method", sa.String(32), nullable=True),
        sa.Column("account", sa.String(64), nullable=True),
        sa.Column("note", sa.Text, nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("created_by", UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.CheckConstraint("amount > 0", name="ck_debt_plan_payments_amount_pos"),
    )
    op.create_index("ix_debt_plan_payments_plan", "debt_plan_payments", ["tenant_id", "plan_id"])

    # ── debt_plan_attachments ─────────────────────────────────────────────────
    op.create_table(
        "debt_plan_attachments",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("uuid_generate_v4()")),
        sa.Column("tenant_id", UUID(as_uuid=True), sa.ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False),
        sa.Column(
            "plan_id",
            UUID(as_uuid=True),
            sa.ForeignKey("debt_plans.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("filename", sa.String(255), nullable=False),
        sa.Column("storage_path", sa.String(512), nullable=False),
        sa.Column("mime_type", sa.String(128), nullable=True),
        sa.Column("size_bytes", sa.BigInteger, nullable=True),
        sa.Column("uploaded_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("uploaded_by", UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
    )
    op.create_index("ix_debt_plan_attachments_plan", "debt_plan_attachments", ["tenant_id", "plan_id"])

    # ── RLS ───────────────────────────────────────────────────────────────────
    op.execute("ALTER TABLE debt_plans ENABLE ROW LEVEL SECURITY")
    op.execute("ALTER TABLE debt_plans FORCE ROW LEVEL SECURITY")
    op.execute(
        f"CREATE POLICY debt_plans_tenant ON debt_plans "
        f"USING (tenant_id = {TENANT_EXPR}) WITH CHECK (tenant_id = {TENANT_EXPR})"
    )

    op.execute("ALTER TABLE debt_plan_payments ENABLE ROW LEVEL SECURITY")
    op.execute("ALTER TABLE debt_plan_payments FORCE ROW LEVEL SECURITY")
    op.execute(
        f"CREATE POLICY debt_plan_payments_tenant ON debt_plan_payments "
        f"USING (tenant_id = {TENANT_EXPR}) WITH CHECK (tenant_id = {TENANT_EXPR})"
    )

    op.execute("ALTER TABLE debt_plan_attachments ENABLE ROW LEVEL SECURITY")
    op.execute("ALTER TABLE debt_plan_attachments FORCE ROW LEVEL SECURITY")
    op.execute(
        f"CREATE POLICY debt_plan_attachments_tenant ON debt_plan_attachments "
        f"USING (tenant_id = {TENANT_EXPR}) WITH CHECK (tenant_id = {TENANT_EXPR})"
    )

    # ── Seed permissions + grant to tenant_admin global role ──────────────────
    conn = op.get_bind()
    for key, description in PERMISSIONS:
        conn.execute(
            text(
                "INSERT INTO permissions (id, key, description)"
                " VALUES (uuid_generate_v4(), :key, :description)"
                " ON CONFLICT (key) DO NOTHING"
            ),
            {"key": key, "description": description},
        )
    role_id = conn.scalar(
        text("SELECT id FROM roles WHERE key = 'tenant_admin' AND tenant_id IS NULL")
    )
    if role_id:
        for key, _ in PERMISSIONS:
            conn.execute(
                text(
                    "INSERT INTO role_permissions (id, tenant_id, role_id, permission_id)"
                    " SELECT uuid_generate_v4(), NULL, :role_id, p.id"
                    " FROM permissions p WHERE p.key = :perm_key"
                    " ON CONFLICT (role_id, permission_id) DO NOTHING"
                ),
                {"role_id": role_id, "perm_key": key},
            )


def downgrade() -> None:
    conn = op.get_bind()
    keys = [k for k, _ in PERMISSIONS]
    conn.execute(text("DELETE FROM permissions WHERE key = ANY(:keys)"), {"keys": keys})

    for tbl, policy in [
        ("debt_plan_attachments", "debt_plan_attachments_tenant"),
        ("debt_plan_payments", "debt_plan_payments_tenant"),
        ("debt_plans", "debt_plans_tenant"),
    ]:
        op.execute(f"DROP POLICY IF EXISTS {policy} ON {tbl}")
        op.execute(f"ALTER TABLE {tbl} DISABLE ROW LEVEL SECURITY")

    op.drop_index("ix_debt_plan_attachments_plan", table_name="debt_plan_attachments")
    op.drop_table("debt_plan_attachments")

    op.drop_index("ix_debt_plan_payments_plan", table_name="debt_plan_payments")
    op.drop_table("debt_plan_payments")

    op.drop_index("ix_debt_plans_tenant_object", table_name="debt_plans")
    op.drop_index("ix_debt_plans_tenant_status", table_name="debt_plans")
    op.drop_index("ix_debt_plans_tenant_due", table_name="debt_plans")
    op.drop_index("ix_debt_plans_tenant_type", table_name="debt_plans")
    op.drop_table("debt_plans")
