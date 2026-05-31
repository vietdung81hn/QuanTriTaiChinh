import { useEffect, useMemo, useRef, useState } from "react";

import {
  addDebtPlanPayment,
  createDebtPlan,
  deleteDebtPlanAttachment,
  deleteDebtPlanPayment,
  downloadDebtPlanAttachmentUrl,
  fetchAccountObjects,
  fetchExpenseItems,
  updateDebtPlan,
  uploadDebtPlanAttachment,
} from "../api";
import type {
  AccountObjectLookup,
  DebtPlan,
  DebtPlanCreateInput,
  DebtPlanPayment,
  ExpenseItemLookup,
} from "../../../types/debt";
import { formatVND } from "../../cashflow/utils";

type Props = {
  open: boolean;
  initial?: DebtPlan | null;
  tenantId?: string;
  onClose: () => void;
  onSaved: (saved: DebtPlan) => void;
};

const DEFAULT_FORM: DebtPlanCreateInput = {
  plan_type: "payable",
  account_object_id: "",
  description: "",
  ref_code: "",
  currency: "VND",
  amount_original: "0",
  exchange_rate: "1",
  issue_date: new Date().toISOString().slice(0, 10),
  due_date: new Date().toISOString().slice(0, 10),
  reminder_days_before: 3,
  note: "",
};

