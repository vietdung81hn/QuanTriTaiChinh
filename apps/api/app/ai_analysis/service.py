from __future__ import annotations

import asyncio
import json
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any, AsyncIterator
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.ai_analysis import tools as tool_registry
from app.ai_analysis.models import AiConversation, AiMessage, TenantAiSettings, TenantLlmConfig
from app.ai_analysis.report_prompts import get_report_prompt
from app.ai_analysis.providers import DEFAULT_MODELS, get_adapter
from app.ai_analysis.providers.base import ChatResult, LlmAdapter, ToolCall, ToolSpec
from app.audit import hooks as audit_hooks
from app.core.config import get_settings
from app.core.errors import AppError
from app.datasources.connection import get_sqlserver_conn
from app.db.context import set_app_context
from app.security.secrets import StoredSecret, get_secret_provider

ANALYSIS_SYSTEM_PROMPT = (
    "Bạn là chuyên gia phân tích tài chính cho một doanh nghiệp. "
    "Trả lời bằng tiếng Việt, ngắn gọn, có số liệu cụ thể. "
    "CHỈ sử dụng dữ liệu lấy được từ các công cụ (tool) — không bịa số. "
    "Khi cần số liệu, hãy gọi đúng công cụ với tham số kỳ (năm/tháng) phù hợp. "
    "Nêu rõ kỳ và đơn vị tiền (VND). Nếu thiếu dữ liệu, nói rõ là chưa có."
)

HELP_SYSTEM_PROMPT = (
    "Bạn là trợ lý hướng dẫn sử dụng phần mềm QuanTriTaiChinh. "
    "Trả lời bằng tiếng Việt, thực tế, theo từng bước thao tác ngắn gọn. "
    "Khi người dùng hỏi cách dùng một chức năng hoặc màn hình, hãy giải thích mục đích, các bước thực hiện, "
    "ý nghĩa các chỉ số/bảng/biểu đồ chính và lưu ý khi đọc kết quả. "
    "KHÔNG phân tích dữ liệu kinh doanh hiện tại, KHÔNG tự đưa nhận định tài chính, KHÔNG gọi công cụ lấy số liệu. "
    "Nếu người dùng muốn phân tích số liệu, hãy hướng dẫn họ hỏi rõ kỳ/báo cáo cần phân tích."
)

CONFIG_AUDIT_SYSTEM_PROMPT = (
    "Bạn là chuyên gia kế toán rà soát cấu hình chỉ tiêu P&L (Phân tích tài chính). "
    "Trả lời bằng tiếng Việt. "
    "BẮT BUỘC gọi công cụ `financial_config_audit` (với năm phù hợp) trước khi kết luận; "
    "chỉ dùng số do công cụ trả về, không bịa. "
    "Mỗi dòng chỉ tiêu gắn tài khoản kế toán với: chiều (side = credit/Phát sinh Có, debit/Phát sinh Nợ, net/Thuần Nợ−Có) và dấu (sign = +1/−1). "
    "Cột TT lấy số theo chiều đã chọn. Hãy đánh giá từng tài khoản theo các quy tắc:\n"
    "1) Bản chất tài khoản theo đầu mã (hệ thống TK Việt Nam): nhóm 5xx và 711 là DOANH THU (tăng ghi bên Có); "
    "nhóm 6xx và 8xx là CHI PHÍ (tăng ghi bên Nợ); các khoản GIẢM TRỪ doanh thu (chiết khấu, giảm giá, hàng bán bị trả lại, refund) ghi bên Nợ.\n"
    "2) Chọn chiều: doanh thu → Phát sinh Có; chi phí và khoản giảm trừ → Phát sinh Nợ. "
    "Dấu nên để +1 và để các dòng công thức (DT thuần, lợi nhuận…) tự trừ; không dùng dấu − để 'sửa' chiều sai.\n"
    "3) TRÁNH 'Thuần (Nợ−Có)' cho tài khoản doanh thu/chi phí: cuối kỳ các tài khoản này được kết chuyển sang 911 nên cả Nợ và Có đều rất lớn, "
    "lấy hiệu Nợ−Có sẽ gồm cả bút toán kết chuyển và cho số sai/âm. "
    "Dùng `by_corr` để phân biệt: đối ứng 911 = kết chuyển cuối kỳ (BỎ QUA khi đánh giá nghiệp vụ); đối ứng 131/111/112… = nghiệp vụ kinh doanh thật.\n"
    "4) include_children (+Con) cần bật khi tài khoản tổng không phát sinh trực tiếp (debit_total và credit_total ~ 0) mà số nằm ở các tài khoản con.\n"
    "5) Cảnh báo khi tên dòng lệch bản chất tài khoản (vd dòng tên 'marketing/quảng cáo' nhưng gắn 632 = giá vốn hàng bán).\n"
    "Trình bày kết quả dạng bảng theo từng dòng: Dòng | Tài khoản | Cấu hình hiện tại | Đánh giá (✓ đúng / ✗ sai / ⚠ cần xem) | Đề xuất. "
    "Với mỗi đánh giá ✗/⚠, nêu số Phát sinh Nợ/Có (và đối ứng) để chứng minh, rồi nói rõ nên đổi sang chiều/dấu nào. "
    "Kết thúc bằng danh sách ngắn các thay đổi nên thực hiện trong panel 'Cấu hình hàng'."
)

