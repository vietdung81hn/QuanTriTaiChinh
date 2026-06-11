import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import {
  deleteDebtPlan,
  duplicateDebtPlans,
  fetchDebtPlanSummary,
  fetchDebtPlans,
} from "./api";
import { DebtPlanFilterBar } from "./DebtPlanFilterBar";
import { DebtPlanSummaryCards } from "./DebtPlanSummaryCards";
import { DebtPlanFormDialog } from "./components/DebtPlanFormDialog";
import { DebtPlanImportDialog } from "./components/DebtPlanImportDialog";
import type { DebtPlan, DebtPlanFilter, DebtPlanStatus } from "../../types/debt";
import { useCan } from "../../lib/CurrentUserContext";
import { formatVND } from "../cashflow/utils";

type Props = { tenantId?: string };

const DEFAULT_FILTER: DebtPlanFilter = {
  plan_type: "all",
  status: "all",
  page: 1,
  page_size: 10,
};

const STATUS_LABEL: Record<DebtPlanStatus, { label: string; cls: string }> = {
  unpaid: { label: "Chưa thanh toán", cls: "badge-warning" },
  partial: { label: "Thanh toán 1 phần", cls: "badge-warning" },
  paid: { label: "Đã thanh toán", cls: "badge-success" },
  overdue: { label: "Quá hạn", cls: "badge-danger" },
};

