import { useCallback, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, FileSpreadsheet, Printer, RefreshCw } from "lucide-react";

import { useTenant } from "../../lib/TenantContext";
import type {
  FinancialStatementCode,
  FinancialStatementColumn,
  FinancialStatementFilters,
  FinancialStatementReport,
  FinancialStatementRow,
} from "../../types/financialStatements";
import { fetchFinancialStatementCatalog, fetchFinancialStatementReport } from "./api";
import { FinancialStatementFilterBar } from "./FinancialStatementFilterBar";
import { FinancialStatementGrid } from "./FinancialStatementGrid";

const REPORT_TABS: { code: FinancialStatementCode; label: string; title: string }[] = [
  { code: "B01a-DNN", label: "B01a-DNN", title: "Báo cáo tình hình tài chính" },
  { code: "B02-DNN", label: "B02-DNN", title: "Báo cáo kết quả hoạt động kinh doanh" },
  { code: "B03-DNN", label: "B03-DNN", title: "Báo cáo lưu chuyển tiền tệ" },
  { code: "F01-DNN", label: "F01-DNN", title: "Bảng cân đối tài khoản" },
];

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

export function FinancialStatementsPage() {
  const tenantId = useTenant() || undefined;
  const [activeCode, setActiveCode] = useState<FinancialStatementCode>("B01a-DNN");
  const [filters, setFilters] = useState<FinancialStatementFilters>(() => defaultFilters());

  const catalogQuery = useQuery({
    queryKey: ["financial-statements-catalog", tenantId],
    queryFn: () => fetchFinancialStatementCatalog(tenantId),
  });

  const reportQuery = useQuery({
    queryKey: ["financial-statement", activeCode, filters, tenantId],
    queryFn: () => fetchFinancialStatementReport(activeCode, filters, tenantId),
  });

  const savedCounts = useMemo(() => {
    const map = new Map<FinancialStatementCode, number>();
    for (const item of catalogQuery.data?.items ?? []) map.set(item.code, item.saved_report_count);
    return map;
  }, [catalogQuery.data]);

  const activeTitle = REPORT_TABS.find((tab) => tab.code === activeCode)?.title ?? "";
  const error = reportQuery.error instanceof Error ? reportQuery.error.message : null;

  const handleExportExcel = useCallback(() => {
    if (reportQuery.data) downloadExcelReport(reportQuery.data);
  }, [reportQuery.data]);

  const handlePrint = useCallback(() => {
    window.print();
  }, []);

  return (
    <div className="cashflow-page fs-page">
      <div className="module-header">
        <div>
          <h1 className="module-header-title">Báo cáo tài chính</h1>
          <p className="module-header-sub">{activeTitle}</p>
        </div>
        <div className="module-header-actions">
          <button
            className="btn-secondary"
            type="button"
            onClick={handleExportExcel}
            disabled={!reportQuery.data || reportQuery.isFetching}
          >
            <Download size={14} />
            Import Excel
          </button>
          <button className="btn-secondary" type="button" onClick={handlePrint} disabled={!reportQuery.data}>
            <Printer size={14} />
            PDF/In
          </button>
          <button className="btn-secondary" type="button" onClick={() => reportQuery.refetch()}>
            <RefreshCw size={14} />
            Làm mới
          </button>
        </div>
      </div>

      <FinancialStatementFilterBar
        filters={filters}
        loading={reportQuery.isFetching}
        onChange={setFilters}
        onReload={() => reportQuery.refetch()}
      />

      <div className="fs-tabs" role="tablist" aria-label="Báo cáo tài chính">
        {REPORT_TABS.map((tab) => (
          <button
            key={tab.code}
            type="button"
            role="tab"
            aria-selected={activeCode === tab.code}
            className={activeCode === tab.code ? "active" : ""}
            onClick={() => setActiveCode(tab.code)}
            title={tab.title}
          >
            <span>{tab.label}</span>
            {savedCounts.get(tab.code) ? <em>{savedCounts.get(tab.code)}</em> : null}
          </button>
        ))}
      </div>

      {catalogQuery.isError && (
        <div className="fs-catalog-warning">
          <FileSpreadsheet size={14} />
          Không tải được danh mục báo cáo đã lưu. Vẫn có thể chạy báo cáo trực tiếp.
        </div>
      )}

      <FinancialStatementGrid
        report={reportQuery.data ?? null}
        loading={reportQuery.isFetching}
        error={error}
        onRetry={() => reportQuery.refetch()}
      />
    </div>
  );
}
