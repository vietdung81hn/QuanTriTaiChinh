# Hướng dẫn kết nối CSDL kế toán với nền tảng QuanTriTaiChinh

> Tài liệu này dành cho **bộ phận IT của khách hàng**. Mục tiêu: cho phép nền tảng
> QuanTriTaiChinh (chạy trên máy chủ của nhà cung cấp) **đọc** dữ liệu báo cáo từ SQL
> Server kế toán của quý khách, theo cách an toàn nhất — **không mở cổng nào ra Internet**
> và **chỉ cấp quyền đọc**.

## Nguyên tắc bảo mật (cam kết hai chiều)

| Nguyên tắc | Ý nghĩa |
|---|---|
| **Chỉ đọc** | Tài khoản nền tảng dùng chỉ có quyền `SELECT` + chạy đúng vài stored procedure báo cáo. Không INSERT/UPDATE/DELETE. |
| **Không mở cổng inbound** | Quý khách **không** cần NAT/forward cổng 1433, không mở firewall vào trong. Một agent nhỏ chủ động *quay ra ngoài* (outbound 443) tạo kênh mã hóa. |
| **Mã hóa đầu–cuối** | Toàn bộ lưu lượng đi trong tunnel mã hóa (WireGuard/TLS). |
| **Mật khẩu được mã hóa khi lưu** | Phía nền tảng lưu mật khẩu bằng AES‑256‑GCM, khóa nằm ngoài cơ sở dữ liệu. |
| **Thu hồi bất cứ lúc nào** | Quý khách có thể vô hiệu tài khoản hoặc tắt tunnel để cắt truy cập tức thì. |

Quy trình gồm **3 bước**:

1. Tạo tài khoản SQL Server **chỉ đọc** dành riêng cho nền tảng.
2. Thiết lập **kênh kết nối an toàn** (chọn **Tailscale** *hoặc* **Cloudflare Tunnel**).
3. Gửi **thông tin kết nối** cho nhà cung cấp qua kênh bảo mật.

---

## Bước 1 — Tạo tài khoản SQL Server chỉ đọc

### 1.1. Điều kiện tiên quyết

- SQL Server đang chạy **SQL Server Authentication** (Mixed Mode). Nếu chỉ có Windows
  Authentication, vào *SSMS → chuột phải instance → Properties → Security → chọn
  "SQL Server and Windows Authentication mode"* rồi **khởi động lại dịch vụ SQL Server**.
- Giao thức **TCP/IP đang bật**: *SQL Server Configuration Manager → SQL Server Network
  Configuration → Protocols → TCP/IP = Enabled* (mặc định SQL Express thường tắt).

### 1.2. Chạy script tạo login chỉ đọc

Mở **SSMS** bằng tài khoản quản trị, thay 2 chỗ `<...>` rồi chạy:

```sql
-- (A) Tạo login cấp server
USE [master];
GO
CREATE LOGIN [qtct_readonly]
    WITH PASSWORD = N'<MẬT_KHẨU_MẠNH_NGẪU_NHIÊN>',
         CHECK_POLICY = ON;   -- buộc theo policy mật khẩu của Windows
GO

-- (B) Cấp quyền TRONG cơ sở dữ liệu kế toán
USE [<TÊN_DB_KE_TOAN>];       -- ví dụ tên DB MISA của quý khách
GO
CREATE USER [qtct_readonly] FOR LOGIN [qtct_readonly];
GO

-- (C) Quyền ĐỌC trên toàn bộ bảng/view
ALTER ROLE [db_datareader] ADD MEMBER [qtct_readonly];
GO

-- (D) Chặn tuyệt đối mọi thao tác ghi trực tiếp
DENY INSERT, UPDATE, DELETE TO [qtct_readonly];
GO

-- (E) Cho phép chạy đúng các stored procedure sinh báo cáo tài chính
GRANT EXECUTE ON OBJECT::dbo.Proc_GL_SelectAll_FRReportList   TO [qtct_readonly];
GRANT EXECUTE ON OBJECT::dbo.Proc_GL_CreateFRReportDetail     TO [qtct_readonly];
GRANT EXECUTE ON OBJECT::dbo.Proc_GL_CreateFRF01ReportDetail  TO [qtct_readonly];
GO
```

**Giải thích nhanh:**
- `db_datareader` cho phép đọc mọi bảng/view (các báo cáo dòng tiền, công nợ… đọc trực
  tiếp từ view như `View_CAReceiptPayment`, `View_BADepositWithDraw`).
