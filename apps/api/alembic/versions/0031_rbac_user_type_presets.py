"""rbac user type presets and forecast edit permission

Revision ID: 0031_rbac_user_type_presets
Revises: 0030_ai_analysis
Create Date: 2026-05-30
"""

from alembic import op
from sqlalchemy import text

revision = "0031_rbac_user_type_presets"
down_revision = "0030_ai_analysis"
branch_labels = None
depends_on = None

PERMISSIONS = [
    ("cashflow.view", "View cashflow dashboard"),
    ("cashflow.detail.view", "View cashflow transaction details"),
    ("fund_balance.view", "View fund balances"),
    ("debt.view", "View debt reports"),
    ("debt.plans.view", "View debt plans"),
    ("debt.plans.write", "Create, update and delete debt plans"),
    ("forecast.view", "View cash flow forecast plan"),
    ("forecast.edit", "Save and delete cash flow forecast plan"),
    ("financial_analysis.view", "View financial analysis module"),
    ("financial_analysis.edit", "Edit financial plans"),
    ("marketing.view", "View marketing analytics dashboard"),
    ("marketing.edit", "Edit marketing data and campaigns"),
    ("ai_analysis.use", "Use the AI financial assistant"),
    ("ai_analysis.configure", "Configure AI providers and settings"),
    ("admin.users.manage", "Manage tenant users"),
    ("admin.datasource.manage", "Manage tenant datasource metadata"),
    ("admin.reports.manage", "Manage report templates and permissions"),
]

ROLE_PRESETS = {
    "tenant_admin": {
        "name": "Tenant Admin",
        "permissions": [key for key, _ in PERMISSIONS],
    },
    "manager": {
        "name": "Manager",
        "permissions": [
            "cashflow.view",
            "cashflow.detail.view",
            "fund_balance.view",
            "debt.view",
            "debt.plans.view",
            "forecast.view",
            "financial_analysis.view",
            "marketing.view",
            "ai_analysis.use",
        ],
    },
    "accountant_operator": {
        "name": "Accountant/Operator",
        "permissions": [
            "cashflow.view",
            "cashflow.detail.view",
            "fund_balance.view",
            "debt.view",
            "debt.plans.view",
            "debt.plans.write",
            "forecast.view",
            "forecast.edit",
            "financial_analysis.view",
            "financial_analysis.edit",
            "marketing.view",
            "marketing.edit",
        ],
    },
    "viewer": {
        "name": "Viewer",
        "permissions": [
            "cashflow.view",
            "fund_balance.view",
            "debt.view",
            "debt.plans.view",
            "forecast.view",
            "financial_analysis.view",
            "marketing.view",
        ],
    },
}


def _upsert_permission(conn, key: str, description: str) -> None:
    conn.execute(
        text(
            "INSERT INTO permissions (id, key, description)"
            " VALUES (uuid_generate_v4(), :key, :description)"
            " ON CONFLICT (key) DO UPDATE SET description = EXCLUDED.description"
        ),
        {"key": key, "description": description},
    )


def _ensure_global_role(conn, key: str, name: str):
    conn.execute(
        text(
            "INSERT INTO roles (id, tenant_id, key, name, is_system)"
            " SELECT uuid_generate_v4(), NULL, :key, :name, true"
            " WHERE NOT EXISTS (SELECT 1 FROM roles WHERE key = :key AND tenant_id IS NULL)"
        ),
        {"key": key, "name": name},
    )
    conn.execute(
        text("UPDATE roles SET name = :name, is_system = true WHERE key = :key AND tenant_id IS NULL"),
        {"key": key, "name": name},
    )
    return conn.scalar(text("SELECT id FROM roles WHERE key = :key AND tenant_id IS NULL"), {"key": key})


def _grant_role_permissions(conn, role_id, permission_keys: list[str]) -> None:
    conn.execute(text("DELETE FROM role_permissions WHERE role_id = :role_id"), {"role_id": role_id})
    for key in permission_keys:
        conn.execute(
            text(
                "INSERT INTO role_permissions (id, tenant_id, role_id, permission_id)"
                " SELECT uuid_generate_v4(), NULL, :role_id, p.id"
                " FROM permissions p WHERE p.key = :perm_key"
                " ON CONFLICT (role_id, permission_id) DO NOTHING"
            ),
            {"role_id": role_id, "perm_key": key},
        )


def upgrade() -> None:
    conn = op.get_bind()
    for key, description in PERMISSIONS:
        _upsert_permission(conn, key, description)

    tenant_admin_role_id = None
    for role_key, preset in ROLE_PRESETS.items():
        role_id = _ensure_global_role(conn, role_key, preset["name"])
        _grant_role_permissions(conn, role_id, preset["permissions"])
        if role_key == "tenant_admin":
            tenant_admin_role_id = role_id

    if tenant_admin_role_id is not None:
        # user_roles has RLS: must set app.tenant_id per tenant before inserting.
        rows = conn.execute(
            text("SELECT DISTINCT tenant_id FROM users WHERE is_tenant_admin = true AND tenant_id IS NOT NULL")
        ).fetchall()
        for (tid,) in rows:
            conn.execute(text("SELECT set_config('app.tenant_id', :tid, false)"), {"tid": str(tid)})
            conn.execute(
                text(
                    "INSERT INTO user_roles (id, tenant_id, user_id, role_id)"
                    " SELECT uuid_generate_v4(), u.tenant_id, u.id, :role_id"
                    " FROM users u"
                    " WHERE u.is_tenant_admin = true AND u.tenant_id = :tid"
                    " ON CONFLICT (user_id, role_id) DO NOTHING"
                ),
                {"role_id": tenant_admin_role_id, "tid": str(tid)},
            )
        conn.execute(text("SELECT set_config('app.tenant_id', '', false)"))


def downgrade() -> None:
    conn = op.get_bind()
    conn.execute(
        text("DELETE FROM roles WHERE tenant_id IS NULL AND key = ANY(:keys)"),
        {"keys": list(ROLE_PRESETS.keys())},
    )
    conn.execute(text("DELETE FROM permissions WHERE key = 'forecast.edit'"))
