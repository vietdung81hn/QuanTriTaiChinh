type KpiStatus = "exceeded" | "on_track" | "warning" | "behind" | "no_data" | null | undefined;

const STYLE: Record<string, { cls: string; label: string }> = {
  exceeded: { cls: "bg-emerald-100 text-emerald-800", label: "Vượt KPI" },
  on_track: { cls: "bg-blue-100 text-blue-800", label: "Đạt KPI" },
  warning:  { cls: "bg-yellow-100 text-yellow-800", label: "Cần theo dõi" },
  behind:   { cls: "bg-red-100 text-red-800", label: "Chưa đạt" },
};

export function KpiStatusBadge({ status }: { status: KpiStatus }) {
  if (!status) return null;
  const s = STYLE[status];
  if (!s) return null;
  return (
    <span className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold tracking-wide whitespace-nowrap ${s.cls}`}>
      {s.label}
    </span>
  );
}
