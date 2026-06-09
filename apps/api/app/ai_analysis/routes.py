from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ai_analysis.models import AiConversation, AiMessage, TenantAiSettings, TenantLlmConfig
from app.ai_analysis.providers import DEFAULT_MODELS, get_adapter
from app.ai_analysis.report_prompts import get_report_prompt
from app.ai_analysis.schemas import (
    AiConfigResponse,
    AiSettingsRead,
    AiSettingsUpdate,
    AskRequest,
    ConversationDetail,
    ConversationRead,
    LlmConfigRead,
    LlmConfigUpsert,
    MessageRead,
    ProviderTestResult,
    SuggestedPromptsOut,
)
from app.ai_analysis.service import AiOrchestrator
from app.audit import hooks as audit_hooks
from app.auth.dependencies import get_current_user
from app.core.csrf import verify_csrf
from app.core.errors import AppError
from app.db.context import set_app_context
from app.db.session import get_db
from app.rbac.service import RbacService
from app.security.secrets import StoredSecret, get_secret_provider
from app.users.models import User

router = APIRouter(tags=["ai-analysis"])

PERM_USE = "ai_analysis.use"
PERM_CONFIGURE = "ai_analysis.configure"


def _get_tid(
    tenant_id: Annotated[UUID | None, Query()] = None,
    actor: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UUID:
    if actor.tenant_id is not None:
        return actor.tenant_id
    if actor.is_internal_admin and tenant_id is not None:
        set_app_context(db, user_id=actor.id, tenant_id=tenant_id, is_internal_admin=True)
        return tenant_id
    raise AppError("Tenant context required", status_code=400, code="tenant_context_required")


def _require(db: Session, actor: User, perm: str) -> None:
    if not RbacService(db).has_permission(actor, perm):
        raise AppError("Forbidden", status_code=403, code="forbidden")


def _settings_read(s: TenantAiSettings) -> AiSettingsRead:
    return AiSettingsRead(
        is_enabled=s.is_enabled,
        local_only=s.local_only,
        default_provider=s.default_provider,
        default_model=s.default_model,
        daily_request_limit=s.daily_request_limit,
    )


def _config_read(c: TenantLlmConfig) -> LlmConfigRead:
    return LlmConfigRead(
        provider=c.provider,
        has_key=bool(c.encrypted_payload or c.secret_ref),
        base_url=c.base_url,
        default_model=c.default_model,
        is_active=c.is_active,
    )


# ── Config & providers ────────────────────────────────────────────────────────

@router.get("/config", response_model=AiConfigResponse)
def get_config(
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> AiConfigResponse:
    _require(db, actor, PERM_USE)
    orch = AiOrchestrator(db)
    settings = orch.get_or_default_settings(tid)
    configs = orch.list_configs(tid)
    return AiConfigResponse(
        settings=_settings_read(settings),
        providers=[_config_read(c) for c in configs],
    )


@router.put("/config", response_model=AiSettingsRead, dependencies=[Depends(verify_csrf)])
def update_config(
    body: AiSettingsUpdate,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> AiSettingsRead:
    _require(db, actor, PERM_CONFIGURE)
    settings = db.scalar(select(TenantAiSettings).where(TenantAiSettings.tenant_id == tid))
    if settings is None:
        settings = TenantAiSettings(tenant_id=tid)
        db.add(settings)

    changed = body.model_dump(exclude_unset=True)
    for key, value in changed.items():
        setattr(settings, key, value)

    db.flush()  # populate python-side defaults on new rows
    response = _settings_read(settings)  # build before commit; RLS context is lost after commit
    audit_hooks.ai_settings_updated(db, tenant_id=tid, actor_user_id=actor.id, changed=changed)
    db.commit()
    return response


@router.put("/providers/{provider}", response_model=LlmConfigRead, dependencies=[Depends(verify_csrf)])
def upsert_provider(
    provider: str,
    body: LlmConfigUpsert,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> LlmConfigRead:
    _require(db, actor, PERM_CONFIGURE)
    if provider not in DEFAULT_MODELS:
        raise AppError("Nhà cung cấp không hợp lệ", status_code=400, code="ai_provider_invalid")

    config = db.scalar(
        select(TenantLlmConfig).where(
            TenantLlmConfig.tenant_id == tid, TenantLlmConfig.provider == provider
        )
    )
    if config is None:
        config = TenantLlmConfig(tenant_id=tid, provider=provider)
        db.add(config)

    if body.api_key:
        stored: StoredSecret = get_secret_provider().store(str(tid), f"llm_{provider}", body.api_key)
        config.secret_ref = stored.secret_ref
        config.encrypted_payload = stored.encrypted_payload
    config.base_url = body.base_url
    config.default_model = body.default_model
    config.is_active = body.is_active

    db.flush()
    response = _config_read(config)  # build before commit; RLS context is lost after commit
    audit_hooks.ai_llm_config_updated(db, tenant_id=tid, actor_user_id=actor.id, provider=provider, action="upsert")
    db.commit()
    return response


@router.delete("/providers/{provider}", status_code=204, dependencies=[Depends(verify_csrf)])
def delete_provider(
    provider: str,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> None:
    _require(db, actor, PERM_CONFIGURE)
    config = db.scalar(
        select(TenantLlmConfig).where(
            TenantLlmConfig.tenant_id == tid, TenantLlmConfig.provider == provider
        )
    )
    if config is not None:
        db.delete(config)
        audit_hooks.ai_llm_config_updated(
            db, tenant_id=tid, actor_user_id=actor.id, provider=provider, action="delete"
        )
        db.commit()


@router.post("/providers/{provider}/test", response_model=ProviderTestResult, dependencies=[Depends(verify_csrf)])
async def test_provider(
    provider: str,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> ProviderTestResult:
    _require(db, actor, PERM_CONFIGURE)
    config = db.scalar(
        select(TenantLlmConfig).where(
            TenantLlmConfig.tenant_id == tid, TenantLlmConfig.provider == provider
        )
    )
    if config is None:
        raise AppError("Chưa cấu hình nhà cung cấp này", status_code=404, code="ai_provider_not_configured")

    api_key = ""
    if config.encrypted_payload or config.secret_ref:
        api_key = get_secret_provider().reveal(
            StoredSecret(secret_ref=config.secret_ref, encrypted_payload=config.encrypted_payload)
        )
    model = config.default_model or DEFAULT_MODELS.get(provider, "")
    adapter = get_adapter(provider, api_key, config.base_url)
    try:
        await adapter.ping(model)
    except AppError as exc:
        return ProviderTestResult(ok=False, detail=exc.message)
    return ProviderTestResult(ok=True)


@router.get("/suggested-prompts", response_model=SuggestedPromptsOut)
def suggested_prompts(
    report_code: Annotated[str | None, Query()] = None,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
) -> SuggestedPromptsOut:
    _require(db, actor, PERM_USE)
    prompt = get_report_prompt(report_code)
    return SuggestedPromptsOut(questions=prompt.suggestions if prompt else [])


# ── Conversations ──────────────────────────────────────────────────────────────

@router.get("/conversations", response_model=list[ConversationRead])
def list_conversations(
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> list[ConversationRead]:
    _require(db, actor, PERM_USE)
    rows = db.scalars(
        select(AiConversation)
        .where(AiConversation.tenant_id == tid, AiConversation.user_id == actor.id)
        .order_by(AiConversation.updated_at.desc())
    )
    return [
        ConversationRead(
            id=c.id, title=c.title, provider=c.provider, model=c.model,
            created_at=c.created_at, updated_at=c.updated_at,
        )
        for c in rows
    ]


@router.get("/conversations/{conversation_id}", response_model=ConversationDetail)
def get_conversation(
    conversation_id: UUID,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> ConversationDetail:
    _require(db, actor, PERM_USE)
    conv = db.scalar(
        select(AiConversation).where(
            AiConversation.id == conversation_id, AiConversation.tenant_id == tid
        )
    )
    if conv is None:
        raise AppError("Không tìm thấy cuộc trò chuyện", status_code=404, code="ai_conversation_not_found")
    messages = db.scalars(
        select(AiMessage)
        .where(AiMessage.conversation_id == conv.id, AiMessage.role.in_(("user", "assistant")))
        .order_by(AiMessage.created_at)
    )
    return ConversationDetail(
        conversation=ConversationRead(
            id=conv.id, title=conv.title, provider=conv.provider, model=conv.model,
            created_at=conv.created_at, updated_at=conv.updated_at,
        ),
        messages=[
            MessageRead(
                id=m.id, role=m.role, content=m.content,
                tool_name=m.tool_name, tool_args=m.tool_args, created_at=m.created_at,
            )
            for m in messages
            if m.content  # skip the intermediate tool-request assistant turns
        ],
    )


@router.post("/ask", dependencies=[Depends(verify_csrf)])
def ask(
    body: AskRequest,
    db: Session = Depends(get_db),
    actor: User = Depends(get_current_user),
    tid: UUID = Depends(_get_tid),
) -> StreamingResponse:
    _require(db, actor, PERM_USE)
    orch = AiOrchestrator(db)
    ctx = orch.prepare_run(
        tid=tid,
        actor_id=actor.id,
        conversation_id=body.conversation_id,
        user_text=body.message,
        page_context=body.page_context,
        requested_provider=body.provider,
    )
    return StreamingResponse(
        orch.stream_run(tid=tid, actor_id=actor.id, ctx=ctx),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
