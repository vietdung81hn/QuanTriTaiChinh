import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";

import {
  AiConfig,
  LlmProviderConfig,
  PROVIDER_LABELS,
  Provider,
  deleteProvider,
  fetchAiConfig,
  testProvider,
  updateAiSettings,
  upsertProvider,
} from "../ai-assistant/api";

const PROVIDERS = Object.keys(PROVIDER_LABELS) as Provider[];

type ProviderDraft = { api_key: string; base_url: string; default_model: string; is_active: boolean };

function emptyDraft(): ProviderDraft {
  return { api_key: "", base_url: "", default_model: "", is_active: true };
}

export function LLMSettings({ tenantId }: { tenantId?: string }) {
  const [config, setConfig] = useState<AiConfig | null>(null);
  const [drafts, setDrafts] = useState<Record<string, ProviderDraft>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<Record<string, string>>({});

  function load() {
    fetchAiConfig(tenantId)
      .then((c) => {
        setConfig(c);
        const next: Record<string, ProviderDraft> = {};
        for (const p of PROVIDERS) {
          const existing = c.providers.find((x) => x.provider === p);
          next[p] = {
            api_key: "",
            base_url: existing?.base_url ?? "",
            default_model: existing?.default_model ?? "",
            is_active: existing?.is_active ?? true,
          };
        }
        setDrafts(next);
      })
      .catch(() => setConfig(null));
  }

  useEffect(load, [tenantId]);

  if (!config) return <div className="state-empty">Đang tải cấu hình AI…</div>;

  const s = config.settings;

  async function patchSettings(patch: Partial<typeof s>) {
    setBusy("settings");
    try {
      const updated = await updateAiSettings(patch, tenantId);
      setConfig((c) => (c ? { ...c, settings: updated } : c));
    } finally {
      setBusy(null);
    }
  }

  function configured(provider: string): LlmProviderConfig | undefined {
    return config?.providers.find((x) => x.provider === provider);
  }

  async function saveProvider(provider: Provider) {
    const d = drafts[provider];
    setBusy(provider);
    try {
      await upsertProvider(
        provider,
        {
          api_key: d.api_key || undefined,
          base_url: d.base_url || null,
          default_model: d.default_model || null,
          is_active: d.is_active,
        },
        tenantId,
      );
      load();
    } finally {
      setBusy(null);
    }
  }

  async function runTest(provider: Provider) {
    setBusy(`test-${provider}`);
    setTestResult((r) => ({ ...r, [provider]: "" }));
    try {
      const res = await testProvider(provider, tenantId);
      setTestResult((r) => ({ ...r, [provider]: res.ok ? "✓ Kết nối thành công" : `✗ ${res.detail ?? "Thất bại"}` }));
    } catch {
      setTestResult((r) => ({ ...r, [provider]: "✗ Lỗi gọi kiểm tra" }));
    } finally {
      setBusy(null);
    }
  }

  async function removeProvider(provider: Provider) {
    setBusy(provider);
    try {
      await deleteProvider(provider, tenantId);
      load();
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="llm-settings">
      <h3 className="settings-title">Trợ lý phân tích bằng AI</h3>

      <div className="llm-general">
        <label className="llm-toggle">
          <input
            type="checkbox"
            checked={s.is_enabled}
            disabled={busy === "settings"}
            onChange={(e) => patchSettings({ is_enabled: e.target.checked })}
          />
          Bật trợ lý AI cho tenant này
        </label>
        <label className="llm-toggle">
          <input
            type="checkbox"
            checked={s.local_only}
            disabled={busy === "settings"}
            onChange={(e) => patchSettings({ local_only: e.target.checked })}
          />
          Chỉ dùng Ollama self-hosted (không gửi dữ liệu ra cloud)
        </label>
        <div className="llm-field">
          <span>Nhà cung cấp mặc định</span>
          <select
            value={s.default_provider ?? ""}
            onChange={(e) => patchSettings({ default_provider: (e.target.value || null) as never })}
          >
            <option value="">— Tự chọn —</option>
            {PROVIDERS.map((p) => (
              <option key={p} value={p}>
                {PROVIDER_LABELS[p]}
              </option>
            ))}
          </select>
        </div>
        <div className="llm-field">
          <span>Hạn mức yêu cầu/ngày</span>
          <input
            type="number"
            min={1}
            defaultValue={s.daily_request_limit}
            onBlur={(e) => patchSettings({ daily_request_limit: Number(e.target.value) })}
          />
        </div>
      </div>

      <h4 className="settings-subtitle">Khoá API theo nhà cung cấp</h4>
      <div className="llm-provider-grid">
        {PROVIDERS.map((p) => {
          const existing = configured(p);
          const d = drafts[p] ?? emptyDraft();
          return (
            <div key={p} className="llm-provider-card">
              <div className="llm-provider-head">
                <strong>{PROVIDER_LABELS[p]}</strong>
                {existing?.has_key && <span className="llm-badge">đã có khoá</span>}
              </div>
              <input
                type="password"
                placeholder={existing?.has_key ? "•••••• (để trống nếu giữ nguyên)" : "Nhập API key"}
                value={d.api_key}
                onChange={(e) => setDrafts((m) => ({ ...m, [p]: { ...d, api_key: e.target.value } }))}
              />
              <input
                type="text"
                placeholder="Base URL (tuỳ chọn, cho Ollama/custom)"
                value={d.base_url}
                onChange={(e) => setDrafts((m) => ({ ...m, [p]: { ...d, base_url: e.target.value } }))}
              />
              <input
                type="text"
                placeholder="Model mặc định (tuỳ chọn)"
                value={d.default_model}
                onChange={(e) => setDrafts((m) => ({ ...m, [p]: { ...d, default_model: e.target.value } }))}
              />
              <label className="llm-toggle llm-toggle--sm">
                <input
                  type="checkbox"
                  checked={d.is_active}
                  onChange={(e) => setDrafts((m) => ({ ...m, [p]: { ...d, is_active: e.target.checked } }))}
                />
                Đang dùng
              </label>
              <div className="llm-provider-actions">
                <button className="btn-primary-sm" disabled={busy === p} onClick={() => saveProvider(p)}>
                  {busy === p ? <Loader2 size={13} className="ai-spin" /> : "Lưu"}
                </button>
                <button
                  className="btn-ghost-sm"
                  disabled={!existing || busy === `test-${p}`}
                  onClick={() => runTest(p)}
                >
                  {busy === `test-${p}` ? <Loader2 size={13} className="ai-spin" /> : "Kiểm tra"}
                </button>
                {existing && (
                  <button className="btn-ghost-sm" disabled={busy === p} onClick={() => removeProvider(p)}>
                    Xoá
                  </button>
                )}
              </div>
              {testResult[p] && <div className="llm-test-result">{testResult[p]}</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
