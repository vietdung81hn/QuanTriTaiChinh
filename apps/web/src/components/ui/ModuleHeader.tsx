import type { ReactNode } from "react";

/* ----------------------------------------------------------------------------
   ModuleHeader — tiêu đề module dùng chung cho mọi trang.
   Render DOM y hệt khối `.module-header` đang lặp ở nhiều trang (Giai đoạn 2).
   Phần bên phải (nút thao tác / bộ lọc) truyền qua children → giữ linh hoạt,
   không đổi giao diện hiện tại.
   ---------------------------------------------------------------------------- */

export function ModuleHeader({
  title,
  subtitle,
  children,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="module-header">
      <div>
        <h1 className="module-header-title">{title}</h1>
        {subtitle != null && <p className="module-header-sub">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}
