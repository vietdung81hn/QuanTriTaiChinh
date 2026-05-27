import type { DebtScheduleEvent } from "../../types/debt";
import { DebtEventChip } from "./DebtEventChip";

type Props = {
  events: DebtScheduleEvent[];
  weekStart: string;
};

const DAY_NAMES = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function buildWeekDays(weekStart: string): Date[] {
  const start = new Date(weekStart);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    return d;
  });
}

export function DebtWeekView({ events, weekStart }: Props) {
  const todayKey = toDateKey(new Date());
  const days = buildWeekDays(weekStart);

  const byDate = new Map<string, DebtScheduleEvent[]>();
  for (const ev of events) {
    const list = byDate.get(ev.due_date) ?? [];
    list.push(ev);
    byDate.set(ev.due_date, list);
  }

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(7, 1fr)",
        gap: 1,
        background: "#e5e7eb",
        border: "1px solid #e5e7eb",
        borderRadius: 8,
        overflow: "hidden",
      }}
    >
      {/* Header row */}
      {days.map((day) => {
        const key = toDateKey(day);
        const isToday = key === todayKey;
        const isSunday = day.getDay() === 0;
        return (
          <div
            key={`h-${key}`}
            style={{
              background: isToday ? "#eff6ff" : "#f9fafb",
              padding: "8px",
              textAlign: "center",
              borderBottom: isToday ? "2px solid #2563eb" : undefined,
            }}
          >
            <div
              style={{
                fontWeight: 600,
                fontSize: 12,
                color: isSunday ? "#ef4444" : "#374151",
              }}
            >
              {DAY_NAMES[day.getDay()]}
            </div>
            <div
              style={{
                fontSize: 11,
                color: isToday ? "#2563eb" : "#6b7280",
                fontWeight: isToday ? 700 : 400,
              }}
            >
              {day.getDate()}/{day.getMonth() + 1}
            </div>
          </div>
        );
      })}

      {/* Content row */}
      {days.map((day) => {
        const key = toDateKey(day);
        const dayEvents = byDate.get(key) ?? [];
        return (
          <div
            key={`c-${key}`}
            style={{ background: "#fff", minHeight: 120, padding: "6px 4px" }}
          >
            {dayEvents.length === 0 ? (
              <div style={{ fontSize: 11, color: "#d1d5db", textAlign: "center", paddingTop: 8 }}>—</div>
            ) : (
              dayEvents.map((ev, j) => (
                <DebtEventChip key={`${ev.due_date}-${j}`} event={ev} />
              ))
            )}
          </div>
        );
      })}
    </div>
  );
}
