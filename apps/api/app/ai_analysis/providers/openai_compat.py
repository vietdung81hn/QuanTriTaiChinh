from __future__ import annotations

import json
from typing import Any

import httpx

from app.ai_analysis.providers.base import ChatResult, LlmAdapter, ToolCall, ToolSpec
from app.ai_analysis.providers.errors import llm_http_error, llm_network_error, llm_timeout_error
from app.core.errors import AppError


class OpenAICompatAdapter(LlmAdapter):
    """Adapter for any OpenAI Chat Completions-compatible endpoint
    (OpenAI, DeepSeek, Qwen DashScope compatible mode, Ollama)."""

    def __init__(self, api_key: str, base_url: str | None, provider: str = "openai") -> None:
        self._api_key = api_key
        self._base_url = (base_url or "https://api.openai.com/v1").rstrip("/")
        self._provider = provider

    def _to_messages(self, system: str, messages: list[dict[str, Any]]) -> list[dict[str, Any]]:
        out: list[dict[str, Any]] = []
        if system:
            out.append({"role": "system", "content": system})
        for m in messages:
            role = m["role"]
            if role == "assistant" and m.get("tool_calls"):
                out.append(
                    {
                        "role": "assistant",
                        "content": m.get("content") or "",
                        "tool_calls": [
                            {
                                "id": tc["id"],
                                "type": "function",
                                "function": {"name": tc["name"], "arguments": json.dumps(tc["arguments"], ensure_ascii=False)},
                            }
                            for tc in m["tool_calls"]
                        ],
                    }
                )
            elif role == "tool":
                out.append(
                    {
                        "role": "tool",
                        "tool_call_id": m["tool_call_id"],
                        "content": m["content"],
                    }
                )
            else:
                out.append({"role": role, "content": m.get("content") or ""})
        return out

    async def chat(
        self,
        *,
        system: str,
        messages: list[dict[str, Any]],
        tools: list[ToolSpec],
        model: str,
        timeout: float = 60.0,
    ) -> ChatResult:
        payload: dict[str, Any] = {
            "model": model,
            "messages": self._to_messages(system, messages),
        }
        if tools:
            payload["tools"] = [
                {"type": "function", "function": {"name": t.name, "description": t.description, "parameters": t.parameters}}
                for t in tools
            ]
        data = await self._post("/chat/completions", payload, timeout)

        try:
            choice = data["choices"][0]["message"]
        except (KeyError, IndexError, TypeError):
            raise AppError("Unexpected LLM response", status_code=502, code="ai_response_invalid") from None

        tool_calls: list[ToolCall] = []
        for tc in choice.get("tool_calls") or []:
            fn = tc.get("function", {})
            try:
                args = json.loads(fn.get("arguments") or "{}")
            except json.JSONDecodeError:
                args = {}
            tool_calls.append(ToolCall(id=tc.get("id") or fn.get("name", ""), name=fn.get("name", ""), arguments=args))

        return ChatResult(
            text=choice.get("content"),
            tool_calls=tool_calls,
            usage=data.get("usage") or {},
        )

    async def _post(self, path: str, payload: dict[str, Any], timeout: float) -> dict[str, Any]:
        headers = {"Content-Type": "application/json"}
        if self._api_key:
            headers["Authorization"] = f"Bearer {self._api_key}"
        try:
            async with httpx.AsyncClient(timeout=timeout) as client:
                resp = await client.post(f"{self._base_url}{path}", headers=headers, json=payload)
                resp.raise_for_status()
                return resp.json()
        except httpx.HTTPStatusError as exc:
            raise llm_http_error(exc) from None
        except httpx.TimeoutException:
            raise llm_timeout_error() from None
        except httpx.HTTPError:
            raise llm_network_error() from None