function diffDays(from: string, to: string): number {
  const a = new Date(from).getTime();
  const b = new Date(to).getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

function predictedStatusBadge(due_date: string, paid_amount: string, amount_vnd: string): { label: string; cls: string } {
  const paid = Number(paid_amount || "0");
  const total = Number(amount_vnd || "0");
  if (paid >= total && total > 0) return { label: "Đã thanh toán", cls: "badge-success" };
  const today = new Date().toISOString().slice(0, 10);
  const days = diffDays(today, due_date);
  if (days < 0) {
    if (paid > 0) return { label: "Thanh toán 1 phần (quá hạn)", cls: "badge-danger" };
    return { label: `Quá hạn ${Math.abs(days)} ngày`, cls: "badge-danger" };
  }
  if (paid > 0) return { label: "Thanh toán 1 phần", cls: "badge-warning" };
  return { label: `Còn ${days} ngày`, cls: "badge-warning" };
}

export function DebtPlanFormDialog({ open, initial, tenantId, onClose, onSaved }: Props) {
  const overlayDownRef = useRef(false);
  const [form, setForm] = useState<DebtPlanCreateInput>(DEFAULT_FORM);
  const [accountObjects, setAccountObjects] = useState<AccountObjectLookup[]>([]);
  const [employees, setEmployees] = useState<AccountObjectLookup[]>([]);
  const [expenseItems, setExpenseItems] = useState<ExpenseItemLookup[]>([]);
  const [payments, setPayments] = useState<DebtPlanPayment[]>([]);
  const [attachments, setAttachments] = useState<DebtPlan["attachments"]>([]);
  const [paidAmount, setPaidAmount] = useState("0");
  const [savingState, setSavingState] = useState<"idle" | "saving">("idle");
  const [error, setError] = useState<string | null>(null);
  const [amountDisplay, setAmountDisplay] = useState('');
  const [rateDisplay, setRateDisplay] = useState('');
  const [showAddPayment, setShowAddPayment] = useState(false);
  const [newPayment, setNewPayment] = useState({
    payment_date: new Date().toISOString().slice(0, 10),
    amount: "0",
    method: "",
    account: "",
    note: "",
  });

  // Load lookups
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    Promise.all([
      fetchAccountObjects("all", undefined, tenantId).catch(() => [] as AccountObjectLookup[]),
      fetchAccountObjects("employee", undefined, tenantId).catch(() => [] as AccountObjectLookup[]),
      fetchExpenseItems(undefined, tenantId).catch(() => [] as ExpenseItemLookup[]),
    ]).then(([ao, emp, ei]) => {
      if (cancelled) return;
      setAccountObjects(ao);
      setEmployees(emp);
      setExpenseItems(ei);
    });
    return () => { cancelled = true; };
  }, [open, tenantId]);

  // Initialise form when opened
  useEffect(() => {
    if (!open) return;
    setError(null);
    setShowAddPayment(false);
    if (initial) {
      setForm({
        plan_type: initial.plan_type,
        account_object_id: initial.account_object_id,
        account_object_code: initial.account_object_code,
        account_object_name: initial.account_object_name,
        expense_item_id: initial.expense_item_id,
        expense_item_code: initial.expense_item_code,
        expense_item_name: initial.expense_item_name,
        description: initial.description,
        ref_code: initial.ref_code,
        currency: initial.currency,
        amount_original: initial.amount_original,
        exchange_rate: initial.exchange_rate,
        issue_date: initial.issue_date,
        due_date: initial.due_date,
        actual_payment_date: initial.actual_payment_date,
        reminder_days_before: initial.reminder_days_before,
        note: initial.note,
        assignee_account_object_id: initial.assignee_account_object_id,
        assignee_account_object_name: initial.assignee_account_object_name,
      });
      setAmountDisplay(Number(initial.amount_original).toLocaleString('vi-VN'));
      setRateDisplay(Number(initial.exchange_rate).toLocaleString('vi-VN'));
      setPayments(initial.payments);
      setAttachments(initial.attachments);
      setPaidAmount(initial.paid_amount);
    } else {
      setForm(DEFAULT_FORM);
      setAmountDisplay(Number(DEFAULT_FORM.amount_original).toLocaleString('vi-VN'));
      setRateDisplay(Number(DEFAULT_FORM.exchange_rate).toLocaleString('vi-VN'));
      setPayments([]);
      setAttachments([]);
      setPaidAmount("0");
    }
  }, [open, initial]);

  const amountVnd = useMemo(() => {
    const a = Number(form.amount_original || "0");
    const r = Number(form.exchange_rate || "0");
    return (a * r).toFixed(2);
  }, [form.amount_original, form.exchange_rate]);

  const remaining = useMemo(() => {
    return (Number(amountVnd) - Number(paidAmount || "0")).toFixed(2);
  }, [amountVnd, paidAmount]);

  const predictedStatus = useMemo(() => {
    return predictedStatusBadge(form.due_date, paidAmount, amountVnd);
  }, [form.due_date, paidAmount, amountVnd]);

  if (!open) return null;

  function update(patch: Partial<DebtPlanCreateInput>) {
    setForm((f) => ({ ...f, ...patch }));
  }

  function onPickAccountObject(id: string) {
    const obj = accountObjects.find((o) => o.id === id);
    update({
      account_object_id: id,
      account_object_code: obj?.code ?? null,
      account_object_name: obj?.name ?? null,
    });
  }

  function onPickExpenseItem(id: string) {
    if (!id) {
      update({ expense_item_id: null, expense_item_code: null, expense_item_name: null });
      return;
    }
    const obj = expenseItems.find((o) => o.id === id);
    update({
      expense_item_id: id,
      expense_item_code: obj?.code ?? null,
      expense_item_name: obj?.name ?? null,
    });
  }

  function onPickAssignee(id: string) {
    if (!id) {
      update({ assignee_account_object_id: null, assignee_account_object_name: null });
      return;
    }
    const obj = employees.find((o) => o.id === id);
    update({
      assignee_account_object_id: id,
      assignee_account_object_name: obj?.name ?? null,
    });
  }

  function validate(): string | null {
    if (!form.account_object_id) return "Vui lòng chọn đối tượng";
    if (!form.description.trim()) return "Vui lòng nhập nội dung";
    if (Number(form.amount_original) <= 0) return "Số tiền phải lớn hơn 0";
    if (new Date(form.due_date) < new Date(form.issue_date))
      return "Ngày đến hạn không thể trước ngày phát sinh";
    return null;
  }

  async function save(addAnother = false) {
    const err = validate();
    if (err) { setError(err); return; }
    setError(null);
    setSavingState("saving");
    try {
      const saved = initial
        ? await updateDebtPlan(initial.id, form, tenantId)
        : await createDebtPlan(form, tenantId);
      onSaved(saved);
      if (addAnother && !initial) {
        setForm({ ...DEFAULT_FORM, plan_type: form.plan_type });
        setPayments([]);
        setAttachments([]);
        setPaidAmount("0");
      } else {
        onClose();
      }
    } catch (e: unknown) {
      const m = e instanceof Error ? e.message : "Lỗi khi lưu";
      setError(m);
    } finally {
      setSavingState("idle");
    }
  }

  async function addPayment() {
    if (!initial) {
      setError("Vui lòng lưu kế hoạch trước khi thêm thanh toán");
      return;
    }
    if (Number(newPayment.amount) <= 0) {
      setError("Số tiền thanh toán phải > 0");
      return;
    }
    try {
      const created = await addDebtPlanPayment(initial.id, {
        payment_date: newPayment.payment_date,
        amount: newPayment.amount,
        method: newPayment.method || null,
        account: newPayment.account || null,
        note: newPayment.note || null,
      }, tenantId);
      setPayments((ps) => [created, ...ps]);
      setPaidAmount((prev) => (Number(prev || "0") + Number(created.amount)).toFixed(2));
      setShowAddPayment(false);
      setNewPayment({
        payment_date: new Date().toISOString().slice(0, 10),
        amount: "0", method: "", account: "", note: "",
      });
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Lỗi khi thêm thanh toán");
    }
  }

  async function removePayment(pid: string) {
    try {
      await deleteDebtPlanPayment(pid, tenantId);
      const removed = payments.find((p) => p.id === pid);
      setPayments((ps) => ps.filter((p) => p.id !== pid));
      if (removed) {
        setPaidAmount((prev) => Math.max(0, Number(prev) - Number(removed.amount)).toFixed(2));
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Lỗi khi xoá thanh toán");
    }
  }

  async function uploadAttachment(file: File) {
    if (!initial) {
      setError("Vui lòng lưu kế hoạch trước khi đính kèm");
      return;
    }
    try {
      const att = await uploadDebtPlanAttachment(initial.id, file, tenantId);
      setAttachments((as) => [att, ...as]);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Tải file thất bại");
    }
  }

  async function removeAttachment(aid: string) {
    try {
      await deleteDebtPlanAttachment(aid, tenantId);
      setAttachments((as) => as.filter((a) => a.id !== aid));
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Lỗi khi xoá file");
    }
  }

  return (
    <div
      className="modal-overlay"
      onMouseDown={(e) => { overlayDownRef.current = e.target === e.currentTarget; }}
      onMouseUp={(e) => {
        if (overlayDownRef.current && e.target === e.currentTarget) onClose();
        overlayDownRef.current = false;
      }}
    >
      <div
        className="modal-content debt-plan-dialog"
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2>{initial ? "Chỉnh sửa kế hoạch công nợ" : "Thêm kế hoạch công nợ"}</h2>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>

        {error && <div className="state-error">{error}</div>}

        <div className="debt-plan-dialog-grid">
          {/* ── 1. THÔNG TIN CHUNG ───────────────────────────────── */}
          <section className="debt-plan-section">
            <h3>1. THÔNG TIN CHUNG</h3>
            <label>Loại kế hoạch *</label>
            <div className="radio-row">
              <label>
                <input
                  type="radio"
                  name="plan_type"
                  checked={form.plan_type === "receivable"}
                  onChange={() => update({ plan_type: "receivable" })}
                /> Phải thu
              </label>
              <label>
                <input
                  type="radio"
                  name="plan_type"
                  checked={form.plan_type === "payable"}
                  onChange={() => update({ plan_type: "payable" })}
                /> Phải trả
              </label>
            </div>

            <label>Đối tượng *</label>
            <select value={form.account_object_id} onChange={(e) => onPickAccountObject(e.target.value)}>
              <option value="">Chọn đối tượng</option>
              {accountObjects.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.code ? `${o.code} - ${o.name ?? ""}` : (o.name ?? o.id)}
                </option>
              ))}
            </select>

            <label>Hạng mục *</label>
            <select value={form.expense_item_id ?? ""} onChange={(e) => onPickExpenseItem(e.target.value)}>
              <option value="">Chọn hạng mục</option>
              {expenseItems.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.code ? `${o.code} - ${o.name ?? ""}` : (o.name ?? o.id)}
                </option>
              ))}
            </select>

            <label>Nội dung *</label>
            <input
              type="text"
              value={form.description}
              onChange={(e) => update({ description: e.target.value })}
              placeholder="VD: Thanh toán Google Ads tháng 6/2024"
            />

            <label>Mã tham chiếu</label>
            <input
              type="text"
              value={form.ref_code ?? ""}
              onChange={(e) => update({ ref_code: e.target.value || null })}
              placeholder="VD: 4973631554"
            />
          </section>

          {/* ── 2. THÔNG TIN SỐ TIỀN ─────────────────────────────── */}
          <section className="debt-plan-section">
            <h3>2. THÔNG TIN SỐ TIỀN</h3>
            <label>Tiền tệ *</label>
            <select
              value={form.currency}
              onChange={(e) => {
                const cur = e.target.value;
                if (cur === "VND") {
                  update({ currency: cur, exchange_rate: "1" });
                  setRateDisplay("1");
                } else {
                  update({ currency: cur });
                }
              }}
            >
              <option value="VND">VND</option>
              <option value="USD">USD</option>
              <option value="EUR">EUR</option>
              <option value="JPY">JPY</option>
            </select>

            <label>Số tiền nguyên tệ *</label>
            <input
              type="text"
              inputMode="decimal"
              value={amountDisplay}
              onChange={(e) => setAmountDisplay(e.target.value)}
              onBlur={() => {
                const raw = amountDisplay.replace(/\./g, "").replace(",", ".");
                const num = parseFloat(raw) || 0;
                update({ amount_original: String(num) });
                setAmountDisplay(num.toLocaleString("vi-VN"));
              }}
            />

            <label>Tỷ giá</label>
            <input
              type="text"
              inputMode="decimal"
              value={rateDisplay}
              onChange={(e) => setRateDisplay(e.target.value)}
              onBlur={() => {
                const raw = rateDisplay.replace(/\./g, "").replace(",", ".");
                const num = parseFloat(raw) || 1;
                update({ exchange_rate: String(num) });
                setRateDisplay(num.toLocaleString("vi-VN"));
              }}
              disabled={form.currency === "VND"}
            />

            <label>Giá trị quy đổi (VND)</label>
            <input type="text" value={formatVND(amountVnd)} readOnly className="input-readonly" />
            {form.currency !== "VND" && (
              <p className="form-hint">* Nếu chọn ngoại tệ, vui lòng nhập tỷ giá</p>
            )}
          </section>

          {/* ── 3. THỜI HẠN THANH TOÁN ───────────────────────────── */}
          <section className="debt-plan-section">
            <h3>3. THỜI HẠN THANH TOÁN</h3>
            <label>Ngày phát sinh *</label>
            <input
              type="date"
              value={form.issue_date}
              onChange={(e) => update({ issue_date: e.target.value })}
            />

            <label>Ngày đến hạn *</label>
            <input
              type="date"
              value={form.due_date}
              onChange={(e) => update({ due_date: e.target.value })}
            />

            <label>Ngày thanh toán thực tế</label>
            <input
              type="date"
              value={form.actual_payment_date ?? ""}
              onChange={(e) => update({ actual_payment_date: e.target.value || null })}
            />

            <label>Nhắc trước hạn</label>
            <select
              value={form.reminder_days_before}
              onChange={(e) => update({ reminder_days_before: Number(e.target.value) })}
            >
              <option value={1}>1 ngày</option>
              <option value={3}>3 ngày</option>
              <option value={7}>7 ngày</option>
              <option value={14}>14 ngày</option>
            </select>

            <div className={`badge-banner flow-badge ${predictedStatus.cls}`}>
              Trạng thái dự kiến: {predictedStatus.label}
            </div>
          </section>

          {/* ── 4. THANH TOÁN ────────────────────────────────────── */}
          <section className="debt-plan-section debt-plan-section--wide">
            <h3>4. THANH TOÁN</h3>
            <label>Số tiền đã thanh toán (VND)</label>
            <input type="text" value={formatVND(paidAmount)} readOnly className="input-readonly" />

            <label>Số tiền còn lại (VND)</label>
            <input type="text" value={formatVND(remaining)} readOnly className="input-readonly" />

            <div className="debt-plan-payments-list">
              {payments.length === 0 ? (
                <div className="text-muted">Chưa có thanh toán nào</div>
              ) : (
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Ngày</th>
                      <th>Số tiền</th>
                      <th>Hình thức</th>
                      <th>TK</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map((p) => (
                      <tr key={p.id}>
                        <td>{p.payment_date}</td>
                        <td>{formatVND(p.amount)}</td>
                        <td>{p.method ?? "—"}</td>
                        <td>{p.account ?? "—"}</td>
                        <td>
                          <button className="icon-btn" onClick={() => removePayment(p.id)} title="Xoá">🗑</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {!showAddPayment ? (
              <button
                className="btn btn-secondary"
                onClick={() => setShowAddPayment(true)}
                disabled={!initial}
                title={initial ? "" : "Lưu kế hoạch trước"}
              >
                + Thêm thanh toán
              </button>
            ) : (
              <>
              <div className="payment-input-group">
                <div className="payment-field">
                  <label>Ngày thanh toán</label>
                  <input
                    type="date"
                    value={newPayment.payment_date}
                    onChange={(e) => setNewPayment((p) => ({ ...p, payment_date: e.target.value }))}
                  />
                </div>
                <div className="payment-field">
                  <label>Số tiền (VND)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="0"
                    value={Number(newPayment.amount).toLocaleString("vi-VN")}
                    onChange={(e) => {
                      const raw = e.target.value.replace(/\./g, "").replace(",", ".");
                      setNewPayment((p) => ({ ...p, amount: raw || "0" }));
                    }}
                  />
                </div>
                <div className="payment-field">
                  <label>Hình thức</label>
                  <select
                    value={newPayment.method}
                    onChange={(e) => setNewPayment((p) => ({ ...p, method: e.target.value }))}
                  >
                    <option value="">-</option>
                    <option value="TM">Tiền mặt</option>
                    <option value="CK">Chuyển khoản</option>
                    <option value="Ví">Ví điện tử</option>
                    <option value="SEC">Séc</option>
                  </select>
                </div>
                <div className="payment-field">
                  <label>Tài khoản</label>
                  <input
                    type="text"
                    placeholder="VD: 112"
                    value={newPayment.account}
                    onChange={(e) => setNewPayment((p) => ({ ...p, account: e.target.value }))}
                  />
                </div>
              </div>
              <div className="payment-action-row">
                <button className="btn btn-secondary" onClick={() => setShowAddPayment(false)}>Huỷ</button>
                <button className="btn btn-primary" onClick={addPayment}>Lưu</button>
              </div>
              </>
            )}
          </section>

          {/* ── 5. GHI CHÚ & CHỨNG TỪ ────────────────────────────── */}
          <section className="debt-plan-section debt-plan-section--wide">
            <h3>5. GHI CHÚ VÀ CHỨNG TỪ</h3>
            <label>Ghi chú</label>
            <input
              type="text"
              value={form.note ?? ""}
              onChange={(e) => update({ note: e.target.value || null })}
              placeholder="VD: Payment Ref #PR20365011"
            />

            <label>Đính kèm chứng từ</label>
            <div className="file-dropzone">
              <input
                type="file"
                id="debt-plan-attach"
                style={{ display: "none" }}
                accept=".jpg,.jpeg,.png,.pdf,.doc,.docx,.xls,.xlsx"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) uploadAttachment(f);
                  e.currentTarget.value = "";
                }}
                disabled={!initial}
              />
              <label htmlFor="debt-plan-attach" className="file-dropzone-inner">
                <span>📎</span>
                <span>{initial ? "Chọn file để tải lên" : "Lưu kế hoạch trước khi đính kèm"}</span>
                <small>Hỗ trợ: .jpg, .png, .pdf, .docx, .xls, .xlsx (tối đa 10MB)</small>
              </label>
            </div>

            {attachments.length > 0 && (
              <ul className="attachment-list">
                {attachments.map((a) => (
                  <li key={a.id}>
                    <a href={downloadDebtPlanAttachmentUrl(a.id, tenantId)} target="_blank" rel="noopener noreferrer">
                      📄 {a.filename}
                    </a>
                    <button className="icon-btn" onClick={() => removeAttachment(a.id)}>🗑</button>
                  </li>
                ))}
              </ul>
            )}

            <label>Người phụ trách</label>
            <select
              value={form.assignee_account_object_id ?? ""}
              onChange={(e) => onPickAssignee(e.target.value)}
            >
              <option value="">— Chọn —</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.code ? `${e.code} - ${e.name ?? ""}` : (e.name ?? e.id)}
                </option>
              ))}
            </select>
          </section>
        </div>

        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose} disabled={savingState === "saving"}>
            Huỷ
          </button>
          {!initial && (
            <button className="btn btn-secondary" onClick={() => save(true)} disabled={savingState === "saving"}>
              Lưu và thêm mới
            </button>
          )}
          <button className="btn btn-primary" onClick={() => save(false)} disabled={savingState === "saving"}>
            {savingState === "saving" ? "Đang lưu..." : "Lưu kế hoạch"}
          </button>
        </div>
      </div>
    </div>
  );
}
