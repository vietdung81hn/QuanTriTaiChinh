from __future__ import annotations

from typing import Any

import httpx

from app.ai_analysis.providers.base import ChatResult, LlmAdapter, ToolCall, ToolSpec
from app.ai_analysis.providers.errors import llm_http_error, llm_network_error, llm_timeout_error

ANTHROPIC_VERSION = "2023-06-01"


class AnthropicAdapter(LlmAdapter):
    """Adapter for the Anthropic Messages API (native tool use)."""

    def __init__(self, api_key: str, base_url: str | None) -> None:
        self._api_key = api_key
        self._base_url = (base_url or "https://api.anthropic.com/v1").rstrip("/")

    def _to_messages(self, messages: list[dict[str, Any]]) -> list[dict[str, Any]]:
        out: list[dict[str, Any]] = []
        for m in messages:
            role = m["role"]
            if role == "assistant" and m.get("tool_calls"):
                content: list[dict[str, Any]] = []
                if m.get("content"):
                    content.append({"type": "text", "text": m["content"]})
                for tc in m["tool_calls"]:
                    content.append({"type": "tool_use", "id": tc["id"], "name": tc["name"], "input": tc["arguments"]})
                out.append({"role": "assistant", "content": content})
            elif role == "tool":
                out.append(
                    {
                        "role": "user",
                        "content": [
                            {"type": "tool_result", "tool_use_id": m["tool_call_id"], "content": m["content"]}
                        ],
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
            "max_tokens": 2048,
            "messages": self._to_messages(messages),
        }
        if system:
            payload["system"] = system
        if tools:
            payload["tools"] = [
                {"name": t.name, "description": t.description, "input_schema": t.parameters} for t in tools
            ]

        data = await self._post("/messages", payload, timeout)

        text_parts: list[str] = []
        tool_calls: list[ToolCall] = []
        for block in data.get("content") or []:
            if block.get("type") == "text":
                text_parts.append(block.get("text", ""))
            elif block.get("type") == "tool_use":
                tool_calls.append(
                    ToolCall(id=block.get("id", ""), name=block.get("name", ""), arguments=block.get("input") or {})
                )

        return ChatResult(
            text="".join(text_parts) or None,
            tool_calls=tool_calls,
            usage=data.get("usage") or {},
        )

    async def _post(self, path: str, payload: dict[str, Any], timeout: float) -> dict[str, Any]:
        headers = {
            "Content-Type": "application/json",
            "x-api-key": self._api_key,
            "anthropic-version": ANTHROPIC_VERSION,
        }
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
