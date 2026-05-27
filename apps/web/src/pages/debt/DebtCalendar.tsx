import type { DebtScheduleEvent } from "../../types/debt";
import { DebtEventChip } from "./DebtEventChip";

type Props = {
  events: DebtScheduleEvent[];
  year: number;
  month: number;
};

const DAY_NAMES = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function buildMonthGrid(year: number, month: number): { date: Date; inMonth: boolean }[] {
  const firstDayOfWeek = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();
  const cells: { date: Date; inMonth: boolean }[] = [];

  for (let i = firstDayOfWeek; i > 0; i--) {
    cells.push({ date: new Date(year, month - 1, 1 - i), inMonth: false });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ date: new Date(year, month - 1, d), inMonth: true });
  }
  let nextDay = 1;
  while (cells.length % 7 !== 0) {
    cells.push({ date: new Date(year, month, nextDay++), inMonth: false });
  }
  return cells;
}

export function DebtCalendar({ events, year, month }: Props) {
  const todayKey = toDateKey(new Date());
  const cells = buildMonthGrid(year, month);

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
      {DAY_NAMES.map((name) => (
        <div
          key={name}
          style={{
            background: "#f9fafb",
            padding: "6px 8px",
            textAlign: "center",
            fontWeight: 600,
            fontSize: 12,
            color: name === "CN" ? "#ef4444" : "#374151",
          }}
        >
          {name}
        </div>
      ))}

      {/* Day cells */}
      {cells.map(({ date, inMonth }, i) => {
        const key = toDateKey(date);
        const dayEvents = byDate.get(key) ?? [];
        const isToday = key === todayKey;
        const isSunday = date.getDay() === 0;

        return (
          <div
            key={`${key}-${i}`}
            style={{
              background: "#fff",
              minHeight: 80,
              padding: "4px 6px",
              verticalAlign: "top",
            }}
          >
            <div
              style={{
                textAlign: "right",
                fontSize: 12,
                fontWeight: isToday ? 700 : 400,
                color: isToday
                  ? "#fff"
                  : !inMonth
                    ? "#d1d5db"
                    : isSunday
                      ? "#ef4444"
                      : "#374151",
                ...(isToday
                  ? {
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: 22,
                      height: 22,
                      background: "#2563eb",
                      borderRadius: "50%",
                      float: "right",
                    }
                  : {}),
              }}
            >
              {date.getDate()}
            </div>
            <div style={{ clear: "both", marginTop: 2 }}>
              {dayEvents.map((ev, j) => (
                <DebtEventChip key={`${ev.due_date}-${j}`} event={ev} />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
