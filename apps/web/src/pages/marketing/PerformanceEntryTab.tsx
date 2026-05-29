import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronsDown,
  ChevronsUp,
  Database,
  RefreshCw,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { useTenant } from "../../lib/TenantContext";
import type {
  AppPortfolio,
  BaselinePlanRow,
  InventoryCategory,
  InventoryItemOption,
  MarketingScenario,
  PerformanceRecord,
  PerformanceUpsertPayload,
} from "../../types/marketing";
import {
  bulkUpsertPerformance,
  deletePerformanceRecord,
  fetchAccountingData,
  fetchAppPerformance,
  fetchApps,
  fetchBaselinePlan,
  fetchInventoryCategories,
  fetchInventoryItems,
  fetchScenarios,
} from "./api";
import { BaselineSelector } from "./components/BaselineSelector";
import { BaselineSnapshotDialog } from "./components/BaselineSnapshotDialog";
import { CheckpointEditor } from "./components/CheckpointEditor";
import { KpiStatusBadge } from "./components/KpiStatusBadge";
import { ApiError } from "../../lib/api";
import { fmtMoney, type CurrencyMode } from "./components/currency";

function NumInput({ value, onChange, cls, placeholder, disabled }: {
  value: string; onChange: (v: string) => void; cls: string; placeholder?: string; disabled?: boolean;
}) {
  const [focused, setFocused] = useState(false);
  const num = Number(value);
  const display = focused || !num ? (value === "0" ? "" : value) : num.toLocaleString("vi-VN");
  return (
    <input
      type="text"
      inputMode="numeric"
      className={cls}
      value={display}
      placeholder={placeholder ?? "0"}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, "") || "0")}
      onFocus={(e) => { setFocused(true); e.target.select(); }}
      onBlur={() => setFocused(false)}
    />
  );
}

/** Input số tiền + dòng nhỏ phía dưới hiển thị baseline + tô vàng nếu khác. */
function PlanInputWithBaseline({
  value, onChange, cls, disabled, baseline, onResetToBaseline,
}: {
  value: string;
  onChange: (v: string) => void;
  cls: string;
  disabled?: boolean;
  baseline: number | null;  // null = chưa chọn baseline → ẩn hint
  onResetToBaseline?: () => void;
}) {
  const current = Number(value) || 0;
  const hasBaseline = baseline !== null;
  const changed = hasBaseline && Math.abs(current - (baseline ?? 0)) > 0.005;
  const delta = hasBaseline && baseline !== 0 ? ((current - (baseline ?? 0)) / (baseline ?? 1)) * 100 : null;

  const wrapperCls = changed
    ? "bg-amber-50 ring-1 ring-amber-300 rounded"
    : "";

  return (
    <div className={`px-0.5 py-0.5 ${wrapperCls}`}>
      <NumInput value={value} onChange={onChange} cls={cls} disabled={disabled} />
      {hasBaseline && (
        <div
          onClick={changed && onResetToBaseline ? onResetToBaseline : undefined}
          title={changed ? "Click để khôi phục giá trị baseline" : "Baseline (chưa đổi)"}
          className={`text-[9px] leading-tight mt-0.5 px-1 truncate ${
            changed
              ? "text-amber-700 font-semibold cursor-pointer hover:underline"
              : "text-slate-400"
          }`}
        >
          BL: {fmtMoney(baseline ?? 0)}
          {changed && delta !== null && (
            <span className={`ml-1 ${delta > 0 ? "text-emerald-700" : "text-red-700"}`}>
              {delta > 0 ? "▲" : "▼"} {Math.abs(delta).toFixed(1)}%
            </span>
          )}
        </div>
      )}
    </div>
  );
}

const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 5 }, (_, i) => CURRENT_YEAR - 2 + i);

type MoneyField = "revenue_plan" | "revenue_actual" | "spend_plan" | "spend_actual" | "cost_operate";

type EditRow = {
  month: number;
  revenue_plan: string;
  revenue_actual: string;
  spend_plan: string;
  spend_actual: string;
  revenue_plan_oc: string;
  revenue_actual_oc: string;
  spend_plan_oc: string;
  spend_actual_oc: string;
  kpi_target_days: string;
  kpi_actual_days: string;
  apple_fee_pct: string;  // stored as fraction (e.g. "0.02" for 2%)
  tax_pct: string;
  cost_operate: string;
  cost_operate_oc: string;
  notes: string;
};

type KpiView = {
  kpi_pct: number | null;
  romi: number | null;
  status: "exceeded" | "on_track" | "warning" | "behind" | "no_data";
};

function ocKey(f: MoneyField): keyof EditRow {
  return `${f}_oc` as keyof EditRow;
}

function getMoney(r: EditRow, f: MoneyField, cur: CurrencyMode): string {
  return cur === "oc" ? (r[ocKey(f)] as string) : (r[f] as string);
}

function emptyRows(): EditRow[] {
  return Array.from({ length: 12 }, (_, i) => ({
    month: i + 1,
    revenue_plan: "0",
    revenue_actual: "0",
    spend_plan: "0",
    spend_actual: "0",
    revenue_plan_oc: "0",
    revenue_actual_oc: "0",
    spend_plan_oc: "0",
    spend_actual_oc: "0",
    kpi_target_days: "",
    kpi_actual_days: "",
    apple_fee_pct: "0.02",
    tax_pct: "0.07",
    cost_operate: "0",
    cost_operate_oc: "0",
    notes: "",
  }));
}

