# Đánh giá khả thi và phương án triển khai dashboard quản trị dòng tiền

Ngày lập: 2026-05-13

Mục tiêu: xây dựng web dashboard giống trang HCW đã khảo sát, lấy dữ liệu trực tiếp từ SQL Server `MRT_DZUNG\SQLEXPRESS`, database `MATECH MOBILE`, đăng nhập bằng Windows Authentication.

## 1. Kết luận khả thi

Có thể triển khai.

Cơ sở đánh giá:

- Đã kết nối thành công tới SQL Server bằng Windows Authentication.
- Database có đủ nhóm dữ liệu lõi để dựng dashboard:
  - Thu/chi tiền mặt: `CAReceipt`, `CAPayment`, `View_CAReceiptPayment`.
  - Thu/chi ngân hàng: `BADeposit`, `BAWithDraw`, `View_BADepositWithDraw`.
  - Sổ quỹ/sổ cái: `CACashbook`, `GeneralLedger`, `OpeningAccountEntry`.
  - Danh mục quỹ/tài khoản: `BankAccount`, `Bank`.
  - Đối tượng khách hàng/nhà cung cấp/nhân sự: `AccountObject`.
  - Danh mục lý do thu/chi: `CABAReasonType`.
- Các file trong thư mục `database` đã mô tả rõ mô hình master-detail, dual posting, chứng từ thu/chi và cách lên sổ.
- Dữ liệu thực tế có phát sinh năm 2026, đủ để dựng các KPI, biểu đồ ngày/tháng, top khách hàng, top nhà cung cấp và cơ cấu số dư.

## 2. Kết quả kiểm tra dữ liệu thực tế

### 2.1 Các bảng/view chính và số dòng

| Nhóm | Bảng/View | Số dòng |
|---|---:|---:|
| Tiền mặt | `CAReceipt` | 30 |
| Tiền mặt | `CAReceiptDetail` | 30 |
| Tiền mặt | `CAPayment` | 120 |
| Tiền mặt | `CAPaymentDetail` | 126 |
| Tiền mặt | `CAReceiptPaymentList` | 150 |
| Tiền mặt | `CACashbook` | 2 |
| Ngân hàng | `BADeposit` | 121 |
| Ngân hàng | `BADepositDetail` | 134 |
| Ngân hàng | `BAWithDraw` | 202 |
| Ngân hàng | `BAWithDrawDetail` | 207 |
| Ngân hàng | `BAInternalTransfer` | 11 |
| Danh mục | `BankAccount` | 8 |
| Danh mục | `Bank` | 32 |
| Danh mục | `AccountObject` | 88 |
| Sổ cái | `GeneralLedger` | 88.815 |
| Đầu kỳ | `OpeningAccountEntry` | 51 |

Các view hữu ích đã tồn tại:

- `View_CAReceiptPayment`
- `View_BADepositWithDraw`
- `View_CACashBook`
- `View_BA_AllBankAccount`
- `View_SYSDB_AllBankAccount`
- `View_VoucherReference`

### 2.2 Tổng thu/chi theo nguồn dữ liệu

| Nguồn | Loại | Số chứng từ | Từ ngày | Đến ngày | Tổng tiền |
|---|---|---:|---|---|---:|
| `BADeposit` | Thu | 121 | 2026-01-02 | 2026-05-06 | 101.166.182.880 |
| `CAReceipt` | Thu | 30 | 2026-01-05 | 2026-05-07 | 15.198.323.192 |
| `BAWithDraw` | Chi | 202 | 2026-01-05 | 2026-05-06 | 76.016.352.740 |
| `CAPayment` | Chi | 120 | 2026-01-05 | 2026-05-07 | 21.481.275.683 |

### 2.3 Dòng tiền theo tháng 2026

| Tháng | Thu | Chi | Thuần |
|---:|---:|---:|---:|
| 1 | 21.050.264.136 | 20.955.126.831 | 95.137.305 |
| 2 | 22.584.052.454 | 20.156.300.573 | 2.427.751.881 |
| 3 | 33.185.712.142 | 22.988.983.928 | 10.196.728.214 |
| 4 | 19.765.425.620 | 24.597.307.551 | -4.831.881.931 |
| 5 | 19.779.051.720 | 8.799.909.540 | 10.979.142.180 |

### 2.4 Top nguồn thu và nguồn chi

Top nguồn thu có dữ liệu giống dashboard HCW đã khảo sát, ví dụ:

