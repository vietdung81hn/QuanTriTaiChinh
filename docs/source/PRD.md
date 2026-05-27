# PRD: SaaS báo cáo và phân tích dữ liệu kế toán

Phiên bản: v1.0 draft  
Ngày lập: 2026-05-13  
Trạng thái: Chờ review/phê duyệt

## 1. Tóm tắt sản phẩm

Sản phẩm là một nền tảng SaaS chạy cloud tập trung, cho phép nhiều công ty đăng nhập vào cùng một hệ thống để xem các báo cáo, dashboard và phân tích dữ liệu kế toán/tài chính từ SQL Server của chính công ty đó.

Hệ thống không ghi, sửa, xóa dữ liệu trong database kế toán của khách hàng. Hệ thống chỉ kết nối đọc dữ liệu, tổng hợp và hiển thị báo cáo.

Mỗi công ty sử dụng cùng một mẫu database SQL Server, nên hệ thống có thể chuẩn hóa các dataset và báo cáo mặc định dùng chung. Ngoài ra, đội vận hành sản phẩm có thể cấu hình thêm báo cáo riêng cho từng công ty.

## 2. Mục tiêu

### 2.1 Mục tiêu kinh doanh

- Tạo sản phẩm SaaS có thể bán cho nhiều công ty sử dụng chung một nền tảng.
- Giảm thời gian làm báo cáo thủ công từ dữ liệu kế toán.
- Cho phép mỗi công ty có bộ báo cáo riêng mà không cần triển khai phần mềm riêng.
- Đảm bảo dữ liệu kế toán khách hàng được truy cập theo cơ chế chỉ đọc.

### 2.2 Mục tiêu sản phẩm

- Một domain chung phục vụ nhiều công ty.
- Mỗi công ty có tenant riêng, user riêng, datasource riêng, báo cáo riêng.
- Có báo cáo mặc định áp dụng cho toàn bộ công ty.
- Có báo cáo riêng chỉ hiển thị cho công ty được cấu hình.
- User chỉ thấy báo cáo được phân quyền.
- Kết nối trực tiếp tới SQL Server khách hàng khi người dùng xem báo cáo.
- Lưu metadata SaaS trong PostgreSQL.
- Bảo mật cấu hình kết nối SQL Server ở mức cao.

## 3. Phạm vi người dùng

### 3.1 Người dùng cuối của công ty khách hàng

Vai trò:

- Xem dashboard.
- Lọc dữ liệu báo cáo.
- Xem chi tiết giao dịch nếu được cấp quyền.

Không được:

- Sửa dữ liệu kế toán.
- Xem báo cáo không được phân quyền.
- Xem cấu hình kết nối SQL Server nếu không phải admin.

### 3.2 Admin công ty khách hàng

Vai trò:

- Quản lý user trong công ty nếu được bật tính năng này.
- Gán role/quyền xem báo cáo cho user.
- Cấu hình hoặc cập nhật datasource SQL Server nếu được cấp quyền.

### 3.3 Admin nội bộ SaaS

Vai trò:

- Tạo tenant.
- Cấu hình datasource cho tenant.
- Test connection.
- Cấu hình báo cáo mặc định và báo cáo riêng.
- Gán báo cáo cho tenant.
- Hỗ trợ khách hàng.

Không nên được xem password SQL Server dạng rõ.

## 4. Nguyên tắc sản phẩm

- Multi-tenant ngay từ đầu.
- Không ghi dữ liệu vào database kế toán khách hàng.
- Frontend không bao giờ nhận hoặc hiển thị password SQL Server.
- User công ty A không thể thấy dữ liệu, báo cáo, datasource hoặc user của công ty B.
- Báo cáo mặc định và báo cáo riêng được quản lý bằng metadata.
- Query SQL phải do backend kiểm soát, không cho user nhập SQL tự do.
- Mọi truy cập quan trọng phải có audit log.

## 5. Mô hình triển khai

SaaS chạy cloud tập trung.

