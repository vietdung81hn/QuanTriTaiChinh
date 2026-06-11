from __future__ import annotations

import logging
import traceback as tb
from datetime import datetime, timezone
from typing import Any
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db.session import create_session
from app.observability.models import ErrorLog
from app.security.redaction import redact_mapping, redact_text

logger = logging.getLogger(__name__)


def record_error(
    *,
    level: str = "error",
    source: str,
    message: str,
    error_type: str | None = None,
    path: str | None = None,
    status_code: int | None = None,
    tenant_id: UUID | None = None,
    actor_user_id: UUID | None = None,
    exc: BaseException | None = None,
    context: dict[str, Any] | None = None,
    request_id: str | None = None,
) -> None:
    """Persist an operational error. Never raises — logging must not break a request.

    Writes via an independent session because the originating request's session is
    typically rolled back / poisoned once an exception has propagated.
    """
    try:
        trace = None
        if exc is not None:
            trace = redact_text("".join(tb.format_exception(type(exc), exc, exc.__traceback__)))
        row = ErrorLog(
            level=level,
            source=source,
            message=redact_text(message)[:4000],
            error_type=error_type,
            path=path,
            status_code=status_code,
            tenant_id=tenant_id,
            actor_user_id=actor_user_id,
            traceback=trace,
            context=redact_mapping(context or {}),
            request_id=request_id,
        )
        db = create_session()
        try:
            db.add(row)
            db.commit()
        finally:
            db.close()
    except Exception:  # pragma: no cover - defensive: logging must never raise
        logger.exception("Failed to record error log")


class ErrorLogService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def list(
        self,
        *,
        level: str | None = None,
        source: str | None = None,
        resolved: bool | None = None,
        date_from: datetime | None = None,
        date_to: datetime | None = None,
        limit: int = 50,
        offset: int = 0,
    ) -> tuple[list[ErrorLog], int]:
        filters = []
        if level:
            filters.append(ErrorLog.level == level)
        if source:
            filters.append(ErrorLog.source == source)
        if resolved is not None:
            filters.append(ErrorLog.resolved.is_(resolved))
        if date_from is not None:
            filters.append(ErrorLog.created_at >= date_from)
        if date_to is not None:
            filters.append(ErrorLog.created_at <= date_to)

        total = self.db.scalar(select(func.count()).select_from(ErrorLog).where(*filters)) or 0
        rows = list(
            self.db.scalars(
                select(ErrorLog).where(*filters).order_by(ErrorLog.created_at.desc()).limit(limit).offset(offset)
            )
        )
        return rows, total

    def resolve(self, error_id: UUID, *, resolved: bool, note: str | None, actor_id: UUID) -> ErrorLog | None:
        row = self.db.scalar(select(ErrorLog).where(ErrorLog.id == error_id))
        if row is None:
            return None
        row.resolved = resolved
        row.resolution_note = note
        row.resolved_at = datetime.now(timezone.utc) if resolved else None
        row.resolved_by = actor_id if resolved else None
        self.db.flush()
        return row
