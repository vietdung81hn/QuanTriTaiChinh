import { useMemo, useState } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type { CurrentUser } from "../../lib/api";
import { useTenant } from "../../lib/TenantContext";
import type { CondensedBsValue } from "../../types/financialStatements";
import { fetchCondensedBsCatalog, fetchCondensedBsPeriod } from "./api";

type ColumnDef = { key: string; label: string; periodYear: number; periodKey: string };

// 13 columns: prior full year + 12 months of the selected year (matches the Excel sheet).
function buildColumns(year: number): ColumnDef[] {
  const columns: ColumnDef[] = [
    { key: "prev", label: `${year - 1}`, periodYear: year - 1, periodKey: "annual" },
  ];
  for (let m = 1; m <= 12; m += 1) {
    const mm = String(m).padStart(2, "0");
    columns.push({ key: `m${mm}`, label: `T${m}`, periodYear: year, periodKey: `m${mm}` });
  }
  return columns;
}

// Composition segments — each set stacks to 100% of its denominator (Tổng tài sản / Tổng nguồn vốn).
const ASSET_SEGMENTS: { id: string; label: string; color: string }[] = [
  { id: "110", label: "Tiền & tương đương tiền", color: "#059669" },
  { id: "120", label: "Đầu tư TC ngắn hạn", color: "#2563eb" },
  { id: "130", label: "Phải thu ngắn hạn", color: "#f97316" },
  { id: "140", label: "Hàng tồn kho", color: "#7c3aed" },
  { id: "150", label: "TS ngắn hạn khác", color: "#14b8a6" },
  { id: "210", label: "Phải thu dài hạn", color: "#dc2626" },
  { id: "220", label: "Tài sản cố định", color: "#0891b2" },
  { id: "230", label: "Bất động sản đầu tư", color: "#ca8a04" },
  { id: "240", label: "TS dở dang dài hạn", color: "#be123c" },
  { id: "250", label: "Đầu tư TC dài hạn", color: "#4f46e5" },
  { id: "260", label: "TS dài hạn khác", color: "#64748b" },
];
// Capital-structure split at the section-total level so the bar always reconciles to
// 100% even when the source omits the liability breakdown (310/330) for a tenant.
const SOURCE_SEGMENTS: { id: string; label: string; color: string }[] = [
  { id: "300", label: "Nợ phải trả", color: "#dc2626" },
  { id: "400", label: "Vốn chủ sở hữu", color: "#7c3aed" },
];

const TREND_SEGMENTS: { id: string; label: string; color: string }[] = [
  { id: "100", label: "Tài sản ngắn hạn", color: "#2563eb" },
  { id: "200", label: "Tài sản dài hạn", color: "#0891b2" },
  { id: "300", label: "Nợ phải trả", color: "#dc2626" },
  { id: "400", label: "Vốn chủ sở hữu", color: "#7c3aed" },
];

