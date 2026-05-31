"""i18n: Việt hóa permission descriptions và system role names

Revision ID: 0032_i18n_permissions_roles_vi
Revises: 0031_rbac_user_type_presets
Create Date: 2026-05-31
"""

from alembic import op
from sqlalchemy import text

revision = "0032_i18n_permissions_roles_vi"
down_revision = "0031_rbac_user_type_presets"
branch_labels = None
depends_on = None

PERMISSION_DESCRIPTIONS_VI = {
    "cashflow.view": "Xem dashboard dòng tiền",
    "cashflow.detail.view": "Xem chi tiết giao dịch dòng tiền",
    "fund_balance.view": "Xem số dư quỹ",
    "debt.view": "Xem báo cáo công nợ",
    "debt.plans.view": "Xem kế hoạch công nợ",
    "debt.plans.write": "Tạo, cập nhật và xoá kế hoạch công nợ",
    "forecast.view": "Xem kế hoạch dự báo dòng tiền",
    "forecast.edit": "Lưu và xoá kế hoạch dự báo dòng tiền",
    "financial_analysis.view": "Xem module phân tích tài chính",
    "financial_analysis.edit": "Chỉnh sửa kế hoạch tài chính",
    "marketing.view": "Xem dashboard marketing",
    "marketing.edit": "Chỉnh sửa dữ liệu và chiến dịch marketing",
    "ai_analysis.use": "Sử dụng trợ lý AI tài chính",
    "ai_analysis.configure": "Cấu hình nhà cung cấp AI và cài đặt",
    "admin.users.manage": "Quản lý người dùng trong tenant",
    "admin.datasource.manage": "Quản lý cấu hình nguồn dữ liệu",
    "admin.reports.manage": "Quản lý mẫu báo cáo và phân quyền",
}

PERMISSION_DESCRIPTIONS_EN = {
    "cashflow.view": "View cashflow dashboard",
    "cashflow.detail.view": "View cashflow transaction details",
    "fund_balance.view": "View fund balances",
    "debt.view": "View debt reports",
    "debt.plans.view": "View debt plans",
    "debt.plans.write": "Create, update and delete debt plans",
    "forecast.view": "View cash flow forecast plan",
    "forecast.edit": "Save and delete cash flow forecast plan",
    "financial_analysis.view": "View financial analysis module",
    "financial_analysis.edit": "Edit financial plans",
    "marketing.view": "View marketing analytics dashboard",
    "marketing.edit": "Edit marketing data and campaigns",
    "ai_analysis.use": "Use the AI financial assistant",
    "ai_analysis.configure": "Configure AI providers and settings",
    "admin.users.manage": "Manage tenant users",
    "admin.datasource.manage": "Manage tenant datasource metadata",
    "admin.reports.manage": "Manage report templates and permissions",
}

ROLE_NAMES_VI = {
    "tenant_admin": "Quản trị tenant",
    "manager": "Quản lý",
    "accountant_operator": "Kế toán/Vận hành",
    "viewer": "Người xem",
}

ROLE_NAMES_EN = {
    "tenant_admin": "Tenant Admin",
    "manager": "Manager",
    "accountant_operator": "Accountant/Operator",
    "viewer": "Viewer",
}


def _apply_permission_descriptions(conn, descriptions: dict[str, str]) -> None:
    for key, description in descriptions.items():
        conn.execute(
            text("UPDATE permissions SET description = :desc WHERE key = :key"),
            {"key": key, "desc": description},
        )


def _apply_role_names(conn, names: dict[str, str]) -> None:
    for key, name in names.items():
        conn.execute(
            text("UPDATE roles SET name = :name WHERE key = :key AND tenant_id IS NULL"),
            {"key": key, "name": name},
        )


def upgrade() -> None:
    conn = op.get_bind()
    _apply_permission_descriptions(conn, PERMISSION_DESCRIPTIONS_VI)
    _apply_role_names(conn, ROLE_NAMES_VI)


def downgrade() -> None:
    conn = op.get_bind()
    _apply_permission_descriptions(conn, PERMISSION_DESCRIPTIONS_EN)
    _apply_role_names(conn, ROLE_NAMES_EN)
