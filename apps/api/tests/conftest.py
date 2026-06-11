import os
import re
from collections.abc import Generator
from uuid import UUID, uuid4

import pytest
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings
from app.audit import models as _audit_models
from app.datasources import models as _datasource_models
from app.debt_plans import models as _debt_plan_models
from app.financial_statements import models as _fs_models
from app.mfa import models as _mfa_models
from app.observability import models as _observability_models
from app.rbac import models as _rbac_models
from app.reports import models as _report_models
from app.sessions import models as _session_models
from app.tenants import models as _tenant_models
from app.users import models as _user_models


def _assert_test_database_url(url: str) -> None:
    """Guard: từ chối chạy pytest nếu DATABASE_URL không phải DB dành riêng cho test.

    Tests dùng TRUNCATE CASCADE trên `tenants` — kéo theo XÓA SẠCH toàn bộ data
    của mọi module (Marketing, Cashflow, Debt, Forecast, Financial...). Chạy
    pytest vào DB production = mất sạch dữ liệu thực.

    Quy ước an toàn: tên DB ở cuối DATABASE_URL phải kết thúc bằng `_test` hoặc
    chứa từ `test` ở vị trí rõ ràng. Để override (CI, máy dev biết rõ rủi ro),
    set env `PYTEST_ALLOW_NONTEST_DB=1`.
    """
    if os.environ.get("PYTEST_ALLOW_NONTEST_DB") == "1":
        return
    # Bỏ qua phần query string nếu có
    db_name_match = re.search(r"/([^/?]+)(?:\?|$)", url)
    if not db_name_match:
        raise RuntimeError(
            "Không phân tích được tên DB từ DATABASE_URL. Hủy chạy test để an toàn."
        )
    db_name = db_name_match.group(1)
    if not (db_name.endswith("_test") or db_name == "test" or "test" in db_name.split("_")):
        raise RuntimeError(
            f"DỪNG: DATABASE_URL trỏ tới DB '{db_name}' — không phải DB test. "
            f"Tests dùng TRUNCATE CASCADE sẽ XÓA SẠCH dữ liệu thực. "
            f"Tạo DB riêng (vd: '{db_name}_test') và set DATABASE_URL trỏ tới đó. "
            f"Bỏ qua kiểm tra này (rủi ro!): export PYTEST_ALLOW_NONTEST_DB=1"
        )

_MODEL_REGISTRATION = (
    _audit_models,
    _datasource_models,
    _debt_plan_models,
    _fs_models,
    _mfa_models,
    _observability_models,
    _rbac_models,
    _report_models,
    _session_models,
    _tenant_models,
    _user_models,
)


TRUNCATE_TABLES = [
    "error_logs",
    "mfa_challenges",
    "refresh_tokens",
    "audit_logs",
    "financial_statement_hidden_rows",
    "financial_statement_ratio_inputs",
    "report_grid_cells",
    "report_permissions",
    "report_templates",
    "datasets",
    "tenant_datasources",
    "user_roles",
    "role_permissions",
    "permissions",
    "roles",
    "users",
    "tenants",
]


@pytest.fixture(scope="session")
def db_engine():
    url = get_settings().database_url
    _assert_test_database_url(url)
    engine = create_engine(url, pool_pre_ping=True)
    try:
        yield engine
    finally:
        engine.dispose()


@pytest.fixture
def db_session(db_engine) -> Generator[Session, None, None]:
    session_factory = sessionmaker(bind=db_engine, expire_on_commit=False, class_=Session)
    db = session_factory()
    db.execute(text(f"TRUNCATE TABLE {', '.join(TRUNCATE_TABLES)} RESTART IDENTITY CASCADE"))
    db.commit()
    try:
        yield db
    finally:
        db.rollback()
        db.execute(text(f"TRUNCATE TABLE {', '.join(TRUNCATE_TABLES)} RESTART IDENTITY CASCADE"))
        db.commit()
        db.close()


@pytest.fixture
def test_tenant_id() -> UUID:
    return uuid4()


@pytest.fixture
def tenant_db_context(db_session: Session, test_tenant_id: UUID) -> Generator[Session, None, None]:
    db_session.execute(
        text("SELECT set_config('app.tenant_id', :tenant_id, true)"),
        {"tenant_id": str(test_tenant_id)},
    )
    yield db_session
