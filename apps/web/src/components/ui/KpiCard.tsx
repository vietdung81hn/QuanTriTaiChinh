import type { ReactNode } from "react";

/* ----------------------------------------------------------------------------
   KpiCard — thẻ chỉ số dùng chung cho toàn bộ dashboard.
   Trích xuất từ markup TRÙNG LẶP 100% ở CashflowSummaryKpi & DebtSummaryCards
   (Giai đoạn 2 — hợp nhất component). Render DOM y hệt bản cũ → không đổi giao
   diện, chỉ loại bỏ code lặp. Icon/dữ liệu vẫn do từng trang truyền vào.
   ---------------------------------------------------------------------------- */

export function KpiCard({
  label,
  value,
  icon,
  iconClass,
  valueClass,
}: {
  label: string;
  value: string;
  icon: ReactNode;
  iconClass: string;
  valueClass?: string;
}) {
  return (
    <div className="kpi-card">
      <div className={`kpi-icon ${iconClass}`}>{icon}</div>
      <div>
        <div className="kpi-label">{label}</div>
        <div className={`kpi-value ${valueClass ?? ""}`}>{value}</div>
      </div>
    </div>
  );
}

export function KpiSkeleton() {
  return (
    <div className="kpi-card kpi-skeleton">
      <div className="skeleton-circle" />
      <div>
        <div className="skeleton-line" style={{ width: 80, marginBottom: 8 }} />
        <div className="skeleton-line" style={{ width: 140 }} />
      </div>
    </div>
  );
}