function fromRecord(r: PerformanceRecord): EditRow {
  return {
    month: r.month,
    revenue_plan: String(Number(r.revenue_plan)),
    revenue_actual: String(Number(r.revenue_actual)),
    spend_plan: String(Number(r.spend_plan)),
    spend_actual: String(Number(r.spend_actual)),
    revenue_plan_oc: r.revenue_plan_oc != null ? String(Number(r.revenue_plan_oc)) : "0",
    revenue_actual_oc: r.revenue_actual_oc != null ? String(Number(r.revenue_actual_oc)) : "0",
    spend_plan_oc: r.spend_plan_oc != null ? String(Number(r.spend_plan_oc)) : "0",
    spend_actual_oc: r.spend_actual_oc != null ? String(Number(r.spend_actual_oc)) : "0",
    kpi_target_days: r.kpi_target_days != null ? String(r.kpi_target_days) : "",
    kpi_actual_days: r.kpi_actual_days != null ? String(r.kpi_actual_days) : "",
    apple_fee_pct: r.apple_fee_pct != null ? String(Number(r.apple_fee_pct)) : "",
    tax_pct: r.tax_pct != null ? String(Number(r.tax_pct)) : "",
    cost_operate: String(Number(r.cost_operate)),
    cost_operate_oc: r.cost_operate_oc != null ? String(Number(r.cost_operate_oc)) : "0",
    notes: r.notes ?? "",
  };
}

function rowHasData(r: EditRow): boolean {
  return Number(r.revenue_plan) > 0 || Number(r.revenue_actual) > 0
    || Number(r.spend_plan) > 0 || Number(r.spend_actual) > 0
    || Number(r.revenue_plan_oc) > 0 || Number(r.revenue_actual_oc) > 0
    || Number(r.spend_plan_oc) > 0 || Number(r.spend_actual_oc) > 0
    || Number(r.cost_operate) > 0 || Number(r.cost_operate_oc) > 0
    || !!r.kpi_target_days || !!r.kpi_actual_days || !!r.notes;
}

function kpiStatusOf(kpi_pct: number | null): KpiView["status"] {
  if (kpi_pct == null) return "no_data";
  if (kpi_pct >= 110) return "exceeded";
  if (kpi_pct >= 95) return "on_track";
  if (kpi_pct >= 80) return "warning";
  return "behind";
}

function computeKpi(r: EditRow, cur: CurrencyMode): KpiView {
  const rp = Number(getMoney(r, "revenue_plan", cur));
  const ra = Number(getMoney(r, "revenue_actual", cur));
  const sa = Number(getMoney(r, "spend_actual", cur));
  const kpi_pct = rp > 0 ? (ra * 100) / rp : null;
  const romi = sa > 0 ? ra / sa : null;
  return { kpi_pct, romi, status: kpiStatusOf(kpi_pct) };
}

type PnlView = { appleFee: number; tax: number; grossProfit: number; netProfit: number };

function computePnl(r: EditRow, cur: CurrencyMode): PnlView {
  const ra = Number(getMoney(r, "revenue_actual", cur));
  const sa = Number(getMoney(r, "spend_actual", cur));
  const co = Number(getMoney(r, "cost_operate", cur));
  const feePct = r.apple_fee_pct ? Number(r.apple_fee_pct) : 0;
  const taxPct = r.tax_pct ? Number(r.tax_pct) : 0;
  const appleFee = ra * feePct;
  const tax = ra * taxPct;
  const grossProfit = ra - sa;
  const netProfit = grossProfit - appleFee - tax - co;
  return { appleFee, tax, grossProfit, netProfit };
}

const inputCls = "w-full h-8 rounded border border-gray-200 px-2 text-xs text-right focus:outline-none focus:ring-1 focus:ring-blue-400 bg-white";
const notesInputCls = "w-full h-8 rounded border border-gray-200 px-2 text-xs focus:outline-none focus:ring-1 focus:ring-blue-400 bg-white";

type RowsMap = Record<string, EditRow[]>;
type OrigMonthsMap = Record<string, Set<number>>;

