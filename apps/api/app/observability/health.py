from __future__ import annotations

import time
from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.datasources.connection import config_from_model
from app.datasources.models import TenantDatasource
from app.datasources.sqlserver import test_connection
from app.db.context import set_app_context
from app.observability.models import ErrorLog
from app.observability.schemas import DatasourceHealth, HealthReport
from app.security.secrets import StoredSecret, get_secret_provider
from app.tenants.models import Tenant

APP_VERSION = "0.1.0"
STARTED_AT = datetime.now(timezone.utc)


def collect_health(db: Session) -> HealthReport:
    now = datetime.now(timezone.utc)

    database_ok = True
    latency_ms: float | None = None
    started = time.perf_counter()
    try:
        db.execute(text("SELECT 1"))
        latency_ms = round((time.perf_counter() - started) * 1000, 2)
    except Exception:
        database_ok = False

    def count_since(delta: timedelta) -> int:
        return db.scalar(
            select(func.count()).select_from(ErrorLog).where(ErrorLog.created_at >= now - delta)
        ) or 0

    errors_unresolved = db.scalar(
        select(func.count()).select_from(ErrorLog).where(ErrorLog.resolved.is_(False))
    ) or 0

    return HealthReport(
        status="ok" if database_ok else "degraded",
        uptime_seconds=int((now - STARTED_AT).total_seconds()),
        version=APP_VERSION,
        database_ok=database_ok,
        database_latency_ms=latency_ms,
        errors_1h=count_since(timedelta(hours=1)),
        errors_24h=count_since(timedelta(hours=24)),
        errors_unresolved=errors_unresolved,
    )


def check_datasources(db: Session) -> list[DatasourceHealth]:
    """On-demand connectivity probe across every active datasource (all tenants)."""
    set_app_context(db, is_internal_admin=True)
    rows = db.execute(
        select(TenantDatasource, Tenant.name.label("tenant_name"))
        .outerjoin(Tenant, Tenant.id == TenantDatasource.tenant_id)
        .where(TenantDatasource.is_active.is_(True))
        .order_by(TenantDatasource.name)
    ).all()

    results: list[DatasourceHealth] = []
    for row in rows:
        ds: TenantDatasource = row.TenantDatasource
        ok = True
        message = "Kết nối thành công"
        latency_ms: float | None = None
        try:
            password = ""
            if not ds.use_windows_auth:
                password = get_secret_provider().reveal(
                    StoredSecret(secret_ref=ds.secret_ref, encrypted_payload=ds.encrypted_payload)
                )
            config = config_from_model(ds, password)
            started = time.perf_counter()
            test_connection(config)
            latency_ms = round((time.perf_counter() - started) * 1000, 2)
        except AppError as exc:
            ok = False
            message = exc.message
        except Exception:
            ok = False
            message = "Kiểm tra kết nối thất bại"
        results.append(
            DatasourceHealth(
                datasource_id=ds.id,
                datasource_name=ds.name,
                tenant_id=ds.tenant_id,
                tenant_name=row.tenant_name,
                connection_type=ds.connection_type,
                ok=ok,
                message=message,
                latency_ms=latency_ms,
            )
        )
    return results
