from __future__ import annotations

from app.ai_analysis.providers.anthropic import AnthropicAdapter
from app.ai_analysis.providers.base import (
    DEFAULT_BASE_URLS,
    DEFAULT_MODELS,
    PROVIDERS,
    ChatResult,
    LlmAdapter,
    ToolCall,
    ToolSpec,
)
from app.ai_analysis.providers.gemini import GeminiAdapter
from app.ai_analysis.providers.openai_compat import OpenAICompatAdapter
from app.core.errors import AppError

# Providers that speak the OpenAI Chat Completions protocol — same adapter,
# only base_url + model differ.
_OPENAI_COMPATIBLE = {"openai", "deepseek", "qwen", "ollama"}


def get_adapter(provider: str, api_key: str, base_url: str | None = None) -> LlmAdapter:
    base_url = base_url or DEFAULT_BASE_URLS.get(provider)
    if provider == "anthropic":
        return AnthropicAdapter(api_key=api_key, base_url=base_url)
    if provider == "gemini":
        return GeminiAdapter(api_key=api_key, base_url=base_url)
    if provider in _OPENAI_COMPATIBLE:
        return OpenAICompatAdapter(api_key=api_key, base_url=base_url, provider=provider)
    raise AppError("Unsupported LLM provider", status_code=400, code="ai_provider_unsupported")


__all__ = [
    "ChatResult",
    "DEFAULT_BASE_URLS",
    "DEFAULT_MODELS",
    "LlmAdapter",
    "PROVIDERS",
    "ToolCall",
    "ToolSpec",
    "get_adapter",
]