- `IAP Apple - MATECH`: 38.056.982.600
- `IAP Apple - TVCAST`: 16.774.189.120
- `IAP Apple - 5SKAY`: 11.327.732.260
- `IAP Apple - FITNESS`: 8.591.249.420
- `IAP Apple - KANGJIN`: 7.337.201.820

Top nguồn chi:

- `Apple Search Ads`: 28.022.724.723
- `Google Ads`: 19.130.701.549
- `Tiktok Ads`: 10.083.565.180
- `Applovin Ads`: 9.043.752.857
- `Lý Hà Thắng`: 2.510.598.980

## 3. Mapping dữ liệu sang dashboard giống HCW

### 3.1 Bảng giao dịch

Nguồn chính nên dùng:

- `View_CAReceiptPayment` cho tiền mặt.
- `View_BADepositWithDraw` cho ngân hàng.
- Có thể union thành một view logic `cash_transactions`.

Mapping đề xuất:

| UI dashboard | SQL nguồn |
|---|---|
| Ngày giờ | `RefDate`, `PostedDate` |
| Người tạo | `CreatedBy`, hoặc join user nếu có |
| Loại | `CAType`/`BAType`: `0 = Thu`, `1 = Chi` |
| Nhóm | `BranchID` / `OrganizationUnitName` / custom group |
| Danh mục | `ReasonTypeID` join `CABAReasonType.ReasonTypeName` |
| Quỹ | `BankAccountID` join `BankAccount.BankAccountNumber`; tiền mặt là quỹ mặc định |
| Khách hàng / Nhà cung cấp | `AccountObjectID`, `AccountObjectName`, kết hợp `AccountObjectType` |
| Hợp đồng | `ContractID` từ detail hoặc `PUContractID` nếu cần |
| Hóa đơn | cần rà thêm bảng invoice/einvoice nếu muốn chi tiết |
| Số tiền | `TotalAmount` hoặc detail `Amount` |
| Mô tả | `JournalMemo`, detail `Description` |
| Trạng thái ghi sổ | `IsPostedFinance`, `IsPostedManagement` |

### 3.2 KPI tổng quan

```text
Tổng dòng thu = SUM(TotalAmount) WHERE type = Thu
Tổng dòng chi = SUM(TotalAmount) WHERE type = Chi
Dòng tiền thuần = Tổng dòng thu - Tổng dòng chi
```

Nguồn có thể lấy từ union:

```text
View_CAReceiptPayment + View_BADepositWithDraw
```

### 3.3 Biểu đồ theo ngày

Nhóm theo `CAST(RefDate AS date)`:

- Series thu: `SUM(TotalAmount)` với `type = Thu`.
- Series chi: `SUM(TotalAmount)` với `type = Chi`.

### 3.4 Biểu đồ theo tháng

Nhóm theo `YEAR(RefDate), MONTH(RefDate)`:

- Thu theo tháng.
- Chi theo tháng.
- Thuần theo tháng.

### 3.5 Cơ cấu dòng thu/chi

Nhóm theo `ReasonTypeName` hoặc `AccountObjectName`, tùy cách muốn xem:

- Cơ cấu theo danh mục: dùng `ReasonTypeID -> CABAReasonType`.
- Cơ cấu theo đối tượng: dùng `AccountObjectName`.

Lưu ý: hiện `CABAReasonType` còn khá tổng quát (`Thu khác`, `Chi khác`). Nếu muốn dashboard giàu như HCW, nên cân nhắc bổ sung danh mục quản trị riêng hoặc map từ `JournalMemo`/đối tượng.

### 3.6 Top khách hàng / nhà cung cấp

Nguồn:

- Top khách hàng: giao dịch thu, group by `AccountObjectName`.
- Top nhà cung cấp: giao dịch chi, group by `AccountObjectName`.

Nếu muốn phân biệt chặt chẽ khách hàng và nhà cung cấp:

- Dùng `AccountObject.AccountObjectType`.
- Cần xác nhận quy ước hiện tại: dữ liệu đang có `AccountObjectType = 0` cho nhóm mã `KH...`; `1` nhiều khả năng là nhà cung cấp/đối tượng chi.

### 3.7 Số dư quỹ hiện tại

Có 2 hướng tính:

1. Tính từ sổ cái:

