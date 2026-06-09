from __future__ import annotations

from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, Field

Provider = Literal["anthropic", "openai", "gemini", "deepseek", "qwen", "ollama"]


class SuggestedPromptsOut(BaseModel):
    questions: list[str]


class AiSettingsRead(BaseModel):
    is_enabled: bool
    local_only: bool
    default_provider: str | None
    default_model: str | None
    daily_request_limit: int


class AiSettingsUpdate(BaseModel):
    is_enabled: bool | None = None
    local_only: bool | None = None
    default_provider: Provider | None = None
    default_model: str | None = None
    daily_request_limit: int | None = Field(default=None, ge=1, le=10000)


class LlmConfigRead(BaseModel):
    provider: str
    has_key: bool
    base_url: str | None
    default_model: str | None
    is_active: bool


class LlmConfigUpsert(BaseModel):
    api_key: str | None = None
    base_url: str | None = None
    default_model: str | None = None
    is_active: bool = True


class ProviderTestResult(BaseModel):
    ok: bool
    detail: str | None = None


class AiConfigResponse(BaseModel):
    settings: AiSettingsRead
    providers: list[LlmConfigRead]


class ConversationRead(BaseModel):
    id: UUID
    title: str
    provider: str | None
    model: str | None
    created_at: datetime
    updated_at: datetime


class MessageRead(BaseModel):
    id: UUID
    role: str
    content: str | None
    tool_name: str | None
    tool_args: dict[str, Any] | None
    created_at: datetime


class ConversationDetail(BaseModel):
    conversation: ConversationRead
    messages: list[MessageRead]


class AskRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    conversation_id: UUID | None = None
    provider: Provider | None = None
    page_context: dict[str, Any] | None = None