```text
React Frontend
      |
FastAPI Backend
      |
PostgreSQL SaaS Metadata DB
      |
Secret Manager / KMS hoặc mã hóa secret
      |
SQL Server từng khách hàng
```

Khách hàng nhập thông tin SQL Server:

- Host/server
- Port
- Instance name
- Database name
- Username
- Password
- Tùy chọn mã hóa kết nối

Thông tin này được lưu trong SaaS metadata database, riêng password phải được bảo vệ bằng Secret Manager/KMS hoặc mã hóa mạnh.

## 6. Domain và tenant

Giai đoạn đầu dùng một domain chung:

```text
https://app.example.com
```

Sau khi user đăng nhập, backend xác định `tenant_id` của user và chỉ load dữ liệu thuộc tenant đó.

Subdomain riêng từng công ty có thể bổ sung sau:

```text
https://congty-a.example.com
https://congty-b.example.com
```

Subdomain không bắt buộc trong MVP.

## 7. Nguồn dữ liệu khách hàng

Nguồn dữ liệu là SQL Server của từng công ty.

Đặc điểm:

- Các công ty dùng cùng một mẫu database.
- Hệ thống chỉ đọc dữ liệu.
- Query trực tiếp mỗi lần xem báo cáo.
- Không cache dữ liệu kế toán trong SaaS database ở giai đoạn đầu.

Nguồn dữ liệu mẫu đã khảo sát:

- Server: `MRT_DZUNG\SQLEXPRESS`
- Database: `MATECH MOBILE`
- Xác thực: Windows Authentication trong môi trường khảo sát

Khi SaaS vận hành cloud, khách hàng sẽ nhập SQL username/password hoặc thông tin tương đương để kết nối từ cloud.

## 8. Báo cáo và dashboard

### 8.1 Báo cáo mặc định

Báo cáo mặc định áp dụng cho tất cả công ty.

Ví dụ:

- Dashboard quản trị dòng tiền.
- Dashboard công nợ phải thu/phải trả.
- Lịch công nợ dự kiến thu/chi.
- Dashboard dự báo dòng tiền.
- Kế hoạch thu/chi theo năm, tháng, hạng mục.
- Dashboard phân tích tài chính P&L.
- Báo cáo điểm hòa vốn và mô phỏng giả định tài chính.
- Báo cáo thu/chi theo ngày.
- Báo cáo thu/chi theo tháng.
- Top khách hàng theo dòng thu.
- Top nhà cung cấp theo dòng chi.
- Số dư quỹ/tài khoản.

### 8.2 Báo cáo riêng từng công ty

Báo cáo riêng do đội nội bộ cấu hình cho từng công ty.

Quy tắc:

- Chỉ công ty được gán mới thấy báo cáo.
- User trong công ty vẫn cần quyền xem báo cáo đó.
- Báo cáo riêng không ảnh hưởng báo cáo mặc định.
- Nếu cần tùy biến báo cáo mặc định cho một công ty, hệ thống tạo bản copy riêng cho tenant đó.

### 8.3 Report template

Report template được lưu trong PostgreSQL bằng metadata, ưu tiên JSONB.

Mỗi report định nghĩa:

- Dataset sử dụng.
- Bộ lọc.
- Visuals: KPI, chart, table, pivot.
- Layout.
- Permission cần có.
- Scope: global hoặc tenant.

## 9. Dashboard dòng tiền MVP

Dashboard đầu tiên clone theo trang HCW đã khảo sát.

Khảo sát lại bằng Chrome ngày 2026-05-13 xác nhận dashboard mẫu có các trạng thái bắt buộc cần đưa vào MVP:

- Loading state: sidebar hiển thị trước, vùng nội dung hiển thị `Data Loading`, toast góc phải dưới hiển thị `Đang tải dữ liệu...`.
- Empty state: tab `Bảng Giao Dịch` có thể không có dữ liệu theo bộ lọc, KPI bằng 0 và bảng vẫn giữ header cột.
- Success state: tab `Dashboard Phân Tích` hiển thị KPI, chart theo ngày/tháng và cơ cấu dòng tiền.
- Success state: tab `Số Dư Quỹ Hiện Tại` hiển thị hero tổng số dư, bảng chi tiết số dư và pie chart.

