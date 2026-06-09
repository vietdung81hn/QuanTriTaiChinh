import { useCallback, useEffect, useRef, useState } from "react";
import { History, Loader2, Plus, Send, Sparkles, X } from "lucide-react";
import ReactMarkdown from "react-markdown";

import { ApiError } from "../../lib/api";
import {
  AiConversation,
  askAi,
  fetchConversation,
  fetchConversations,
  fetchSuggestedPrompts,
} from "./api";

type ChatMsg = {
  role: "user" | "assistant";
  content: string;
  pending?: boolean;
  status?: string;
};

const TOOL_LABELS: Record<string, string> = {
  cashflow_summary: "tổng dòng tiền",
  cashflow_by_month: "dòng tiền theo tháng",
  cashflow_category_pivot: "cơ cấu thu chi",
  fund_balances: "số dư quỹ",
  debt_summary: "tổng công nợ",
  debt_dashboard: "biến động công nợ",
  debt_by_customer: "công nợ theo khách hàng",
  debt_by_supplier: "công nợ theo nhà cung cấp",
  debt_items: "chi tiết chứng từ công nợ",
  financial_config_audit: "kiểm tra cấu hình chỉ tiêu",
  financial_statement: "báo cáo tài chính",
  financial_ratios: "chỉ tiêu & tỷ số tài chính",
};

const STORAGE_KEY = "ai-drawer-width";
const DEFAULT_WIDTH = 640;
const MIN_WIDTH = 380;

type Props = {
  open: boolean;
  onClose: () => void;
  tenantId?: string;
  pageContext: Record<string, unknown> | null;
};

