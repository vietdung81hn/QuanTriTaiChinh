import type { DebtScheduleEvent } from "../../types/debt";
import { formatVNDAbbrev } from "../cashflow/utils";

export function DebtEventChip({ event }: { event: DebtScheduleEvent }) {
  const style: React.CSSProperties = event.is_overdue
    ? { background: "#fef2f2", color: "#dc2626", borderColor: "#fca5a5" }
    : event.debt_type === "receivable"
      ? { background: "#eff6ff", color: "#1d4ed8", borderColor: "#bfdbfe" }
      : { background: "#fff7ed", color: "#c2410c", borderColor: "#fdba74" };

  const label = event.account_object_name ?? event.ref_no ?? "—";

  return (
    <div
      style={{
        ...style,
        border: "1px solid",
        borderRadius: 4,
        padding: "2px 5px",
        fontSize: 11,
        lineHeight: 1.4,
        overflow: "hidden",
        textOverflow: "ellipsis",
        whiteSpace: "nowrap",
        margin: "1px 0",
        cursor: "default",
      }}
      title={`${label} · ${formatVNDAbbrev(event.amount)}`}
    >
      {label} · {formatVNDAbbrev(event.amount)}
    </div>
  );
}
