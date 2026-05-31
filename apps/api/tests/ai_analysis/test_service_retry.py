import asyncio
from typing import Any
from uuid import uuid4

from app.ai_analysis.providers.base import ChatResult
from app.ai_analysis.service import AiOrchestrator, RunContext, _build_system_prompt
from app.core.errors import AppError


class FakeAdapter:
    def __init__(self, failures: list[AppError]) -> None:
        self.failures = failures
        self.calls = 0

    async def chat(self, **_: Any) -> ChatResult:
        self.calls += 1
        if self.failures:
            raise self.failures.pop(0)
        return ChatResult(text="ok")


def _ctx() -> RunContext:
    return RunContext(
        conversation_id=uuid4(),
        title="t",
        provider="openai",
        model="m",
        api_key="k",
        base_url=None,
        system="s",
        messages=[{"role": "user", "content": "q"}],
    )


def test_chat_with_retry_retries_transient_timeout():
    orch = AiOrchestrator(db=None)  # type: ignore[arg-type]
    adapter = FakeAdapter([AppError("timeout", status_code=502, code="ai_request_timeout")])

    result = asyncio.run(orch._chat_with_retry(adapter, _ctx(), [], 1))

    assert result.text == "ok"
    assert adapter.calls == 2


def test_chat_with_retry_does_not_retry_auth_errors():
    orch = AiOrchestrator(db=None)  # type: ignore[arg-type]
    adapter = FakeAdapter([AppError("auth", status_code=502, code="ai_auth_failed")])

    try:
        asyncio.run(orch._chat_with_retry(adapter, _ctx(), [], 1))
    except AppError as exc:
        assert exc.code == "ai_auth_failed"
    else:
        raise AssertionError("expected AppError")

    assert adapter.calls == 1


def test_help_request_uses_help_prompt_without_tools_or_chart_data():
    system, tools_enabled = _build_system_prompt(
        "Hướng dẫn sử dụng chức năng Marketing Analytics",
        {"report": "marketing", "year": 2026, "charts": {"bcg_matrix": [{"app": "A", "revenue": 1}]}},
    )

    assert tools_enabled is False
    assert "trợ lý hướng dẫn sử dụng" in system
    assert "KHÔNG phân tích dữ liệu kinh doanh hiện tại" in system
    assert "Marketing" not in system
    assert '"report": "marketing"' in system
    assert "bcg_matrix" not in system


def test_analysis_request_uses_analysis_prompt_with_tools_and_chart_data():
    system, tools_enabled = _build_system_prompt(
        "Phân tích đồ thị P&L Portfolio",
        {"report": "marketing", "charts": {"bcg_matrix": [{"app": "A", "revenue": 1}]}},
    )

    assert tools_enabled is True
    assert "chuyên gia phân tích tài chính" in system
    assert "bcg_matrix" in system
