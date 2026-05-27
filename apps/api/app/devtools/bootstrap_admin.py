from __future__ import annotations

import argparse

from sqlalchemy import func, select

from app.db.session import create_session
from app.security.passwords import hash_password
from app.tenants.models import Tenant  # noqa: F401 — registers FK target with SQLAlchemy
from app.users.models import User


def bootstrap_internal_admin(email: str, full_name: str, password: str) -> User:
    with create_session() as db:
        existing = db.scalar(select(User).where(func.lower(User.email) == email.lower()))
        if existing:
            raise SystemExit(f"User already exists: {email}")
        user = User(
            tenant_id=None,
            email=email.lower(),
            full_name=full_name,
            password_hash=hash_password(password),
            is_internal_admin=True,
            must_change_password=True,
            mfa_enabled=True,
            mfa_type="email",
        )
        db.add(user)
        db.commit()
        db.refresh(user)
        return user


def main() -> None:
    parser = argparse.ArgumentParser(description="Create the first internal admin.")
    parser.add_argument("--email", required=True)
    parser.add_argument("--full-name", required=True)
    parser.add_argument("--password", required=True)
    args = parser.parse_args()
    user = bootstrap_internal_admin(args.email, args.full_name, args.password)
    print(f"Created internal admin {user.email}. Password change is required on first login.")


if __name__ == "__main__":
    main()
