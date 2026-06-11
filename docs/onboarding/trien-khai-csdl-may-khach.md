# Triển khai kết nối khi SQL Server nằm trên máy khách (runbook end-to-end)

> Tài liệu **vận hành** cho đội triển khai QuanTriTaiChinh. Đây là playbook tổng thể đi từ
> đầu đến cuối khi onboard một khách hàng có SQL Server kế toán **on-premise**. Hai tài liệu
> chi tiết bổ trợ:
> - Phía khách hàng (IT khách tự làm): [`ket-noi-csdl-khach-hang.md`](./ket-noi-csdl-khach-hang.md)
> - Cơ chế tunnel phía nhà cung cấp: [`cloudflare-tunnel-server-setup.md`](./cloudflare-tunnel-server-setup.md)

## 1. Kiến trúc — cái gì nằm ở đâu

```
┌─ Máy khách (on-premise) ──────────┐        ┌─ Nhà cung cấp (bcbode.com, Docker) ─────────┐
│  SQL Server kế toán (MISA…)       │        │  api (FastAPI)  ── pyodbc ──┐                │
│  - login qtct_readonly (chỉ đọc)  │        │  postgres (qtct, metadata)  │                │
│  - cloudflared / tailscale        │◀──tunnel│  cf-access broker (nếu CF)  │                │
└───────────────────────────────────┘  mã hóa │  web (React)                │                │
                                                └──────────────────────────────────────────┘
```

- **Dữ liệu kế toán** luôn ở máy khách; nền tảng chỉ **đọc** qua kênh mã hóa, không sao chép DB.
- **Metadata nền tảng** (tenant, datasource, dashboard…) ở PostgreSQL `qtct` phía nhà cung cấp.
- Thông tin kết nối của mỗi tenant lưu ở bảng `tenant_datasources`; mật khẩu + token tunnel
  được **mã hóa AES‑256‑GCM**, không bao giờ xuất hiện trong log/response.

## 2. Điều kiện tiên quyết

**Phía khách hàng**
- SQL Server bật **Mixed Mode** (SQL Authentication) và **TCP/IP** (xem doc khách hàng, Bước 1.1).
- Một máy trong mạng truy cập được SQL Server, có thể chạy outbound 443 (để dựng tunnel).

**Phía nhà cung cấp**
- Stack Docker đang chạy (`api`, `postgres`, `web`); DB ở migration head hiện tại.
- Nếu dùng Cloudflare: tài khoản **Cloudflare Zero Trust** + quyền tạo Access app/Service Token.
- Nếu dùng Tailscale: tài khoản Tailscale của tổ chức + quyền nhận node sharing và đặt ACL.

## 3. Tổng quan luồng triển khai (checklist)

| # | Việc | Bên làm | Tham chiếu |
|---|---|---|---|
| 1 | Tạo login `qtct_readonly` chỉ đọc trên SQL Server | Khách | doc khách, Bước 1 |
| 2 | Dựng kênh kết nối (Tailscale **hoặc** Cloudflare Tunnel) | Khách | doc khách, Bước 2 |
| 3 | Gửi thông tin kết nối qua kênh bảo mật | Khách → NCC | doc khách, Bước 3 |
| 4 | (Chỉ Cloudflare) Tạo Access app + Service Token, bật `cf-access` | NCC | §5 dưới + tunnel doc |
| 5 | Tạo datasource trong nền tảng (đúng loại kết nối) | NCC | §6 dưới |
| 6 | Kiểm tra kết nối + nghiệm thu báo cáo | NCC | §7 dưới |
| 7 | Kích hoạt datasource, bàn giao | NCC | §7 dưới |

## 4. Chọn kênh kết nối

| | **Tailscale** (khuyến nghị) | **Cloudflare Tunnel** |
|---|---|---|
| Phù hợp khi | Muốn đơn giản nhất cho TCP/1433 | Khách đã quen hệ Cloudflare |
| Phía NCC phải dựng | Không gì thêm — nối thẳng `100.x.y.z:1433` | Một `cloudflared access tcp` listener / tenant (broker `cf-access`) |
| `connection_type` | `direct` | `cloudflare_tunnel` |
| Chi phí vận hành | Thấp | Cao hơn (1 listener + 1 service token / tenant) |

> Với phần lớn khách hàng nên chọn **Tailscale**. Chỉ đi Cloudflare khi khách yêu cầu.

