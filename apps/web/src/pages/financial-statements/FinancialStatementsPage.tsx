import { useCallback, useEffect, useMemo, useState } from "react";
import { useIsFetching, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Eye, FileSpreadsheet, Printer, RefreshCw } from "lucide-react";

import type { CurrentUser } from "../../lib/api";
import { useSetPageContext } from "../../lib/PageContext";
import { useTenant } from "../../lib/TenantContext";
import type {
  FinancialStatementCode,
  FinancialStatementColumn,
  FinancialStatementFilters,
  FinancialStatementReport,
  FinancialStatementRow,
} from "../../types/financialStatements";
import {
  fetchFinancialStatementCatalog,
  fetchFinancialStatementReport,
  fetchHiddenRows,
  saveHiddenRows,
} from "./api";
import { CondensedBalanceSheetTab } from "./CondensedBalanceSheetTab";
import { FinancialRatiosTab } from "./FinancialRatiosTab";
import { FinancialStatementFilterBar } from "./FinancialStatementFilterBar";
import { FinancialStatementGrid } from "./FinancialStatementGrid";
import { MonthlyFinancialStatementsTab } from "./MonthlyB01aStatementsTab";

const MANAGE_HIDDEN_PERM = "financial_statements.manage_hidden_rows";
const RATIOS_TITLE = "Chỉ tiêu và Tỷ số tài chính";
const CONDENSED_TITLE = "Bảng cân đối kế toán rút gọn theo tỷ trọng";
type MonthlyFinancialStatementCode = Extract<FinancialStatementCode, "B01a-DNN" | "B02-DNN" | "B03-DNN">;

const REPORT_TABS: { code: FinancialStatementCode; label: string; title: string }[] = [
  { code: "B01a-DNN", label: "B01a-DNN", title: "Báo cáo tình hình tài chính" },
  { code: "B02-DNN", label: "B02-DNN", title: "Báo cáo kết quả hoạt động kinh doanh" },
  { code: "B03-DNN", label: "B03-DNN", title: "Báo cáo lưu chuyển tiền tệ" },
  { code: "F01-DNN", label: "F01-DNN", title: "Bảng cân đối tài khoản" },
];

const MONTHLY_REPORT_TABS: { code: MonthlyFinancialStatementCode; label: string; title: string }[] = REPORT_TABS
  .filter((tab): tab is { code: MonthlyFinancialStatementCode; label: string; title: string } => tab.code !== "F01-DNN")
  .map((tab) => ({ ...tab, label: tab.label.replace("-DNN", " theo tháng"), title: `${tab.title} theo tháng` }));

