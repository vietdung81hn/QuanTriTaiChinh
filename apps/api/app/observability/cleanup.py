from __future__ import annotations

import asyncio
import logging
from datetime import datetime, timedelta, timezone

from sqlalchemy import delete
from sqlalchemy.orm import Session

from app.db.session import get_engine
from app.observability.models import ErrorLog

logger = logging.getLogger(__name__)


def delete_expired_error_logs(retention_days: int) -> int:
    """Delete error_logs older than retention_days. error_logs has no RLS."""
    cutoff = datetime.now(timezone.utc) - timedelta(days=retention_days)
    with Session(get_engine()) as db:
        result = db.execute(delete(ErrorLog).where(ErrorLog.created_at < cutoff))
        db.commit()
        return result.rowcount


async def error_log_cleanup_loop(retention_days: int) -> None:
    """Background loop: prune expired error logs once per day."""
    while True:
        try:
            deleted = await asyncio.to_thread(delete_expired_error_logs, retention_days)
            if deleted:
                logger.info("Error-log cleanup: removed %d rows (retention=%d days)", deleted, retention_days)
        except Exception:
            logger.exception("Error-log cleanup failed — will retry in 24h")
        await asyncio.sleep(24 * 60 * 60)