export function PerformanceEntryTab({ onDataSaved, currency }: { onDataSaved?: () => void; currency: CurrencyMode }) {
  const tenantId = useTenant() || undefined;
  const [apps, setApps] = useState<AppPortfolio[]>([]);
  const [year, setYear] = useState(CURRENT_YEAR);
  const [rowsByApp, setRowsByApp] = useState<RowsMap>({});
  const [originalDbMonthsByApp, setOriginalDbMonthsByApp] = useState<OrigMonthsMap>({});
  const [collapsedApps, setCollapsedApps] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fetchingAccounting, setFetchingAccounting] = useState(false);
  const [fetchProgress, setFetchProgress] = useState<{ done: number; total: number } | null>(null);
  const [categories, setCategories] = useState<InventoryCategory[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [inventoryItems, setInventoryItems] = useState<InventoryItemOption[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [categoryErrorCode, setCategoryErrorCode] = useState<string | null>(null);
  const [loadingItems, setLoadingItems] = useState(false);
  const [selectedInventoryCode, setSelectedInventoryCode] = useState<string>("");
  const [isDirty, setIsDirty] = useState(false);

  // Baseline (so sánh trước/sau)
  const [baselineId, setBaselineId] = useState<string>("");
  const [baselineMap, setBaselineMap] = useState<Map<string, BaselinePlanRow>>(new Map());
  const [existingBaselineForYear, setExistingBaselineForYear] = useState<MarketingScenario | null>(null);
  const [showBaselineDialog, setShowBaselineDialog] = useState(false);
  const [baselineRefreshKey, setBaselineRefreshKey] = useState(0);

  const reqIdRef = useRef(0);
  const isMutating = saving || loading || fetchingAccounting;

  const mappedApps = useMemo(
    () => apps.filter((a) => !!a.inventory_item_code).sort((a, b) => a.code.localeCompare(b.code)),
    [apps],
  );

  const displayedApps = useMemo(() => {
    if (!selectedInventoryCode) return mappedApps;
    return mappedApps.filter((a) => a.inventory_item_code === selectedInventoryCode);
  }, [mappedApps, selectedInventoryCode]);

  function confirmIfDirty(message: string): boolean {
    if (!isDirty) return true;
    return window.confirm(`${message}\n\nBạn có dữ liệu chưa lưu, tiếp tục sẽ mất. Tiếp tục?`);
  }

  async function loadAll(yr: number, list?: AppPortfolio[]): Promise<void> {
    const source = (list ?? apps).filter((a) => !!a.inventory_item_code);
    const myId = ++reqIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const results = await Promise.all(
        source.map(async (a) => {
          try {
            const records = await fetchAppPerformance(a.id, tenantId);
            return { appId: a.id, records };
          } catch {
            return { appId: a.id, records: [] as PerformanceRecord[] };
          }
        }),
      );
      if (myId !== reqIdRef.current) return;
      const nextRows: RowsMap = {};
      const nextOrig: OrigMonthsMap = {};
      for (const { appId, records } of results) {
        const yearRecords = records.filter((r) => r.year === yr);
        const byMonth: Record<number, PerformanceRecord> = {};
        yearRecords.forEach((r) => { byMonth[r.month] = r; });
        nextRows[appId] = Array.from({ length: 12 }, (_, i) => {
          const m = i + 1;
          return byMonth[m] ? fromRecord(byMonth[m]) : { ...emptyRows()[i] };
        });
        nextOrig[appId] = new Set(yearRecords.map((r) => r.month));
      }
      setRowsByApp(nextRows);
      setOriginalDbMonthsByApp(nextOrig);
      setCollapsedApps(new Set(source.map((a) => a.id)));
      setIsDirty(false);
    } catch {
      if (myId === reqIdRef.current) setError("Không tải được dữ liệu");
    } finally {
      if (myId === reqIdRef.current) setLoading(false);
    }
  }

  // Mount + tenantId change
  useEffect(() => {
    (async () => {
      try {
        const list = await fetchApps(tenantId);
        setApps(list);
        await loadAll(CURRENT_YEAR, list);
      } catch {
        /* lỗi fetch apps đã được xử lý ở UI khác */
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantId]);

  // Khi đổi năm hoặc refresh: kiểm tra baseline đã có cho năm này chưa.
  useEffect(() => {
    fetchScenarios(tenantId, { is_baseline: true, year })
      .then((list) => setExistingBaselineForYear(list[0] ?? null))
      .catch(() => setExistingBaselineForYear(null));
  }, [tenantId, year, baselineRefreshKey]);

  // Khi chọn baseline → fetch plan rows và đưa vào Map theo "appId-month".
  useEffect(() => {
    if (!baselineId) {
      setBaselineMap(new Map());
      return;
    }
    fetchBaselinePlan(baselineId, { year }, tenantId)
      .then((out) => {
        const m = new Map<string, BaselinePlanRow>();
        for (const r of out.rows) {
          m.set(`${r.app_id}-${r.month}`, r);
        }
        setBaselineMap(m);
      })
      .catch(() => setBaselineMap(new Map()));
  }, [baselineId, year, tenantId]);

  function getBaseline(appId: string, month: number): BaselinePlanRow | null {
    return baselineMap.get(`${appId}-${month}`) ?? null;
  }

  // Categories
  useEffect(() => {
    setLoadingCategories(true);
    setCategoryError(null);
    setCategoryErrorCode(null);
    fetchInventoryCategories(tenantId)
      .then(setCategories)
      .catch((err: unknown) => {
        if (err instanceof ApiError) {
          setCategoryError(err.message);
          setCategoryErrorCode(err.code ?? null);
        } else {
          setCategoryError("Không lấy được danh sách nhóm từ kế toán.");
          setCategoryErrorCode(null);
        }
      })
      .finally(() => setLoadingCategories(false));
  }, [tenantId]);

  // Items for selected category
  useEffect(() => {
    if (!selectedCategory) { setInventoryItems([]); return; }
    setLoadingItems(true);
    fetchInventoryItems(selectedCategory, tenantId)
      .then(setInventoryItems)
      .finally(() => setLoadingItems(false));
  }, [selectedCategory, tenantId]);

  // Toast auto-dismiss
  useEffect(() => {
    if (savedToast) {
      const t = setTimeout(() => setSavedToast(false), 3000);
      return () => clearTimeout(t);
    }
  }, [savedToast]);

  function updateRow(appId: string, month: number, field: keyof EditRow, value: string) {
    setRowsByApp((prev) => {
      const rows = prev[appId] ?? emptyRows();
      const newRows = rows.map((r) => (r.month === month ? { ...r, [field]: value } : r));
      return { ...prev, [appId]: newRows };
    });
    setIsDirty(true);
  }

  function updateMoney(appId: string, month: number, field: MoneyField, value: string) {
    const key = currency === "oc" ? ocKey(field) : field;
    updateRow(appId, month, key, value);
  }

  function toggleCollapsed(appId: string) {
    setCollapsedApps((prev) => {
      const next = new Set(prev);
      if (next.has(appId)) next.delete(appId); else next.add(appId);
      return next;
    });
  }

  function expandAll() {
    setCollapsedApps(new Set());
  }

  function collapseAll() {
    setCollapsedApps(new Set(displayedApps.map((a) => a.id)));
  }

  function handleYearChange(newYear: number) {
    if (newYear === year) return;
    if (!confirmIfDirty(`Đổi sang năm ${newYear}?`)) return;
    setYear(newYear);
    loadAll(newYear);
  }

  function handleSelectInventoryItem(code: string) {
    setSelectedInventoryCode(code);
  }

  function clearInventoryFilter() {
    setSelectedInventoryCode("");
  }

  async function handleClearRow(appId: string, month: number) {
    const wasInDb = originalDbMonthsByApp[appId]?.has(month);
    if (wasInDb) {
      if (!window.confirm(`Xóa dữ liệu T${month}/${year} khỏi database? Không thể hoàn tác.`)) return;
      try {
        await deletePerformanceRecord(appId, year, month, tenantId);
        setOriginalDbMonthsByApp((prev) => {
          const set = new Set(prev[appId] ?? []);
          set.delete(month);
          return { ...prev, [appId]: set };
        });
      } catch {
        setError("Không xóa được dòng khỏi database");
        return;
      }
    }
    setRowsByApp((prev) => {
      const rows = prev[appId] ?? emptyRows();
      return { ...prev, [appId]: rows.map((r) => (r.month === month ? { ...emptyRows()[month - 1] } : r)) };
    });
  }

  function handleClearApp(appId: string, appCode: string) {
    const rows = rowsByApp[appId] ?? [];
    const count = rows.filter(rowHasData).length;
    if (count === 0) return;
    if (!window.confirm(`Xóa trắng 12 tháng của [${appCode}]? Bấm "Lưu tất cả" để cập nhật database.`)) return;
    setRowsByApp((prev) => ({ ...prev, [appId]: emptyRows() }));
    setIsDirty(true);
  }

  function handleClearAll() {
    const dirtyApps = displayedApps.filter((a) => (rowsByApp[a.id] ?? []).some(rowHasData));
    if (dirtyApps.length === 0) return;
    if (!window.confirm(`Xóa trắng dữ liệu của ${dirtyApps.length} app đang hiển thị? Bấm "Lưu tất cả" sau đó để xóa khỏi database.`)) return;
    setRowsByApp((prev) => {
      const next = { ...prev };
      for (const a of displayedApps) next[a.id] = emptyRows();
      return next;
    });
    setIsDirty(true);
  }

  async function handleFetchFromAccounting() {
    const targets = displayedApps.filter((a) => !!a.inventory_item_code);
    if (targets.length === 0) return;
    if (!confirmIfDirty(`Lấy dữ liệu kế toán cho ${targets.length} app? Sẽ ghi đè actuals của các tháng đã qua.`)) return;
    setFetchingAccounting(true);
    setFetchProgress({ done: 0, total: targets.length });
    setError(null);
    const nowYear = new Date().getFullYear();
    const nowMonth = new Date().getMonth() + 1;
    let okCount = 0;
    const failed: string[] = [];
    for (let i = 0; i < targets.length; i++) {
      const app = targets[i];
      try {
        const data = await fetchAccountingData(app.id, year, currency, tenantId);
        setRowsByApp((prev) => {
          const rows = prev[app.id] ?? emptyRows();
          const newRows = rows.map((r) => {
            const d = data.monthly[String(r.month)];
            if (!d) return r;
            const isFuture = year > nowYear || (year === nowYear && r.month > nowMonth);
            if (isFuture) return r;
            if (currency === "oc") {
              return { ...r, revenue_actual_oc: d.revenue, spend_actual_oc: d.spend };
            }
            return { ...r, revenue_actual: d.revenue, spend_actual: d.spend };
          });
          return { ...prev, [app.id]: newRows };
        });
        okCount++;
      } catch {
        failed.push(app.code);
      }
      setFetchProgress({ done: i + 1, total: targets.length });
    }
    setIsDirty(true);
    if (failed.length > 0) {
      setError(`Đã lấy ${okCount}/${targets.length} app. Lỗi: ${failed.slice(0, 5).join(", ")}${failed.length > 5 ? "..." : ""}.`);
    }
    setFetchingAccounting(false);
    setFetchProgress(null);
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      const items: PerformanceUpsertPayload[] = [];
      const deletes: { appId: string; month: number }[] = [];
      for (const app of displayedApps) {
        const rows = rowsByApp[app.id] ?? [];
        const origMonths = originalDbMonthsByApp[app.id] ?? new Set<number>();
        const nonEmpty = rows.filter(rowHasData);
        for (const r of nonEmpty) {
          items.push({
            app_id: app.id,
            year,
            month: r.month,
            revenue_plan: r.revenue_plan || "0",
            revenue_actual: r.revenue_actual || "0",
            spend_plan: r.spend_plan || "0",
            spend_actual: r.spend_actual || "0",
            revenue_plan_oc: r.revenue_plan_oc || "0",
            revenue_actual_oc: r.revenue_actual_oc || "0",
            spend_plan_oc: r.spend_plan_oc || "0",
            spend_actual_oc: r.spend_actual_oc || "0",
            kpi_target_days: r.kpi_target_days ? parseInt(r.kpi_target_days) : null,
            kpi_actual_days: r.kpi_actual_days ? parseInt(r.kpi_actual_days) : null,
            apple_fee_pct: r.apple_fee_pct.trim() ? r.apple_fee_pct : null,
            tax_pct: r.tax_pct.trim() ? r.tax_pct : null,
            cost_operate: r.cost_operate || "0",
            cost_operate_oc: r.cost_operate_oc || "0",
            notes: r.notes.trim() || null,
          });
        }
        const nonEmptyMonths = new Set(nonEmpty.map((r) => r.month));
        for (const m of origMonths) {
          if (!nonEmptyMonths.has(m)) deletes.push({ appId: app.id, month: m });
        }
      }
      if (items.length > 0) await bulkUpsertPerformance(items, tenantId);
      for (const d of deletes) await deletePerformanceRecord(d.appId, year, d.month, tenantId);
      setSavedToast(true);
      setIsDirty(false);
      onDataSaved?.();
      await loadAll(year);
    } catch {
      setError("Lưu thất bại. Kiểm tra quyền marketing.edit.");
    } finally {
      setSaving(false);
    }
  }

  const grandTotals = useMemo(() => {
    let dtKh = 0, dtTt = 0, chiKh = 0, chiThuc = 0;
    let appleFee = 0, tax = 0, costOp = 0, grossProfit = 0, netProfit = 0;
    for (const app of displayedApps) {
      const rows = rowsByApp[app.id] ?? [];
      for (const r of rows) {
        dtKh += Number(getMoney(r, "revenue_plan", currency)) || 0;
        dtTt += Number(getMoney(r, "revenue_actual", currency)) || 0;
        chiKh += Number(getMoney(r, "spend_plan", currency)) || 0;
        chiThuc += Number(getMoney(r, "spend_actual", currency)) || 0;
        const pnl = computePnl(r, currency);
        appleFee += pnl.appleFee;
        tax += pnl.tax;
        costOp += Number(getMoney(r, "cost_operate", currency)) || 0;
        grossProfit += pnl.grossProfit;
        netProfit += pnl.netProfit;
      }
    }
    return { dtKh, dtTt, chiKh, chiThuc, appleFee, tax, costOp, grossProfit, netProfit };
  }, [displayedApps, rowsByApp, currency]);

  return (
    <div className="flex flex-col gap-5">
      {/* Toast Đã lưu */}
      {savedToast && (
        <div className="fixed top-6 right-6 z-50 bg-emerald-600 text-white px-4 py-2.5 rounded-lg shadow-lg text-sm font-medium">
          ✓ Đã lưu thành công
        </div>
      )}

      {/* Toolbar: expand/collapse all */}
      <div className="flex justify-end">
        <div className="flex gap-2 bg-slate-100 p-1 rounded-lg border border-slate-200">
          <button
            onClick={expandAll}
            disabled={displayedApps.length === 0}
            style={{ background: "#fff", color: "#334155", height: "auto" }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium shadow-sm border border-slate-200 hover:bg-slate-50 disabled:opacity-50 transition-colors"
          >
            <ChevronsDown size={13} className="text-blue-500" />
            Mở rộng tất cả
          </button>
          <button
            onClick={collapseAll}
            disabled={displayedApps.length === 0}
            style={{ background: "#fff", color: "#334155", height: "auto" }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium shadow-sm border border-slate-200 hover:bg-slate-50 disabled:opacity-50 transition-colors"
          >
            <ChevronsUp size={13} className="text-amber-500" />
            Thu gọn tất cả
          </button>
        </div>
      </div>

      {/* Filter bar */}
      <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-col gap-3">
        <div className="flex items-center gap-4 flex-wrap">
          <span className="text-sm font-medium text-gray-600">Năm:</span>
          <select
            value={year}
            onChange={(e) => handleYearChange(Number(e.target.value))}
            disabled={isMutating}
            className="h-9 rounded-lg border border-gray-300 px-3 text-sm text-gray-700 focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:opacity-50"
          >
            {YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <button
            onClick={() => {
              if (!confirmIfDirty("Tải lại sẽ ghi đè dữ liệu trên màn hình.")) return;
              loadAll(year);
            }}
            disabled={isMutating}
            style={{ background: "#fff", color: "#4b5563", height: "auto" }}
            className="flex items-center gap-1.5 h-9 px-3 rounded-lg border border-gray-300 text-sm hover:bg-gray-50 transition-colors disabled:opacity-50"
          >
            <RefreshCw size={13} />
            Tải lại
          </button>
          {loading && <span className="text-sm text-gray-400">Đang tải...</span>}
          {fetchingAccounting && fetchProgress && (
            <span className="text-sm text-blue-600">Đang lấy {fetchProgress.done}/{fetchProgress.total}...</span>
          )}
          {isDirty && !loading && (
            <span className="text-xs font-medium text-amber-700 bg-amber-100 px-2 py-1 rounded">
              Có thay đổi chưa lưu
            </span>
          )}
          <div className="ml-auto">
            <BaselineSelector
              year={year}
              tenantId={tenantId}
              value={baselineId}
              onChange={(id) => setBaselineId(id)}
              refreshKey={baselineRefreshKey}
              onOpenSnapshot={() => setShowBaselineDialog(true)}
            />
          </div>
        </div>

        {categoryError && (
          <div className="bg-amber-50 border border-amber-200 text-amber-800 px-3 py-2 rounded-lg text-sm flex flex-col gap-1">
            <span className="font-semibold">
              {categoryErrorCode === "datasource_not_configured"
                ? "Chưa cấu hình kết nối SQL Server"
                : categoryErrorCode === "odbc_driver_not_found"
                ? "Thiếu ODBC Driver"
                : categoryErrorCode === "datasource_query_failed"
                ? "Lỗi truy vấn SQL Server"
                : "Lỗi kết nối SQL Server"}
            </span>
            <span>{categoryError}</span>
          </div>
        )}

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            disabled={loadingCategories || isMutating}
            className="h-9 rounded-lg border border-gray-300 px-2 text-sm text-gray-700 focus:outline-none focus:ring-1 focus:ring-blue-500 min-w-[160px] disabled:opacity-50"
          >
            <option value="">-- Chọn nhóm --</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>

          <select
            value={selectedInventoryCode}
            onChange={(e) => handleSelectInventoryItem(e.target.value)}
            disabled={!selectedCategory || loadingItems || isMutating}
            className="h-9 rounded-lg border border-gray-300 px-2 text-sm text-gray-700 focus:outline-none focus:ring-1 focus:ring-blue-500 min-w-[200px] disabled:opacity-50"
          >
            <option value="">-- Tất cả vật tư đã map --</option>
            {inventoryItems.map((i) => <option key={i.id} value={i.code}>{i.code} — {i.name}</option>)}
          </select>

          {selectedInventoryCode && (
            <button
              onClick={clearInventoryFilter}
              title="Bỏ filter, hiện tất cả app đã map"
              style={{ background: "#fff", color: "#4b5563", height: "auto" }}
              className="flex items-center gap-1 h-9 px-2 rounded-lg border border-gray-300 text-xs hover:bg-gray-50 transition-colors"
            >
              <X size={12} /> Bỏ filter
            </button>
          )}

          <span
            className="ml-1 inline-flex items-center px-2 h-8 rounded-md bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-600"
            title="Đơn vị tiền tệ áp dụng từ control toàn cục ở đầu trang"
          >
            Đơn vị: {currency === "vnd" ? "VND" : "Nguyên tệ"}
          </span>

          <button
            onClick={handleFetchFromAccounting}
            disabled={displayedApps.length === 0 || isMutating}
            title={displayedApps.length === 0 ? "Chưa có app nào để lấy dữ liệu" : `Lấy actuals từ SQL Server cho ${displayedApps.length} app (đơn vị: ${currency === "vnd" ? "VND" : "Nguyên tệ"})`}
            style={{ background: "#fff", color: "#059669", height: "auto" }}
            className="flex items-center gap-1.5 h-9 px-3 rounded-lg border border-emerald-300 text-sm font-medium hover:bg-emerald-50 disabled:opacity-50 transition-colors ml-auto"
          >
            <Database size={13} />
            {fetchingAccounting ? "Đang lấy..." : "Lấy dữ liệu từ kế toán"}
          </button>
        </div>
      </div>

      {error && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-sm">{error}</div>}

      {/* Summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {[
          { label: "Tổng DT Kế Hoạch", value: fmtMoney(grandTotals.dtKh), border: "border-l-blue-500", color: "text-gray-800" },
          { label: "Tổng DT Thực Tế", value: fmtMoney(grandTotals.dtTt), border: "border-l-emerald-500", color: "text-gray-800" },
          { label: "Tổng Chi MKT", value: fmtMoney(grandTotals.chiThuc), border: "border-l-amber-500", color: "text-gray-800" },
          { label: "Tổng Chi Vận Hành", value: fmtMoney(grandTotals.costOp), border: "border-l-orange-500", color: "text-gray-800" },
          { label: "Gross Profit", value: fmtMoney(grandTotals.grossProfit), border: "border-l-cyan-500", color: grandTotals.grossProfit >= 0 ? "text-emerald-600" : "text-red-600" },
          { label: "Net Profit", value: fmtMoney(grandTotals.netProfit), border: "border-l-violet-500", color: grandTotals.netProfit >= 0 ? "text-emerald-600" : "text-red-600" },
        ].map(({ label, value, border, color }) => (
          <div key={label} className={`bg-white p-4 rounded-xl border border-gray-200 shadow-sm border-l-4 ${border}`}>
            <p className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">{label}</p>
            <p className={`text-2xl font-bold mt-1 ${color}`}>{value}</p>
          </div>
        ))}
      </div>

      {/* Nested table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-x-auto max-h-[640px] overflow-y-auto">
        {displayedApps.length === 0 && !loading ? (
          <div className="p-10 text-center text-sm text-gray-500">
            Chưa có app nào được liên kết với vật tư kế toán. Hãy vào tab <strong>Tổng Quan Danh Mục</strong> để gán <code>inventory_item_code</code> cho app.
          </div>
        ) : (
          <table className="w-full text-xs min-w-[1600px] border-collapse">
            <thead className="bg-slate-100 sticky top-0 z-10 shadow-sm">
              <tr className="text-[13px] text-slate-600 font-semibold border-b border-slate-200">
                <th className="px-3 py-3 pl-5 text-left min-w-[220px]">Danh mục / Tháng</th>
                <th className="px-2 py-3 text-right text-blue-600">DT Kế Hoạch</th>
                <th className="px-2 py-3 text-right text-emerald-600">DT Thực Tế</th>
                <th className="px-2 py-3 text-right text-slate-600">Chi KH</th>
                <th className="px-2 py-3 text-right text-amber-600">Chi Thực</th>
                <th className="px-2 py-3 text-right text-rose-600" title="Apple/Google fee % của doanh thu — vd 0.02 = 2%">Apple %</th>
                <th className="px-2 py-3 text-right text-rose-600" title="Tỷ lệ thuế áp lên doanh thu — vd 0.07 = 7%">Tax %</th>
                <th className="px-2 py-3 text-right text-orange-600">Chi VH</th>
                <th className="px-2 py-3 text-right text-violet-600">Net Profit</th>
                <th className="px-2 py-3 text-right">KPI Target</th>
                <th className="px-2 py-3 text-right">KPI Actual</th>
                <th className="px-2 py-3 text-right">% Đạt</th>
                <th className="px-2 py-3 text-right">ROMI</th>
                <th className="px-2 py-3 text-center">Trạng thái</th>
                <th className="px-2 py-3 pr-5 text-left min-w-[150px]">Ghi chú</th>
              </tr>
            </thead>
            <tbody className="text-sm">
              {displayedApps.map((app) => {
                const rows = rowsByApp[app.id] ?? emptyRows();
                const isCollapsed = collapsedApps.has(app.id);
                const appTotals = rows.reduce(
                  (acc, r) => {
                    acc.dtKh += Number(getMoney(r, "revenue_plan", currency)) || 0;
                    acc.dtTt += Number(getMoney(r, "revenue_actual", currency)) || 0;
                    acc.chiKh += Number(getMoney(r, "spend_plan", currency)) || 0;
                    acc.chiThuc += Number(getMoney(r, "spend_actual", currency)) || 0;
                    acc.costOp += Number(getMoney(r, "cost_operate", currency)) || 0;
                    const p = computePnl(r, currency);
                    acc.netProfit += p.netProfit;
                    return acc;
                  },
                  { dtKh: 0, dtTt: 0, chiKh: 0, chiThuc: 0, costOp: 0, netProfit: 0 },
                );
                return (
                  <Fragment key={app.id}>
                    {/* Parent row */}
                    <tr
                      onClick={() => toggleCollapsed(app.id)}
                      className="bg-slate-50 font-semibold text-slate-800 border-b border-slate-200 cursor-pointer hover:bg-blue-50/50 group"
                    >
                      <td className="px-3 py-2.5 pl-5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <ChevronDown
                              size={12}
                              className={`text-slate-400 transition-transform ${isCollapsed ? "-rotate-90" : ""}`}
                            />
                            <span>{app.code}</span>
                            <span className="text-xs font-normal text-slate-400">— {app.name}</span>
                          </div>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleClearApp(app.id, app.code);
                            }}
                            title={`Xóa trắng 12 tháng của ${app.code}`}
                            style={{ background: "transparent", color: "#9ca3af", height: "auto", width: "auto" }}
                            className="opacity-0 group-hover:opacity-100 flex items-center gap-1 px-2 py-1 rounded text-[11px] hover:text-rose-600 hover:bg-rose-50 transition"
                          >
                            <Trash2 size={11} />
                            Xóa dòng
                          </button>
                        </div>
                      </td>
                      <td className="px-2 py-2.5 text-right text-blue-600 tabular-nums">{fmtMoney(appTotals.dtKh)}</td>
                      <td className="px-2 py-2.5 text-right text-emerald-600 tabular-nums">{fmtMoney(appTotals.dtTt)}</td>
                      <td className="px-2 py-2.5 text-right text-slate-600 tabular-nums">{fmtMoney(appTotals.chiKh)}</td>
                      <td className="px-2 py-2.5 text-right text-amber-600 tabular-nums">{fmtMoney(appTotals.chiThuc)}</td>
                      <td className="px-2 py-2.5 text-right text-slate-400">—</td>
                      <td className="px-2 py-2.5 text-right text-slate-400">—</td>
                      <td className="px-2 py-2.5 text-right text-orange-600 tabular-nums">{fmtMoney(appTotals.costOp)}</td>
                      <td className={`px-2 py-2.5 text-right tabular-nums font-semibold ${appTotals.netProfit >= 0 ? "text-emerald-600" : "text-red-600"}`}>{fmtMoney(appTotals.netProfit)}</td>
                      <td className="px-2 py-2.5 text-right text-slate-400">—</td>
                      <td className="px-2 py-2.5 text-right text-slate-400">—</td>
                      <td className="px-2 py-2.5 text-right text-slate-400">—</td>
                      <td className="px-2 py-2.5 text-right text-slate-400">—</td>
                      <td className="px-2 py-2.5 text-center text-slate-400">—</td>
                      <td className="px-2 py-2.5 pr-5 text-slate-400 text-xs font-normal">Tổng cả năm</td>
                    </tr>

                    {/* Child rows */}
                    {!isCollapsed && rows.map((r) => {
                      const kpi = computeKpi(r, currency);
                      const pnl = computePnl(r, currency);
                      return (
                      <tr
                        key={`${app.id}-${r.month}`}
                        className="border-b border-slate-100 hover:bg-slate-50/80 transition"
                      >
                        <td className="px-3 py-1 pl-10 text-slate-500 bg-white font-medium">Tháng {r.month}</td>
                        <td className="px-2 py-1 bg-white align-top">
                          {(() => {
                            const bl = getBaseline(app.id, r.month);
                            const baselineVal = baselineId && currency === "vnd" && bl ? Number(bl.revenue_plan) : null;
                            return (
                              <PlanInputWithBaseline
                                value={getMoney(r, "revenue_plan", currency)}
                                onChange={(v) => updateMoney(app.id, r.month, "revenue_plan", v)}
                                cls={inputCls}
                                disabled={isMutating}
                                baseline={baselineVal}
                                onResetToBaseline={baselineVal !== null
                                  ? () => updateMoney(app.id, r.month, "revenue_plan", String(baselineVal))
                                  : undefined}
                              />
                            );
                          })()}
                        </td>
                        <td className="px-2 py-1 bg-white">
                          <NumInput value={getMoney(r, "revenue_actual", currency)} onChange={(v) => updateMoney(app.id, r.month, "revenue_actual", v)} cls={inputCls} disabled={isMutating} />
                        </td>
                        <td className="px-2 py-1 bg-white align-top">
                          {(() => {
                            const bl = getBaseline(app.id, r.month);
                            const baselineVal = baselineId && currency === "vnd" && bl ? Number(bl.spend_plan) : null;
                            return (
                              <PlanInputWithBaseline
                                value={getMoney(r, "spend_plan", currency)}
                                onChange={(v) => updateMoney(app.id, r.month, "spend_plan", v)}
                                cls={inputCls}
                                disabled={isMutating}
                                baseline={baselineVal}
                                onResetToBaseline={baselineVal !== null
                                  ? () => updateMoney(app.id, r.month, "spend_plan", String(baselineVal))
                                  : undefined}
                              />
                            );
                          })()}
                        </td>
                        <td className="px-2 py-1 bg-white">
                          <NumInput value={getMoney(r, "spend_actual", currency)} onChange={(v) => updateMoney(app.id, r.month, "spend_actual", v)} cls={inputCls} disabled={isMutating} />
                        </td>
                        <td className="px-2 py-1 bg-white">
                          <input
                            type="number"
                            step="0.0001"
                            min={0}
                            max={1}
                            value={r.apple_fee_pct}
                            onChange={(e) => updateRow(app.id, r.month, "apple_fee_pct", e.target.value)}
                            className={inputCls}
                            placeholder="—"
                            title="Vd: 0.02 = 2%"
                            disabled={isMutating}
                          />
                        </td>
                        <td className="px-2 py-1 bg-white">
                          <input
                            type="number"
                            step="0.0001"
                            min={0}
                            max={1}
                            value={r.tax_pct}
                            onChange={(e) => updateRow(app.id, r.month, "tax_pct", e.target.value)}
                            className={inputCls}
                            placeholder="—"
                            title="Vd: 0.07 = 7%"
                            disabled={isMutating}
                          />
                        </td>
                        <td className="px-2 py-1 bg-white">
                          <NumInput value={getMoney(r, "cost_operate", currency)} onChange={(v) => updateMoney(app.id, r.month, "cost_operate", v)} cls={inputCls} disabled={isMutating} />
                        </td>
                        <td className={`px-2 py-1.5 text-right tabular-nums bg-white font-semibold ${pnl.netProfit >= 0 ? "text-emerald-600" : "text-red-600"}`} title={`GP=${fmtMoney(pnl.grossProfit)} − AppleFee=${fmtMoney(pnl.appleFee)} − Tax=${fmtMoney(pnl.tax)} − OpEx=${fmtMoney(Number(getMoney(r, "cost_operate", currency)))}`}>
                          {fmtMoney(pnl.netProfit)}
                        </td>
                        <td className="px-2 py-1 bg-white">
                          <input
                            type="number"
                            value={r.kpi_target_days}
                            onChange={(e) => updateRow(app.id, r.month, "kpi_target_days", e.target.value)}
                            className={inputCls}
                            min={0}
                            placeholder="—"
                            disabled={isMutating}
                          />
                        </td>
                        <td className="px-2 py-1 bg-white">
                          <input
                            type="number"
                            value={r.kpi_actual_days}
                            onChange={(e) => updateRow(app.id, r.month, "kpi_actual_days", e.target.value)}
                            className={inputCls}
                            min={0}
                            placeholder="—"
                            disabled={isMutating}
                          />
                        </td>
                        <td className="px-2 py-1.5 text-right text-gray-500 tabular-nums bg-white">
                          {kpi.kpi_pct != null ? kpi.kpi_pct.toFixed(1) + "%" : "—"}
                        </td>
                        <td className="px-2 py-1.5 text-right text-gray-500 tabular-nums bg-white">
                          {kpi.romi != null ? kpi.romi.toFixed(2) + "x" : "—"}
                        </td>
                        <td className="px-2 py-1.5 text-center bg-white">
                          <KpiStatusBadge status={kpi.status as Parameters<typeof KpiStatusBadge>[0]["status"]} />
                        </td>
                        <td className="px-2 py-1 pr-5 bg-white">
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              value={r.notes}
                              onChange={(e) => updateRow(app.id, r.month, "notes", e.target.value)}
                              className={notesInputCls}
                              placeholder="..."
                              disabled={isMutating}
                            />
                            {rowHasData(r) && (
                              <button
                                onClick={() => handleClearRow(app.id, r.month)}
                                style={{ background: "transparent", color: "#9ca3af", height: "auto", width: "auto" }}
                                className="px-1.5 py-0.5 rounded text-[10px] font-medium border border-gray-200 hover:border-red-300 hover:text-red-500 hover:bg-red-50 transition-colors whitespace-nowrap"
                                title={originalDbMonthsByApp[app.id]?.has(r.month)
                                  ? `Xóa T${r.month}/${year} khỏi database`
                                  : `Xóa trắng T${r.month} trên màn hình`}
                              >
                                clear
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                      );
                    })}

                    {/* Bi-weekly checkpoints editor (only when expanded) */}
                    {!isCollapsed && (
                      <tr className="bg-slate-50/40">
                        <td colSpan={15} className="px-3 py-3 pl-10 pr-5">
                          <CheckpointEditor appId={app.id} year={year} tenantId={tenantId} currency={currency} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
            <tfoot className="bg-slate-100 sticky bottom-0 border-t-2 border-slate-300 z-10 shadow-md">
              <tr className="font-bold text-slate-800">
                <td className="px-3 py-3 pl-5">TỔNG CỘNG</td>
                <td className="px-2 py-3 text-right text-blue-600 tabular-nums">{fmtMoney(grandTotals.dtKh)}</td>
                <td className="px-2 py-3 text-right text-emerald-600 tabular-nums">{fmtMoney(grandTotals.dtTt)}</td>
                <td className="px-2 py-3 text-right text-slate-600 tabular-nums">{fmtMoney(grandTotals.chiKh)}</td>
                <td className="px-2 py-3 text-right text-amber-600 tabular-nums">{fmtMoney(grandTotals.chiThuc)}</td>
                <td className="px-2 py-3 text-right text-rose-600 tabular-nums">{fmtMoney(grandTotals.appleFee)}</td>
                <td className="px-2 py-3 text-right text-rose-600 tabular-nums">{fmtMoney(grandTotals.tax)}</td>
                <td className="px-2 py-3 text-right text-orange-600 tabular-nums">{fmtMoney(grandTotals.costOp)}</td>
                <td className={`px-2 py-3 text-right tabular-nums ${grandTotals.netProfit >= 0 ? "text-emerald-600" : "text-red-600"}`}>{fmtMoney(grandTotals.netProfit)}</td>
                <td className="px-2 py-3 text-right text-slate-400">—</td>
                <td className="px-2 py-3 text-right text-slate-400">—</td>
                <td className="px-2 py-3 text-right text-slate-400">—</td>
                <td className="px-2 py-3 text-right text-slate-400">—</td>
                <td className="px-2 py-3 text-center text-slate-400">—</td>
                <td className="px-2 py-3 pr-5 text-slate-400">—</td>
              </tr>
            </tfoot>
          </table>
        )}
      </div>

      {/* Save buttons */}
      <div className="flex justify-end gap-3">
        <button
          onClick={handleClearAll}
          disabled={isMutating || displayedApps.length === 0}
          style={{ background: "#e2e8f0", color: "#334155", height: "auto" }}
          className="px-5 py-2 rounded-lg text-sm font-medium hover:bg-slate-300 disabled:opacity-60 transition-colors"
        >
          Xóa tất cả dữ liệu bảng
        </button>
        <button
          onClick={handleSave}
          disabled={isMutating || !isDirty}
          title={!isDirty ? "Không có thay đổi để lưu" : ""}
          className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-medium text-sm px-6 py-2 rounded-lg shadow-sm transition-colors"
        >
          <Save size={14} />
          {saving ? "Đang lưu..." : "Lưu tất cả"}
        </button>
      </div>

      {showBaselineDialog && (
        <BaselineSnapshotDialog
          year={year}
          existingBaseline={existingBaselineForYear}
          tenantId={tenantId}
          onClose={() => setShowBaselineDialog(false)}
          onSaved={(sc) => {
            setShowBaselineDialog(false);
            setBaselineRefreshKey((k) => k + 1);
            setBaselineId(sc.id);
            setExistingBaselineForYear(sc);
          }}
        />
      )}
    </div>
  );
}
