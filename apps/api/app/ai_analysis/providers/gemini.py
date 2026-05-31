from __future__ import annotations

import json
from typing import Any

import httpx

from app.ai_analysis.providers.base import ChatResult, LlmAdapter, ToolCall, ToolSpec
from app.ai_analysis.providers.errors import llm_http_error, llm_network_error, llm_timeout_error


class GeminiAdapter(LlmAdapter):
    """Adapter for the Google Gemini generateContent API (native function calling)."""

    def __init__(self, api_key: str, base_url: str | None) -> None:
        self._api_key = api_key
        self._base_url = (base_url or "https://generativelanguage.googleapis.com/v1beta").rstrip("/")

    def _to_contents(self, messages: list[dict[str, Any]]) -> list[dict[str, Any]]:
        out: list[dict[str, Any]] = []
        for m in messages:
            role = m["role"]
            if role == "assistant" and m.get("tool_calls"):
                parts: list[dict[str, Any]] = []
                if m.get("content"):
                    parts.append({"text": m["content"]})
                for tc in m["tool_calls"]:
                    parts.append({"functionCall": {"name": tc["name"], "args": tc["arguments"]}})
                out.append({"role": "model", "parts": parts})
            elif role == "tool":
                try:
                    response_obj: Any = json.loads(m["content"])
                except (json.JSONDecodeError, TypeError):
                    response_obj = m["content"]
                if not isinstance(response_obj, dict):
                    response_obj = {"result": response_obj}
                out.append(
                    {
                        "role": "user",
                        "parts": [{"functionResponse": {"name": m["name"], "response": response_obj}}],
                    }
                )
            else:
                gemini_role = "model" if role == "assistant" else "user"
                out.append({"role": gemini_role, "parts": [{"text": m.get("content") or ""}]})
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
        payload: dict[str, Any] = {"contents": self._to_contents(messages)}
        if system:
            payload["systemInstruction"] = {"parts": [{"text": system}]}
        if tools:
            payload["tools"] = [
                {
                    "functionDeclarations": [
                        {"name": t.name, "description": t.description, "parameters": t.parameters} for t in tools
                    ]
                }
            ]

        data = await self._post(f"/models/{model}:generateContent", payload, timeout)

        try:
            parts = data["candidates"][0]["content"]["parts"]
        except (KeyError, IndexError, TypeError):
            return ChatResult(text=None, usage=data.get("usageMetadata") or {})

        text_parts: list[str] = []
        tool_calls: list[ToolCall] = []
        for i, part in enumerate(parts):
            if "text" in part:
                text_parts.append(part["text"])
            elif "functionCall" in part:
                fc = part["functionCall"]
                tool_calls.append(ToolCall(id=f"{fc.get('name', 'call')}_{i}", name=fc.get("name", ""), arguments=fc.get("args") or {}))

        return ChatResult(
            text="".join(text_parts) or None,
            tool_calls=tool_calls,
            usage=data.get("usageMetadata") or {},
        )

    async def _post(self, path: str, payload: dict[str, Any], timeout: float) -> dict[str, Any]:
        headers = {"Content-Type": "application/json", "x-goog-api-key": self._api_key}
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