Các ảnh tham chiếu mới nằm trong thư mục `hcw-page-survey`:

- `resurvey-2026-05-13-bang-giao-dich-loaded.png`
- `resurvey-2026-05-13-dashboard-phan-tich-loaded.png`
- `resurvey-2026-05-13-so-du-quy-loaded.png`

### 9.1 Tab Bảng Giao Dịch

Chức năng:

- Hiển thị danh sách giao dịch thu/chi.
- Filter theo từ khóa, loại, danh mục, quỹ, năm, tháng, khoảng ngày, người tạo.
- Empty state khi không có dữ liệu.
- Loading state khi API đang query SQL Server.
- Error state khi datasource không kết nối được hoặc query timeout.

Cột dự kiến:

- Ngày giờ
- Người tạo
- Loại
- Nhóm
- Danh mục
- Quỹ
- Khách hàng
- Nhà cung cấp
- Hợp đồng
- Hóa đơn
- Số tiền
- Mô tả
- Ghi chú

MVP chỉ xem dữ liệu, chưa cho thêm/sửa/xóa giao dịch.

### 9.2 Tab Dashboard Phân Tích

KPI:

- Tổng dòng thu
- Tổng dòng chi
- Dòng tiền thuần

KPI mẫu từ trang khảo sát:

- Tổng dòng thu: `85.279.298.407`
- Tổng dòng chi: `84.580.227.586`
- Dòng tiền thuần: `+699.070.821`

Biểu đồ:

- Tổng dòng thu và tổng dòng chi theo ngày.
- Dòng thu, dòng chi và dòng tiền thuần theo tháng.
- Cơ cấu dòng thu.
- Cơ cấu dòng chi.
- Top 10 khách hàng theo dòng thu.
- Top 10 nhà cung cấp theo dòng chi.

Bảng:

- Bảng phân tích dòng tiền theo hạng mục/tháng.

### 9.3 Tab Số Dư Quỹ Hiện Tại

KPI:

- Tổng số dư cuối kỳ.
- Giá trị mẫu khảo sát: `3.257.026.644`.

Bảng:

- Chi tiết số dư theo quỹ/tài khoản.

Biểu đồ:

- Cơ cấu số dư các quỹ.
- Lịch sử giao dịch vào/ra nếu dữ liệu đủ.

### 9.4 Module Công Nợ tham chiếu từ HCW

Khảo sát Chrome ngày 2026-05-13 ghi nhận module `Công Nợ` là một module riêng trên sidebar, nằm cạnh `Quản Trị Dòng Tiền`.

Ảnh tham chiếu trong `hcw-page-survey`:

- `debt-2026-05-13-bang.png`
- `debt-2026-05-13-dashboard.png`
- `debt-2026-05-13-lich-cong-no.png`

Module có 3 tab:

- `Bảng`: tra cứu công nợ theo khách hàng, nhà cung cấp, hợp đồng, hóa đơn, trạng thái, hạn thanh toán.
- `Dashboard`: KPI đầu kỳ, phát sinh, đã thu/đã trả, cuối kỳ và bảng dư nợ theo khách hàng.
- `Lịch Công Nợ`: lịch tháng/tuần cho khoản phải thu/phải trả dự kiến.

KPI mẫu từ trang khảo sát:

- Tổng phải thu: `77.669.145.565`.
- Tổng phải trả: `0`.
- Công nợ ròng: `77.669.145.565`.
- Đầu kỳ phải thu: `36.628.701.720`.
- Phát sinh phải thu: `41.040.443.845`.
- Đã thu trong kỳ: `0`.
- Cuối kỳ phải thu: `77.669.145.565`.

MVP ban đầu vẫn read-only: chỉ xem báo cáo công nợ, không tạo/sửa/xóa công nợ, không khóa tháng thật.

### 9.5 Module Dự Báo Dòng Tiền tham chiếu từ HCW

