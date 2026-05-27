from __future__ import annotations

from sqlalchemy import select

from app.db.session import create_session
from app.rbac.models import Permission


DEFAULT_PERMISSIONS = [
    ("cashflow.view", "View cashflow dashboard"),
    ("cashflow.detail.view", "View cashflow transaction details"),
    ("fund_balance.view", "View fund balances"),
    ("debt.view", "View debt reports"),
    ("forecast.view", "View and edit cash flow forecast plan"),
    ("admin.users.manage", "Manage tenant users"),
    ("admin.datasource.manage", "Manage tenant datasource metadata"),
    ("admin.reports.manage", "Manage report templates and permissions"),
]


def seed_permissions() -> int:
    count = 0
    with create_session() as db:
        for key, description in DEFAULT_PERMISSIONS:
            existing = db.scalar(select(Permission).where(Permission.key == key))
            if existing:
                continue
            db.add(Permission(key=key, description=description))
            count += 1
        db.commit()
    return count


def main() -> None:
    count = seed_permissions()
    print(f"Seeded {count} permission records.")


if __name__ == "__main__":
    main()