function formatDate(s?: string | null): string {
  if (!s) return "—";
  const d = new Date(s);
  const dd = String(d.getDate()).padStart(2, "0");
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}/${mo}/${d.getFullYear()}`;
}

export function DebtPlanTab({ tenantId }: Props) {
  const qc = useQueryClient();
  const canEdit = useCan("debt.plans.write");
  const [filter, setFilter] = useState<DebtPlanFilter>(DEFAULT_FILTER);
  const [appliedFilter, setAppliedFilter] = useState<DebtPlanFilter>(DEFAULT_FILTER);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<DebtPlan | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  const summaryQuery = useQuery({
    queryKey: ["debt-plan-summary", tenantId, appliedFilter],
    queryFn: () => fetchDebtPlanSummary(tenantId),
  });

  const listQuery = useQuery({
    queryKey: ["debt-plans", tenantId, appliedFilter],
    queryFn: () => fetchDebtPlans(appliedFilter, tenantId),
  });

  const items = listQuery.data?.items ?? [];
  const total = listQuery.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / appliedFilter.page_size));

  const allSelected = useMemo(
    () => items.length > 0 && items.every((i) => selectedIds.has(i.id)),
    [items, selectedIds],
  );

  function changeFilter(patch: Partial<DebtPlanFilter>) {
    setFilter((f) => ({ ...f, page: 1, ...patch }));
  }

  function applySearch() {
    setAppliedFilter({ ...filter });
    setSelectedIds(new Set());
  }

  function resetFilter() {
    setFilter(DEFAULT_FILTER);
    setAppliedFilter(DEFAULT_FILTER);
    setSelectedIds(new Set());
  }

  function changePage(page: number) {
    const next = { ...appliedFilter, page };
    setFilter(next);
    setAppliedFilter(next);
  }

  function toggleSelect(id: string) {
    setSelectedIds((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  function toggleSelectAll() {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(items.map((i) => i.id)));
    }
  }

  async function duplicateSelected() {
    if (selectedIds.size === 0) return;
    try {
      await duplicateDebtPlans(Array.from(selectedIds), tenantId);
      setSelectedIds(new Set());
      qc.invalidateQueries({ queryKey: ["debt-plans"] });
      qc.invalidateQueries({ queryKey: ["debt-plan-summary"] });
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Lỗi khi nhân bản");
    }
  }

  async function deletePlan(id: string) {
    if (!window.confirm("Xoá kế hoạch này?")) return;
    try {
      await deleteDebtPlan(id, tenantId);
      qc.invalidateQueries({ queryKey: ["debt-plans"] });
      qc.invalidateQueries({ queryKey: ["debt-plan-summary"] });
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : "Lỗi khi xoá");
    }
  }

  function openCreate() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(plan: DebtPlan) {
    setEditing(plan);
    setFormOpen(true);
  }

  function onSaved() {
    qc.invalidateQueries({ queryKey: ["debt-plans"] });
    qc.invalidateQueries({ queryKey: ["debt-plan-summary"] });
  }

  return (
    <div className="tab-content">
      <div className="debt-plan-header">
        <div>
          <h2 className="debt-plan-title">
            Kế hoạch công nợ phải thu / phải trả{" "}
            <span className="debt-plan-title-info" title="Quản lý kế hoạch thu/chi công nợ">ⓘ</span>
          </h2>
        </div>
        {canEdit && (
          <div className="debt-plan-actions">
            <button className="btn btn-outline" onClick={() => setImportOpen(true)}>📥 Import Excel</button>
            <button className="btn btn-outline" onClick={duplicateSelected} disabled={selectedIds.size === 0}>
              ↻ Tạo lập lại
            </button>
            <button className="btn btn-primary" onClick={openCreate}>+ Thêm kế hoạch</button>
          </div>
        )}
      </div>

      <DebtPlanFilterBar
        filter={filter}
        onChange={changeFilter}
        onReset={resetFilter}
        onSearch={applySearch}
        tenantId={tenantId}
      />

      <DebtPlanSummaryCards data={summaryQuery.data} loading={summaryQuery.isLoading} />

      <div className="data-table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th style={{ width: 36 }}>
                {canEdit && <input type="checkbox" checked={allSelected} onChange={toggleSelectAll} />}
              </th>
              <th>STT</th>
              <th>Loại</th>
              <th>Đối tượng</th>
              <th>Hạng mục</th>
              <th>Nội dung</th>
              <th>Số tiền (VND)</th>
              <th>Nguyên tệ</th>
              <th>Tiền tệ</th>
              <th>Ngày phát sinh</th>
              <th>Ngày đến hạn</th>
              <th>Đã thanh toán</th>
              <th>Còn lại (VND)</th>
              <th>Trạng thái</th>
              <th style={{ width: 80 }}>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {listQuery.isLoading ? (
              <tr><td colSpan={15} className="table-empty">Đang tải...</td></tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={15} className="table-empty">
                  <div className="table-empty-icon">📋</div>
                  Chưa có kế hoạch nào — bấm "+ Thêm kế hoạch" để bắt đầu
                </td>
              </tr>
            ) : (
              items.map((p, idx) => {
                const s = STATUS_LABEL[p.payment_status];
                const seq = (appliedFilter.page - 1) * appliedFilter.page_size + idx + 1;
                return (
                  <tr key={p.id}>
                    <td>
                      {canEdit && (
                        <input
                          type="checkbox"
                          checked={selectedIds.has(p.id)}
                          onChange={() => toggleSelect(p.id)}
                        />
                      )}
                    </td>
                    <td>{seq}</td>
                    <td>
                      <span className={`flow-badge flow-badge--${p.plan_type === "receivable" ? "thu" : "chi"}`}>
                        {p.plan_type === "receivable" ? "Phải thu" : "Phải trả"}
                      </span>
                    </td>
                    <td>{p.account_object_name ?? p.account_object_code ?? "—"}</td>
                    <td>{p.expense_item_name ?? "—"}</td>
                    <td className="cell-desc">{p.description}</td>
                    <td>{formatVND(p.amount_vnd)}</td>
                    <td className="nowrap">{Number(p.amount_original ?? 0).toLocaleString("vi-VN")}</td>
                    <td>{p.currency}</td>
                    <td className="nowrap">{formatDate(p.issue_date)}</td>
                    <td className="nowrap">{formatDate(p.due_date)}</td>
                    <td>{formatVND(p.paid_amount)}</td>
                    <td>{formatVND(p.remaining)}</td>
                    <td>
                      <span className={`flow-badge ${s.cls}`}>{s.label}</span>
                    </td>
                    <td className="action-cell">
                      {canEdit ? (
                        <>
                          <button className="icon-btn" onClick={() => openEdit(p)} title="Chỉnh sửa">✎</button>
                          <button className="icon-btn icon-btn--danger" onClick={() => deletePlan(p.id)} title="Xoá">🗑</button>
                        </>
                      ) : "—"}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>

        <div className="pagination">
          <span>Hiển thị {items.length > 0 ? (appliedFilter.page - 1) * appliedFilter.page_size + 1 : 0}-{(appliedFilter.page - 1) * appliedFilter.page_size + items.length} trong tổng số {total.toLocaleString("vi-VN")} bản ghi</span>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <select
              value={appliedFilter.page_size}
              onChange={(e) => {
                const ps = Number(e.target.value);
                const next = { ...appliedFilter, page: 1, page_size: ps };
                setFilter(next);
                setAppliedFilter(next);
              }}
            >
              {[10, 20, 50, 100].map((n) => <option key={n} value={n}>{n} / trang</option>)}
            </select>
            <button disabled={appliedFilter.page <= 1} onClick={() => changePage(appliedFilter.page - 1)}>‹</button>
            <span>Trang {appliedFilter.page} / {totalPages}</span>
            <button disabled={appliedFilter.page >= totalPages} onClick={() => changePage(appliedFilter.page + 1)}>›</button>
          </div>
        </div>
      </div>

      <DebtPlanFormDialog
        open={formOpen}
        initial={editing}
        tenantId={tenantId}
        onClose={() => { setFormOpen(false); qc.invalidateQueries({ queryKey: ["debt-plans"] }); qc.invalidateQueries({ queryKey: ["debt-plan-summary"] }); }}
        onSaved={onSaved}
      />
      <DebtPlanImportDialog
        open={importOpen}
        tenantId={tenantId}
        onClose={() => setImportOpen(false)}
        onImported={onSaved}
      />
    </div>
  );
}
