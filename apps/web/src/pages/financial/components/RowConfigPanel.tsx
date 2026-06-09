import { useEffect, useRef, useState } from "react";
import { X, Plus, Trash2 } from "lucide-react";

import type { AccountConfigItem, AccountInfo, CorrespondingAccountInfo, CostType, DataRow, ExpenseItemInfo, FinancialRow, FormulaRow, HeaderRow, RowFormat } from "../../../types/financial";
import { fetchCorrespondingAccounts, fetchExpenseItemTree, searchAccounts } from "../api";

type Props = {
  row: FinancialRow;
  allRows: FinancialRow[];
  year: number;
  tenantId?: string;
  onClose: () => void;
  onSave: (updated: FinancialRow) => void;
};

const CLOSING_RE = /^(911|421)/;
const corrKey = (acc: AccountConfigItem) => `${acc.account_code}|${acc.include_children ? 1 : 0}`;

export function RowConfigPanel({ row, allRows, year, tenantId, onClose, onSave }: Props) {
  const [name, setName] = useState(row.name);

  // Data row state
  const [accountConfig, setAccountConfig] = useState<AccountConfigItem[]>(
    row.rowType === "data" ? [...row.accountConfig] : [],
  );
  const [searchQ, setSearchQ] = useState("");
  const [searchResults, setSearchResults] = useState<AccountInfo[]>([]);
  const [searching, setSearching] = useState(false);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Expense item (KMCP) tree — loaded once when panel opens for a data row
  const [expenseTree, setExpenseTree] = useState<ExpenseItemInfo[]>([]);
  const expenseFlat = flattenExpenseTree(expenseTree);
  const expenseById = new Map(expenseTree.map((e) => [e.id, e] as const));

  // Corresponding accounts per (account_code, include_children) — for the exclude filter
  const [corrByKey, setCorrByKey] = useState<Record<string, CorrespondingAccountInfo[]>>({});
  const corrLoaded = useRef<Set<string>>(new Set());

  // Format state (all row types)
  const [fmt, setFmt] = useState<RowFormat>(row.format ?? {});

  // Cost type (data rows only)
  const [costType, setCostType] = useState<CostType | "">(
    row.rowType === "data" ? (row.costType ?? "") : "",
  );

  // Formula row state
  const [formula, setFormula] = useState(row.rowType === "formula" ? row.formula : "");
  const formulaRef = useRef<HTMLTextAreaElement>(null);
  const cursorPos = useRef<number>(0);

  const otherRows = allRows.filter((r) => r.id !== row.id && r.rowType !== "header");

  function insertRowRef(rowName: string) {
    const ref = `{${rowName}}`;
    // cursorPos is saved on blur/select so we don't lose position when button steals focus
    const pos = cursorPos.current;
    const next = formula.slice(0, pos) + ref + formula.slice(pos);
    setFormula(next);
    const newPos = pos + ref.length;
    cursorPos.current = newPos;
    setTimeout(() => {
      if (formulaRef.current) {
        formulaRef.current.focus();
        formulaRef.current.setSelectionRange(newPos, newPos);
      }
    }, 0);
  }

  useEffect(() => {
    if (!searchQ.trim()) { setSearchResults([]); return; }
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(async () => {
      setSearching(true);
      try {
        const results = await searchAccounts(searchQ.trim(), tenantId);
        setSearchResults(results);
      } catch {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);
  }, [searchQ, tenantId]);

  useEffect(() => {
    if (row.rowType !== "data") return;
    let cancelled = false;
    fetchExpenseItemTree(tenantId)
      .then((items) => { if (!cancelled) setExpenseTree(items); })
      .catch(() => { if (!cancelled) setExpenseTree([]); });
    return () => { cancelled = true; };
  }, [row.rowType, tenantId]);

  // Lazily load the corresponding-account list for each configured account.
  // No cancel-on-cleanup flag: combined with the corrLoaded ref guard, React 18
  // StrictMode's setup→cleanup→setup would cancel the only fetch and never retry,
  // leaving the value stuck at "loading". setState after unmount is harmless here.
  useEffect(() => {
    if (row.rowType !== "data") return;
    for (const acc of accountConfig) {
      if (!acc.account_code) continue;
      const key = corrKey(acc);
      if (corrLoaded.current.has(key)) continue;
      corrLoaded.current.add(key);
      fetchCorrespondingAccounts(acc.account_code, year, !!acc.include_children, tenantId)
        .then((items) => setCorrByKey((prev) => ({ ...prev, [key]: items })))
        .catch(() => { corrLoaded.current.delete(key); setCorrByKey((prev) => ({ ...prev, [key]: [] })); });
    }
  }, [accountConfig, year, tenantId, row.rowType]);

  function addAccount(code: string) {
    const trimmed = code.trim();
    if (!trimmed) return;
    if (accountConfig.find((a) => a.account_code === trimmed)) return;
    setAccountConfig((prev) => [...prev, { account_code: trimmed, side: "credit", sign: 1, expense_item_id: null, expense_item_name: null, include_children: false, exclude_corr: [] }]);
    setSearchQ("");
    setSearchResults([]);
  }

  function updateAccount(idx: number, patch: Partial<AccountConfigItem>) {
    setAccountConfig((prev) => prev.map((a, i) => (i === idx ? { ...a, ...patch } : a)));
  }

  function removeAccount(idx: number) {
    setAccountConfig((prev) => prev.filter((_, i) => i !== idx));
  }

  function handleSave() {
    const format = Object.keys(fmt).length > 0 ? fmt : undefined;
    if (row.rowType === "header") {
      onSave({ ...row, name, format } satisfies HeaderRow);
    } else if (row.rowType === "data") {
      onSave({ ...row, name, accountConfig, format, costType: (costType || null) } satisfies DataRow);
    } else {
      onSave({ ...row, name, formula, format } satisfies FormulaRow);
    }
    onClose();
  }

  const rowTypeLabel = row.rowType === "header" ? "Tiêu đề" : row.rowType === "data" ? "Chỉ tiêu" : "Công thức";

  return (
    <div className="pl-panel-overlay" onClick={onClose}>
      <div className="pl-panel" onClick={(e) => e.stopPropagation()}>
        <div className="pl-panel-header">
          <div>
            <div className="pl-panel-badge">{rowTypeLabel}</div>
            <div className="pl-panel-title">Cấu hình hàng</div>
          </div>
          <button className="pl-panel-close" onClick={onClose}><X size={16} /></button>
        </div>

        <div className="pl-panel-body">
          {/* Name */}
          <div className="pl-field">
            <label className="pl-label">Tên chỉ tiêu</label>
            <input
              className="pl-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSave()}
            />
          </div>

          {/* Format */}
          <div className="pl-field">
            <label className="pl-label">Định dạng hàng</label>
            <div className="pl-fmt-row">
              <button
                className={`pl-fmt-btn${fmt.bold ? " pl-fmt-btn--active" : ""}`}
                onClick={() => setFmt((f) => ({ ...f, bold: !f.bold }))}
                title="In đậm"
              ><strong>B</strong></button>
              {([undefined, 11, 15, 17] as const).map((sz) => (
                <button
                  key={sz ?? "default"}
                  className={`pl-fmt-btn${fmt.font_size === sz ? " pl-fmt-btn--active" : ""}`}
                  onClick={() => setFmt((f) => ({ ...f, font_size: sz }))}
                >
                  {sz ? `${sz}px` : "Mặc định"}
                </button>
              ))}
            </div>
            <div className="pl-fmt-row">
              {(["left", "center", "right"] as const).map((align) => (
                <button
                  key={align}
                  className={`pl-fmt-btn${(fmt.text_align ?? "left") === align ? " pl-fmt-btn--active" : ""}`}
                  onClick={() => setFmt((f) => ({ ...f, text_align: align }))}
                >
                  {align === "left" ? "← Trái" : align === "center" ? "↔ Giữa" : "→ Phải"}
                </button>
              ))}
            </div>
            <div className="pl-fmt-palette">
              {([null, "#fef9c3", "#dcfce7", "#dbeafe", "#fee2e2", "#ffedd5", "#f1f5f9", "#e2e8f0"] as const).map((c) => (
                <button
                  key={c ?? "none"}
                  className={`pl-fmt-swatch${fmt.bg_color === (c ?? undefined) ? " pl-fmt-swatch--active" : ""}`}
                  style={{ background: c ?? "transparent" }}
                  onClick={() => setFmt((f) => ({ ...f, bg_color: c ?? undefined }))}
                  title={c ?? "Không màu"}
                />
              ))}
            </div>
          </div>

          {/* Cost type — data rows only */}
          {row.rowType === "data" && (
            <div className="pl-field">
              <label className="pl-label">Loại chi phí (Điểm hòa vốn)</label>
              <select
                className="filter-select"
                value={costType}
                onChange={(e) => setCostType(e.target.value as CostType | "")}
              >
                <option value="">— Không phân loại —</option>
                <option value="fixed">Chi phí cố định</option>
                <option value="variable">Chi phí biến đổi</option>
              </select>
            </div>
          )}

          {/* Data row: account config */}
          {row.rowType === "data" && (
            <>
              <div className="pl-field">
                <label className="pl-label">Tài khoản kế toán</label>
                <div className="pl-account-search">
                  <div style={{ display: "flex", gap: 6 }}>
                    <input
                      className="pl-input"
                      style={{ flex: 1 }}
                      placeholder="Mã TK (vd: 511) hoặc tên TK để tìm..."
                      value={searchQ}
                      onChange={(e) => setSearchQ(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") { addAccount(searchQ); e.preventDefault(); }
                      }}
                    />
                    <button
                      className="pl-btn-add-acc"
                      onClick={() => addAccount(searchQ)}
                      title="Thêm tài khoản"
                    >
                      <Plus size={14} /> Thêm
                    </button>
                  </div>
                  {searching && <div className="pl-search-hint">Đang tìm...</div>}
                  {searchResults.length > 0 && (
                    <div className="pl-search-results">
                      {searchResults.map((r) => (
                        <div
                          key={r.account_number}
                          className="pl-search-item"
                          onMouseDown={(e) => { e.preventDefault(); addAccount(r.account_number); }}
                        >
                          <span className="pl-acc-code">{r.account_number}</span>
                          <span className="pl-acc-name">{r.account_name}</span>
                          <Plus size={12} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {accountConfig.length > 0 && (
                <div className="pl-acc-list">
                  {accountConfig.map((acc, idx) => (
                    <div key={idx} className="pl-acc-item">
                      <div className="pl-acc-row">
                        <span className="pl-acc-badge">{acc.account_code}</span>
                        <select
                          className="pl-mini-select"
                          value={acc.side}
                          onChange={(e) => updateAccount(idx, { side: e.target.value as AccountConfigItem["side"] })}
                        >
                          <option value="credit">Phát sinh Có</option>
                          <option value="debit">Phát sinh Nợ</option>
                          <option value="net">Thuần (Nợ−Có)</option>
                        </select>
                        <select
                          className="pl-mini-select"
                          value={acc.sign}
                          onChange={(e) => updateAccount(idx, { sign: Number(e.target.value) as 1 | -1 })}
                        >
                          <option value={1}>Cộng (+)</option>
                          <option value={-1}>Trừ (−)</option>
                        </select>
                        <button
                          onClick={() => updateAccount(idx, { include_children: !acc.include_children })}
                          title={acc.include_children ? "Đang cộng cả TK con (LIKE NNN%)" : "Chỉ TK chính xác — click để cộng cả TK con"}
                          style={{
                            height: 28, padding: "0 8px", fontSize: 11, fontWeight: 600,
                            border: `1px solid ${acc.include_children ? "#126c57" : "#d0dae4"}`,
                            background: acc.include_children ? "#e8f8f0" : "#f7f9fb",
                            color: acc.include_children ? "#126c57" : "#6b7a87",
                            borderRadius: 5, cursor: "pointer", whiteSpace: "nowrap",
                          }}
                        >+ Con</button>
                        <button className="pl-icon-btn" onClick={() => removeAccount(idx)} title="Xóa">
                          <Trash2 size={13} />
                        </button>
                      </div>
                      <div className="pl-acc-row" style={{ paddingLeft: 8 }}>
                        <span className="pl-sub-label">KMCP</span>
                        <select
                          className="pl-mini-select"
                          style={{ flex: 1 }}
                          value={acc.expense_item_id ?? ""}
                          onChange={(e) => {
                            const id = e.target.value || null;
                            const node = id ? expenseById.get(id) : null;
                            updateAccount(idx, {
                              expense_item_id: id,
                              expense_item_name: node ? node.name : null,
                            });
                          }}
                          disabled={expenseFlat.length === 0}
                        >
                          <option value="">— Không lọc KMCP —</option>
                          {expenseFlat.map((e) => (
                            <option key={e.node.id} value={e.node.id}>
                              {"  ".repeat(e.depth)}{e.node.code} — {e.node.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      {(() => {
                        const corrs = corrByKey[corrKey(acc)];
                        const excluded = acc.exclude_corr ?? [];
                        const closing = (corrs ?? []).filter((c) => CLOSING_RE.test(c.corr_account)).map((c) => c.corr_account);
                        const canExcludeClosing = closing.some((c) => !excluded.includes(c));
                        return (
                          <div className="pl-acc-row" style={{ paddingLeft: 8, flexWrap: "wrap", gap: 4 }}>
                            <span className="pl-sub-label">Loại trừ ĐƯ</span>
                            {corrs === undefined && <span className="pl-search-hint">Đang tải…</span>}
                            {corrs && corrs.length === 0 && <span className="pl-search-hint">Không có đối ứng</span>}
                            {(corrs ?? []).map((c) => {
                              const on = excluded.includes(c.corr_account);
                              const isClosing = CLOSING_RE.test(c.corr_account);
                              return (
                                <button
                                  key={c.corr_account}
                                  type="button"
                                  onClick={() => updateAccount(idx, {
                                    exclude_corr: on
                                      ? excluded.filter((x) => x !== c.corr_account)
                                      : [...excluded, c.corr_account],
                                  })}
                                  title={isClosing ? "Bút toán kết chuyển" : "Tài khoản đối ứng"}
                                  style={{
                                    height: 24, padding: "0 8px", fontSize: 11, fontWeight: 600,
                                    border: `1px solid ${on ? "#b91c1c" : "#d0dae4"}`,
                                    background: on ? "#fee2e2" : "#f7f9fb",
                                    color: on ? "#b91c1c" : "#6b7a87",
                                    borderRadius: 5, cursor: "pointer", whiteSpace: "nowrap",
                                  }}
                                >
                                  {on ? "✕ " : ""}{c.corr_account}{isClosing ? " ⟳" : ""}
                                </button>
                              );
                            })}
                            {canExcludeClosing && (
                              <button
                                type="button"
                                onClick={() => updateAccount(idx, { exclude_corr: Array.from(new Set([...excluded, ...closing])) })}
                                title="Loại trừ các bút toán kết chuyển (911/421)"
                                style={{
                                  height: 24, padding: "0 8px", fontSize: 11, fontWeight: 600,
                                  border: "1px solid #126c57", background: "#e8f8f0", color: "#126c57",
                                  borderRadius: 5, cursor: "pointer", whiteSpace: "nowrap",
                                }}
                              >Loại kết chuyển</button>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  ))}
                </div>
              )}

              {accountConfig.length === 0 && (
                <div className="pl-empty-hint">Chưa có tài khoản — tìm và thêm ở trên</div>
              )}
            </>
          )}

          {/* Formula row: formula builder */}
          {row.rowType === "formula" && (
            <>
              <div className="pl-field">
                <label className="pl-label">Công thức</label>
                <textarea
                  ref={formulaRef}
                  className="pl-textarea"
                  value={formula}
                  onChange={(e) => { setFormula(e.target.value); cursorPos.current = e.target.selectionStart; }}
                  onBlur={(e) => { cursorPos.current = e.target.selectionStart; }}
                  onSelect={(e) => { cursorPos.current = (e.target as HTMLTextAreaElement).selectionStart; }}
                  rows={3}
                  placeholder="Ví dụ: {Doanh thu} - {Chi phí COGS}"
                />
              </div>

              {otherRows.length > 0 && (
                <div className="pl-field">
                  <label className="pl-label">Chèn tham chiếu hàng</label>
                  <div className="pl-row-refs">
                    {otherRows.map((r) => (
                      <button
                        key={r.id}
                        className="pl-ref-btn"
                        onClick={() => insertRowRef(r.name || r.id)}
                        title={`Chèn {${r.name}}`}
                      >
                        {r.name || "(chưa đặt tên)"}
                      </button>
                    ))}
                  </div>
                  <div className="pl-formula-ops">
                    {["+", "−", "×", "÷", "(", ")"].map((op, i) => (
                      <button
                        key={i}
                        className="pl-ref-btn pl-ref-btn--op"
                        onClick={() => {
                          const mapped = op === "−" ? "-" : op === "×" ? "*" : op === "÷" ? "/" : op;
                          setFormula((prev) => {
                            const next = prev + " " + mapped + " ";
                            cursorPos.current = next.length;
                            return next;
                          });
                        }}
                      >
                        {op}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <div className="pl-panel-footer">
          <button className="pl-btn-ghost" onClick={onClose}>Hủy</button>
          <button className="pl-btn-primary" onClick={handleSave}>Lưu thay đổi</button>
        </div>
      </div>
    </div>
  );
}

type ExpenseFlatItem = { node: ExpenseItemInfo; depth: number };

function flattenExpenseTree(items: ExpenseItemInfo[]): ExpenseFlatItem[] {
  if (items.length === 0) return [];
  const byParent = new Map<string | null, ExpenseItemInfo[]>();
  for (const it of items) {
    const key = it.parent_id ?? null;
    const list = byParent.get(key) ?? [];
    list.push(it);
    byParent.set(key, list);
  }
  const seen = new Set<string>();
  const out: ExpenseFlatItem[] = [];
  const walk = (parentId: string | null, depth: number) => {
    const children = byParent.get(parentId) ?? [];
    for (const node of children) {
      if (seen.has(node.id)) continue;
      seen.add(node.id);
      out.push({ node, depth });
      walk(node.id, depth + 1);
    }
  };
  walk(null, 0);
  // orphans (parent_id refers to missing node) — surface at root depth so they're not lost
  for (const it of items) {
    if (!seen.has(it.id)) {
      seen.add(it.id);
      out.push({ node: it, depth: 0 });
    }
  }
  return out;
}
