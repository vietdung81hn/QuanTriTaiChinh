import { useMemo } from "react";
import { useQueries } from "@tanstack/react-query";

import type {
  FinancialStatementCode,
  FinancialStatementColumn,
  FinancialStatementFilters,
  FinancialStatementReport,
  FinancialStatementRow,
} from "../../types/financialStatements";
import { fetchFinancialStatementReport } from "./api";
import { FinancialStatementGrid } from "./FinancialStatementGrid";

type Props = {
  reportCode: MonthlyFinancialStatementCode;
  title: string;
  filters: FinancialStatementFilters;
  tenantId?: string;
  hiddenKeys?: Set<string>;
  showHidden?: boolean;
  onToggleHide?: (rowKey: string) => void;
};

type MonthlyFinancialStatementCode = Extract<FinancialStatementCode, "B01a-DNN" | "B02-DNN" | "B03-DNN">;

type MonthPeriod = {
  key: string;
  label: string;
  filters: FinancialStatementFilters;
};

function parseLocalDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);

  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return date;
}

function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function buildMonthlyPeriods(filters: FinancialStatementFilters): MonthPeriod[] {
  const fromDate = parseLocalDate(filters.from_date);
  const toDate = parseLocalDate(filters.to_date);
  if (!fromDate || !toDate || fromDate > toDate) return [];

  const periods: MonthPeriod[] = [];
  const cursor = new Date(fromDate.getFullYear(), fromDate.getMonth(), 1);
  const endMonth = new Date(toDate.getFullYear(), toDate.getMonth(), 1);

  while (cursor <= endMonth) {
    const monthStart = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const monthEnd = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0);
    const periodStart = monthStart < fromDate ? fromDate : monthStart;
    const periodEnd = monthEnd > toDate ? toDate : monthEnd;
    const label = `Tháng ${cursor.getMonth() + 1}/${cursor.getFullYear()}`;

    periods.push({
      key: formatDate(monthStart),
      label,
      filters: {
        ...filters,
        year: cursor.getFullYear(),
        from_date: formatDate(periodStart),
        to_date: formatDate(periodEnd),
      },
    });

    cursor.setMonth(cursor.getMonth() + 1);
  }

  return periods;
}

function rowIdentity(row: FinancialStatementRow, index: number): string {
  return row.code ?? row.account_number ?? `${row.label}-${index}`;
}

function monthAmount(row: FinancialStatementRow): string | number | null {
  return row.values.ending_amount ?? row.values.current_year ?? null;
}

function reportFingerprint(report: FinancialStatementReport | undefined): string {
  if (!report) return "";
  return report.rows
    .map((row, index) => {
      const value = monthAmount(row);
      return `${rowIdentity(row, index)}=${value ?? ""}`;
    })
    .join("|");
}

function buildMonthlyReport(
  reportCode: MonthlyFinancialStatementCode,
  title: string,
  periods: MonthPeriod[],
  reports: Array<FinancialStatementReport | undefined>,
): FinancialStatementReport | null {
  const firstReport = reports.find((report) => report && report.rows.length > 0) ?? reports[0];
  if (!firstReport) return null;

  const columns: FinancialStatementColumn[] = [
    { key: "label", label: "Chi tieu", type: "text", width: 420, align: "left", group: null },
    { key: "code", label: "Ma so", type: "text", width: 82, align: "center", group: null },
    { key: "note", label: "Thuyet minh", type: "text", width: 96, align: "center", group: null },
    ...periods.map((period) => ({
      key: period.key,
      label: period.label.replace("Tháng ", "T"),
      type: "amount" as const,
      width: 150,
      align: "right" as const,
      group: null,
    })),
  ];

  const rowsByReport = reports.map((report) => {
    const map = new Map<string, FinancialStatementRow>();
    report?.rows.forEach((row, index) => map.set(rowIdentity(row, index), row));
    return map;
  });
  const blankPeriodIndexes = new Set<number>();
  let previousFingerprint = "";
  reports.forEach((report, index) => {
    const fingerprint = reportFingerprint(report);
    if (index > 0 && fingerprint && fingerprint === previousFingerprint) blankPeriodIndexes.add(index);
    else previousFingerprint = fingerprint;
  });

  const rows = firstReport.rows.map((row, index) => {
    const identity = rowIdentity(row, index);
    const values: FinancialStatementRow["values"] = {};
    periods.forEach((period, periodIndex) => {
      const monthRow = rowsByReport[periodIndex]?.get(identity);
      values[period.key] = monthRow && !blankPeriodIndexes.has(periodIndex) ? monthAmount(monthRow) : null;
    });

    return {
      ...row,
      key: row.key,
      values,
    };
  });

  return {
    ...firstReport,
    report_code: reportCode,
    title,
    subtitle: `${periods[0].label} - ${periods[periods.length - 1].label}`,
    columns,
    rows,
  };
}

export function MonthlyFinancialStatementsTab({
  reportCode,
  title,
  filters,
  tenantId,
  hiddenKeys,
  showHidden,
  onToggleHide,
}: Props) {
  const periods = useMemo(() => buildMonthlyPeriods(filters), [filters]);
  const queries = useQueries({
    queries: periods.map((period) => ({
      queryKey: ["financial-statement-monthly", reportCode, period.key, period.filters, tenantId],
      queryFn: () => fetchFinancialStatementReport(reportCode, period.filters, tenantId),
    })),
  });

  if (periods.length === 0) {
    return (
      <div className="fs-state" role="status">
        Khoảng thời gian không hợp lệ. Vui lòng chọn lại Từ ngày và Đến ngày.
      </div>
    );
  }

  const reports = queries.map((query) => query.data);
  const firstError = queries.find((query) => query.error instanceof Error)?.error;
  const error = firstError instanceof Error ? firstError.message : null;
  const loading = queries.some((query) => query.isFetching);
  const report = buildMonthlyReport(reportCode, title, periods, reports);

  return (
    <div className="fs-monthly-stack">
      <div className="fs-monthly-summary">
        Hiển thị {periods.length} kỳ liên tiếp theo bộ lọc: {periods[0].label} -{" "}
        {periods[periods.length - 1].label}
      </div>
      <FinancialStatementGrid
        report={report}
        loading={loading}
        error={error}
        onRetry={() => queries.forEach((query) => query.refetch())}
        hiddenKeys={hiddenKeys}
        showHidden={showHidden}
        onToggleHide={onToggleHide}
      />
    </div>
  );
}
