"""wire report builder permissions into rbac presets

Revision ID: 0038_report_builder_rbac_wiring
Revises: 0037_report_grid_cells
Create Date: 2026-06-02
"""

from alembic import op
from sqlalchemy import text

revision = "0038_report_builder_rbac_wiring"
down_revision = "0037_report_grid_cells"
branch_labels = None
depends_on = None

PERMISSIONS = [
    ("report_builder.view", "Xem và chạy báo cáo theo mẫu"),
    ("report_builder.edit", "Tạo, chỉnh sửa mẫu báo cáo và lưu ô nhập tay"),
]


def upgrade() -> None:
    conn = op.get_bind()
    for key, description in PERMISSIONS:
        conn.execute(
            text(
                "INSERT INTO permissions (id, key, description)"
                " VALUES (uuid_generate_v4(), :key, :description)"
                " ON CONFLICT (key) DO UPDATE SET description = EXCLUDED.description"
            ),
            {"key": key, "description": description},
        )

    role_id = conn.scalar(
        text("SELECT id FROM roles WHERE key = 'tenant_admin' AND tenant_id IS NULL")
    )
    if role_id is None:
        return

    for key, _ in PERMISSIONS:
        conn.execute(
            text(
                "INSERT INTO role_permissions (id, tenant_id, role_id, permission_id)"
                " SELECT uuid_generate_v4(), NULL, :role_id, p.id"
                " FROM permissions p WHERE p.key = :permission_key"
                " ON CONFLICT (role_id, permission_id) DO NOTHING"
            ),
            {"role_id": role_id, "permission_key": key},
        )


def downgrade() -> None:
    conn = op.get_bind()
    keys = [key for key, _ in PERMISSIONS]
    conn.execute(
        text(
            "DELETE FROM role_permissions rp"
            " USING roles r, permissions p"
            " WHERE rp.role_id = r.id"
            " AND rp.permission_id = p.id"
            " AND r.key = 'tenant_admin'"
            " AND r.tenant_id IS NULL"
            " AND p.key = ANY(:keys)"
        ),
        {"keys": keys},
    )