```text
Số dư quỹ = Số dư đầu kỳ từ OpeningAccountEntry
          + SUM(DebitAmount - CreditAmount) từ GeneralLedger
          WHERE AccountNumber LIKE '111%' OR AccountNumber LIKE '112%'
```

2. Tính từ chứng từ thu/chi:

```text
Số dư = Số dư đầu kỳ + Thu vào quỹ - Chi ra quỹ +/- Chuyển quỹ
```

Khuyến nghị: dùng hướng 1 làm nguồn chính vì bám sổ kế toán đã hạch toán, sau đó dùng hướng 2 để đối chiếu.

Điểm cần rà soát: số dư tiền mặt hiện tính từ GL/Opening có dấu âm trong dữ liệu thử. Đây có thể do:

- Thiếu/khác logic số dư đầu kỳ.
- Có bút toán ngân hàng/tài khoản tiền chưa map BankAccountID.
- Cần phân biệt sổ tài chính và sổ quản trị.
- Cần kiểm tra `DisplayOnBook`, `IsPostedFinance`, `IsPostedManagement`.

## 4. Phạm vi MVP đề xuất

### MVP 1: Dashboard đọc dữ liệu, chưa nhập liệu

Mục tiêu: clone trải nghiệm dashboard giống trang HCW, nhưng chỉ đọc dữ liệu SQL Server.

Khảo sát lại bằng Chrome ngày 2026-05-13 bổ sung yêu cầu UX cho MVP 1:

- Có loading state giống mẫu: sidebar vẫn hiển thị, vùng report hiện `Data Loading`, có toast `Đang tải dữ liệu...`.
- Có empty state cho tab `Bảng Giao Dịch`: KPI = 0, bảng vẫn giữ header, nội dung giữa bảng báo không có giao dịch.
- Có error state riêng khi SQL Server khách hàng không kết nối được hoặc query timeout.

Chức năng:

- Sidebar giống mẫu HCW.
- Tab `Bảng Giao Dịch`:
  - Danh sách giao dịch union từ tiền mặt và ngân hàng.
  - Bộ lọc: từ khóa, loại, danh mục, quỹ, năm, tháng, khoảng ngày, người tạo.
  - Empty state khi không có dữ liệu.
- Tab `Dashboard Phân Tích`:
  - KPI tổng thu, tổng chi, dòng tiền thuần.
  - Biểu đồ thu/chi theo ngày.
  - Biểu đồ thu/chi/thuần theo tháng.
  - Cơ cấu dòng thu.
  - Cơ cấu dòng chi.
  - Top 10 khách hàng theo dòng thu.
  - Top 10 nhà cung cấp theo dòng chi.
  - Bảng pivot theo danh mục/tháng.
- Tab `Số Dư Quỹ Hiện Tại`:
  - Tổng số dư cuối kỳ.
  - Bảng chi tiết số dư theo quỹ/tài khoản.
  - Pie chart cơ cấu số dư.

Không làm trong MVP 1:

- Thêm/sửa/xóa giao dịch.
- Chuyển quỹ thật.
- Khóa tháng thật.
- Phân quyền nhiều vai trò.

### MVP 2: Giao dịch và quản trị

Sau khi MVP 1 được duyệt:

- Thêm giao dịch thu/chi.
- Thêm hàng loạt.
- Chuyển quỹ.
- Khóa tháng.
- Audit log.
- Phân quyền người dùng.
- Đối chiếu ngân hàng cơ bản.

## 5. Kiến trúc kỹ thuật đề xuất

### Backend

Framework:

- Python 3.11+.
- FastAPI.
- SQLAlchemy 2.x.
- `pyodbc` hoặc `mssql+pyodbc`.
- Pydantic v2.

Kết nối SQL Server:

```text
Driver={ODBC Driver 17 for SQL Server};
Server=MRT_DZUNG\SQLEXPRESS;
Database=MATECH MOBILE;
Trusted_Connection=yes;
TrustServerCertificate=yes;
```

Driver ODBC 17 bản 64-bit đã tồn tại trên máy, phù hợp để dùng với Python 64-bit.

Tầng dữ liệu:

- Tạo SQL view/CTE logic cho unified transactions.
- Repository/service riêng cho:
  - transactions
  - analytics
  - funds
  - filters/master data

### Frontend

Framework:

- React + Vite + TypeScript.
- TanStack Query cho gọi API/cache.
- React Router cho route.
- Recharts hoặc Apache ECharts cho biểu đồ.
- Tailwind CSS + shadcn/ui cho component chuẩn, dễ làm dashboard nhanh.
- Lucide React cho icon.
- Toast/loading component để phản hồi khi query trực tiếp SQL Server chạy lâu.

