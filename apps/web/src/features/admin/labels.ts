// Vietnamese labels for audit event types shown in the admin console.
export const EVENT_LABELS: Record<string, string> = {
  login_success: "Đăng nhập thành công",
  login_failed: "Đăng nhập thất bại",
  logout: "Đăng xuất",
  otp_sent: "Gửi mã OTP",
  otp_verified: "Xác thực OTP",
  otp_failed: "OTP sai",
  otp_expired: "OTP hết hạn",
  token_refreshed: "Làm mới phiên",
  token_revoked: "Thu hồi phiên",
  reuse_detected: "Phát hiện dùng lại token",
  tenant_created: "Tạo tenant",
  tenant_updated: "Cập nhật tenant",
  user_created: "Tạo người dùng",
  user_updated: "Cập nhật người dùng",
  role_created: "Tạo vai trò",
  role_updated: "Cập nhật vai trò",
  role_deleted: "Xóa vai trò",
  role_assigned: "Gán vai trò",
  role_removed: "Gỡ vai trò",
  datasource_created: "Tạo nguồn dữ liệu",
  datasource_updated: "Cập nhật nguồn dữ liệu",
  datasource_deleted: "Xóa nguồn dữ liệu",
  connection_tested: "Kiểm tra kết nối",
  password_changed: "Đổi mật khẩu",
  password_reset: "Đặt lại mật khẩu",
  internal_admin_tenant_context_selected: "Admin chọn tenant",
};

export function eventLabel(key: string): string {
  return EVENT_LABELS[key] ?? key;
}

// Curated event list offered in the audit filter dropdown.
export const AUDIT_FILTER_EVENTS = [
  "login_success",
  "login_failed",
  "logout",
  "otp_verified",
  "otp_failed",
  "reuse_detected",
  "tenant_created",
  "tenant_updated",
  "user_created",
  "user_updated",
  "role_assigned",
  "role_removed",
  "datasource_created",
  "datasource_updated",
  "datasource_deleted",
  "connection_tested",
  "password_reset",
  "internal_admin_tenant_context_selected",
];

export function fmtDateTime(iso: string): string {
  return new Date(iso).toLocaleString("vi-VN");
}
