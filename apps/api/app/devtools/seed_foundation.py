from __future__ import annotations

from sqlalchemy import select

from app.db.session import create_session
from app.rbac.models import Permission, Role, RolePermission


DEFAULT_PERMISSIONS = [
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
    ("financial_statements.view", "View financial statements"),
    ("marketing.view", "View marketing analytics dashboard"),
    ("marketing.edit", "Edit marketing data and campaigns"),
    ("ai_analysis.use", "Use the AI financial assistant"),
    ("ai_analysis.configure", "Configure AI providers and settings"),
    ("report_builder.view", "View and run report templates"),
    ("report_builder.edit", "Create, update and delete report templates and save grid cells"),
    ("admin.users.manage", "Manage tenant users"),
    ("admin.datasource.manage", "Manage tenant datasource metadata"),
    ("admin.reports.manage", "Manage report templates and permissions"),
]

ROLE_PRESETS = {
    "tenant_admin": ("Tenant Admin", [key for key, _ in DEFAULT_PERMISSIONS]),
    "manager": (
        "Manager",
        [
            "cashflow.view",
            "cashflow.detail.view",
            "fund_balance.view",
            "debt.view",
            "debt.plans.view",
            "forecast.view",
            "financial_analysis.view",
            "financial_statements.view",
            "marketing.view",
            "ai_analysis.use",
        ],
    ),
    "accountant_operator": (
        "Accountant/Operator",
        [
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
            "financial_statements.view",
            "marketing.view",
            "marketing.edit",
        ],
    ),
    "viewer": (
        "Viewer",
        [
            "cashflow.view",
            "fund_balance.view",
            "debt.view",
            "debt.plans.view",
            "forecast.view",
            "financial_analysis.view",
            "financial_statements.view",
            "marketing.view",
        ],
    ),
}


def seed_permissions() -> int:
    count = 0
    with create_session() as db:
        for key, description in DEFAULT_PERMISSIONS:
            existing = db.scalar(select(Permission).where(Permission.key == key))
            if existing:
                existing.description = description
                continue
            db.add(Permission(key=key, description=description))
            count += 1
        db.commit()
    return count


def seed_role_presets() -> int:
    count = 0
    with create_session() as db:
        permissions = {p.key: p for p in db.scalars(select(Permission)).all()}
        for key, (name, permission_keys) in ROLE_PRESETS.items():
            role = db.scalar(select(Role).where(Role.key == key, Role.tenant_id.is_(None)))
            if role is None:
                role = Role(tenant_id=None, key=key, name=name, is_system=True)
                db.add(role)
                db.flush()
                count += 1
            else:
                role.name = name
                role.is_system = True
            existing = set(
                db.scalars(select(RolePermission.permission_id).where(RolePermission.role_id == role.id))
            )
            for permission_key in permission_keys:
                permission = permissions.get(permission_key)
                if permission and permission.id not in existing:
                    db.add(RolePermission(tenant_id=None, role_id=role.id, permission_id=permission.id))
        db.commit()
    return count


def main() -> None:
    permission_count = seed_permissions()
    role_count = seed_role_presets()
    print(f"Seeded {permission_count} permission records and {role_count} role presets.")


if __name__ == "__main__":
    main()