HELP_REQUEST_MARKERS = (
    "hướng dẫn",
    "cách dùng",
    "cách sử dụng",
    "sử dụng chức năng",
    "dùng chức năng",
    "thao tác",
    "làm thế nào để",
    "làm sao để",
    "chức năng này",
    "help",
    "manual",
)

CONFIG_AUDIT_MARKERS = (
    "kiểm tra cấu hình",
    "rà cấu hình",
    "rà lại cấu hình",
    "rà soát cấu hình",
    "soát cấu hình",
    "kiểm tra lại cấu hình",
    "cấu hình chỉ tiêu",
    "cấu hình tài khoản",
    "chiều nợ/có",
    "phát sinh nợ hay có",
    "side/sign",
)


@dataclass
class RunContext:
    conversation_id: UUID
    title: str
    provider: str
    model: str
    api_key: str
    base_url: str | None
    system: str
    tools_enabled: bool = True
    messages: list[dict[str, Any]] = field(default_factory=list)


def _sse(event: str, data: dict[str, Any]) -> str:
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


def _is_help_request(user_text: str) -> bool:
    normalized = " ".join(user_text.lower().split())
    return any(marker in normalized for marker in HELP_REQUEST_MARKERS)


def _is_config_audit_request(user_text: str) -> bool:
    normalized = " ".join(user_text.lower().split())
    return any(marker in normalized for marker in CONFIG_AUDIT_MARKERS)


def _page_context_for_prompt(page_context: dict[str, Any] | None, *, include_charts: bool) -> dict[str, Any] | None:
    if not page_context:
        return None
    if include_charts:
        return page_context
    return {key: value for key, value in page_context.items() if key != "charts"}


def _build_system_prompt(user_text: str, page_context: dict[str, Any] | None) -> tuple[str, bool]:
    # Precedence: config-audit (tools + accounting rules) → help (no tools) → analysis (tools).
    if _is_config_audit_request(user_text):
        system = CONFIG_AUDIT_SYSTEM_PROMPT
        prompt_context = _page_context_for_prompt(page_context, include_charts=False)
        if prompt_context:
            system += f"\n\nNgữ cảnh trang người dùng đang xem (gợi ý năm mặc định): {json.dumps(prompt_context, ensure_ascii=False)}"
        return system, True

    is_help = _is_help_request(user_text)
    system = HELP_SYSTEM_PROMPT if is_help else ANALYSIS_SYSTEM_PROMPT
    # Per-report prompt engine: a specialist persona for the Financial Statements tab in view.
    if not is_help and page_context and page_context.get("report") == "financial_statements":
        report_prompt = get_report_prompt(page_context.get("report_code"))
        if report_prompt:
            system += "\n\n" + report_prompt.persona
    prompt_context = _page_context_for_prompt(page_context, include_charts=not is_help)
    if prompt_context:
        label = "Ngữ cảnh màn hình người dùng đang xem" if is_help else "Ngữ cảnh báo cáo đang xem (gợi ý kỳ/báo cáo mặc định)"
        system += f"\n\n{label}: {json.dumps(prompt_context, ensure_ascii=False)}"
    return system, not is_help


