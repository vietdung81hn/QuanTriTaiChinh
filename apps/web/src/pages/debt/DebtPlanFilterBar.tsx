import { useEffect, useState } from "react";

import { fetchAccountObjects, fetchExpenseItems } from "./api";
import type {
  AccountObjectLookup,
  DebtPlanFilter,
  ExpenseItemLookup,
} from "../../types/debt";

type Props = {
  filter: DebtPlanFilter;
  onChange: (updates: Partial<DebtPlanFilter>) => void;
  onReset: () => void;
  onSearch: () => void;
  tenantId?: string;
};

export function DebtPlanFilterBar({ filter, onChange, onReset, onSearch, tenantId }: Props) {
  const [accountObjects, setAccountObjects] = useState<AccountObjectLookup[]>([]);
  const [expenseItems, setExpenseItems] = useState<ExpenseItemLookup[]>([]);
  const [loadingLookups, setLoadingLookups] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoadingLookups(true);
    Promise.all([
      fetchAccountObjects("all", undefined, tenantId).catch(() => [] as AccountObjectLookup[]),
      fetchExpenseItems(undefined, tenantId).catch(() => [] as ExpenseItemLookup[]),
    ]).then(([ao, ei]) => {
      if (cancelled) return;
      setAccountObjects(ao);
      setExpenseItems(ei);
      setLoadingLookups(false);
    });
    return () => { cancelled = true; };
  }, [tenantId]);

  return (
    <div className="debt-plan-filter">
      <div className="debt-plan-filter-row">
        <div className="debt-plan-filter-field">
          <label>Loại kế hoạch</label>
          <select
            value={filter.plan_type}
            onChange={(e) => onChange({ plan_type: e.target.value as DebtPlanFilter["plan_type"] })}
          >
            <option value="all">Tất cả</option>
            <option value="receivable">Phải thu</option>
            <option value="payable">Phải trả</option>
          </select>
        </div>

        <div className="debt-plan-filter-field">
          <label>Đối tượng</label>
          <select
            value={filter.account_object_id ?? ""}
            onChange={(e) => onChange({ account_object_id: e.target.value || undefined })}
            disabled={loadingLookups}
          >
            <option value="">Chọn đối tượng</option>
            {accountObjects.map((o) => (
              <option key={o.id} value={o.id}>
                {o.code ? `${o.code} - ${o.name ?? ""}` : (o.name ?? o.id)}
              </option>
            ))}
          </select>
        </div>

        <div className="debt-plan-filter-field">
          <label>Hạng mục</label>
          <select
            value={filter.expense_item_id ?? ""}
            onChange={(e) => onChange({ expense_item_id: e.target.value || undefined })}
            disabled={loadingLookups}
          >
            <option value="">Chọn hạng mục</option>
            {expenseItems.map((o) => (
              <option key={o.id} value={o.id}>
                {o.code ? `${o.code} - ${o.name ?? ""}` : (o.name ?? o.id)}
              </option>
            ))}
          </select>
        </div>

        <div className="debt-plan-filter-field">
          <label>Ngày phát sinh</label>
          <div className="debt-plan-filter-range">
            <input
              type="date"
              value={filter.issue_date_from ?? ""}
              onChange={(e) => onChange({ issue_date_from: e.target.value || undefined })}
              placeholder="Từ ngày"
            />
            <span>~</span>
            <input
              type="date"
              value={filter.issue_date_to ?? ""}
              onChange={(e) => onChange({ issue_date_to: e.target.value || undefined })}
              placeholder="Đến ngày"
            />
          </div>
        </div>

        <div className="debt-plan-filter-field">
          <label>Ngày đến hạn</label>
          <div className="debt-plan-filter-range">
            <input
              type="date"
              value={filter.due_date_from ?? ""}
              onChange={(e) => onChange({ due_date_from: e.target.value || undefined })}
            />
            <span>~</span>
            <input
              type="date"
              value={filter.due_date_to ?? ""}
              onChange={(e) => onChange({ due_date_to: e.target.value || undefined })}
            />
          </div>
        </div>
      </div>

      <div className="debt-plan-filter-row">
        <div className="debt-plan-filter-field">
          <label>Trạng thái</label>
          <select
            value={filter.status}
            onChange={(e) => onChange({ status: e.target.value as DebtPlanFilter["status"] })}
          >
            <option value="all">Tất cả</option>
            <option value="unpaid">Chưa thanh toán</option>
            <option value="partial">Thanh toán 1 phần</option>
            <option value="paid">Đã thanh toán</option>
            <option value="overdue">Quá hạn</option>
          </select>
        </div>

        <div className="debt-plan-filter-field debt-plan-filter-field--grow">
          <label>Tìm kiếm</label>
          <input
            type="search"
            placeholder="Tìm theo nội dung, mã tham chiếu, ghi chú..."
            value={filter.q ?? ""}
            onChange={(e) => onChange({ q: e.target.value || undefined })}
            onKeyDown={(e) => { if (e.key === "Enter") onSearch(); }}
          />
        </div>

        <div className="debt-plan-filter-actions">
          <button className="btn btn-secondary" onClick={onReset}>↻ Đặt lại bộ lọc</button>
          <button className="btn btn-primary" onClick={onSearch}>🔍 Tìm kiếm</button>
        </div>
      </div>
    </div>
  );
}
