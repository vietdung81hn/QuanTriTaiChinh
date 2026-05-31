import asyncio

import httpx

from app.ai_analysis.providers import get_adapter
from app.ai_analysis.providers.anthropic import AnthropicAdapter
from app.ai_analysis.providers.base import ToolSpec
from app.ai_analysis.providers.errors import llm_http_error
from app.ai_analysis.providers.gemini import GeminiAdapter
from app.ai_analysis.providers.openai_compat import OpenAICompatAdapter

TOOL = ToolSpec(name="debt_summary", description="x", parameters={"type": "object", "properties": {}})


def test_factory_routes_openai_compatible_to_one_adapter():
    for provider in ("openai", "deepseek", "qwen", "ollama"):
        assert isinstance(get_adapter(provider, "k"), OpenAICompatAdapter)
    assert isinstance(get_adapter("anthropic", "k"), AnthropicAdapter)
    assert isinstance(get_adapter("gemini", "k"), GeminiAdapter)


def test_openai_message_conversion_round_trips_tool_calls():
    adapter = OpenAICompatAdapter("k", None)
    msgs = adapter._to_messages(
        "sys",
        [
            {"role": "user", "content": "hỏi"},
            {"role": "assistant", "content": None, "tool_calls": [{"id": "c1", "name": "debt_summary", "arguments": {"debt_type": "all"}}]},
            {"role": "tool", "tool_call_id": "c1", "name": "debt_summary", "content": "{\"x\":1}"},
        ],
    )
    assert msgs[0] == {"role": "system", "content": "sys"}
    assert msgs[2]["tool_calls"][0]["function"]["name"] == "debt_summary"
    assert msgs[3] == {"role": "tool", "tool_call_id": "c1", "content": "{\"x\":1}"}


def test_openai_parses_tool_calls_from_response(monkeypatch):
    adapter = OpenAICompatAdapter("k", None)

    async def fake_post(path, payload, timeout):
        return {
            "choices": [
                {"message": {"content": None, "tool_calls": [
                    {"id": "c1", "function": {"name": "debt_summary", "arguments": "{\"debt_type\": \"payable\"}"}}
                ]}}
            ],
            "usage": {"total_tokens": 9},
        }

    monkeypatch.setattr(adapter, "_post", fake_post)
    res = asyncio.run(adapter.chat(system="", messages=[{"role": "user", "content": "q"}], tools=[TOOL], model="m"))
    assert res.text is None
    assert res.tool_calls[0].name == "debt_summary"
    assert res.tool_calls[0].arguments == {"debt_type": "payable"}
    assert res.usage["total_tokens"] == 9


def test_anthropic_parses_text_and_tool_use(monkeypatch):
    adapter = AnthropicAdapter("k", None)

    async def fake_post(path, payload, timeout):
        return {
            "content": [
                {"type": "text", "text": "đang tra cứu"},
                {"type": "tool_use", "id": "t1", "name": "debt_summary", "input": {"debt_type": "all"}},
            ],
            "usage": {"input_tokens": 3},
        }

    monkeypatch.setattr(adapter, "_post", fake_post)
    res = asyncio.run(adapter.chat(system="s", messages=[{"role": "user", "content": "q"}], tools=[TOOL], model="m"))
    assert res.text == "đang tra cứu"
    assert res.tool_calls[0].id == "t1"
    assert res.tool_calls[0].arguments == {"debt_type": "all"}


def test_gemini_parses_function_call(monkeypatch):
    adapter = GeminiAdapter("k", None)

    async def fake_post(path, payload, timeout):
        return {
            "candidates": [
                {"content": {"parts": [{"functionCall": {"name": "debt_summary", "args": {"debt_type": "receivable"}}}]}}
            ],
            "usageMetadata": {"totalTokenCount": 5},
        }

    monkeypatch.setattr(adapter, "_post", fake_post)
    res = asyncio.run(adapter.chat(system="s", messages=[{"role": "user", "content": "q"}], tools=[TOOL], model="m"))
    assert res.tool_calls[0].name == "debt_summary"
    assert res.tool_calls[0].arguments == {"debt_type": "receivable"}


def test_gemini_tool_result_becomes_function_response():
    adapter = GeminiAdapter("k", None)
    contents = adapter._to_contents(
        [{"role": "tool", "tool_call_id": "x", "name": "debt_summary", "content": "{\"total\": 10}"}]
    )
    fr = contents[0]["parts"][0]["functionResponse"]
    assert fr["name"] == "debt_summary"
    assert fr["response"] == {"total": 10}


def test_llm_http_errors_are_mapped_to_actionable_codes():
    request = httpx.Request("POST", "https://provider.example/v1/chat/completions")
    cases = [
        (401, "ai_auth_failed", "API key"),
        (404, "ai_model_not_found", "model"),
        (429, "ai_rate_limited", "quota"),
        (400, "ai_bad_request", "tool calling"),
    ]
    for status, code, message_part in cases:
        response = httpx.Response(status, request=request)
        err = llm_http_error(httpx.HTTPStatusError("upstream failed", request=request, response=response))
        assert err.status_code == 502
        assert err.code == code
        assert message_part in err.message