## 5. (Chỉ Cloudflare) Chuẩn bị phía nhà cung cấp

1. Tạo **Cloudflare Access self-hosted application** trỏ vào hostname tunnel của khách
   (vd `sql-khach-a.tunnel.bcbode.com`).
2. Phát hành **Service Token** (Client ID + Secret); thêm policy *Allow* theo service token đó.
3. Đảm bảo broker đang chạy:
   ```
   docker compose -f infra/docker/docker-compose.yml up -d cf-access
   ```
   (lần đầu build lại image `api` để cài `cloudflared`). Chi tiết: xem `cloudflare-tunnel-server-setup.md`.

> Tailscale **không** cần bước này — sau khi khách share node và NCC đặt ACL, nối thẳng tới `100.x.y.z`.

## 6. Tạo datasource trong nền tảng

Vào **Cấu hình → Nguồn dữ liệu**, chọn tenant, bấm **+ Thêm kết nối**, chọn **Loại kết nối**:

### 6a. Trực tiếp (Tailscale / LAN)
| Trường | Giá trị |
|---|---|
| Loại kết nối | **Trực tiếp (LAN / Tailscale)** |
| Server host | `100.x.y.z` (IP Tailscale) hoặc IP/hostname LAN |
| Port | `1433` (hoặc cổng thực) |
| Instance name | để trống, hoặc `SQLEXPRESS` nếu named instance |
| Database / Username / Mật khẩu | tên DB kế toán / `qtct_readonly` / mật khẩu |
| Encrypt | bật; Trust Server Certificate: bật nếu cert nội bộ self-signed |

→ Bấm **Kiểm tra kết nối** (chạy `SELECT 1`) ngay tại form trước khi lưu.

### 6b. Cloudflare Tunnel
| Trường | Giá trị |
|---|---|
| Loại kết nối | **Cloudflare Tunnel** |
| Tunnel hostname | `sql-khach-a.tunnel.bcbode.com` (khách cung cấp) |
| Access Client ID / Token Secret | từ Service Token ở §5 |
| Port | cổng SQL thực phía khách (thường `1433`) |
| Database / Username / Mật khẩu | như trên |

Khi lưu, hệ thống tự **cấp cổng loopback** (`tunnel_local_port`), mã hóa token, và backend sẽ
kết nối qua `cf-access:<port>`. **Không** điền `server_host` — hệ thống tự đặt = tunnel hostname.

> ⚠️ Với Cloudflare **không có** test-trước-khi-lưu (listener chưa tồn tại). Phải **lưu trước**,
> đợi broker reconcile (~30s), rồi bấm *Kiểm tra kết nối* trên datasource đã lưu.

## 7. Kiểm tra & nghiệm thu

1. **Test kết nối:** nút *Kiểm tra kết nối* trả về "✓ Kết nối thành công".
   - Cloudflare: nếu báo timeout ngay sau khi lưu → đợi hết một chu kỳ reconcile rồi thử lại;
     xem `docker compose ... logs cf-access` thấy `start listener … -> 0.0.0.0:<port>`.
2. **Kích hoạt** datasource (chỉ một datasource active/tenant — báo cáo dùng cái đang active).
3. **Mở một báo cáo thật** (vd Báo cáo tài chính / Dòng tiền) để xác nhận đọc được dữ liệu
   end-to-end qua đúng kênh.
4. **Kiểm tra log** `api` không có lỗi `datasource_connection_failed`.

**Tiêu chí go-live:** test OK ✓ + ít nhất một báo cáo render đúng số ✓ + datasource ở trạng
thái *Đang dùng* ✓.

## 8. Bảo trì, thu hồi, sự cố

- **Đổi mật khẩu / token:** sửa datasource → lưu. Với Cloudflare, broker tự respawn listener ở
  chu kỳ reconcile kế tiếp; không cần restart.
- **Tạm ngắt:** khách tắt Tailscale/cloudflared, hoặc `ALTER LOGIN [qtct_readonly] DISABLE;`.
- **Thu hồi:** xóa/deactivate datasource (broker tự dừng listener); khách `DROP USER/LOGIN`.
- **Bảng sự cố thường gặp:** xem doc khách hàng (§Khắc phục sự cố) và tunnel doc (§Khắc phục sự cố).

---

*Mọi thắc mắc khi triển khai, liên hệ đội kỹ thuật QuanTriTaiChinh.*
