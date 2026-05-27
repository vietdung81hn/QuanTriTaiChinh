import type { DataRow, ForecastRow, SumRow } from "../../types/forecast";

export type CategoryPoint = {
  name: string;
  kh: number;
  tt: number;
  rate: number;
};

export type MonthPoint = {
  month: number;
  inflowKh: number;
  inflowTt: number;
  outflowKh: number;
  outflowTt: number;
  netKh: number;
  netTt: number;
  cumNetKh: number;
  cumNetTt: number;
};

export type ForecastKpis = {
  inflowKh: number;
  inflowTt: number;
  inflowRate: number;
  outflowKh: number;
  outflowTt: number;
  outflowRate: number;
  netKh: number;
  netTt: number;
  netRate: number;
};

export type ForecastDashboardData = {
  kpis: ForecastKpis;
  byMonth: MonthPoint[];
  inflowCategories: CategoryPoint[];
  outflowCategories: CategoryPoint[];
  hasInflow: boolean;
  hasOutflow: boolean;
};

const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

function safeRate(tt: number, kh: number): number {
  return kh === 0 ? 0 : tt / kh;
}

function getRangeDataRows(rows: ForecastRow[], sumRow: SumRow): DataRow[] {
  const sumIdx = rows.findIndex((r) => r.id === sumRow.id);
  let prevSumIdx = -1;
  for (let i = sumIdx - 1; i >= 0; i--) {
    if (rows[i].rowType === "sum") { prevSumIdx = i; break; }
  }
  return rows
    .slice(prevSumIdx + 1, sumIdx)
    .filter((r): r is DataRow => r.rowType === "data")
    .filter((r) => !sumRow.excludedRowIds.includes(r.id));
}

function getFlowDataRows(rows: ForecastRow[], flowType: "thu" | "chi"): DataRow[] {
  const result: DataRow[] = [];
  for (const row of rows) {
    if (row.rowType === "sum" && row.flowType === flowType) {
      result.push(...getRangeDataRows(rows, row));
    }
  }
  return result;
}

// year: the year of the full-year plan being shown on the dashboard.
// amounts/actuals keys are period_key = year*100+month (e.g. 202501).
function sumRange(dataRows: DataRow[], field: "amounts" | "actuals", year: number, fromMonth: number, toMonth: number): number {
  let total = 0;
  for (const row of dataRows) {
    for (let m = fromMonth; m <= toMonth; m++) {
      total += row[field][year * 100 + m] ?? 0;
    }
  }
  return total;
}

export function computeDashboard(rows: ForecastRow[], year: number, upToMonth: number): ForecastDashboardData {
  const clamp = Math.min(12, Math.max(1, upToMonth));

  const inflowDataRows = getFlowDataRows(rows, "thu");
  const outflowDataRows = getFlowDataRows(rows, "chi");

  const hasInflow = rows.some((r) => r.rowType === "sum" && r.flowType === "thu");
  const hasOutflow = rows.some((r) => r.rowType === "sum" && r.flowType === "chi");

  const inflowCategories: CategoryPoint[] = inflowDataRows.map((r) => {
    const kh = sumRange([r], "amounts", year, 1, clamp);
    const tt = sumRange([r], "actuals", year, 1, clamp);
    return { name: r.listItemName || r.listItemId, kh, tt, rate: safeRate(tt, kh) };
  });

  const outflowCategories: CategoryPoint[] = outflowDataRows.map((r) => {
    const kh = sumRange([r], "amounts", year, 1, clamp);
    const tt = sumRange([r], "actuals", year, 1, clamp);
    return { name: r.listItemName || r.listItemId, kh, tt, rate: safeRate(tt, kh) };
  });

  let cumNetKh = 0;
  let cumNetTt = 0;
  const byMonth: MonthPoint[] = MONTHS.map((m) => {
    const inflowKh = sumRange(inflowDataRows, "amounts", year, m, m);
    const inflowTt = sumRange(inflowDataRows, "actuals", year, m, m);
    const outflowKh = sumRange(outflowDataRows, "amounts", year, m, m);
    const outflowTt = sumRange(outflowDataRows, "actuals", year, m, m);
    const netKh = inflowKh - outflowKh;
    const netTt = inflowTt - outflowTt;
    cumNetKh += netKh;
    cumNetTt += netTt;
    return { month: m, inflowKh, inflowTt, outflowKh, outflowTt, netKh, netTt, cumNetKh, cumNetTt };
  });

  const inflowKh = sumRange(inflowDataRows, "amounts", year, 1, clamp);
  const inflowTt = sumRange(inflowDataRows, "actuals", year, 1, clamp);
  const outflowKh = sumRange(outflowDataRows, "amounts", year, 1, clamp);
  const outflowTt = sumRange(outflowDataRows, "actuals", year, 1, clamp);
  const netKh = inflowKh - outflowKh;
  const netTt = inflowTt - outflowTt;

  const kpis: ForecastKpis = {
    inflowKh, inflowTt, inflowRate: safeRate(inflowTt, inflowKh),
    outflowKh, outflowTt, outflowRate: safeRate(outflowTt, outflowKh),
    netKh, netTt, netRate: netKh === 0 ? 0 : netTt / Math.abs(netKh),
  };

  return { kpis, byMonth, inflowCategories, outflowCategories, hasInflow, hasOutflow };
}