Khảo sát Chrome ngày 2026-05-13 ghi nhận module `Dự báo dòng tiền` là một module riêng trên sidebar.

Ảnh tham chiếu trong `hcw-page-survey`:

- `forecast-2026-05-13-ke-hoach.png`
- `forecast-2026-05-13-ke-hoach-lower.png`
- `forecast-2026-05-13-ke-hoach-bottom.png`
- `forecast-2026-05-13-dashboard.png`
- `forecast-2026-05-13-dashboard-lower.png`
- `forecast-2026-05-13-dashboard-bottom.png`

Module có 2 tab:

- `Kế Hoạch`: bảng kế hoạch dòng thu/dòng chi theo 12 tháng và tổng năm.
- `Dashboard`: so sánh kế hoạch với thực tế theo tháng, tỷ trọng thu/chi, tỷ lệ hoàn thành và tổng hợp dòng tiền.

KPI mẫu từ dashboard năm 2026:

- TT / Dự báo thu: `24.200.000.000`, thực đạt `85.3B`, tỷ lệ `352%`.
- TT / Kế hoạch chi: `117.806.000.000`, thực đạt `84.6B`, tỷ lệ `72%`.
- Dòng tiền thuần: `-93.606.000.000`, thực đạt `+699.1M`, tỷ lệ `-1%`.

Ghi chú sản phẩm:

- Dữ liệu kế hoạch/dự báo là dữ liệu quản trị của SaaS, có thể lưu trong PostgreSQL theo tenant.
- Dữ liệu thực tế để so sánh vẫn lấy read-only từ SQL Server khách hàng.
- MVP có thể cho xem kế hoạch mẫu hoặc kế hoạch được đội nội bộ cấu hình; chưa cần cho user tự nhập/lưu kế hoạch nếu muốn giữ phạm vi read-only.

### 9.6 Module Phân Tích Tài Chính tham chiếu từ HCW

Khảo sát ngày 2026-05-13 ghi nhận module `Phân tích tài chính` là một module riêng trên sidebar.

Ảnh tham chiếu trong `hcw-page-survey`:

- `financial-2026-05-13-du-bao-pl.png`
- `financial-2026-05-13-du-bao-pl-lower.png`
- `financial-2026-05-13-dashboard-pl.png`
- `financial-2026-05-13-dashboard-pl-lower.png`
- `financial-2026-05-13-diem-hoa-von.png`
- `financial-2026-05-13-gia-dinh-tai-chinh.png`
- `financial-2026-05-13-gia-dinh-tai-chinh-lower.png`

Module có 4 tab:

- `Dự báo P&L`: bảng kế hoạch doanh thu, COGS, lợi nhuận gộp, OPEX theo 12 tháng.
- `Dashboard P&L`: KPI và biểu đồ so sánh kế hoạch với thực tế.
- `Điểm Hòa Vốn`: doanh thu hòa vốn, biên an toàn, bảng/chart giao cắt.
- `Giả định Tài chính`: financial scenario simulator với các biến doanh thu, COGS, OPEX, thu nhập/chi phí tài chính.

KPI mẫu từ Dashboard P&L:

- Doanh thu kế hoạch: `60.700.000.000`, thực tế `51.400.000.000`, tỷ lệ `84.7%`.
- COGS kế hoạch: `30.400.000.000`, thực tế `14.838.000.000`, tỷ lệ `48.8%`.
- Lợi nhuận gộp kế hoạch: `30.300.000.000`, thực tế `36.562.000.000`, tỷ lệ `120.7%`.
- OPEX kế hoạch: `6.494.000.000`, thực tế `5.783.500.000`, tỷ lệ `89.1%`.
- Lợi nhuận ròng kế hoạch: `19.876.800.000`, thực tế `25.454.000.000`, tỷ lệ `128.1%`.

KPI mẫu điểm hòa vốn:

