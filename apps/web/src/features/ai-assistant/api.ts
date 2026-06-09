import { apiFetch, apiStream, SseHandler } from "../../lib/api";

export type Provider = "anthropic" | "openai" | "gemini" | "deepseek" | "qwen" | "ollama";

export type AiSettings = {
  is_enabled: boolean;
  local_only: boolean;
  default_provider: string | null;
  default_model: string | null;
  daily_request_limit: number;
};

export type LlmProviderConfig = {
  provider: string;
  has_key: boolean;
  base_url: string | null;
  default_model: string | null;
  is_active: boolean;
};

export type AiConfig = {
  settings: AiSettings;
  providers: LlmProviderConfig[];
};

export type AiConversation = {
  id: string;
  title: string;
  provider: string | null;
  model: string | null;
  created_at: string;
  updated_at: string;
};

export type AiMessageItem = {
  id: string;
  role: string;
  content: string | null;
  tool_name: string | null;
  tool_args: Record<string, unknown> | null;
  created_at: string;
};

export type AiConversationDetail = {
  conversation: AiConversation;
  messages: AiMessageItem[];
};

function qs(tenantId?: string): string {
  return tenantId ? `?tenant_id=${tenantId}` : "";
}

export function fetchAiConfig(tenantId?: string) {
  return apiFetch<AiConfig>(`/ai/config${qs(tenantId)}`);
}

export function updateAiSettings(body: Partial<AiSettings>, tenantId?: string) {
  return apiFetch<AiSettings>(`/ai/config${qs(tenantId)}`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

export type LlmConfigUpsert = {
  api_key?: string;
  base_url?: string | null;
  default_model?: string | null;
  is_active?: boolean;
};

export function upsertProvider(provider: Provider, body: LlmConfigUpsert, tenantId?: string) {
  return apiFetch<LlmProviderConfig>(`/ai/providers/${provider}${qs(tenantId)}`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

export function deleteProvider(provider: string, tenantId?: string) {
  return apiFetch<void>(`/ai/providers/${provider}${qs(tenantId)}`, { method: "DELETE" });
}

export function testProvider(provider: string, tenantId?: string) {
  return apiFetch<{ ok: boolean; detail: string | null }>(
    `/ai/providers/${provider}/test${qs(tenantId)}`,
    { method: "POST", body: JSON.stringify({}) },
  );
}

export function fetchConversations(tenantId?: string) {
  return apiFetch<AiConversation[]>(`/ai/conversations${qs(tenantId)}`);
}

export function fetchConversation(id: string, tenantId?: string) {
  return apiFetch<AiConversationDetail>(`/ai/conversations/${id}${qs(tenantId)}`);
}

export function fetchSuggestedPrompts(reportCode: string, tenantId?: string) {
  const params = new URLSearchParams({ report_code: reportCode });
  if (tenantId) params.set("tenant_id", tenantId);
  return apiFetch<{ questions: string[] }>(`/ai/suggested-prompts?${params.toString()}`);
}

export type AskBody = {
  message: string;
  conversation_id?: string | null;
  provider?: Provider | null;
  page_context?: Record<string, unknown> | null;
};

export function askAi(body: AskBody, onEvent: SseHandler, tenantId?: string, signal?: AbortSignal) {
  return apiStream(`/ai/ask${qs(tenantId)}`, body, onEvent, signal);
}

export const PROVIDER_LABELS: Record<Provider, string> = {
  anthropic: "Anthropic (Claude)",
  openai: "OpenAI (GPT)",
  gemini: "Google Gemini",
  deepseek: "DeepSeek",
  qwen: "Alibaba Qwen",
  ollama: "Ollama (self-hosted)",
};