- `DENY INSERT/UPDATE/DELETE` đảm bảo tài khoản **không bao giờ** sửa được dữ liệu kế toán.
- 3 stored procedure ở mục (E) là các thủ tục MISA dựng sẵn để sinh **Báo cáo tài chính**
  (B01, B02, B03, F01). Chúng có thể ghi vào *bảng báo cáo nội bộ của MISA* thông qua cơ
  chế *ownership chaining* — đây là hành vi gốc của MISA, **không** phải ghi tùy tiện vào
  dữ liệu sổ sách, và vẫn an toàn vì tài khoản không được cấp quyền ghi trực tiếp.

> **Tùy chọn siết chặt hơn (không bắt buộc):** nếu chính sách của quý khách không cho dùng
> `db_datareader` (đọc toàn DB), có thể thay mục (C) bằng `GRANT SELECT` trên từng view/bảng
> cụ thể. Liên hệ nhà cung cấp để nhận danh sách đối tượng tối thiểu cần cấp.

### 1.3. Kiểm tra nhanh

Đăng nhập SSMS bằng chính `qtct_readonly` và chạy:

```sql
SELECT TOP 1 * FROM sys.objects;          -- phải chạy được (đọc OK)
INSERT INTO <một_bảng_bất_kỳ> DEFAULT VALUES;  -- phải BÁO LỖI "permission denied" (đúng)
```

---

## Bước 2 — Thiết lập kênh kết nối an toàn

Chọn **một** trong hai phương án. **Khuyến nghị Tailscale** vì đơn giản nhất cho kết nối
TCP tới SQL Server.

### Phương án A — Tailscale (khuyến nghị)

Tailscale tạo một mạng riêng ảo (WireGuard) giữa máy của quý khách và máy chủ nền tảng,
**không cần mở cổng nào**.

1. **Cài Tailscale** trên một máy Windows trong mạng có thể truy cập SQL Server
   (thường là chính máy chạy SQL Server): tải tại <https://tailscale.com/download>.

2. **Đăng nhập & khởi động** (mở PowerShell *Administrator*):
   ```powershell
   tailscale up
   ```
   Đăng nhập bằng tài khoản Tailscale do quý khách hoặc nhà cung cấp tạo cho riêng dự án.

3. **Lấy địa chỉ Tailscale của máy này:**
   ```powershell
   tailscale ip -4
   ```
   Kết quả dạng `100.x.y.z` — đây là địa chỉ nhà cung cấp sẽ dùng làm `server_host`.

4. **Chia sẻ máy này cho tổ chức của nhà cung cấp** (node sharing) — trong bảng điều khiển
   Tailscale, chọn máy → *Share* → gửi link cho nhà cung cấp. Nhờ đó **chỉ duy nhất** máy
   chủ nền tảng thấy được máy SQL của quý khách, không ai khác.

5. (Khuyến nghị) Nhà cung cấp sẽ đặt **ACL** chỉ cho phép máy chủ nền tảng truy cập đúng
   cổng `1433`, chặn mọi cổng/dịch vụ khác.

> Lưu ý: nếu SQL Server chỉ lắng nghe trên `127.0.0.1`, hãy bật lắng nghe trên IP của máy
> (TCP/IP → IP Addresses → IPAll → TCP Port = 1433) để Tailscale chuyển tiếp được.

### Phương án B — Cloudflare Tunnel (`cloudflared`)

Dùng khi quý khách đã quen hệ sinh thái Cloudflare. Cũng **không mở cổng inbound**.

1. **Cài cloudflared** trên một máy trong mạng (tải tại
   <https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/>).

2. **Đăng nhập và tạo tunnel** (nhà cung cấp sẽ cấp tài khoản Cloudflare Zero Trust):
   ```powershell
   cloudflared tunnel login
   cloudflared tunnel create qtct-khach-A
   ```

3. **Cấu hình ingress kiểu TCP** trỏ tới SQL Server (`config.yml`):
   ```yaml
   tunnel: <TUNNEL_ID>
   credentials-file: C:\Users\<user>\.cloudflared\<TUNNEL_ID>.json
   ingress:
     - hostname: sql-khach-a.tunnel.bcbode.com
       service: tcp://localhost:1433
     - service: http_status:404
   ```

4. **Chạy tunnel như một Windows Service:**
   ```powershell
   cloudflared service install
   ```

