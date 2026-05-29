import type { DebtScheduleEvent } from "../../types/debt";
import { formatVNDAbbrev } from "../cashflow/utils";

export function DebtEventChip({ event }: { event: DebtScheduleEvent }) {
  const style: React.CSSProperties = event.is_overdue
    ? { background: "#fef2f2", color: "#dc2626", borderColor: "#fca5a5" }
    : event.debt_type === "receivable"
      ? { background: "#eff6ff", color: "#1d4ed8", borderColor: "#bfdbfe" }
      : { background: "#fff7ed", color: "#c2410c", borderColor: "#fdba74" };

  const name = event.account_object_name ?? "—";
  const amount = formatVNDAbbrev(event.amount);
  const desc = event.description ?? "";
  const tooltip = desc ? `${name} · ${amount} · ${desc}` : `${name} · ${amount}`;

  const lineStyle: React.CSSProperties = {
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  };

  return (
    <div
      style={{
        ...style,
        border: "1px solid",
        borderRadius: 4,
        padding: "2px 5px",
        fontSize: 10,
        lineHeight: 1.3,
        margin: "1px 0",
        cursor: "default",
      }}
      title={tooltip}
    >
      <div style={{ ...lineStyle, fontWeight: 600, fontSize: 11 }}>{name}</div>
      <div style={lineStyle}>{amount}</div>
      {desc && <div style={{ ...lineStyle, opacity: 0.85 }}>{desc}</div>}
    </div>
  );
}