- Doanh thu hòa vốn dự kiến: `10.929.657.395`.
- Chi phí cố định dự kiến: `5.140.000.000`.
- Chi phí biến đổi dự kiến: `32.154.000.000`.
- Biên an toàn: `82.0%`.

Ghi chú sản phẩm:

- Kế hoạch P&L, giả định và scenario nên lưu trong PostgreSQL theo tenant.
- Số thực tế vẫn đọc từ SQL Server khách hàng qua mapping tài khoản kế toán.
- MVP có thể chỉ xem dashboard P&L và điểm hòa vốn; scenario sliders có thể chạy frontend-only nếu chưa cần lưu.

## 10. Mapping dữ liệu ban đầu

### 10.1 Giao dịch thu/chi

Nguồn:

- `View_CAReceiptPayment`
- `View_BADepositWithDraw`

Quy ước:

- `CAType = 0`: thu tiền mặt.
- `CAType = 1`: chi tiền mặt.
- `BAType = 0`: thu ngân hàng.
- `BAType = 1`: chi ngân hàng.

### 10.2 Danh mục thu/chi

Nguồn:

- `ReasonTypeID`
- `CABAReasonType.ReasonTypeName`

Lưu ý: dữ liệu danh mục hiện có thể còn tổng quát như `Thu khác`, `Chi khác`. Có thể cần bổ sung danh mục quản trị ở giai đoạn sau.

### 10.3 Khách hàng / nhà cung cấp

Nguồn:

- `AccountObjectID`
- `AccountObjectName`
- `AccountObject.AccountObjectType`

Cần chốt quy ước `AccountObjectType` trước khi dùng làm phân biệt khách hàng và nhà cung cấp tuyệt đối.

### 10.4 Số dư quỹ

Nguồn đề xuất:

- `OpeningAccountEntry`
- `GeneralLedger`
- `BankAccount`

Công thức dự kiến:

```text
Số dư quỹ =
  Số dư đầu kỳ
  + SUM(DebitAmount - CreditAmount)
  với AccountNumber LIKE '111%' hoặc '112%'
```

Cần chốt thêm:

- Dùng sổ tài chính hay sổ quản trị.
- Có lọc chứng từ đã ghi sổ không.
- Có lọc `DisplayOnBook` không.
- Cách map tiền mặt khi không có `BankAccountID`.

### 10.5 Công nợ phải thu/phải trả

Nguồn cần xác minh thêm:

- `DebtAgreement`
- `DebtList`
- `DebtListDetail`
- `DebtListDetailVoucher`
- `DebtPeriod`
- Các function công nợ như `Func_GetBalanceByAccountObject`
- `GeneralLedger` theo tài khoản công nợ, ví dụ nhóm `131`, `331`, kết hợp `AccountObject`
- Module bán hàng/mua hàng và hóa đơn nếu dữ liệu Debt trực tiếp chưa đủ

Dataset đề xuất:

- `debt.items`: danh sách công nợ chi tiết.
- `debt.summary`: tổng phải thu, tổng phải trả, công nợ ròng.
- `debt.dashboard`: đầu kỳ, phát sinh, đã thu/đã trả, cuối kỳ.
- `debt.by_customer`: dư nợ phải thu theo khách hàng.
- `debt.by_supplier`: dư nợ phải trả theo nhà cung cấp.
- `debt.schedule`: lịch thu/tra theo hạn thanh toán.

Công thức quản trị cần chốt:

```text
Công nợ ròng = Tổng phải thu còn lại - Tổng phải trả còn lại
Cuối kỳ phải thu = Đầu kỳ phải thu + Phát sinh phải thu - Đã thu +/- Điều chỉnh
Cuối kỳ phải trả = Đầu kỳ phải trả + Phát sinh phải trả - Đã trả +/- Điều chỉnh
```

### 10.6 Dự báo dòng tiền

Nguồn dữ liệu:

- Kế hoạch/dự báo: lưu trong PostgreSQL SaaS theo tenant, năm, tháng, hạng mục.
- Thực tế: dùng lại dataset dòng tiền đọc từ SQL Server khách hàng.
- Mapping: bảng map hạng mục kế hoạch với hạng mục/danh mục thực tế.