function defaultFilters(): FinancialStatementFilters {
  const year = new Date().getFullYear();
  return {
    year,
    from_date: `${year}-01-01`,
    to_date: `${year}-12-31`,
    include_dependent_branch: false,
    is_similar_branch: false,
    is_working_with_management_book: false,
    is_balance_both_side: true,
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function exportCellValue(column: FinancialStatementColumn, row: FinancialStatementRow): string | number | null {
  if (column.key === "label") return row.label;
  if (column.key === "code") return row.code;
  if (column.key === "note") return row.note;
  if (column.key === "account_number") return row.account_number;
  return row.values[column.key] ?? null;
}

function formatExportValue(column: FinancialStatementColumn, row: FinancialStatementRow): string {
  const value = exportCellValue(column, row);
  if (column.type === "amount") {
    const numeric = Number(value ?? 0);
    if (!Number.isFinite(numeric) || numeric === 0) return "0";
    return numeric < 0 ? `(${Math.abs(numeric).toLocaleString("vi-VN")})` : numeric.toLocaleString("vi-VN");
  }
  return value == null ? "" : String(value);
}

function buildExcelHtml(report: FinancialStatementReport): string {
  const groupedHeader = report.columns.some((column) => column.group)
    ? `<tr>${report.columns.map((column) => `<th>${escapeHtml(column.group ?? "")}</th>`).join("")}</tr>`
    : "";
  const headers = report.columns.map((column) => `<th>${escapeHtml(column.label)}</th>`).join("");
  const rows = report.rows
    .map(
      (row) =>
        `<tr>${report.columns
          .map((column) => `<td>${escapeHtml(formatExportValue(column, row))}</td>`)
          .join("")}</tr>`,
    )
    .join("");

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <style>
    table { border-collapse: collapse; font-family: Arial, sans-serif; font-size: 12px; }
    th, td { border: 1px solid #a8b7c5; padding: 4px 7px; white-space: nowrap; }
    th { background: #cfe0f2; font-weight: 700; }
    h1, p { font-family: Arial, sans-serif; }
  </style>
</head>
<body>
  <h1>${escapeHtml(report.title)}</h1>
  <p>${escapeHtml(report.subtitle)}</p>
  <table>${groupedHeader}<tr>${headers}</tr>${rows}</table>
</body>
</html>`;
}

function downloadExcelReport(report: FinancialStatementReport) {
  const html = buildExcelHtml(report);
  const blob = new Blob([html], { type: "application/vnd.ms-excel;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${report.report_code}-${report.subtitle.replace(/\s+/g, "-")}.xls`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function FinancialStatementsPage({ currentUser }: { currentUser: CurrentUser }) {
  const tenantId = useTenant() || undefined;
  const queryClient = useQueryClient();
  const [activeCode, setActiveCode] = useState<FinancialStatementCode>("B01a-DNN");
  const [isRatios, setIsRatios] = useState(false);
  const [isCondensed, setIsCondensed] = useState(false);
  const [monthlyCode, setMonthlyCode] = useState<MonthlyFinancialStatementCode | null>(null);
  const [filters, setFilters] = useState<FinancialStatementFilters>(() => defaultFilters());
  const [showHidden, setShowHidden] = useState(false);

  const canManage = currentUser.is_internal_admin || currentUser.permissions.includes(MANAGE_HIDDEN_PERM);

  const catalogQuery = useQuery({
    queryKey: ["financial-statements-catalog", tenantId],
    queryFn: () => fetchFinancialStatementCatalog(tenantId),
  });

  const reportQuery = useQuery({
    queryKey: ["financial-statement", activeCode, filters, tenantId],
    queryFn: () => fetchFinancialStatementReport(activeCode, filters, tenantId),
    enabled: !isRatios && !isCondensed && !monthlyCode,
  });
  const monthlyFetching = useIsFetching({ queryKey: ["financial-statement-monthly"] });

  const hiddenKey = useMemo(() => ["fs-hidden", activeCode, tenantId], [activeCode, tenantId]);
  const hiddenQuery = useQuery({
    queryKey: hiddenKey,
    queryFn: () => fetchHiddenRows(activeCode, tenantId),
    enabled: !isRatios && !isCondensed,
  });
  const hiddenKeys = useMemo(() => new Set(hiddenQuery.data?.row_keys ?? []), [hiddenQuery.data]);

  const hiddenMutation = useMutation({
    mutationFn: (rowKeys: string[]) => saveHiddenRows(activeCode, rowKeys, tenantId),
    onSuccess: (data) => queryClient.setQueryData(hiddenKey, data),
  });

  // Reset "show hidden" view when switching report tabs.
  useEffect(() => setShowHidden(false), [activeCode, monthlyCode]);

  const toggleHide = useCallback(
    (rowKey: string) => {
      const next = new Set(hiddenKeys);
      if (next.has(rowKey)) next.delete(rowKey);
      else next.add(rowKey);
      const rowKeys = Array.from(next);
      queryClient.setQueryData(hiddenKey, { row_keys: rowKeys });
      hiddenMutation.mutate(rowKeys);
    },
    [hiddenKeys, hiddenKey, queryClient, hiddenMutation],
  );

  const savedCounts = useMemo(() => {
    const map = new Map<FinancialStatementCode, number>();
    for (const item of catalogQuery.data?.items ?? []) map.set(item.code, item.saved_report_count);
    return map;
  }, [catalogQuery.data]);

  const activeTitle = isCondensed
    ? CONDENSED_TITLE
    : isRatios
      ? RATIOS_TITLE
      : monthlyCode
        ? MONTHLY_REPORT_TABS.find((tab) => tab.code === monthlyCode)?.title ?? ""
        : REPORT_TABS.find((tab) => tab.code === activeCode)?.title ?? "";
  const error = reportQuery.error instanceof Error ? reportQuery.error.message : null;
  const filterLoading = monthlyCode ? monthlyFetching > 0 : reportQuery.isFetching;

  // Feed the AI assistant a per-tab context: which report, the period, and (for the
  // statement tabs) a compact snapshot of the rows on screen. The ratios tab relies on
  // the `financial_ratios` tool instead of inlining its matrix.
  const aiPageContext = useMemo(() => {
    if (isRatios) {
      return { report: "financial_statements", report_code: "ratios", year: filters.year };
    }
    if (isCondensed) {
      return { report: "financial_statements", report_code: "condensed-balance-sheet", year: filters.year };
    }
    if (monthlyCode) {
      return {
        report: "financial_statements",
        report_code: `${monthlyCode}-monthly`,
        report_title: activeTitle,
        year: filters.year,
        from_date: filters.from_date,
        to_date: filters.to_date,
      };
    }
    const rows = (reportQuery.data?.rows ?? [])
      .filter((row) => row.code || Object.values(row.values).some((v) => Number(v)))
      .slice(0, 250)
      .map((row) => ({
        code: row.code,
        account_number: row.account_number,
        label: row.label,
        values: row.values,
      }));
    return {
      report: "financial_statements",
      report_code: activeCode,
      report_title: activeTitle,
      year: filters.year,
      from_date: filters.from_date,
      to_date: filters.to_date,
      rows,
    };
  }, [isRatios, isCondensed, monthlyCode, activeCode, activeTitle, filters, reportQuery.data]);
  useSetPageContext(aiPageContext, [aiPageContext]);

  const handleExportExcel = useCallback(() => {
    if (!reportQuery.data) return;
    const visibleRows = reportQuery.data.rows.filter((row) => !hiddenKeys.has(row.key));
    downloadExcelReport({ ...reportQuery.data, rows: visibleRows });
  }, [reportQuery.data, hiddenKeys]);

  const handlePrint = useCallback(() => {
    window.print();
  }, []);

  const handleReload = useCallback(() => {
    if (monthlyCode) {
      queryClient.invalidateQueries({ queryKey: ["financial-statement-monthly"] });
      return;
    }
    reportQuery.refetch();
  }, [monthlyCode, queryClient, reportQuery]);

  return (
    <div className="cashflow-page fs-page">
      <div className="module-header">
        <div>
          <h1 className="module-header-title">Báo cáo tài chính</h1>
          <p className="module-header-sub">{activeTitle}</p>
        </div>
        {!isRatios && !isCondensed && (
          <div className="module-header-actions">
            {!monthlyCode && (
              <button
                className="btn-secondary"
                type="button"
                onClick={handleExportExcel}
                disabled={!reportQuery.data || reportQuery.isFetching}
              >
                <Download size={14} />
                Import Excel
              </button>
            )}
            <button className="btn-secondary" type="button" onClick={handlePrint} disabled={!monthlyCode && !reportQuery.data}>
              <Printer size={14} />
              PDF/In
            </button>
            {canManage && (
              <button
                className={showHidden ? "btn-secondary active" : "btn-secondary"}
                type="button"
                onClick={() => setShowHidden((value) => !value)}
                disabled={!showHidden && hiddenKeys.size === 0}
                title="Quản lý dòng ẩn"
              >
                <Eye size={14} />
                {showHidden ? "Ẩn lại dòng đã ẩn" : `Hiện dòng đã ẩn${hiddenKeys.size ? ` (${hiddenKeys.size})` : ""}`}
              </button>
            )}
            <button className="btn-secondary" type="button" onClick={handleReload}>
              <RefreshCw size={14} />
              Làm mới
            </button>
          </div>
        )}
      </div>

      {!isRatios && !isCondensed && (
        <FinancialStatementFilterBar
          filters={filters}
          loading={filterLoading}
          onChange={setFilters}
          onReload={handleReload}
        />
      )}

      <div className="fs-tabs" role="tablist" aria-label="Báo cáo tài chính">
        {REPORT_TABS.map((tab) => (
          <button
            key={tab.code}
            type="button"
            role="tab"
            aria-selected={!isRatios && !isCondensed && !monthlyCode && activeCode === tab.code}
            className={!isRatios && !isCondensed && !monthlyCode && activeCode === tab.code ? "active" : ""}
            onClick={() => {
              setIsRatios(false);
              setIsCondensed(false);
              setMonthlyCode(null);
              setActiveCode(tab.code);
            }}
            title={tab.title}
          >
            <span>{tab.label}</span>
            {savedCounts.get(tab.code) ? <em>{savedCounts.get(tab.code)}</em> : null}
          </button>
        ))}
        {MONTHLY_REPORT_TABS.map((tab) => (
          <button
            key={`${tab.code}-monthly`}
            type="button"
            role="tab"
            aria-selected={monthlyCode === tab.code}
            className={monthlyCode === tab.code ? "active" : ""}
            onClick={() => {
              setIsRatios(false);
              setIsCondensed(false);
              setMonthlyCode(tab.code);
              setActiveCode(tab.code);
            }}
            title={tab.title}
          >
            <span>{tab.label}</span>
          </button>
        ))}
        <button
          type="button"
          role="tab"
          aria-selected={isCondensed}
          className={isCondensed ? "active" : ""}
          onClick={() => {
            setIsRatios(false);
            setMonthlyCode(null);
            setIsCondensed(true);
          }}
          title={CONDENSED_TITLE}
        >
          <span>CĐKT rút gọn</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={isRatios}
          className={isRatios ? "active" : ""}
          onClick={() => {
            setIsCondensed(false);
            setMonthlyCode(null);
            setIsRatios(true);
          }}
          title="Chỉ tiêu và Tỷ số tài chính"
        >
          <span>Chỉ tiêu &amp; Tỷ số</span>
        </button>
      </div>

      {catalogQuery.isError && (
        <div className="fs-catalog-warning">
          <FileSpreadsheet size={14} />
          Không tải được danh mục báo cáo đã lưu. Vẫn có thể chạy báo cáo trực tiếp.
        </div>
      )}

      {isCondensed ? (
        <CondensedBalanceSheetTab currentUser={currentUser} />
      ) : isRatios ? (
        <FinancialRatiosTab currentUser={currentUser} />
      ) : monthlyCode ? (
        <MonthlyFinancialStatementsTab
          reportCode={monthlyCode}
          title={activeTitle}
          filters={filters}
          tenantId={tenantId}
          hiddenKeys={hiddenKeys}
          showHidden={canManage && showHidden}
          onToggleHide={canManage ? toggleHide : undefined}
        />
      ) : (
        <FinancialStatementGrid
          report={reportQuery.data ?? null}
          loading={reportQuery.isFetching}
          error={error}
          onRetry={() => reportQuery.refetch()}
          hiddenKeys={hiddenKeys}
          showHidden={canManage && showHidden}
          onToggleHide={canManage ? toggleHide : undefined}
        />
      )}
    </div>
  );
}
