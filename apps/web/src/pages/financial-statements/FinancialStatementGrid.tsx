import { Eye, EyeOff } from "lucide-react";

import type {
  FinancialStatementCode,
  FinancialStatementColumn,
  FinancialStatementReport,
  FinancialStatementRow,
} from "../../types/financialStatements";

type Props = {
  report: FinancialStatementReport | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  hiddenKeys?: Set<string>;
  showHidden?: boolean;
  onToggleHide?: (rowKey: string) => void;
};

function formatAmount(value: string | number | null | undefined): string {
  const numeric = Number(value ?? 0);
  if (!Number.isFinite(numeric) || numeric === 0) return "0";
  const absolute = Math.abs(numeric).toLocaleString("vi-VN", { maximumFractionDigits: 0 });
  return numeric < 0 ? `(${absolute})` : absolute;
}

function displayTitle(code: FinancialStatementCode, fallback: string): string {
  const titles: Record<FinancialStatementCode, string> = {
    "B01a-DNN": "Báo cáo tình hình tài chính",
    "B02-DNN": "Báo cáo kết quả hoạt động kinh doanh",
    "B03-DNN": "Báo cáo lưu chuyển tiền tệ",
    "F01-DNN": "Bảng cân đối tài khoản",
  };
  return titles[code] ?? fallback;
}

function displayLabel(label: string): string {
  const labels: Record<string, string> = {
    "Chi tieu": "Chỉ tiêu",
    "Ma so": "Mã số",
    "Thuyet minh": "Thuyết minh",
    "Nam nay": "Năm nay",
    "Nam truoc": "Năm trước",
    "So cuoi nam": "Số cuối năm",
    "So dau nam": "Số đầu năm",
    "So tai khoan": "Số tài khoản",
    "Ten tai khoan": "Tên tài khoản",
    "Dau ky": "Đầu kỳ",
    "Phat sinh": "Phát sinh",
    "Cuoi ky": "Cuối kỳ",
    "No": "Nợ",
    "Co": "Có",
  };
  return labels[label] ?? label;
}

function displayMethodNote(note: string): string {
  if (note === "Theo phuong phap truc tiep") return "Theo phương pháp trực tiếp";
  return note;
}

function cellValue(column: FinancialStatementColumn, row: FinancialStatementRow): string | number | null {
  if (column.key === "label") return row.label;
  if (column.key === "code") return row.code;
  if (column.key === "note") return row.note;
  if (column.key === "account_number") return row.account_number;
  return row.values[column.key] ?? null;
}

function renderCell(column: FinancialStatementColumn, row: FinancialStatementRow) {
  const value = cellValue(column, row);
  if (column.type === "amount") {
    if (value == null || value === "") return "";
    const numeric = Number(value ?? 0);
    return <span className={numeric < 0 ? "fs-negative" : undefined}>{formatAmount(value)}</span>;
  }
  if (column.key === "label") {
    return <span style={{ paddingLeft: row.level * 14 }}>{value}</span>;
  }
  return value ?? "";
}

function EmptyRows({ columns }: { columns: FinancialStatementColumn[] }) {
  return (
    <tr>
      <td className="fs-empty-cell" colSpan={columns.length}>
        Không có dữ liệu báo cáo cho kỳ đã chọn.
      </td>
    </tr>
  );
}

export function FinancialStatementGrid({
  report,
  loading,
  error,
  onRetry,
  hiddenKeys,
  showHidden = false,
  onToggleHide,
}: Props) {
  const columns = report?.columns ?? [];
  const tableMinWidth = Math.max(
    columns.reduce((total, column) => total + column.width, 0),
    720,
  );
  const hidden = hiddenKeys ?? new Set<string>();
  const visibleRows = report
    ? showHidden
      ? report.rows
      : report.rows.filter((row) => !hidden.has(row.key))
    : [];

  if (error) {
    return (
      <div className="fs-state fs-state-error" role="alert">
        <strong>Không thể tải báo cáo</strong>
        <span>{error}</span>
        <button type="button" className="btn-secondary" onClick={onRetry}>
          Thử lại
        </button>
      </div>
    );
  }

  if (loading && !report) {
    return <div className="fs-state">Data Loading</div>;
  }

  if (!report) {
    return <div className="fs-state">Chọn báo cáo để xem dữ liệu.</div>;
  }

  return (
    <div className="fs-report-panel" aria-busy={loading}>
      <div className="fs-report-title">
        <h2>{displayTitle(report.report_code, report.title).toUpperCase()}</h2>
        {report.method_note && <span className="fs-method-note">{displayMethodNote(report.method_note)}</span>}
        <p>{report.subtitle}</p>
      </div>
      <div className="fs-grid-wrap">
        <table className="fs-grid" style={{ minWidth: tableMinWidth }}>
          <colgroup>
            {columns.map((column) => (
              <col key={column.key} style={{ width: column.width, minWidth: column.width }} />
            ))}
          </colgroup>
          <thead>
            {columns.some((column) => column.group) && (
              <tr>
                {columns.map((column) => (
                  <th key={`${column.key}-group`} className="fs-grid-group">
                    {column.group ? displayLabel(column.group) : ""}
                  </th>
                ))}
              </tr>
            )}
            <tr>
              {columns.map((column) => (
                <th key={column.key} className={`fs-align-${column.align}`}>
                  {displayLabel(column.label)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visibleRows.length === 0 ? (
              <EmptyRows columns={columns} />
            ) : (
              visibleRows.map((row) => {
                const isHidden = hidden.has(row.key);
                return (
                  <tr key={row.key} className={`fs-row-${row.kind}${isHidden ? " fs-row-hidden" : ""}`}>
                    {columns.map((column) => (
                      <td
                        key={column.key}
                        className={`fs-align-${column.align}${column.key === "label" ? " fs-label-cell" : ""}`}
                      >
                        {column.key === "label" && onToggleHide && (
                          <button
                            type="button"
                            className="fs-row-toggle"
                            title={isHidden ? "Bỏ ẩn dòng" : "Ẩn dòng"}
                            aria-label={isHidden ? "Bỏ ẩn dòng" : "Ẩn dòng"}
                            onClick={() => onToggleHide(row.key)}
                          >
                            {isHidden ? <Eye size={13} /> : <EyeOff size={13} />}
                          </button>
                        )}
                        {renderCell(column, row)}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