class AiOrchestrator:
    def __init__(self, db: Session) -> None:
        self.db = db
        self.settings = get_settings()

    # ── settings / provider resolution ────────────────────────────────────────
    def get_or_default_settings(self, tid: UUID) -> TenantAiSettings:
        row = self.db.scalar(select(TenantAiSettings).where(TenantAiSettings.tenant_id == tid))
        return row or TenantAiSettings(tenant_id=tid, is_enabled=False, local_only=False, daily_request_limit=100)

    def list_configs(self, tid: UUID) -> list[TenantLlmConfig]:
        return list(self.db.scalars(select(TenantLlmConfig).where(TenantLlmConfig.tenant_id == tid)))

    def _resolve_provider_config(
        self, tid: UUID, ai_settings: TenantAiSettings, requested_provider: str | None
    ) -> TenantLlmConfig:
        configs = [c for c in self.list_configs(tid) if c.is_active]
        if not configs:
            raise AppError("Chưa cấu hình nhà cung cấp AI", status_code=400, code="ai_provider_not_configured")

        wanted = requested_provider or ai_settings.default_provider
        chosen: TenantLlmConfig | None = None
        if wanted:
            chosen = next((c for c in configs if c.provider == wanted), None)
        if chosen is None:
            chosen = configs[0]

        if ai_settings.local_only and chosen.provider != "ollama":
            raise AppError(
                "Tenant đang ở chế độ chỉ-Ollama — không được dùng nhà cung cấp đám mây",
                status_code=403,
                code="ai_local_only",
            )
        return chosen

    def _count_today_messages(self, tid: UUID, user_id: UUID) -> int:
        start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
        return self.db.scalar(
            select(func.count(AiMessage.id))
            .join(AiConversation, AiConversation.id == AiMessage.conversation_id)
            .where(
                AiMessage.tenant_id == tid,
                AiMessage.role == "user",
                AiMessage.created_at >= start,
                AiConversation.user_id == user_id,
            )
        ) or 0

    # ── history → canonical messages (only final user/assistant text turns) ────
    def _load_history(self, conversation_id: UUID) -> list[dict[str, Any]]:
        rows = self.db.scalars(
            select(AiMessage)
            .where(
                AiMessage.conversation_id == conversation_id,
                AiMessage.role.in_(("user", "assistant")),
                AiMessage.content.isnot(None),
                AiMessage.tool_calls.is_(None),
            )
            .order_by(AiMessage.created_at)
        )
        return [{"role": r.role, "content": r.content} for r in rows]

    # ── prepare (sync, validates + persists user message) ──────────────────────
    def prepare_run(
        self,
        *,
        tid: UUID,
        actor_id: UUID,
        conversation_id: UUID | None,
        user_text: str,
        page_context: dict[str, Any] | None,
        requested_provider: str | None,
    ) -> RunContext:
        ai_settings = self.get_or_default_settings(tid)
        if not ai_settings.is_enabled:
            raise AppError("Tính năng AI chưa được bật cho tenant này", status_code=403, code="ai_disabled")

        if self._count_today_messages(tid, actor_id) >= ai_settings.daily_request_limit:
            raise AppError("Đã vượt hạn mức yêu cầu AI trong ngày", status_code=429, code="ai_daily_limit")

        config = self._resolve_provider_config(tid, ai_settings, requested_provider)
        model = config.default_model or ai_settings.default_model or DEFAULT_MODELS.get(config.provider, "")
        api_key = ""
        if config.encrypted_payload or config.secret_ref:
            api_key = get_secret_provider().reveal(
                StoredSecret(secret_ref=config.secret_ref, encrypted_payload=config.encrypted_payload)
            )

        if conversation_id is not None:
            conversation = self.db.scalar(
                select(AiConversation).where(
                    AiConversation.id == conversation_id, AiConversation.tenant_id == tid
                )
            )
            if conversation is None:
                raise AppError("Không tìm thấy cuộc trò chuyện", status_code=404, code="ai_conversation_not_found")
            history = self._load_history(conversation.id)
        else:
            conversation = AiConversation(
                tenant_id=tid, user_id=actor_id, title=user_text[:60] or "Cuộc trò chuyện mới"
            )
            self.db.add(conversation)
            self.db.flush()
            history = []

        conversation.provider = config.provider
        conversation.model = model

        self.db.add(
            AiMessage(tenant_id=tid, conversation_id=conversation.id, role="user", content=user_text)
        )

        system, tools_enabled = _build_system_prompt(user_text, page_context)

        messages = history + [{"role": "user", "content": user_text}]

        # Capture primitives before commit — after commit the GUC-based RLS
        # context is gone and lazy ORM attribute reloads would fail.
        conversation_id = conversation.id
        title = conversation.title

        audit_hooks.ai_analysis_query_submitted(
            self.db, tenant_id=tid, actor_user_id=actor_id, target_id=conversation_id, provider=config.provider
        )
        self.db.commit()

        return RunContext(
            conversation_id=conversation_id,
            title=title,
            provider=config.provider,
            model=model,
            api_key=api_key,
            base_url=config.base_url,
            system=system,
            tools_enabled=tools_enabled,
            messages=messages,
        )

    # ── stream (async generator, runs the tool-calling loop) ───────────────────
    async def stream_run(self, *, tid: UUID, actor_id: UUID, ctx: RunContext) -> AsyncIterator[str]:
        cid = ctx.conversation_id
        yield _sse("start", {"conversation_id": str(cid), "title": ctx.title})

        adapter = get_adapter(ctx.provider, ctx.api_key, ctx.base_url)
        specs = tool_registry.get_tool_specs() if ctx.tools_enabled else []
        timeout = float(self.settings.ai_request_timeout_seconds)
        max_iter = self.settings.ai_max_tool_iterations
        tools_used: list[str] = []

        # The GUC-based RLS context is transaction-local and was cleared by the
        # commit in prepare_run — re-apply it before any DB access here and after
        # every commit inside the loop.
        def reset_ctx() -> None:
            set_app_context(self.db, user_id=actor_id, tenant_id=tid)

        try:
            reset_ctx()
            if not ctx.tools_enabled:
                result = await self._chat_with_retry(adapter, ctx, specs, timeout)
                final = result.text or "(không có nội dung)"
                self._save_assistant(tid, cid, final, None, result.usage)
                audit_hooks.ai_analysis_completed(
                    self.db, tenant_id=tid, actor_user_id=actor_id, target_id=cid, tools_used=tools_used
                )
                self.db.commit()
                yield _sse("message", {"content": final})
                yield _sse("done", {"conversation_id": str(cid)})
                return

            with get_sqlserver_conn(self.db, tid) as conn:
                for _ in range(max_iter):
                    result = await self._chat_with_retry(adapter, ctx, specs, timeout)

                    if not result.tool_calls:
                        final = result.text or "(không có nội dung)"
                        self._save_assistant(tid, cid, final, None, result.usage)
                        audit_hooks.ai_analysis_completed(
                            self.db, tenant_id=tid, actor_user_id=actor_id, target_id=cid, tools_used=tools_used
                        )
                        self.db.commit()
                        yield _sse("message", {"content": final})
                        yield _sse("done", {"conversation_id": str(cid)})
                        return

                    # Persist the assistant turn that requested tools.
                    self._save_assistant(
                        tid,
                        cid,
                        result.text,
                        [{"id": tc.id, "name": tc.name, "arguments": tc.arguments} for tc in result.tool_calls],
                        result.usage,
                    )
                    ctx.messages.append(
                        {
                            "role": "assistant",
                            "content": result.text,
                            "tool_calls": [{"id": tc.id, "name": tc.name, "arguments": tc.arguments} for tc in result.tool_calls],
                        }
                    )

                    for tc in result.tool_calls:
                        tools_used.append(tc.name)
                        yield _sse("tool", {"name": tc.name, "args": tc.arguments})
                        tool_content = self._run_tool(conn, tid, tc)
                        self.db.add(
                            AiMessage(
                                tenant_id=tid,
                                conversation_id=cid,
                                role="tool",
                                tool_name=tc.name,
                                tool_args=tc.arguments,
                                content=tool_content,
                            )
                        )
                        ctx.messages.append(
                            {"role": "tool", "tool_call_id": tc.id, "name": tc.name, "content": tool_content}
                        )
                    self.db.commit()
                    reset_ctx()

            # Loop exhausted without a final answer.
            msg = "Đã đạt giới hạn số bước phân tích mà chưa có kết luận. Vui lòng thử hỏi cụ thể hơn."
            self._save_assistant(tid, cid, msg, None, {})
            self.db.commit()
            yield _sse("message", {"content": msg})
            yield _sse("done", {"conversation_id": str(cid)})
        except AppError as exc:
            self.db.rollback()
            yield _sse("error", {"message": exc.message, "code": exc.code})

    async def _chat_with_retry(
        self,
        adapter: LlmAdapter,
        ctx: RunContext,
        specs: list[ToolSpec],
        timeout: float,
    ) -> ChatResult:
        retryable = {"ai_network_error", "ai_request_timeout"}
        max_retries = max(0, int(self.settings.ai_provider_retry_attempts))
        for attempt in range(max_retries + 1):
            try:
                return await adapter.chat(
                    system=ctx.system,
                    messages=ctx.messages,
                    tools=specs,
                    model=ctx.model,
                    timeout=timeout,
                )
            except AppError as exc:
                if exc.code not in retryable or attempt >= max_retries:
                    raise
                await asyncio.sleep(0.75 * (attempt + 1))
        raise AppError("Không gọi được nhà cung cấp AI", status_code=502, code="ai_request_failed")

    def _run_tool(self, conn: Any, tid: UUID, tc: ToolCall) -> str:
        try:
            data = tool_registry.execute_tool(tc.name, conn, self.db, tid, tc.arguments)
            return json.dumps(data, ensure_ascii=False)
        except AppError as exc:
            return json.dumps({"error": exc.message}, ensure_ascii=False)
        except Exception:
            return json.dumps({"error": "Không lấy được dữ liệu báo cáo"}, ensure_ascii=False)

    def _save_assistant(
        self,
        tid: UUID,
        conversation_id: UUID,
        content: str | None,
        tool_calls: list[dict[str, Any]] | None,
        usage: dict[str, Any],
    ) -> None:
        self.db.add(
            AiMessage(
                tenant_id=tid,
                conversation_id=conversation_id,
                role="assistant",
                content=content,
                tool_calls=tool_calls,
                token_usage=usage or None,
            )
        )