Lý do chọn:

- Dễ clone giao diện dashboard.
- ECharts/Recharts xử lý tốt bar, line, pie, tooltip, legend.
- TanStack Query giúp filter đổi là tự reload API.
- shadcn/ui đủ tốt cho table, select, date picker, tabs, button.

## 6. API đề xuất

### Master/filter

```http
GET /api/filters/options
```

Trả về:

- years
- months
- transaction types
- categories
- funds
- creators
- account object groups nếu có

### Bảng giao dịch

```http
GET /api/transactions
```

Query params:

- `q`
- `type`
- `category_id`
- `fund_id`
- `year`
- `month`
- `date_from`
- `date_to`
- `creator`
- `page`
- `page_size`

### KPI

```http
GET /api/analytics/summary
```

Trả:

- total_inflow
- total_outflow
- net_cash_flow

### Biểu đồ

```http
GET /api/analytics/by-day
GET /api/analytics/by-month
GET /api/analytics/inflow-structure
GET /api/analytics/outflow-structure
GET /api/analytics/top-customers
GET /api/analytics/top-suppliers
GET /api/analytics/category-pivot
```

### Số dư quỹ

```http
GET /api/funds/balances
GET /api/funds/balance-structure
GET /api/funds/history
```

## 7. Các rủi ro và điểm cần chốt

### Rủi ro 1: Số dư quỹ cần xác nhận nghiệp vụ

Tài liệu và database có `OpeningAccountEntry`, `GeneralLedger`, `BankAccount`, nhưng số dư tiền mặt thử tính đang có dấu âm. Cần chốt công thức chính xác:

- Dùng sổ tài chính hay sổ quản trị?
- Có lọc `IsPostedFinance = 1` không?
- Có lọc `DisplayOnBook` không?
- Tiền mặt không có `BankAccountID` thì map thành quỹ nào?
- Chuyển quỹ có tính vào thu/chi quản trị hay loại trừ?

### Rủi ro 2: Danh mục thu/chi còn thô

`CABAReasonType` hiện phần lớn là `Thu khác`, `Chi khác`. Nếu muốn dashboard phân tích theo danh mục như HCW (`Thu tiền IAP - 5113`), có thể cần:

- Map danh mục từ đối tượng/ký hiệu trong `JournalMemo`.
- Tạo bảng danh mục quản trị mới.
- Hoặc dùng `AccountObjectName` làm danh mục phân tích ở giai đoạn đầu.

### Rủi ro 3: Hóa đơn/hợp đồng chưa có dữ liệu

`Contract`, `DebtAgreement` hiện 0 dòng. Nếu UI vẫn hiển thị cột hợp đồng/hóa đơn, MVP có thể để trống hoặc join sau.

### Rủi ro 4: Quyền truy cập Windows Authentication khi deploy

Chạy local thì ổn. Khi deploy FastAPI thành service, tài khoản chạy service phải có quyền đọc database.

### Rủi ro 5: Công nợ trên UI HCW có thể không lấy trực tiếp từ bảng Debt

Khảo sát Chrome ngày 2026-05-13 bổ sung module `Công Nợ` với 3 tab `Bảng`, `Dashboard`, `Lịch Công Nợ`. UI mẫu có số phải thu `77.669.145.565`, phải trả `0`, công nợ ròng `77.669.145.565`.

Cần xác minh nguồn dữ liệu thật trước khi triển khai API công nợ:

- Các bảng `DebtAgreement`, `DebtList`, `DebtListDetail`, `DebtListDetailVoucher`, `DebtPeriod` có đủ dữ liệu không.
- Nếu bảng Debt rỗng hoặc chỉ là kế hoạch thu nợ, cần tính công nợ từ `GeneralLedger` theo tài khoản `131`, `331` kết hợp `AccountObject`.
- Có thể cần dùng các function như `Func_GetBalanceByAccountObject` để khớp số dư theo đối tượng.
- `Lịch Công Nợ` cần chốt trường ngày hạn: `DebtListDetail.PaymentDate`, hạn hóa đơn/hợp đồng, hay mapping nội bộ.

### Rủi ro 6: Dự báo dòng tiền là dữ liệu kế hoạch, không chỉ là dữ liệu kế toán

