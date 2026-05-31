from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

# Canonical message format used by the orchestrator (provider-neutral). Each
# adapter translates this into its own wire format.
#
#   {"role": "user", "content": str}
#   {"role": "assistant", "content": str | None, "tool_calls": [ {id,name,arguments} ]}
#   {"role": "tool", "tool_call_id": str, "name": str, "content": str}

PROVIDERS = ("anthropic", "openai", "gemini", "deepseek", "qwen", "ollama")

DEFAULT_BASE_URLS = {
    "anthropic": "https://api.anthropic.com/v1",
    "openai": "https://api.openai.com/v1",
    "gemini": "https://generativelanguage.googleapis.com/v1beta",
    "deepseek": "https://api.deepseek.com/v1",
    "qwen": "https://dashscope-intl.aliyuncs.com/compatible-mode/v1",
    "ollama": "http://localhost:11434/v1",
}

DEFAULT_MODELS = {
    "anthropic": "claude-3-5-sonnet-latest",
    "openai": "gpt-4o",
    "gemini": "gemini-1.5-pro",
    "deepseek": "deepseek-chat",
    "qwen": "qwen-plus",
    "ollama": "llama3.1",
}


@dataclass(frozen=True)
class ToolSpec:
    name: str
    description: str
    parameters: dict[str, Any]  # JSON Schema object


@dataclass
class ToolCall:
    id: str
    name: str
    arguments: dict[str, Any]


@dataclass
class ChatResult:
    text: str | None = None
    tool_calls: list[ToolCall] = field(default_factory=list)
    usage: dict[str, Any] = field(default_factory=dict)


class LlmAdapter:
    """Base interface. ``chat`` returns either a final text answer or a list of
    tool calls the orchestrator must execute and feed back."""

    async def chat(
        self,
        *,
        system: str,
        messages: list[dict[str, Any]],
        tools: list[ToolSpec],
        model: str,
        timeout: float = 60.0,
    ) -> ChatResult:
        raise NotImplementedError

    async def ping(self, model: str, timeout: float = 15.0) -> None:
        """Minimal request to validate the key/endpoint. Sends no tenant data."""
        await self.chat(
            system="",
            messages=[{"role": "user", "content": "ping"}],
            tools=[],
            model=model,
            timeout=timeout,
        )