export function AIDrawer({ open, onClose, tenantId, pageContext }: Props) {
  const [conversations, setConversations] = useState<AiConversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [drawerWidth, setDrawerWidth] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? parseInt(saved, 10) : DEFAULT_WIDTH;
  });
  const scrollRef = useRef<HTMLDivElement>(null);

  const loadConversations = useCallback(() => {
    fetchConversations(tenantId).then(setConversations).catch(() => {});
  }, [tenantId]);

  useEffect(() => {
    if (open) loadConversations();
  }, [open, loadConversations]);

  const reportCode = typeof pageContext?.report_code === "string" ? pageContext.report_code : null;
  useEffect(() => {
    if (!open || !reportCode) {
      setSuggestions([]);
      return;
    }
    fetchSuggestedPrompts(reportCode, tenantId)
      .then((r) => setSuggestions(r.questions))
      .catch(() => setSuggestions([]));
  }, [open, reportCode, tenantId]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  function onResizeMouseDown(e: React.MouseEvent) {
    e.preventDefault();
    const startX = e.clientX;
    const startW = drawerWidth;
    const onMove = (ev: MouseEvent) => {
      const newW = Math.max(MIN_WIDTH, Math.min(window.innerWidth * 0.85, startW + startX - ev.clientX));
      setDrawerWidth(newW);
    };
    const onUp = (ev: MouseEvent) => {
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseup", onUp);
      const finalW = Math.max(MIN_WIDTH, Math.min(window.innerWidth * 0.85, startW + startX - ev.clientX));
      localStorage.setItem(STORAGE_KEY, String(finalW));
    };
    document.addEventListener("mousemove", onMove);
    document.addEventListener("mouseup", onUp);
  }

  function newChat() {
    setActiveId(null);
    setMessages([]);
  }

  async function openConversation(id: string) {
    setActiveId(id);
    try {
      const detail = await fetchConversation(id, tenantId);
      setMessages(
        detail.messages.map((m) => ({
          role: m.role === "user" ? "user" : "assistant",
          content: m.content ?? "",
        })),
      );
    } catch {
      setMessages([]);
    }
  }

  function patchLastAssistant(patch: Partial<ChatMsg>) {
    setMessages((prev) => {
      const next = [...prev];
      for (let i = next.length - 1; i >= 0; i--) {
        if (next[i].role === "assistant") {
          next[i] = { ...next[i], ...patch };
          break;
        }
      }
      return next;
    });
  }

  async function send(textArg?: string) {
    const text = (textArg ?? input).trim();
    if (!text || streaming) return;
    if (textArg === undefined) setInput("");
    setMessages((prev) => [
      ...prev,
      { role: "user", content: text },
      { role: "assistant", content: "", pending: true, status: "Đang suy nghĩ…" },
    ]);
    setStreaming(true);

    try {
      await askAi(
        {
          message: text,
          conversation_id: activeId,
          page_context: pageContext,
        },
        (event, data) => {
          const payload = data as Record<string, unknown>;
          if (event === "start") {
            setActiveId(String(payload.conversation_id));
          } else if (event === "tool") {
            const name = String(payload.name);
            patchLastAssistant({ status: `Đang lấy dữ liệu: ${TOOL_LABELS[name] ?? name}…` });
          } else if (event === "message") {
            patchLastAssistant({ content: String(payload.content ?? ""), status: undefined });
          } else if (event === "done") {
            patchLastAssistant({ pending: false, status: undefined });
            loadConversations();
          } else if (event === "error") {
            patchLastAssistant({
              pending: false,
              status: undefined,
              content: `⚠ ${payload.message ?? "Đã xảy ra lỗi"}`,
            });
          }
        },
        tenantId,
      );
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Không kết nối được trợ lý AI";
      patchLastAssistant({ pending: false, status: undefined, content: `⚠ ${msg}` });
    } finally {
      setStreaming(false);
    }
  }

  if (!open) return null;

  return (
    <>
      <div className="ai-drawer-overlay" onClick={onClose} />
      <aside className="ai-drawer" style={{ width: drawerWidth }} role="dialog" aria-label="Trợ lý AI">
        <div className="ai-resize-handle" onMouseDown={onResizeMouseDown} />

        {sidebarOpen && (
          <div className="ai-sidebar">
            <button className="ai-new-btn" onClick={newChat}>
              <Plus size={14} /> Cuộc trò chuyện mới
            </button>
            <div className="ai-history-list">
              {conversations.length === 0 && (
                <div className="ai-empty-sm">Chưa có cuộc trò chuyện nào.</div>
              )}
              {conversations.map((c) => (
                <button
                  key={c.id}
                  className={`ai-history-item${c.id === activeId ? " ai-history-item--active" : ""}`}
                  onClick={() => openConversation(c.id)}
                >
                  {c.title}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="ai-chat-panel">
          <header className="ai-drawer-header">
            <button
              className="ai-icon-btn"
              title={sidebarOpen ? "Ẩn lịch sử" : "Hiện lịch sử"}
              onClick={() => setSidebarOpen((o) => !o)}
            >
              <History size={16} />
            </button>
            <div className="ai-drawer-title">
              <Sparkles size={15} /> Trợ lý phân tích
            </div>
            <button className="ai-icon-btn" title="Đóng" onClick={onClose}>
              <X size={16} />
            </button>
          </header>

          <div className="ai-thread" ref={scrollRef}>
            {messages.length === 0 && (
              <div className="ai-empty">
                <Sparkles size={28} />
                <p>Hỏi về dòng tiền, công nợ, quỹ… Trợ lý sẽ tự lấy dữ liệu từ báo cáo phù hợp.</p>
                {suggestions.length > 0 && (
                  <div className="ai-suggest-row">
                    {suggestions.map((q) => (
                      <button key={q} type="button" className="ai-suggest-chip" onClick={() => send(q)}>
                        {q}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            {messages.map((m, i) => (
              <div key={i} className={`ai-msg ai-msg--${m.role}`}>
                {m.role === "assistant" ? (
                  <div className="ai-msg-body">
                    {m.pending && !m.content ? (
                      <span className="ai-status">
                        <Loader2 size={14} className="ai-spin" /> {m.status}
                      </span>
                    ) : (
                      <ReactMarkdown>{m.content}</ReactMarkdown>
                    )}
                    {m.pending && m.content && (
                      <span className="ai-status ai-status--inline">
                        <Loader2 size={12} className="ai-spin" /> {m.status}
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="ai-msg-body">{m.content}</div>
                )}
              </div>
            ))}
          </div>

          <div className="ai-input-bar">
            <textarea
              className="ai-input"
              placeholder="Nhập câu hỏi tài chính…"
              value={input}
              rows={2}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send();
                }
              }}
            />
            <button className="ai-send-btn" disabled={streaming || !input.trim()} onClick={() => send()}>
              {streaming ? <Loader2 size={16} className="ai-spin" /> : <Send size={16} />}
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
