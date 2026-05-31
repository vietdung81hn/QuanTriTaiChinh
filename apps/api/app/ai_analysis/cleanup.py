from __future__ import annotations

import asyncio
import logging
from datetime import datetime, timedelta, timezone

from sqlalchemy import delete, text
from sqlalchemy.orm import Session

from app.ai_analysis.models import AiConversation
from app.db.context import set_app_context
from app.db.session import get_engine

logger = logging.getLogger(__name__)


def delete_expired_conversations(retention_days: int) -> int:
    """Delete ai_conversations older than retention_days. CASCADE removes ai_messages."""
    cutoff = datetime.now(timezone.utc) - timedelta(days=retention_days)
    total = 0
    with Session(get_engine()) as db:
        # tenants has no RLS — direct query without GUC
        tenant_ids = list(db.scalars(text("SELECT id FROM tenants WHERE status = 'active'")))

        # ai_conversations has RLS (migration 0030) — must set tenant context per iteration
        for tid in tenant_ids:
            set_app_context(db, tenant_id=tid)
            result = db.execute(
                delete(AiConversation).where(
                    AiConversation.tenant_id == tid,
                    AiConversation.created_at < cutoff,
                )
            )
            total += result.rowcount
            db.commit()  # commit resets transaction-local GUC for next iteration
    return total


async def ai_cleanup_loop(retention_days: int) -> None:
    """Background loop: clean up expired AI conversations once per day."""
    while True:
        try:
            deleted = await asyncio.to_thread(delete_expired_conversations, retention_days)
            if deleted:
                logger.info("AI cleanup: removed %d expired conversations (retention=%d days)", deleted, retention_days)
        except Exception:
            logger.exception("AI conversation cleanup failed — will retry in 24h")
        await asyncio.sleep(24 * 60 * 60)