function toNumber(value: number | string | null | undefined): number | null {
  if (value == null) return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

function formatPct(value: number | string | null | undefined): string {
  const n = toNumber(value);
  if (n == null) return "—";
  return `${(n * 100).toLocaleString("vi-VN", { maximumFractionDigits: 1 })}%`;
}

function formatChartPct(value: number | string | null | undefined): string {
  const n = toNumber(value);
  if (n == null) return "—";
  return `${n.toLocaleString("vi-VN", { maximumFractionDigits: 1 })}%`;
}

// Backend returns raw VND; the Excel sheet displays "triệu VND".
function formatMillions(value: number | string | null | undefined): string {
  const n = toNumber(value);
  if (n == null) return "—";
  return (n / 1_000_000).toLocaleString("vi-VN", { maximumFractionDigits: 1 });
}

function formatDashboardAmount(value: number | string | null | undefined): string {
  const n = toNumber(value);
  if (n == null) return "—";
  if (Math.abs(n) >= 1_000_000_000) {
    return `${(n / 1_000_000_000).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} Tỷ`;
  }
  return `${formatMillions(n)} tr`;
}

type ChartTooltipProps = {
  active?: boolean;
  label?: string;
  payload?: { dataKey?: string | number; value?: number; payload?: Record<string, unknown> }[];
  segments: { id: string; label: string; color: string }[];
};

function ChartTooltip({ active, label, payload, segments }: ChartTooltipProps) {
  if (!active || !payload?.length) return null;
  const point = payload[0]?.payload ?? {};
  return (
    <div className="fs-chart-tooltip">
      <strong>{label}</strong>
      {segments.map((seg) => {
        const pct = payload.find((entry) => entry.dataKey === seg.id)?.value;
        if (pct == null) return null;
        return (
          <div key={seg.id} className="fs-chart-tooltip-row">
            <span className="fs-chart-tooltip-swatch" style={{ background: seg.color }} />
            <span className="fs-chart-tooltip-label">{seg.label}</span>
            <span>
              {pct.toLocaleString("vi-VN", { maximumFractionDigits: 1 })}% · {formatMillions(point[`amt_${seg.id}`] as number)} tr
            </span>
          </div>
        );
      })}
    </div>
  );
}

type DonutSlice = { name: string; value: number; color: string };

const RADIAN = Math.PI / 180;

// Print the share (%) directly inside each slice; hide on tiny slices to avoid overlap.
function renderSliceLabel(props: {
  cx: number;
  cy: number;
  midAngle: number;
  innerRadius: number;
  outerRadius: number;
  percent: number;
}) {
  const { cx, cy, midAngle, innerRadius, outerRadius, percent } = props;
  if (percent < 0.05) return null;
  const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
  const x = cx + radius * Math.cos(-midAngle * RADIAN);
  const y = cy + radius * Math.sin(-midAngle * RADIAN);
  return (
    <text x={x} y={y} fill="#fff" textAnchor="middle" dominantBaseline="central" fontSize={11} fontWeight={700}>
      {(percent * 100).toFixed(1)}%
    </text>
  );
}

function DonutTooltip({
  active,
  payload,
  total,
}: {
  active?: boolean;
  payload?: { payload?: DonutSlice }[];
  total: number;
}) {
  if (!active || !payload?.length) return null;
  const slice = payload[0]?.payload;
  if (!slice) return null;
  const pct = total > 0 ? (slice.value / total) * 100 : 0;
  return (
    <div className="fs-chart-tooltip">
      <div className="fs-chart-tooltip-row">
        <span className="fs-chart-tooltip-swatch" style={{ background: slice.color }} />
        <span className="fs-chart-tooltip-label">{slice.name}</span>
        <span>
          {pct.toLocaleString("vi-VN", { maximumFractionDigits: 1 })}% · {formatMillions(slice.value)} tr
        </span>
      </div>
    </div>
  );
}

function CompositionDonut({ title, subtitle, slices }: { title: string; subtitle: string; slices: DonutSlice[] }) {
  const data = slices.filter((s) => s.value > 0);
  const total = data.reduce((sum, s) => sum + s.value, 0);
  return (
    <div className="chart-container">
      <h4 className="chart-title">
        {title} <span className="fs-unit-note">— {subtitle}</span>
      </h4>
      {data.length === 0 ? (
        <div className="fs-state" style={{ minHeight: 220 }}>
          Không có dữ liệu cho kỳ này.
        </div>
      ) : (
        <div style={{ position: "relative", height: 240 }}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                dataKey="value"
                innerRadius="42%"
                outerRadius="72%"
                cx="42%"
                labelLine={false}
                label={renderSliceLabel}
                isAnimationActive={false}
              >
                {data.map((slice) => (
                  <Cell key={slice.name} fill={slice.color} />
                ))}
              </Pie>
              <Tooltip content={<DonutTooltip total={total} />} />
              <Legend
                layout="vertical"
                align="right"
                verticalAlign="middle"
                wrapperStyle={{ maxHeight: 200, overflowY: "auto", fontSize: 11 }}
              />
            </PieChart>
          </ResponsiveContainer>
          <div
            style={{
              position: "absolute",
              top: "50%",
              left: "42%",
              transform: "translate(-50%, -50%)",
              textAlign: "center",
              pointerEvents: "none",
            }}
          >
            <div style={{ fontSize: 10, color: "#94a3b8", textTransform: "uppercase" }}>Tổng (tr)</div>
            <div style={{ fontSize: 12, fontWeight: 700, color: "#1e293b" }}>{formatMillions(total)}</div>
          </div>
        </div>
      )}
    </div>
  );
}

function MetricCard({
  label,
  value,
  subLabel,
  accent,
}: {
  label: string;
  value: string;
  subLabel: string;
  accent: string;
}) {
  return (
    <div className="fs-condensed-kpi-card" style={{ borderTopColor: accent }}>
      <div className="fs-condensed-kpi-label">{label}</div>
      <div className="fs-condensed-kpi-value">{value}</div>
      <div className="fs-condensed-kpi-sub" style={{ color: accent }}>
        {subLabel}
      </div>
    </div>
  );
}

export function CondensedBalanceSheetTab({ currentUser: _currentUser }: { currentUser: CurrentUser }) {
  const tenantId = useTenant() || undefined;
  const [year, setYear] = useState(() => new Date().getFullYear());

  const columns = useMemo(() => buildColumns(year), [year]);
  const yearOptions = useMemo(() => {
    const current = new Date().getFullYear();
    return Array.from({ length: 5 }, (_, i) => current + 1 - i);
  }, []);

  const catalogQuery = useQuery({
    queryKey: ["condensed-bs-catalog", tenantId],
    queryFn: () => fetchCondensedBsCatalog(tenantId),
  });

  const periodResults = useQueries({
    queries: columns.map((col) => ({
      queryKey: ["condensed-bs", tenantId, col.periodYear, col.periodKey],
      queryFn: () => fetchCondensedBsPeriod(col.periodYear, col.periodKey, tenantId),
    })),
  });

  const lines = catalogQuery.data?.items ?? [];

  function valueFor(colIndex: number, lineId: string): CondensedBsValue | undefined {
    return periodResults[colIndex]?.data?.values?.[lineId];
  }

  // Build per-column stacked-composition data: bar height = pct (%), with amount carried for the tooltip.
  function buildChartData(segments: { id: string }[]) {
    return columns.map((col, colIndex) => {
      const point: Record<string, number | string> = { name: col.label };
      for (const seg of segments) {
        const value = valueFor(colIndex, seg.id);
        const pct = toNumber(value?.pct);
        point[seg.id] = pct == null ? 0 : pct * 100;
        point[`amt_${seg.id}`] = toNumber(value?.amount) ?? 0;
      }
      return point;
    });
  }

  const assetChartData = useMemo(() => buildChartData(ASSET_SEGMENTS), [periodResults, columns]);
  const sourceChartData = useMemo(() => buildChartData(SOURCE_SEGMENTS), [periodResults, columns]);
  const trendChartData = useMemo(() => buildChartData(TREND_SEGMENTS), [periodResults, columns]);

  // Latest column that has data (future months come back as 0); used as the donut default.
  const latestKeyWithData = useMemo(() => {
    for (let i = columns.length - 1; i >= 0; i -= 1) {
      if (toNumber(periodResults[i]?.data?.values?.["270"]?.amount)) return columns[i].key;
    }
    return columns[0]?.key;
  }, [periodResults, columns]);

  const [pickedKey, setPickedKey] = useState<string | undefined>(undefined);
  const donutKey = pickedKey ?? latestKeyWithData;
  const donutIndex = Math.max(0, columns.findIndex((col) => col.key === donutKey));
  const donutLabel = columns[donutIndex]?.label ?? "";

  // Donut slices for the selected period: value = amount, so recharts' percent equals the share.
  function buildDonutSlices(segments: { id: string; label: string; color: string }[]): DonutSlice[] {
    return segments.map((seg) => ({
      name: seg.label,
      value: toNumber(valueFor(donutIndex, seg.id)?.amount) ?? 0,
      color: seg.color,
    }));
  }

  const assetSlices = buildDonutSlices(ASSET_SEGMENTS);
  const sourceSlices = buildDonutSlices(SOURCE_SEGMENTS);

  // Plot only segments that carry data in at least one period, so the line chart stays readable.
  const trendLines = TREND_SEGMENTS.filter((seg) => trendChartData.some((p) => Number(p[seg.id]) > 0));

  function selectedValue(lineId: string): CondensedBsValue | undefined {
    return valueFor(donutIndex, lineId);
  }

  const totalAssets = toNumber(selectedValue("270")?.amount) ?? 0;
  const shortAssets = toNumber(selectedValue("100")?.amount) ?? 0;
  const longAssets = toNumber(selectedValue("200")?.amount) ?? 0;
  const liabilities = toNumber(selectedValue("300")?.amount) ?? 0;
  const equity = toNumber(selectedValue("400")?.amount) ?? 0;
  const totalSources = liabilities + equity || totalAssets;

  const assetBarData = ASSET_SEGMENTS.map((seg) => {
    const value = selectedValue(seg.id);
    return {
      id: seg.id,
      name: seg.label,
      pct: (toNumber(value?.pct) ?? 0) * 100,
      amount: toNumber(value?.amount) ?? 0,
      color: seg.color,
    };
  }).filter((item) => item.pct > 0 || item.amount > 0);

  const kpiCards = [
    { label: "Tổng tài sản", value: formatDashboardAmount(totalAssets), subLabel: "100% cơ cấu tài sản", accent: "#2563eb" },
    {
      label: "Tài sản ngắn hạn",
      value: formatDashboardAmount(shortAssets),
      subLabel: formatPct(selectedValue("100")?.pct),
      accent: "#059669",
    },
    {
      label: "Tài sản dài hạn",
      value: formatDashboardAmount(longAssets),
      subLabel: formatPct(selectedValue("200")?.pct),
      accent: "#0891b2",
    },
    {
      label: "Nợ phải trả",
      value: formatDashboardAmount(liabilities),
      subLabel: totalSources > 0 ? formatPct(liabilities / totalSources) : "—",
      accent: "#dc2626",
    },
    {
      label: "Vốn chủ sở hữu",
      value: formatDashboardAmount(equity),
      subLabel: totalSources > 0 ? formatPct(equity / totalSources) : "—",
      accent: "#7c3aed",
    },
  ];

  return (
    <div className="fs-report-panel">
      <div className="fs-report-title">
        <h2>DASHBOARD CĐKT RÚT GỌN THEO CƠ CẤU</h2>
        <div className="fs-ratios-toolbar">
          <span className="fs-unit-note">Đơn vị: % · số tiền tooltip: triệu VND</span>
          <div className="fs-condensed-controls">
            <label>
              Năm tài chính
              <select value={year} onChange={(event) => setYear(Number(event.target.value))}>
                {yearOptions.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Kỳ xem cơ cấu
              <select value={donutKey} onChange={(event) => setPickedKey(event.target.value)}>
                {columns.map((col) => (
                  <option key={col.key} value={col.key}>
                    {col.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </div>

      {catalogQuery.isLoading ? (
        <div className="fs-state">Đang tải cấu trúc bảng…</div>
      ) : catalogQuery.isError ? (
        <div className="fs-state fs-state-error" role="alert">
          Không tải được cấu trúc bảng cân đối rút gọn.
        </div>
      ) : (
        <>
          <div className="fs-condensed-kpi-grid">
            {kpiCards.map((card) => (
              <MetricCard key={card.label} {...card} />
            ))}
          </div>

          <div className="chart-pair fs-condensed-top-charts">
            <div className="chart-container">
              <h4 className="chart-title">Tỷ trọng theo nhóm tài sản — {donutLabel}</h4>
              {assetBarData.length === 0 ? (
                <div className="fs-state" style={{ minHeight: 240 }}>
                  Không có dữ liệu cho kỳ này.
                </div>
              ) : (
                <div className="chart-flex-fill" style={{ height: Math.max(240, assetBarData.length * 34) }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={assetBarData} layout="vertical" margin={{ top: 4, right: 36, left: 118, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                      <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} />
                      <YAxis type="category" dataKey="name" width={116} tick={{ fontSize: 11 }} />
                      <Tooltip
                        formatter={(value, _name, item) => [
                          `${formatChartPct(value as number)} · ${formatMillions(item.payload?.amount as number)} tr`,
                          "Tỷ trọng",
                        ]}
                      />
                      <Bar dataKey="pct" radius={[0, 4, 4, 0]} isAnimationActive={false}>
                        {assetBarData.map((item) => (
                          <Cell key={item.id} fill={item.color} />
                        ))}
                        <LabelList dataKey="pct" position="right" formatter={(value: number) => formatChartPct(value)} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
            <CompositionDonut title="Cơ cấu Nguồn vốn" subtitle={donutLabel} slices={sourceSlices} />
          </div>

          <div className="chart-container">
            <h4 className="chart-title">Xu hướng tỷ trọng theo thời gian</h4>
            <div className="chart-flex-fill" style={{ height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendChartData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis unit="%" tick={{ fontSize: 11 }} domain={[0, 100]} />
                  <Tooltip content={<ChartTooltip segments={trendLines} />} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  {trendLines.map((seg) => (
                    <Line
                      key={seg.id}
                      type="monotone"
                      dataKey={seg.id}
                      name={seg.label}
                      stroke={seg.color}
                      strokeWidth={2}
                      dot={{ r: 2 }}
                      activeDot={{ r: 4 }}
                      isAnimationActive={false}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <h4 className="fs-condensed-table-title">Chi tiết tỷ trọng theo mã số</h4>
          <div className="fs-grid-wrap">
            <table className="fs-grid fs-ratios-grid">
              <thead>
                <tr>
                  <th className="fs-align-left">Chỉ tiêu</th>
                  <th className="fs-align-center">Mã</th>
                  {columns.map((col, index) => (
                    <th key={col.key} className="fs-align-right">
                      {col.label}
                      {periodResults[index]?.isLoading ? <span className="fs-col-spinner" /> : null}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {lines.map((line) => {
                  const rowClass =
                    line.kind === "section" || line.kind === "total" ? "fs-row-section" : "fs-row-detail";
                  return (
                    <tr key={line.id} className={rowClass}>
                      <td className="fs-align-left" style={{ paddingLeft: 8 + line.level * 14 }}>
                        {line.label}
                      </td>
                      <td className="fs-align-center">{line.code ?? ""}</td>
                      {columns.map((col, colIndex) => (
                        <td key={col.key} className="fs-align-right">
                          {periodResults[colIndex]?.isLoading ? "…" : formatPct(valueFor(colIndex, line.id)?.pct)}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
