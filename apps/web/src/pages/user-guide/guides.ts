export type GuideItem = {
  key: string;
  label: string;
  path: string;
  description: string;
  /** Only tenant admins / internal admins see this guide (setup/deployment docs). */
  adminOnly?: boolean;
};

export const USER_GUIDE_ITEMS: GuideItem[] = [
  {
    key: "quan-tri-dong-tien",
    label: "Quản Trị Dòng Tiền",
    path: "/huong-dan/quan-tri-dong-tien",
    description: "Hướng dẫn sử dụng module Quản Trị Dòng Tiền: bảng giao dịch, dashboard phân tích thu–chi và theo dõi số dư quỹ.",
  },
  {
    key: "cong-no",
    label: "Công Nợ",
    path: "/huong-dan/cong-no",
    description: "Hướng dẫn sử dụng module Công Nợ: bảng chi tiết, dashboard phân tích, lịch công nợ và quản lý kế hoạch thu/trả.",
  },
  {
    key: "du-bao-dong-tien",
    label: "Dự Báo Dòng Tiền",
    path: "/huong-dan/du-bao-dong-tien",
    description: "Hướng dẫn sử dụng module Dự Báo Dòng Tiền: lập kế hoạch theo tháng, dòng tổng SUM, công thức tùy chỉnh và theo dõi thực hiện qua dashboard.",
  },
  {
    key: "phan-tich-tai-chinh",
    label: "Phân Tích Tài Chính",
    path: "/huong-dan/phan-tich-tai-chinh",
    description: "Hướng dẫn sử dụng module Phân Tích Tài Chính: lập kế hoạch P&L, dashboard kế hoạch/thực tế và phân tích điểm hòa vốn.",
  },
  {
    key: "marketing-analytics",
    label: "Marketing Analytics",
    path: "/huong-dan/marketing-analytics",
    description: "Hướng dẫn sử dụng module Marketing Analytics: danh mục app, hiệu suất, chiến dịch, dự báo và nhập liệu.",
  },
  {
    key: "ket-noi-csdl",
    label: "Kết Nối CSDL Kế Toán",
    path: "/huong-dan/ket-noi-csdl",
    description: "Hướng dẫn IT khách hàng tạo tài khoản SQL Server chỉ đọc và dựng kênh kết nối an toàn (Tailscale/Cloudflare Tunnel) — không mở cổng ra Internet.",
    adminOnly: true,
  },
  {
    key: "cloudflare-tunnel",
    label: "Triển Khai Cloudflare Tunnel",
    path: "/huong-dan/cloudflare-tunnel",
    description: "Cầm tay chỉ việc kết nối SQL Server máy khách qua Cloudflare Tunnel: từng bước phía nhà cung cấp và phía khách hàng, theo đúng thứ tự.",
    adminOnly: true,
  },
];
