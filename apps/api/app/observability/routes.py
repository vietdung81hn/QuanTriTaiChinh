from __future__ import annotations

from datetime import datetime
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.auth.dependencies import require_internal_admin
from app.core.csrf import verify_csrf
from app.core.errors import AppError
from app.db.session import get_db
from app.observability.health import check_datasources, collect_health
from app.observability.schemas import (
    DatasourceHealth,
    ErrorLogPage,
    ErrorLogRead,
    ErrorLogResolve,
    HealthReport,
)
from app.observability.service import ErrorLogService
from app.users.models import User

router = APIRouter(tags=["observability"])


@router.get("/error-logs", response_model=ErrorLogPage)
def list_error_logs(
    db: Session = Depends(get_db),
    _: User = Depends(require_internal_admin),
    level: str | None = Query(None),
    source: str | None = Query(None),
    resolved: bool | None = Query(None),
    date_from: datetime | None = Query(None),
    date_to: datetime | None = Query(None),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
) -> ErrorLogPage:
    rows, total = ErrorLogService(db).list(
        level=level,
        source=source,
        resolved=resolved,
        date_from=date_from,
        date_to=date_to,
        limit=limit,
        offset=offset,
    )
    return ErrorLogPage(items=[ErrorLogRead.model_validate(r) for r in rows], total=total)


@router.patch("/error-logs/{error_id}", response_model=ErrorLogRead, dependencies=[Depends(verify_csrf)])
def resolve_error_log(
    error_id: UUID,
    payload: ErrorLogResolve,
    db: Session = Depends(get_db),
    actor: User = Depends(require_internal_admin),
) -> ErrorLogRead:
    row = ErrorLogService(db).resolve(
        error_id, resolved=payload.resolved, note=payload.resolution_note, actor_id=actor.id
    )
    if row is None:
        raise AppError("Error log not found", status_code=404, code="error_log_not_found")
    db.commit()
    return ErrorLogRead.model_validate(row)


@router.get("/health", response_model=HealthReport)
def admin_health(
    db: Session = Depends(get_db),
    _: User = Depends(require_internal_admin),
) -> HealthReport:
    return collect_health(db)


@router.get("/health/datasources", response_model=list[DatasourceHealth])
def admin_health_datasources(
    db: Session = Depends(get_db),
    _: User = Depends(require_internal_admin),
) -> list[DatasourceHealth]:
    return check_datasources(db)
