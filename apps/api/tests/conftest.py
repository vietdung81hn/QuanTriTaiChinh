from collections.abc import Generator
from uuid import UUID, uuid4

import pytest
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings
from app.audit import models as _audit_models
from app.datasources import models as _datasource_models
from app.mfa import models as _mfa_models
from app.rbac import models as _rbac_models
from app.reports import models as _report_models
from app.sessions import models as _session_models
from app.tenants import models as _tenant_models
from app.users import models as _user_models

_MODEL_REGISTRATION = (
    _audit_models,
    _datasource_models,
    _mfa_models,
    _rbac_models,
    _report_models,
    _session_models,
    _tenant_models,
    _user_models,
)


TRUNCATE_TABLES = [
    "mfa_challenges",
    "refresh_tokens",
    "audit_logs",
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
    engine = create_engine(get_settings().database_url, pool_pre_ping=True)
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
