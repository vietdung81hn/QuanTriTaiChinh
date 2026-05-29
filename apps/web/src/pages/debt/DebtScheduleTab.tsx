import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { DebtScheduleKpi } from "./DebtScheduleKpi";
import { DebtCalendar } from "./DebtCalendar";
import { DebtWeekView } from "./DebtWeekView";
import { fetchDebtScheduleKpi, fetchDebtScheduleEvents } from "./api";
import type { DebtFilter } from "../../types/debt";

type DebtType = NonNullable<DebtFilter["debt_type"]>;

type Props = {
  year: number;
  month: number;
  debtType: DebtType;
  tenantId?: string;
  onMonthChange: (year: number, month: number) => void;
  onDebtTypeChange: (dt: DebtType) => void;
};

type CalView = "month" | "week";

function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function getSundayOf(d: Date): string {
  const copy = new Date(d);
  copy.setDate(copy.getDate() - copy.getDay());
  return toDateKey(copy);
}

const BTN: React.CSSProperties = {
  padding: "4px 12px",
  border: "1px solid #e5e7eb",
  background: "#fff",
  color: "#374151",
  borderRadius: 6,
  cursor: "pointer",
  fontSize: 13,
};

const BTN_ACTIVE: React.CSSProperties = {
  ...BTN,
  background: "#f97316",
  color: "#fff",
  borderColor: "#f97316",
  fontWeight: 600,
};

const NAV_BTN: React.CSSProperties = {
  padding: "4px 10px",
  border: "1px solid #e5e7eb",
  background: "#fff",
  color: "#374151",
  borderRadius: 6,
  cursor: "pointer",
  fontSize: 14,
  lineHeight: 1,
};

export function DebtScheduleTab({ year, month, debtType, tenantId, onMonthChange, onDebtTypeChange }: Props) {
  const [calView, setCalView] = useState<CalView>("month");
  const [weekStart, setWeekStart] = useState<string>(() => getSundayOf(new Date()));

  function navigateMonth(direction: 1 | -1) {
    let y = year;
    let m = month + direction;
    if (m > 12) { y++; m = 1; }
    if (m < 1)  { y--; m = 12; }
    onMonthChange(y, m);
  }

  function navigateWeek(direction: 1 | -1) {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + direction * 7);
    setWeekStart(toDateKey(d));
  }

  function handleToday() {
    const today = new Date();
    onMonthChange(today.getFullYear(), today.getMonth() + 1);
    setWeekStart(getSundayOf(today));
  }

  function handlePrev() { calView === "month" ? navigateMonth(-1) : navigateWeek(-1); }
  function handleNext() { calView === "month" ? navigateMonth(1) : navigateWeek(1); }

  const periodLabel = calView === "month"
    ? `Tháng ${month}, ${year}`
    : (() => {
        const start = new Date(weekStart);
        const end = new Date(weekStart);
        end.setDate(end.getDate() + 6);
        return `${start.getDate()}/${start.getMonth() + 1} – ${end.getDate()}/${end.getMonth() + 1}, ${end.getFullYear()}`;
      })();

  const kpiQuery = useQuery({
    queryKey: ["debt-schedule-kpi", year, month, debtType, tenantId],
    queryFn: () => fetchDebtScheduleKpi({ year, month, debtType }, tenantId),
  });

  const eventsQuery = useQuery({
    queryKey: ["debt-schedule-events", year, month, debtType, calView, weekStart, tenantId],
    queryFn: () =>
      fetchDebtScheduleEvents(
        { year, month, debtType, view: calView, weekStart: calView === "week" ? weekStart : undefined },
        tenantId,
      ),
  });

  const DEBT_TYPES: { key: DebtType; label: string }[] = [
    { key: "all", label: "Tất cả" },
    { key: "receivable", label: "Phải thu" },
    { key: "payable", label: "Phải trả" },
  ];

  return (
    <div className="tab-content">
      {/* T035: KPI row */}
      <DebtScheduleKpi data={kpiQuery.data} loading={kpiQuery.isLoading} />

      {/* T038 + T039 + T040: Controls row */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "14px 0 10px", flexWrap: "wrap" }}>
        {/* T039: Tháng | Tuần segmented control */}
        <div style={{ display: "flex", border: "1px solid #e5e7eb", borderRadius: 6, overflow: "hidden" }}>
          <button
            style={calView === "month" ? BTN_ACTIVE : BTN}
            onClick={() => setCalView("month")}
          >
            Tháng
          </button>
          <button
            style={calView === "week" ? BTN_ACTIVE : { ...BTN, borderLeft: "1px solid #e5e7eb" }}
            onClick={() => setCalView("week")}
          >
            Tuần
          </button>
        </div>

        {/* T038: Month / week navigation */}
        <button style={NAV_BTN} onClick={handlePrev}>‹</button>
        <span style={{ fontWeight: 600, fontSize: 13, minWidth: 160, textAlign: "center" }}>
          {periodLabel}
        </span>
        <button style={NAV_BTN} onClick={handleNext}>›</button>
        <button style={{ ...BTN, marginLeft: 4 }} onClick={handleToday}>Hôm nay</button>

        <div style={{ flex: 1 }} />

        {/* T040: Debt type quick filter */}
        <div style={{ display: "flex", gap: 4 }}>
          {DEBT_TYPES.map(({ key, label }) => (
            <button
              key={key}
              style={debtType === key ? BTN_ACTIVE : BTN}
              onClick={() => onDebtTypeChange(key)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* T036 / T037: Calendar or week view */}
      {eventsQuery.isLoading ? (
        <div className="loading" style={{ padding: 40, textAlign: "center", color: "#9ca3af" }}>
          Đang tải lịch...
        </div>
      ) : eventsQuery.isError ? (
        <div style={{ padding: 40, textAlign: "center", color: "#ef4444" }}>
          Không thể tải lịch công nợ.{" "}
          <button style={BTN} onClick={() => eventsQuery.refetch()}>Làm mới</button>
        </div>
      ) : calView === "month" ? (
        <DebtCalendar events={eventsQuery.data ?? []} year={year} month={month} />
      ) : (
        <DebtWeekView events={eventsQuery.data ?? []} weekStart={weekStart} />
      )}
    </div>
  );
}
