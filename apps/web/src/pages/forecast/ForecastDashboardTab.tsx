import { useQuery } from "@tanstack/react-query";
import { fetchForecastPlan } from "./api";
import { serverToRows } from "./ForecastPlanTab";
import { computeDashboard } from "./forecastDashboard";
import { ForecastKpiCards } from "./ForecastKpiCards";
import { ForecastMonthlyBarChart } from "./ForecastMonthlyBarChart";
import { ForecastDonutChart } from "./ForecastDonutChart";
import { ForecastCompletionChart } from "./ForecastCompletionChart";
import { ForecastComboChart } from "./ForecastComboChart";

type Props = {
  year: number;
  tenantId?: string;
  upToMonth: number;
};

export function ForecastDashboardTab({ year, tenantId, upToMonth }: Props) {
  const planQuery = useQuery({
    queryKey: ["forecast-plan", year, 1, year, 12, tenantId],
    queryFn: () => fetchForecastPlan(year, 1, year, 12, tenantId),
  });

  if (planQuery.isLoading) {
    return (
      <div className="tab-content">
        <ForecastKpiCards kpis={null} loading monthLabel="..." />
        <div className="loading" style={{ textAlign: "center", padding: 40 }}>Đang tải dữ liệu...</div>
      </div>
    );
  }

  if (planQuery.isError) {
    return (
      <div className="tab-content">
        <div className="error-msg">Lỗi tải dữ liệu: {String((planQuery.error as any)?.message)}</div>
      </div>
    );
  }

  const planData = planQuery.data;
  if (!planData || planData.rows.length === 0) {
    return (
      <div className="tab-content">
        <div style={{ textAlign: "center", padding: 60, color: "#64748b" }}>
          <p style={{ fontSize: 15 }}>Chưa có kế hoạch năm {year}.</p>
          <p style={{ fontSize: 13 }}>Hãy tạo kế hoạch ở tab <strong>Kế Hoạch</strong>, sau đó bấm nút <em>[Thu]</em> / <em>[Chi]</em> trên từng dòng (hoặc trên dòng SUM tiêu đề nhóm) rồi lưu lại để dashboard tổng hợp.</p>
        </div>
      </div>
    );
  }

  const rows = serverToRows(planData);
  const dash = computeDashboard(rows, year, upToMonth);

  const monthLabel = upToMonth >= 12 ? "Lũy kế năm" : `Lũy kế T1–T${upToMonth}`;

  return (
    <div className="tab-content">
      {!dash.hasInflow && (
        <div className="error-msg" style={{ marginBottom: 12 }}>
          Chưa có dòng nào được đánh dấu <strong>Thu</strong>. Vào tab <strong>Kế Hoạch</strong>, bấm nút <em>[Thu]</em> trên dòng dữ liệu (hoặc dòng SUM tiêu đề nhóm) rồi lưu lại.
        </div>
      )}
      {!dash.hasOutflow && (
        <div className="error-msg" style={{ marginBottom: 12 }}>
          Chưa có dòng nào được đánh dấu <strong>Chi</strong>. Vào tab <strong>Kế Hoạch</strong>, bấm nút <em>[Chi]</em> trên dòng dữ liệu (hoặc dòng SUM tiêu đề nhóm) rồi lưu lại.
        </div>
      )}

      <ForecastKpiCards kpis={dash.kpis} loading={false} monthLabel={monthLabel} />

      <div className="chart-pair" style={{ marginTop: 16, marginBottom: 16 }}>
        <ForecastMonthlyBarChart
          title="Dự báo Thu (12 Tháng)"
          data={dash.byMonth}
          mode="inflow"
        />
        <ForecastDonutChart
          title="Tỷ trọng Thu"
          data={dash.inflowCategories}
          colorSet="inflow"
        />
      </div>

      <div className="chart-pair" style={{ marginBottom: 16 }}>
        <ForecastMonthlyBarChart
          title="Dự báo Chi (12 Tháng)"
          data={dash.byMonth}
          mode="outflow"
        />
        <ForecastDonutChart
          title="Tỷ trọng Chi"
          data={dash.outflowCategories}
          colorSet="outflow"
        />
      </div>

      <div className="chart-pair" style={{ marginBottom: 16 }}>
        <ForecastCompletionChart
          title="Tỷ lệ hoàn thành dự báo thu"
          data={dash.inflowCategories}
        />
        <ForecastCompletionChart
          title="Tỷ lệ chi theo kế hoạch chi"
          data={dash.outflowCategories}
        />
      </div>

      <ForecastComboChart data={dash.byMonth} />
    </div>
  );
}
