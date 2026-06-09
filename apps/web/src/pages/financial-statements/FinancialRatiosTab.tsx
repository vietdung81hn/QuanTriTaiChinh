import { useMemo, useState } from "react";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";

import type { CurrentUser } from "../../lib/api";
import { useTenant } from "../../lib/TenantContext";
import type { RatioDef } from "../../types/financialStatements";
import { fetchRatioCatalog, fetchRatioPeriod, saveRatioInputs } from "./api";

const EDIT_INPUTS_PERM = "financial_statements.edit_ratio_inputs";

type ColumnDef = { key: string; label: string; periodYear: number; periodKey: string };

function buildColumns(year: number): ColumnDef[] {
  const columns: ColumnDef[] = [
    { key: `prev`, label: `${year - 1}`, periodYear: year - 1, periodKey: "annual" },
  ];
  for (let m = 1; m <= 12; m += 1) {
    const mm = String(m).padStart(2, "0");
    columns.push({ key: `m${mm}`, label: `T${m}`, periodYear: year, periodKey: `m${mm}` });
  }
  return columns;
}

function formatRatio(value: number | string | null | undefined, unit: string): string {
  if (value == null) return "—";
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return "—";
  if (unit === "%") return `${(n * 100).toLocaleString("vi-VN", { maximumFractionDigits: 1 })}%`;
  if (unit === "Đồng") return n.toLocaleString("vi-VN", { maximumFractionDigits: 0 });
  if (unit === "Ngày") return n.toLocaleString("vi-VN", { maximumFractionDigits: 1 });
  return n.toLocaleString("vi-VN", { maximumFractionDigits: 2 });
}

export function FinancialRatiosTab({ currentUser }: { currentUser: CurrentUser }) {
  const tenantId = useTenant() || undefined;
  const queryClient = useQueryClient();
  const [year, setYear] = useState(() => new Date().getFullYear());
  const canEdit = currentUser.is_internal_admin || currentUser.permissions.includes(EDIT_INPUTS_PERM);

  const columns = useMemo(() => buildColumns(year), [year]);
  const yearOptions = useMemo(() => {
    const current = new Date().getFullYear();
    return Array.from({ length: 5 }, (_, i) => current + 1 - i);
  }, []);

  const catalogQuery = useQuery({
    queryKey: ["ratio-catalog", tenantId],
    queryFn: () => fetchRatioCatalog(tenantId),
  });

  const periodResults = useQueries({
    queries: columns.map((col) => ({
      queryKey: ["ratio-period", tenantId, col.periodYear, col.periodKey],
      queryFn: () => fetchRatioPeriod(col.periodYear, col.periodKey, tenantId),
    })),
  });

  const inputMutation = useMutation({
    mutationFn: ({ col, value }: { col: ColumnDef; value: number }) =>
      saveRatioInputs(col.periodYear, col.periodKey, { price: value }, tenantId),
    onSuccess: (_data, { col }) =>
      queryClient.invalidateQueries({ queryKey: ["ratio-period", tenantId, col.periodYear, col.periodKey] }),
  });

  const ratios = catalogQuery.data?.items ?? [];

  function handlePriceCommit(col: ColumnDef, raw: string, current: number | string | undefined) {
    const parsed = Number(raw.replace(/[.\s]/g, "").replace(/,/g, "."));
    if (!Number.isFinite(parsed) || parsed === Number(current)) return;
    inputMutation.mutate({ col, value: parsed });
  }

  // Group ratios into section blocks for rendering group header rows.
  const rendered: { groupHeader?: string; ratio?: RatioDef }[] = [];
  let lastGroup = "";
  for (const ratio of ratios) {
    if (ratio.group !== lastGroup) {
      rendered.push({ groupHeader: ratio.group });
      lastGroup = ratio.group;
    }
    rendered.push({ ratio });
  }

  return (
    <div className="fs-report-panel">
      <div className="fs-report-title">
        <h2>HỆ THỐNG CHỈ TIÊU, TỶ SỐ PHÂN TÍCH TÀI CHÍNH</h2>
        <div className="fs-ratios-toolbar">
          <label>
            Năm tài chính{" "}
            <select value={year} onChange={(event) => setYear(Number(event.target.value))}>
              {yearOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {catalogQuery.isLoading ? (
        <div className="fs-state">Đang tải danh mục chỉ tiêu…</div>
      ) : catalogQuery.isError ? (
        <div className="fs-state fs-state-error" role="alert">
          Không tải được danh mục chỉ tiêu.
        </div>
      ) : (
        <div className="fs-grid-wrap">
          <table className="fs-grid fs-ratios-grid">
            <thead>
              <tr>
                <th className="fs-align-left">Chỉ tiêu, tỷ số tài chính</th>
                <th className="fs-align-center">Đ.vị</th>
                <th className="fs-align-left">Tiêu chuẩn</th>
                {columns.map((col, index) => (
                  <th key={col.key} className="fs-align-right">
                    {col.label}
                    {periodResults[index]?.isLoading ? <span className="fs-col-spinner" /> : null}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rendered.map((entry, rowIndex) => {
                if (entry.groupHeader) {
                  return (
                    <tr key={`g-${rowIndex}`} className="fs-row-section">
                      <td className="fs-align-left" colSpan={3 + columns.length}>
                        {entry.groupHeader}
                      </td>
                    </tr>
                  );
                }
                const ratio = entry.ratio!;
                return (
                  <tr key={ratio.id} className="fs-row-detail">
                    <td className="fs-align-left">{ratio.label}</td>
                    <td className="fs-align-center">{ratio.unit}</td>
                    <td className="fs-align-left fs-ratio-benchmark">{ratio.benchmark}</td>
                    {columns.map((col, colIndex) => {
                      const result = periodResults[colIndex];
                      if (ratio.manual && canEdit) {
                        const manualValue = result?.data?.manual?.[ratio.id];
                        return (
                          <td key={col.key} className="fs-align-right">
                            <input
                              key={`${col.key}-${col.periodYear}-${manualValue ?? "na"}`}
                              className="fs-ratio-input"
                              type="text"
                              defaultValue={manualValue ?? ""}
                              disabled={result?.isLoading || inputMutation.isPending}
                              onBlur={(event) => handlePriceCommit(col, event.target.value, manualValue)}
                              onKeyDown={(event) => {
                                if (event.key === "Enter") (event.target as HTMLInputElement).blur();
                              }}
                            />
                          </td>
                        );
                      }
                      return (
                        <td key={col.key} className="fs-align-right">
                          {result?.isLoading ? "…" : formatRatio(result?.data?.values?.[ratio.id], ratio.unit)}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