Khảo sát Chrome ngày 2026-05-13 bổ sung module `Dự báo dòng tiền` với 2 tab `Kế Hoạch` và `Dashboard`. UI mẫu có kế hoạch thu `24.200.000.000`, kế hoạch chi `117.806.000.000`, dòng tiền thuần kế hoạch `-93.606.000.000`.

Khác với dashboard dòng tiền read-only, dữ liệu kế hoạch có thể không nằm trong SQL Server kế toán hoặc có thể là dữ liệu quản trị do HCW app tự lưu. Cần chốt:

- MVP chỉ xem kế hoạch mẫu/nội bộ cấu hình hay cho tenant admin nhập kế hoạch.
- Kế hoạch lưu trong PostgreSQL SaaS, import Excel, hay đọc từ nguồn khác.
- Mapping hạng mục kế hoạch với danh mục thực tế SQL Server để tính tỷ lệ hoàn thành.
- Các nút `Cân đối`, `Xóa dữ liệu`, `Lưu kế hoạch` có được bật thật trong MVP không.

### Rủi ro 7: Phân tích tài chính P&L cần mapping tài khoản chuẩn

Khảo sát ngày 2026-05-13 bổ sung module `Phân tích tài chính` với 4 tab `Dự báo P&L`, `Dashboard P&L`, `Điểm Hòa Vốn`, `Giả định Tài chính`. UI mẫu có doanh thu kế hoạch `60.700.000.000`, COGS `30.400.000.000`, lợi nhuận ròng kế hoạch `19.876.800.000`, điểm hòa vốn `10.929.657.395`.

Cần chốt mapping trước khi triển khai API:

- Doanh thu lấy từ tài khoản nào, ví dụ nhóm `511`.
- COGS lấy từ tài khoản nào, ví dụ nhóm `632`.
- OPEX lấy từ tài khoản nào, ví dụ nhóm `641`, `642`.
- Thu nhập tài chính, chi phí tài chính và thuế TNDN lấy từ bút toán hay metadata.
- Kế hoạch P&L/scenario lưu trong PostgreSQL hay import từ file.
- Scenario tài chính chỉ chạy tạm trên frontend hay cần lưu thành bản scenario theo tenant.

## 8. Kế hoạch triển khai sau khi được duyệt

### Giai đoạn 0: Chốt nghiệp vụ và SQL mapping

Thời lượng 0.5-1 ngày.

Đầu ra:

- SQL mapping cuối cùng.
- Công thức số dư quỹ được xác nhận.
- Quy tắc loại trừ/chấp nhận chuyển quỹ.

### Giai đoạn 1: Backend đọc dữ liệu

Thời lượng 1-2 ngày.

Đầu ra:

- FastAPI project.
- Kết nối SQL Server.
- API transactions, filters, analytics, funds.
- Test nhanh các API với dữ liệu thật.

### Giai đoạn 2: Frontend dashboard

Thời lượng 2-3 ngày.

Đầu ra:

- React/Vite dashboard giống UI HCW.
- Sidebar, tabs, filters.
- KPI cards, charts, data table, fund balance page.
- Loading/empty/error states theo khảo sát HCW mới nhất.
- Responsive desktop trước, mobile sau.

### Giai đoạn 3: Kiểm thử và đối chiếu

Thời lượng 1 ngày.

Đầu ra:

- Đối chiếu số KPI với SQL.
- Kiểm tra filter.
- Kiểm tra performance với `GeneralLedger`.
- Chụp màn hình so sánh với page mẫu.

## 9. Quyết định cần bạn phê duyệt

Trước khi bắt đầu code, cần bạn duyệt các điểm sau:

1. MVP 1 chỉ đọc dữ liệu, chưa nhập/sửa/xóa giao dịch.
2. Backend dùng FastAPI + SQLAlchemy + pyodbc.
3. Frontend dùng React + Vite + TypeScript + Tailwind/shadcn + Recharts hoặc ECharts.
4. Dữ liệu dòng tiền ban đầu lấy từ `View_CAReceiptPayment` và `View_BADepositWithDraw`.
5. Số dư quỹ ban đầu tính từ `OpeningAccountEntry + GeneralLedger`, sau đó đối chiếu lại với nghiệp vụ.
6. Danh mục phân tích giai đoạn đầu dùng `ReasonTypeName`, nhưng có phương án bổ sung danh mục quản trị nếu dữ liệu quá thô.