Dataset đề xuất:

- `forecast.plan`: bảng kế hoạch 12 tháng.
- `forecast.summary`: KPI thu kế hoạch, chi kế hoạch, dòng tiền thuần kế hoạch và số thực tế.
- `forecast.by_month`: kế hoạch/thực tế theo tháng.
- `forecast.structure`: tỷ trọng thu/chi theo hạng mục.
- `forecast.completion`: tỷ lệ hoàn thành theo hạng mục.

Công thức quản trị:

```text
Dòng tiền thuần kế hoạch = Tổng dòng thu kế hoạch - Tổng dòng chi kế hoạch
Dòng tiền thuần thực tế = Tổng dòng thu thực tế - Tổng dòng chi thực tế
Tỷ lệ hoàn thành = Số thực tế / Số kế hoạch
```

### 10.7 Phân tích tài chính P&L

Nguồn dữ liệu:

- Kế hoạch P&L/scenario: PostgreSQL SaaS theo tenant, năm, version.
- Thực tế P&L: SQL Server khách hàng theo mapping tài khoản.
- Thuế: metadata tỷ lệ thuế, ví dụ `20%`, hoặc lấy từ bút toán thuế khi đã chốt mapping.

Dataset đề xuất:

- `financial.pl_plan`
- `financial.pl_actual`
- `financial.pl_summary`
- `financial.pl_by_month`
- `financial.margin_metrics`
- `financial.break_even`
- `financial.scenario`

Mapping tài khoản cần chốt:

- Doanh thu: nhóm tài khoản doanh thu.
- COGS: nhóm tài khoản giá vốn.
- OPEX: nhóm tài khoản chi phí bán hàng/quản lý.
- Thu nhập tài chính.
- Chi phí tài chính.
- Thuế TNDN.

Công thức quản trị:

```text
Lợi nhuận gộp = Doanh thu - COGS
Lợi nhuận trước thuế = Lợi nhuận gộp - OPEX + Thu nhập tài chính - Chi phí tài chính
Lợi nhuận ròng = Lợi nhuận trước thuế - Thuế
Biên LN gộp = Lợi nhuận gộp / Doanh thu
Biên LN ròng = Lợi nhuận ròng / Doanh thu
Điểm hòa vốn doanh thu = Định phí / Biên lợi nhuận đóng góp
```

## 11. Phân quyền

Hệ thống dùng RBAC kết hợp permission theo report.

Các entity chính:

- Tenant
- User
- Role
- Permission
- UserRole
- ReportTemplate
- ReportPermission

Một user được xem report nếu:

```text
user thuộc tenant
AND report là global hoặc thuộc tenant đó
AND user có permission cần thiết
```

Ví dụ permission:

- `cashflow.view`
- `cashflow.detail.view`
- `fund_balance.view`
- `admin.users.manage`
- `admin.datasource.manage`
- `admin.reports.manage`

## 12. Bảo mật

### 12.1 Bảo mật datasource

Password SQL Server không được lưu dạng text thường.

Phương án khuyến nghị:

- PostgreSQL lưu `secret_ref`.
- Password thật nằm trong Secret Manager/KMS.

Phương án MVP nếu chưa có Secret Manager:

- Password được mã hóa bằng AES-256-GCM hoặc cơ chế tương đương.
- Key mã hóa không lưu trong PostgreSQL.
- Không trả password về frontend.
- Không log connection string đầy đủ.

### 12.2 Tài khoản SQL Server khách hàng

Khách hàng cần dùng tài khoản chỉ đọc.

Không dùng:

- `sa`
- tài khoản owner database
- tài khoản có quyền insert/update/delete

Khuyến nghị:

```text
db_datareader
DENY INSERT
DENY UPDATE
DENY DELETE
DENY ALTER
DENY DROP
```

### 12.3 Kết nối mạng

Do SaaS cloud query trực tiếp SQL Server khách hàng:

