# Cloudflare Tunnel — thiết lập phía nền tảng (provider)

> Tài liệu nội bộ cho **đội vận hành QuanTriTaiChinh**. Mô tả cách kết nối backend tới SQL
> Server của một tenant khi tenant đó dùng **Cloudflare Tunnel** thay vì Tailscale.
> Phía khách hàng: xem `ket-noi-csdl-khach-hang.md` (Phương án B).

## Vì sao cần broker

Cloudflare Tunnel proxy HTTP là chính. SQL Server dùng TDS/1433 (TCP thô) nên **không thể**
nhét hostname tunnel thẳng vào `server_host`. Cơ chế đúng:

```
Khách:  SQL Server :1433 ─cloudflared tunnel→ hostname (ingress tcp://localhost:1433)
                                                │ (Cloudflare Access self-hosted app bảo vệ)
Provider: cf-access ─cloudflared access tcp (service token)→ bind 0.0.0.0:<tunnel_local_port>
          api ─pyodbc→ cf-access:<tunnel_local_port>
```

Container `cf-access` (`infra/docker/docker-compose.yml`) chạy **một** listener
`cloudflared access tcp` cho **mỗi** datasource `connection_type='cloudflare_tunnel'`,
sinh tự động từ DB bởi `apps/api/app/devtools/cf_access_broker.py`.

## Quy trình thêm một tenant Cloudflare Tunnel

1. **Tạo Cloudflare Access self-hosted application** trỏ vào hostname tunnel của khách
   (`sql-khach-a.tunnel.bcbode.com`) trong Cloudflare Zero Trust → *Access → Applications*.
2. **Phát hành Service Token** (*Access → Service Auth → Service Tokens*). Lấy **Client ID**
   (dạng `xxxx.access`) và **Client Secret**. Thêm policy trên app: *Allow* khi
   `Service Token == <token vừa tạo>`.
3. **Tạo datasource** trong UI (Cấu hình nguồn dữ liệu → loại kết nối **Cloudflare Tunnel**):
   - `Tunnel hostname` = hostname của khách
   - `Access Client ID` = Client ID ở bước 2
   - `Access Token Secret` = Client Secret ở bước 2
   - `Port` = cổng SQL thực của khách (thường `1433`)
   - `Username` / `Mật khẩu` = tài khoản `qtct_readonly` của khách
   Khi lưu, hệ thống tự **cấp `tunnel_local_port`** (từ sequence `tunnel_local_port_seq`,
   bắt đầu `14330`), mã hoá token secret (AES-256-GCM), và đặt `server_host = tunnel_hostname`.
4. **Chờ broker reconcile** (mặc định ~30s — `CF_ACCESS_RECONCILE_SECONDS`). Kiểm tra:
   `docker compose -f infra/docker/docker-compose.yml logs cf-access` → thấy
   `start listener <hostname> -> 0.0.0.0:<port>`.
5. **Kiểm tra kết nối**: trong UI bấm *Kiểm tra kết nối* (chạy `SELECT 1`). Lưu ý:
   nút này chỉ hoạt động **sau** khi đã lưu và broker đã dựng listener — không có chế độ
   test-trước-khi-lưu cho tunnel (listener chưa tồn tại).

## Vận hành

- **Đổi token / hostname / cổng:** sửa datasource → broker tự phát hiện thay đổi ở chu kỳ
  reconcile kế tiếp và respawn listener tương ứng. Không cần restart container.
- **Gỡ tenant:** xoá hoặc deactivate datasource → broker tự dừng listener.
- **Khởi động lại broker:** `docker compose ... restart cf-access` (không bắt buộc; broker tự
  hồi phục và tự reconcile từ DB là nguồn sự thật).

## Bảo mật

- Broker chạy bằng role DB **`qtct_app`** thông thường — **không** BYPASSRLS. Nó duyệt từng
  tenant và `set_config('app.tenant_id', …)` để đọc datasource theo đúng RLS.
- Service token secret được lưu **mã hoá** (cột `tunnel_token_encrypted`), không bao giờ trả
  trong API response/log. Broker truyền token cho `cloudflared` qua **biến môi trường**
  (`TUNNEL_SERVICE_TOKEN_ID/SECRET`), không qua tham số dòng lệnh (tránh lộ trong `ps`).
- Container `cf-access` **không** map cổng ra host; chỉ `api` trong cùng network truy cập được.

## Khắc phục sự cố

| Triệu chứng | Xử lý |
|---|---|
| Test báo timeout ngay sau khi lưu | Listener chưa lên — đợi hết một chu kỳ reconcile rồi thử lại; xem log `cf-access`. |
| `cloudflared` thoát liên tục trong log | Sai Client ID/Secret, hoặc Access app/policy chưa cho phép service token; kiểm tra bước 1–2. |
| Test báo `Login failed` | Tunnel OK nhưng sai tài khoản SQL — kiểm tra `username`/mật khẩu (xem doc khách hàng). |
| Hai tenant tranh cùng cổng | Không xảy ra: cổng cấp từ sequence + unique index `uq_tenant_datasources_tunnel_local_port`. |