5. **Trao đổi với nhà cung cấp:** quý khách chỉ cần báo **hostname** đã tạo
   (`sql-khach-a.tunnel.bcbode.com`) và **cổng SQL thực** (thường `1433`). Nhà cung cấp sẽ
   tạo một **Cloudflare Access self-hosted application** gắn vào hostname đó, phát hành một
   **Service Token** (Client ID + Client Secret) và nhập trong màn hình cấu hình datasource
   (loại kết nối = *Cloudflare Tunnel*). Phía máy chủ, broker `cf-access` tự chạy
   `cloudflared access tcp` cho hostname này và backend kết nối qua đó — quý khách **không**
   cần điền `server_host`/IP. Chi tiết phía nhà cung cấp: xem `cloudflare-tunnel-server-setup.md`.

---

## Bước 3 — Gửi thông tin kết nối cho nhà cung cấp

Điền bảng dưới và gửi qua **kênh bảo mật** (xem cảnh báo bên dưới):

| Trường | Giá trị | Ghi chú |
|---|---|---|
| `name` | (tên gợi nhớ, vd "MATECH – SQL kế toán") | Nhãn hiển thị |
| `server_host` | `100.x.y.z` (Tailscale) | **Chỉ** dùng cho kết nối *Trực tiếp*. Với *Cloudflare Tunnel* để trống — provider điền hostname tunnel. |
| `tunnel_hostname` | `sql-khach-a.tunnel.bcbode.com` | **Chỉ** Cloudflare Tunnel — hostname tạo ở Bước 2. |
| `port` | `1433` | Cổng SQL thực tế của instance (bắt buộc với Cloudflare Tunnel). |
| `instance_name` | (để trống nếu instance mặc định) | Vd `SQLEXPRESS` nếu là named instance |
| `database_name` | `<TÊN_DB_KE_TOAN>` | Tên DB kế toán |
| `username` | `qtct_readonly` | Tài khoản tạo ở Bước 1 |
| `password` | (mật khẩu đã đặt) | **Gửi tách riêng, kênh bảo mật** |
| `encrypt_connection` | `true` | Luôn bật |
| `trust_server_certificate` | `true` nếu SQL Server dùng cert self‑signed nội bộ; `false` nếu có cert hợp lệ | Khi đi qua tunnel, đường truyền đã được mã hóa nên `true` vẫn an toàn |

> ⚠️ **Cảnh báo về mật khẩu:** KHÔNG gửi mật khẩu qua email/chat thông thường. Dùng công cụ
> chia sẻ bí mật một lần (vd one‑time secret link), hoặc gọi điện đọc trực tiếp. Mật khẩu sẽ
> được nền tảng mã hóa ngay khi nhận và **không bao giờ** xuất hiện trong log, báo cáo hay
> phản hồi API.

Sau khi nhận, nhà cung cấp bấm **"Kiểm tra kết nối"** trong màn hình cấu hình datasource;
hệ thống chạy `SELECT 1` để xác nhận thông suốt rồi mới lưu cấu hình.

---

## Khắc phục sự cố thường gặp

| Triệu chứng | Nguyên nhân & cách xử lý |
|---|---|
| `Login failed for user 'qtct_readonly'` | Sai mật khẩu, hoặc SQL Server chưa bật Mixed Mode (xem 1.1). |
| `permission denied` khi chạy báo cáo | Thiếu `GRANT EXECUTE` ở mục (E), hoặc dùng DB sai. |
| Kết nối timeout | TCP/IP chưa bật (1.1), hoặc tunnel chưa chạy. Kiểm tra `tailscale status` / dịch vụ `cloudflared`. |
| Đổi được số liệu? | Không thể — `DENY INSERT/UPDATE/DELETE` đã chặn. Nếu cần test, chạy thử lệnh ở mục 1.3. |
| Báo "No supported ODBC driver" | Lỗi phía máy chủ nền tảng, không liên quan máy khách. |

---

## Bảo trì & thu hồi quyền

- **Đổi mật khẩu định kỳ:** `ALTER LOGIN [qtct_readonly] WITH PASSWORD = N'<MỚI>';` rồi báo
  nhà cung cấp cập nhật.
- **Tạm ngắt truy cập:** tắt dịch vụ Tailscale/cloudflared, **hoặc**
  `ALTER LOGIN [qtct_readonly] DISABLE;`.
- **Thu hồi vĩnh viễn:**
  ```sql
  USE [<TÊN_DB_KE_TOAN>]; DROP USER [qtct_readonly];
  USE [master];           DROP LOGIN [qtct_readonly];
  ```
- **Kiểm toán:** mọi truy cập có thể giám sát qua SQL Server Audit phía quý khách; phía nền
  tảng ghi nhật ký mọi lần chọn ngữ cảnh tenant.

---

*Mọi thắc mắc khi triển khai, liên hệ đội kỹ thuật QuanTriTaiChinh.*