- SQL Server khách hàng phải cho phép IP cloud SaaS truy cập.
- Nên dùng static outbound IP.
- Khách hàng whitelist IP SaaS.
- Kết nối nên bật encryption.

### 12.4 Audit log

Cần ghi log:

- Login/logout.
- Tạo/sửa/xóa user.
- Tạo/sửa datasource.
- Test connection.
- Xem report.
- Thay đổi phân quyền.
- Thay đổi report template.

Không log:

- SQL password.
- Raw connection string có password.

## 13. Yêu cầu phi chức năng

### 13.1 Hiệu năng

- Dashboard chính tải trong vòng 3-5 giây với dữ liệu vừa phải.
- Query có timeout.
- API phân trang bảng giao dịch.
- Giới hạn khoảng ngày mặc định, ví dụ năm hiện tại.
- Trong lúc query đang chạy, UI phải hiển thị loading state rõ ràng thay vì màn hình trắng.
- Nếu query lâu hơn ngưỡng ngắn, hiển thị toast/progress `Đang tải dữ liệu...`.

### 13.2 Khả dụng

- Backend và PostgreSQL có backup.
- Có health check.
- Có log lỗi kết nối datasource.

### 13.3 Bảo trì

- Report template versioned.
- Migration database rõ ràng.
- Tách module backend theo domain.

### 13.4 Khả năng mở rộng

- Thêm tenant mới không cần deploy code.
- Thêm report riêng bằng metadata.
- Thêm dataset chuẩn theo module kế toán.

## 14. Ngoài phạm vi MVP

- Ghi dữ liệu ngược vào database kế toán.
- Thêm/sửa/xóa giao dịch kế toán.
- Chuyển quỹ thật.
- Khóa tháng thật.
- Report builder kéo thả cho khách hàng tự dùng.
- Cache dữ liệu kế toán trong PostgreSQL.
- Agent/on-prem connector.
- Subdomain riêng cho từng tenant.
- Mobile app native.

## 15. Câu hỏi cần chốt

1. Secret Manager/KMS sẽ dùng nền tảng nào?
2. MVP có yêu cầu MFA cho admin không?
3. User công ty tự tạo user hay đội nội bộ tạo?
4. Báo cáo riêng cấu hình bằng file/JSON nội bộ hay cần UI admin nội bộ ngay trong MVP?
5. Công thức số dư quỹ chính thức sẽ dùng sổ tài chính hay sổ quản trị?
6. Có cần filter theo chi nhánh/phòng ban trong MVP không, hay chỉ phân quyền theo báo cáo như hiện tại?
7. Module Công Nợ trong MVP có dùng số dư theo `GeneralLedger` tài khoản 131/331 hay dùng bảng/function Debt chuyên biệt?
8. Lịch Công Nợ sẽ lấy ngày hạn từ `DebtListDetail.PaymentDate`, hóa đơn/hợp đồng, hay một mapping riêng theo khách hàng?
9. Dự báo dòng tiền MVP chỉ xem kế hoạch do nội bộ cấu hình hay cho tenant admin tự nhập/lưu kế hoạch?
10. Kế hoạch dự báo lưu theo PostgreSQL metadata hay cần import từ file Excel/Google Sheet trong giai đoạn đầu?
11. Phân tích P&L sẽ dùng mapping tài khoản nào cho doanh thu, COGS, OPEX, thu nhập tài chính, chi phí tài chính và thuế?
12. Scenario tài chính trong MVP chỉ mô phỏng tạm thời trên frontend hay cần lưu các scenario theo tenant?

## 16. Tiêu chí thành công MVP

- Tạo được nhiều tenant trên cùng một domain.
- Mỗi tenant lưu được datasource SQL Server riêng.
- User tenant chỉ thấy report được phân quyền.
- Dashboard dòng tiền hiển thị số liệu từ SQL Server khách hàng.
- Không có thao tác ghi vào SQL Server khách hàng.
- Cấu hình datasource được bảo vệ, password không lộ ra frontend/log.
- Có ít nhất một report global và một report tenant-specific hoạt động đúng.
