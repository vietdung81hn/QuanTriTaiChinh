# 14-Config: Cấu Hình Hệ Thống & Các Bảng Còn Lại

> **Phân hệ**: Danh mục bổ trợ, cấu hình hệ thống, tiền lương (PA), báo cáo, template, search, tiện ích
> **Prefix**: Đa dạng (`Config`, `Data`, `SYS`, `FR`, `PA`, `SU`, `Search`, `Custom`, `Report`...)
> **Số bảng**: 212 | **Tổng số cột**: ~5,495 (trung bình ~26 cột/bảng)
> **Ngày khảo sát**: 2026-05-01

---

## 1. TỔNG QUAN

Đây là nhóm các bảng không thuộc 13 phân hệ nghiệp vụ chính. Bao gồm: danh mục bổ trợ, cấu hình hệ thống, quản lý báo cáo, template, tính lương (PA), và các tiện ích khác. Với 212 bảng, đây là nhóm đông nhất nhưng mỗi bảng thường nhỏ (5-30 cột).

---

## 2. PHÂN NHÓM CHI TIẾT

### 2.1 DANH MỤC BỔ TRỢ (Master Data Support)

Các bảng danh mục được tham chiếu bởi nhiều phân hệ nghiệp vụ.

| Bảng | Cột | Mô tả |
|------|-----|-------|
| **OrganizationUnit** | 45 | **Đơn vị/Phòng ban** — FK phổ biến nhất toàn hệ thống |
| **CCY** | 38 | **Ngoại tệ** — CurrencyID xuất hiện trong mọi chứng từ |
| **Unit** | ? | **Đơn vị tính** — Cái, Kg, Mét, Thùng... |
| **PaymentTerm** | ? | **Điều khoản thanh toán** — Trả ngay, 30 ngày, 60 ngày... |
| **BudgetItem** | ? | **Khoản mục ngân sách** |
| **ExpenseItem** | ? | **Khoản mục chi phí** |
| **ListItem** | ? | **Danh mục tùy chọn** (dùng cho DetailByListItem) |
| **Order** | ? | **Danh mục đơn hàng** |
| **Job** | ? | **Danh mục công việc/vụ việc** |
| **ProjectWork** | ? | **Danh mục công trình/dự án** |
| **Stock** | ? | **Danh mục kho/vị trí kho** |

### 2.2 CẤU HÌNH HỆ THỐNG (System Config)

| Bảng | Cột | Mô tả |
|------|-----|-------|
| **ConfigListTable** | ? | Cấu hình danh sách bảng hiển thị |
| **ConfigListCABAAmount** | ? | Cấu hình hạn mức tiền mặt/ngân hàng |
| **ConfigChangePostAccount** | ? | Cấu hình thay đổi TK hạch toán |
| **ConfigListTableUpdateRule** | ? | Quy tắc cập nhật danh sách bảng |
| **ConfigTabVisibleByUser** | ? | Cấu hình tab hiển thị theo user |
| **AutoBusiness** | ? | **Bút toán tự động** — định nghĩa bút toán mặc định |
| **DataColumnDictionary** | ? | Từ điển cột dữ liệu |
| **DataTableDictionary** | ? | Từ điển bảng dữ liệu |
| **CustomFieldLedger** | ? | Trường tùy chỉnh cho sổ cái |
| **ExplorebarVisible** | ? | Cấu hình thanh khám phá |

### 2.3 TIỀN LƯƠNG (PA - Payroll)

Hệ thống con tính lương — có thể coi là phân hệ thứ 15 (ẩn).

| Bảng | Cột | Mô tả |
|------|-----|-------|
| **PASalarySheet** | ? | Bảng lương (Master) |
| **PASalarySheetDetail** | 64 | Chi tiết bảng lương |
| **PASalaryExpenseAllocation** | ? | Phân bổ chi phí lương |
| **PASalaryExpenseAllocationDetail** | 65 | Chi tiết phân bổ CP lương |
| **PATimeSheet** | ? | Bảng chấm công (Master) |
| **PATimeSheetDetail** | 45 | Chi tiết bảng chấm công |
| **PAInsurance** | ? | Bảo hiểm xã hội |
| **PAConfig** | ? | Cấu hình lương (thuế TNCN, BHXH, BHYT...) |

### 2.4 TEMPLATE & REPORT

| Bảng | Cột | Mô tả |
|------|-----|-------|
| **IPTemplate** | 77 | **Template nhập liệu** — bảng lớn nhất nhóm Config |
| **SearchConfig** | 67 | **Cấu hình tìm kiếm** |
| **SYSReportList** | 44 | Danh sách báo cáo hệ thống |
| **SYSReportListCustom** | 36 | Danh sách báo cáo tùy chỉnh |
| **FRReportList** | 36 | Danh sách báo cáo tài chính |
| **SYSPostMappingRow** | 37 | Ánh xạ dòng hạch toán |
| **SYSDBOption** | ? | Tùy chọn database |
| **SYSPrintTemplate** | ? | Template in ấn |

### 2.5 TIỆN ÍCH (SU - Support Utility)

| Bảng | Cột | Mô tả |
|------|-----|-------|
| **SUIncrement** | 34 | Tiện ích tăng/giảm |
| **SUAllocation** | ? | Tiện ích phân bổ |
| **SUImport** | ? | Tiện ích import dữ liệu |

### 2.6 DOCUMENT & FILE

| Bảng | Cột | Mô tả |
|------|-----|-------|
| **DocumentManager** | ? | Quản lý tài liệu — đã có FK trong nhiều bảng |
| **FileAttachment** | ? | File đính kèm — đã có FK trong nhiều bảng |

### 2.7 CÁC BẢNG KHÁC (180+ bảng nhỏ)

Bao gồm các bảng 5-20 cột hỗ trợ:
- Log hệ thống (ChangeLog, AuditLog)
- Quyền hạn (Permission, Role, User — nếu có)
- Tạm (Temp, Backup, Archive)
- Mapping dữ liệu cũ → mới
- Lookup tables (ReasonType, Status...)

---

## 3. CÁC BẢNG QUAN TRỌNG NHẤT (TOP 15)

| # | Bảng | Cột | Vai trò |
|---|------|-----|--------|
| 1 | **IPTemplate** | 77 | Template nhập liệu — cấu hình form nhập |
| 2 | **SearchConfig** | 67 | Cấu hình tìm kiếm toàn hệ thống |
| 3 | **PASalaryExpenseAllocationDetail** | 65 | Phân bổ chi phí lương |
| 4 | **PASalarySheetDetail** | 64 | Chi tiết bảng lương |
| 5 | **OrganizationUnit** | 45 | Đơn vị/phòng ban — FK có mặt khắp nơi |
| 6 | **PATimeSheetDetail** | 45 | Chi tiết chấm công |
| 7 | **SYSReportList** | 44 | Danh sách báo cáo |
| 8 | **CCY** | 38 | Ngoại tệ — FK trong mọi chứng từ |
| 9 | **SYSPostMappingRow** | 37 | Ánh xạ hạch toán |
| 10 | **FRReportList** | 36 | Báo cáo tài chính |
| 11 | **SYSReportListCustom** | 36 | Báo cáo tùy chỉnh |
| 12 | **SUIncrement** | 34 | Tiện ích tăng/giảm |
| 13 | **ConfigListTable** | ? | Cấu hình hiển thị bảng |
| 14 | **AutoBusiness** | ? | Bút toán tự động |
| 15 | **DocumentManager** | ? | Quản lý tài liệu |

---

## 4. GHI CHÚ ĐẶC BIỆT

1. **OrganizationUnit & CCY**: 2 bảng danh mục quan trọng nhất, FK có mặt trong hầu hết các bảng Master của mọi phân hệ.

2. **PA (Payroll) là phân hệ ẩn**: Hệ thống tính lương với ~10 bảng, có thể coi là phân hệ thứ 15. Tích hợp với AccountObject (nhân viên), GL (hạch toán lương).

3. **IPTemplate (77 cột)**: Bảng cấu hình form nhập liệu — có thể là "low-code" engine cho phép tùy chỉnh giao diện nhập liệu mà không cần code.

4. **SearchConfig (67 cột)**: Cấu hình tìm kiếm — định nghĩa các trường tìm kiếm cho từng loại chứng từ.

5. **SYSPostMappingRow**: Ánh xạ dòng hạch toán — cầu nối giữa chứng từ gốc và GeneralLedger, định nghĩa cách thức hạch toán.

6. **200+ bảng nhỏ**: Phần lớn là bảng lookup, log, mapping — không cần khảo sát chi tiết trừ khi gặp lỗi runtime.

---

## 🔬 DEEP DIVE: 5 Cơ Chế Engine Cốt Lõi

> **Ngày phân tích sâu**: 2026-05-01
> Phần này phân tích chi tiết 5 "engine" quan trọng nhất trong nhóm Config — những cơ chế giúp hệ thống đạt được độ linh hoạt cao mà không cần sửa code.

---

### 🔧 ENGINE #1: IPTemplate — Report Template Engine (77 cột)

**Loại engine**: Template in ấn & xuất báo cáo

**Nguyên lý hoạt động**:

IPTemplate không phải là "form nhập liệu" như nhận định ban đầu, mà là **Report Template Engine** — hệ thống quản lý mẫu in cho mọi loại chứng từ và báo cáo.

```
Cấu trúc IPTemplate:
┌─────────────────────────────────────────────┐
│ ĐỊNH DANH                                    │
│ IPTemplateID, ReportName, InvTypeID          │
│ InvMethod (phương thức in), InvTemplateNo    │
├─────────────────────────────────────────────┤
│ TEMPLATE FILE                                │
│ ReportFileName (tên file .rpt/.rdlc)         │
│ ScriptFileName (script lấy dữ liệu)           │
│ ReportFileContent (varbinary - file nhị phân) │
│ FileStyle (CSS/định dạng)                    │
├─────────────────────────────────────────────┤
│ CẤU HÌNH HIỂN THỊ (9 cột tùy chỉnh CC1-CC9) │
│ CC1Purpose → tiêu đề cột 1                  │
│ CC1Color → màu sắc                           │
│ CC1Background → ảnh nền (varbinary)          │
│ CC1BackgroundFileName → tên file ảnh nền     │
│ CC1PurposeEng → tiêu đề tiếng Anh            │
│ (lặp lại cho CC1→CC9)                        │
├─────────────────────────────────────────────┤
│ CĂN LỀ                                      │
│ AlighTop, AlighLeft, AlighBottom             │
├─────────────────────────────────────────────┤
│ HÓA ĐƠN ĐIỆN TỬ                             │
│ IsPublishedByRevenue, EInvoiceTemplateID     │
│ IsConvertTemplate, UsedEInvoiceTemplateID    │
│ IsCreatedBeforeUsingEInvoice                 │
│ EInvoiceInvTypeCode                          │
├─────────────────────────────────────────────┤
│ KHÁC                                         │
│ BranchID, CopyNumber, TemplateSortOrder      │
│ CustomReportID, IsPerpetuumReport            │
│ IsUseOtherGetDataScript                      │
│ IsUseOtherReportTemplate                     │
└─────────────────────────────────────────────┘
```

**Cách vận hành**:
1. Mỗi loại chứng từ (CAReceipt, PUInvoice...) được map với 1 IPTemplate qua `InvTypeID`
2. Khi người dùng nhấn "In", hệ thống:
   - Load `ScriptFileName` → chạy script SQL lấy dữ liệu
   - Load `ReportFileContent` → template .rpt/.rdlc
   - Merge data + template → xuất PDF/Excel
3. `CC1-CC9`: 9 cột tùy chỉnh cho phép mỗi khách hàng có mẫu in khác nhau
4. Hỗ trợ cả in thông thường và HĐĐT (`EInvoiceTemplateID`)

---

### 🔧 ENGINE #2: SearchConfig — Universal Search Engine (67 cột)

**Loại engine**: Cấu hình tìm kiếm toàn hệ thống

**Nguyên lý hoạt động**:

SearchConfig là **metadata-driven search engine**. Mỗi dòng định nghĩa cách thức tìm kiếm cho 1 loại chứng từ.

```
Cấu trúc SearchConfig:
┌──────────────────────────────────────────────┐
│ ĐỊNH DANH BẢNG                               │
│ SearchResultConfigID (PK)                    │
│ MasterTableName (bảng Master - VD: CAReceipt)│
│ DetailTableName (bảng Detail - VD:           │
│   CAReceiptDetail)                           │
│ DetailTableName1 (bảng Detail phụ)           │
│ FilterCondition (điều kiện lọc mặc định)     │
│ SearchType (loại tìm kiếm)                   │
├──────────────────────────────────────────────┤
│ CẤU HÌNH HIỂN THỊ CỘT (mỗi cột là 1 field)  │
│ Mỗi dòng SearchConfig ánh xạ 50+ cột hiển thị│
│ từ bảng Master/Detail vào grid kết quả:      │
│                                              │
│ RefID, RefType, RefNoFinance, RefNoManagement│
│ CABARefNoFinance, CABARefNoManagement        │
│ RefDate, PostedDate, InvNo, InvDate          │
│ CurrencyID                                    │
│ TotalAmountOCFinance, TotalAmountOCManagement│
│ TotalAmountFinance, TotalAmountManagement    │
│ DebitAccount, CreditAccount                  │
│ InventoryItemID, FixedAssetID, SupplyID      │
│ INStockID, OutStockID                        │
│ Quantity, UnitPriceFinance, UnitPriceManagement│
│ AmountOCFinance, AmountOCManagement          │
│ AmountFinance, AmountManagement              │
│ DiscountRate, DiscountAmount, DiscountAmountOC│
│ DebitAccountObjectID, CreditAccountObjectID  │
│ OrganizationUnitID, EmployeeID               │
│ ExpenseItemID, ProjectWorkID, JobID          │
│ PurchasePurposeID, UnitID, OrderID           │
│ PUOrderRefID, ContractID, PUContractID       │
│ ListItemID, BankAccountID                    │
│ Description, IsPostedFinance, IsPostedManagement│
│ DisplayOnBook, BranchID                      │
├──────────────────────────────────────────────┤
│ CẤU HÌNH DETAIL                              │
│ DetailInventoryItemID, DetailUnitID          │
│ DetailJobID, DetailOrganizationUnitID        │
│ DetailExpenseItemID, DetailContractID        │
│ DetailDescription                            │
│ MasterAccountObjectID                        │
├──────────────────────────────────────────────┤
│ SortOrder                                    │
└──────────────────────────────────────────────┘
```

**Cách vận hành**:
1. Mỗi loại chứng từ có 1 dòng SearchConfig
2. Các cột `*ID`, `*Amount`, `*Date`... chứa **tên cột thực tế** trong bảng Master/Detail — không phải giá trị
3. Khi user mở màn hình tìm kiếm, hệ thống đọc SearchConfig → dựng grid động
4. Người dùng có thể tùy chỉnh cột hiển thị, thứ tự, filter
5. Đây là cơ chế "không cần code" để thay đổi giao diện tìm kiếm

---

### 🔧 ENGINE #3: SYSPostMappingRow — Post Mapping Engine (37 cột)

**Loại engine**: Ánh xạ chứng từ → Sổ cái (GeneralLedger)

**Nguyên lý hoạt động**:

SYSPostMappingRow là **cầu nối** giữa chứng từ gốc và GeneralLedger. Nó định nghĩa cách thức lấy dữ liệu từ bảng Master/Detail để INSERT vào GeneralLedger.

```
Cấu trúc SYSPostMappingRow:
┌──────────────────────────────────────────────┐
│ ĐỊNH DANH BẢNG NGUỒN - ĐÍCH                 │
│ SYSPostMappingRowID (PK)                     │
│ LedgerTableName ← BẢNG ĐÍCH                  │
│   (GeneralLedger/PurchaseLedger/             │
│    SaleLedger/InventoryLedger/               │
│    AccountObjectLedger)                      │
│ MasterTableName ← BẢNG NGUỒN MASTER          │
│   (CAReceipt/PUInvoice/SAVoucher...)         │
│ DetailTableName ← BẢNG NGUỒN DETAIL          │
│   (CAReceiptDetail/PUVoucherDetail...)       │
├──────────────────────────────────────────────┤
│ ĐIỀU KIỆN LỌC                               │
│ MasterCondition (WHERE cho Master)           │
│ DetailCondition (WHERE cho Detail)           │
│ AccountCondition (WHERE cho Account)         │
├──────────────────────────────────────────────┤
│ ÁNH XẠ CỘT (Mapping Columns)                 │
│ Mỗi cột dưới đây CHỨA TÊN CỘT NGUỒN         │
│ (từ Master hoặc Detail), hệ thống sẽ đọc     │
│ giá trị từ cột nguồn → gán vào cột đích:     │
│                                              │
│ RelationColumnNameInMaster  → JOIN Master    │
│ RelationColumnNameInDetail  → JOIN Detail    │
│ AccountNumber → TK Nợ/Có                    │
│ CorrespondingAccountNumber → TK đối ứng      │
│ AmountManagement → Số tiền QT               │
│ AmountFinance → Số tiền TC                   │
│ AmountOCManagement → Số tiền NT QT           │
│ AmountOCFinance → Số tiền NT TC              │
│ Quantity → Số lượng                          │
│ MainQuantity → SL quy đổi                    │
│ IsInward → Hướng nhập/xuất                   │
│ AccountObjectID → Đối tượng                  │
│ BankAccountID → TK ngân hàng                 │
│ StockID → Kho                                │
│ RefNoFinance → Số CT TC                      │
│ RefNoManagement → Số CT QT                   │
│ JournalMemo → Diễn giải                      │
│ ContactName → Người liên hệ                  │
│ OrganizationUnitID → Phòng ban               │
│ DecrementQuantity → SL giảm                  │
│ IncrementQuantity → SL tăng                  │
│ RefDate → Ngày CT                            │
│ DocumentIncluded → CT kèm theo               │
│ DetailDescription → Diễn giải dòng           │
│ DetailPostOrder → Thứ tự post                │
│ BusinessType → Loại hình KD                  │
├──────────────────────────────────────────────┤
│ CẤU HÌNH                                     │
│ AllowPostOnlyMaster (chỉ post Master)        │
│ AccountingSystem (QĐ 15/48)                  │
│ TotalRowCount (tổng số dòng)                 │
│ Description (mô tả mapping)                  │
└──────────────────────────────────────────────┘
```

**Cách vận hành — Ví dụ post CAReceipt**:

```sql
-- Pseudo-code cho Func_Post_GetDataFor_PostVoucher:
-- 1. Đọc SYSPostMappingRow WHERE MasterTableName = 'CAReceipt'
-- 2. Sinh SQL động từ mapping:

INSERT INTO GeneralLedger (
    RefID, RefType, RefDate, PostedDate, RefNo,
    AccountNumber, CorrespondingAccountNumber,
    DebitAmount, CreditAmount, ...
)
SELECT
    m.RefID,                    -- từ Master
    m.RefType,                  -- từ Master
    m.RefDate,                  -- từ Mapping: RefDate → RefDate
    m.PostedDate,               -- từ Master
    m.RefNoFinance,             -- từ Mapping: RefNoFinance
    d.DebitAccount,             -- từ Detail → Mapping: AccountNumber
    d.CreditAccount,            -- từ Detail → Mapping: CorrespondingAccountNumber
    d.Amount,                   -- từ Detail → Mapping: AmountFinance
    0,                          -- CreditAmount = 0 (dòng Nợ)
    ...
FROM CAReceipt m
JOIN CAReceiptDetail d ON m.RefID = d.RefID
-- Tự động sinh thêm dòng Có (đảo AccountNumber/CorrespondingAccountNumber)

-- 3. Kết quả: Mỗi dòng Detail → 2 dòng GeneralLedger (Nợ + Có)
```

**Tầm quan trọng**: Đây là ENGINE QUAN TRỌNG NHẤT trong toàn bộ hệ thống! Nếu không có SYSPostMappingRow, mỗi loại chứng từ sẽ cần code riêng để hạch toán.

---

### 🔧 ENGINE #4: AutoBusiness — Bút Toán Tự Động (11 cột)

**Loại engine**: Định nghĩa bút toán kết chuyển tự động

**Nguyên lý hoạt động**:

AutoBusiness cho phép định nghĩa các bút toán lặp lại (kết chuyển cuối kỳ, phân bổ chi phí...) và thực hiện tự động.

```
Cấu trúc AutoBusiness:
┌────────────────────────────────┐
│ AutoBusinessID (PK)            │
│ AutoBusinessName               │
│   VD: "Kết chuyển doanh thu"   │
│ VoucherType (int)              │
│   Loại chứng từ GLVoucher      │
│ DebitAccount (nvarchar(20))    │
│   TK Nợ (VD: 511)             │
│ CreditAccount (nvarchar(20))   │
│   TK Có (VD: 911)             │
│ Description (nvarchar(255))    │
│   Diễn giải bút toán           │
│ Inactive (bit)                 │
│ Audit columns                  │
└────────────────────────────────┘
```

**Cách vận hành**:
1. Kế toán định nghĩa bút toán tự động (VD: KC doanh thu 511→911)
2. Cuối kỳ, chọn AutoBusiness → hệ thống tự tạo GLVoucher:
   - Tính số dư TK 511 từ GeneralLedger
   - Tạo bút toán Nợ 511/Có 911 với số tiền = số dư
3. Có thể tạo nhiều AutoBusiness và chạy theo lô

**So sánh với SYSPostMappingRow**:
- SYSPostMappingRow: mapping TỪ chứng từ → GeneralLedger (passive — khi user post)
- AutoBusiness: TẠO chứng từ mới → GeneralLedger (active — khi user chạy)

---

### 🔧 ENGINE #5: PASalarySheetColumn — Dynamic Column Engine (25 cột)

**Loại engine**: Dynamic form — định nghĩa cột bảng lương động

**Nguyên lý hoạt động**:

Đây là META-ENGINE thực sự! PASalarySheetColumn cho phép người dùng **tự định nghĩa cột** trong bảng lương mà không cần ALTER TABLE.

```
Cấu trúc PASalarySheetColumn:
┌──────────────────────────────────────────────┐
│ ĐỊNH DANH                                    │
│ PASalarySheetColumnID (PK)                   │
│ LayoutID (FK → layout giao diện)             │
│ RefType (loại bảng lương)                    │
├──────────────────────────────────────────────┤
│ THÔNG TIN CỘT                                │
│ ColumnName (tên cột - unique)                │
│ ColumnCode (mã cột)                          │
│ ColumnCaption (tiêu đề hiển thị)             │
│ ColumnWidth (độ rộng - px)                   │
│ ColumnLevel (cấp cột - hỗ trợ header nhóm)   │
│ ParentColumnName (cột cha - header nhóm)     │
├──────────────────────────────────────────────┤
│ HIỂN THỊ                                     │
│ Visible (hiển thị?)                           │
│ VisiblePosition (vị trí)                     │
│ IsReadOnly (chỉ đọc?)                         │
│ DataType (kiểu dữ liệu: number/text/date)    │
│ Description (mô tả)                           │
├──────────────────────────────────────────────┤
│ FORMULA ENGINE (!)                           │
│ Formula (nvarchar(500))                      │
│   VD: "ColumnNumber1 + ColumnNumber2"        │
│ UseFormula (có dùng formula?)                │
│ IsExpenseAllocation (dùng phân bổ CP?)       │
├──────────────────────────────────────────────┤
│ HẠCH TOÁN                                    │
│ PayrollExpensePost (cách hạch toán)          │
│ DebitAccount (TK Nợ mặc định)                │
│ CreditAccount (TK Có mặc định)               │
├──────────────────────────────────────────────┤
│ CẤU TRÚC CÂY                                 │
│ ParentID (FK → PASalarySheetColumn)          │
│ Grade (cấp)                                  │
│ MISACodeID (mã MISA)                         │
│ SystemColumnType (loại cột hệ thống)         │
│ BranchID                                     │
└──────────────────────────────────────────────┘
```

**Cách vận hành — Dynamic Form Engine**:

Bảng lương được lưu trong `PASalarySheetDetail` với 64 cột trong đó có:
- **10 cột số**: `ColumnNumber1` → `ColumnNumber10`
- **10 cột tiền**: `ColumnMoney1` → `ColumnMoney10`
- **5 cột text**: `ColumnString1` → `ColumnString5`

PASalarySheetColumn định nghĩa ý nghĩa của từng cột:

```
Ví dụ cấu hình:
┌────────────────────┬─────────────────┬──────────┐
│ ColumnName         │ ColumnCaption   │ Formula  │
├────────────────────┼─────────────────┼──────────┤
│ ColumnNumber1      │ Ngày công       │ (manual) │
│ ColumnNumber2      │ Công lễ         │ (manual) │
│ ColumnNumber3      │ Tổng công       │ C1 + C2  │
│ ColumnMoney1       │ Lương cơ bản    │ (manual) │
│ ColumnMoney2       │ Lương lễ        │ C2 * CB  │
│ ColumnMoney3       │ Tổng thu nhập   │ M1 + M2  │
│ ColumnMoney4       │ BHXH (8%)       │ M1*0.08  │
│ ColumnMoney5       │ Thực nhận       │ M3 - M4  │
└────────────────────┴─────────────────┴──────────┘
```

Khi hiển thị giao diện:
1. Đọc PASalarySheetColumn → dựng grid với các cột được định nghĩa
2. Mỗi ô = nếu `UseFormula=1` → tính toán từ Formula
3. Nếu không → người dùng nhập trực tiếp

**Đây chính là LOW-CODE ENGINE của hệ thống**: cho phép thay đổi hoàn toàn cấu trúc bảng lương mà không cần code!

---

### 📊 TỔNG KẾT: Kiến Trúc Engine

```
┌─────────────────────────────────────────────────────┐
│                  KIẾN TRÚC ENGINE                     │
├─────────────────────────────────────────────────────┤
│                                                      │
│  ┌──────────────┐    ┌──────────────┐                │
│  │ IPTemplate   │    │SearchConfig  │                │
│  │ Report Engine│    │Search Engine │                │
│  │ (77 cột)     │    │(67 cột)      │                │
│  └──────┬───────┘    └──────┬───────┘                │
│         │ In ấn             │ Tìm kiếm                │
│         ▼                   ▼                        │
│  ┌──────────────────────────────────────┐           │
│  │        CHỨNG TỪ (CA/BA/PU/SA...)     │           │
│  └────────────────┬─────────────────────┘           │
│                   │ Hạch toán                        │
│                   ▼                                  │
│  ┌──────────────────────────────┐                   │
│  │ SYSPostMappingRow            │                   │
│  │ Post Mapping Engine (37 cột) │                   │
│  │ Ánh xạ CT → GeneralLedger    │                   │
│  └──────────────┬───────────────┘                   │
│                 │                                    │
│                 ▼                                    │
│  ┌──────────────────────────────┐                   │
│  │ GeneralLedger (Sổ cái)       │                   │
│  └──────────────────────────────┘                   │
│                                                      │
│  ┌──────────────────────────────┐                   │
│  │ AutoBusiness (11 cột)        │ ← Engine chủ động  │
│  │ Tự tạo CT + hạch toán        │   (kết chuyển CK)  │
│  └──────────────────────────────┘                   │
│                                                      │
│  ┌──────────────────────────────┐                   │
│  │ PASalarySheetColumn (25 cột) │ ← Dynamic Form     │
│  │ Formula Engine cho bảng lương│   (low-code)       │
│  └──────────────────────────────┘                   │
│                                                      │
└─────────────────────────────────────────────────────┘
```

### 🎯 Điểm mấu chốt để phát triển:

1. **SYSPostMappingRow là ENGINE #1 cần nắm vững** — nếu muốn thêm loại chứng từ mới, chỉ cần thêm 1 dòng mapping + 1 dòng SearchConfig
2. **PASalarySheetColumn chứng minh triết lý thiết kế**: Dùng metadata để đạt flexibility, không hard-code
3. **SearchConfig + IPTemplate**: Cặp đôi metadata cho UI (tìm kiếm + in ấn)
4. **AutoBusiness**: Đơn giản nhưng hiệu quả — chỉ 11 cột nhưng xử lý toàn bộ bút toán kết chuyển
5. **CustomField1-10**: Pattern xuyên suốt mọi bảng — "dynamic column" ở mức đơn giản hơn

---

## 📊 DỮ LIỆU THỰC TẾ (kiểm tra 2026-05-01)

Kết quả `SELECT COUNT(*)` từ database:

| Engine/Bảng | Số dòng | Trạng thái |
|-------------|---------|------------|
| **SYSPostMappingRow** | **130** | ✅ 7 Ledger, 25+ loại chứng từ |
| **AutoBusiness** | **81** | ✅ 81 bút toán tự động |
| **PASalarySheetColumn** | **445** | ✅ Dynamic column engine |
| **SearchConfig** | **0** | ⚠️ Chưa cấu hình |
| **IPTemplate** | **0** | ⚠️ Chưa có template |
| **CCY** | **169** | ✅ Ngoại tệ |
| **OrganizationUnit** | **1** | ✅ 1 đơn vị gốc |
| **ConfigListTable** | **117** | ✅ |
| **DataTableDictionary** | **329** | ✅ |
| **ConfigChangePostAccount** | **156** | ✅ |
| **DocumentManager** | **73** | ✅ |

### Phân bố SYSPostMappingRow theo Ledger:

| Ledger | Mapping | Ghi chú |
|--------|---------|---------|
| **GeneralLedger** | 88 | 67% — sổ cái chính |
| **TaxLedger** | 16 | 🆕 Sổ cái thuế (từ BA, CA, GL, PU, SA) |
| **InventoryLedger** | 8 | Sổ cái kho |
| **FixedAssetLedger** | 6 | Sổ cái TSCĐ |
| **SupplyLedger** | 5 | 🆕 Sổ cái CCDC (SUAdjustment, SUAllocation, SUDecrement, SUIncrement, SUTransfer) |
| **PurchaseLedger** | 4 | Sổ nhật ký mua |
| **SaleLedger** | 3 | Sổ nhật ký bán |

> 🆕 **TaxLedger & SupplyLedger** là 2 ledger chưa được đề cập trong file `01-gl-general-ledger.md` — cần bổ sung.

---

## 📊 PHÂN TÍCH SÂU: 81 AutoBusiness

### Phân bố theo VoucherType:

| VoucherType | Loại chứng từ | Số lượng | TK tiền |
|-------------|---------------|----------|---------|
| **1** | CAPayment (Chi tiền mặt) | 30 | Có 1111 |
| **3** | BAWithDraw (Rút NH) | 27 | Có 1121 |
| **0** | CAReceipt (Thu tiền mặt) | 11 | Nợ 1111 |
| **2** | BADeposit (Nộp NH) | 10 | Nợ 1121 |
| **4** | GLVoucher (Tổng hợp) | 3 | Bù trừ/KC |

### Pattern: Mỗi nghiệp vụ → 3 phiên bản

| Nghiệp vụ | Tiền mặt (0/1) | Tiền gửi (2/3) | Tổng hợp (4) |
|-----------|---------------|----------------|-------------|
| Thu tiền KH | Nợ 1111/Có 131 | Nợ 1121/Có 131 | — |
| Trả tiền NCC | Nợ 331/Có 1111 | Nợ 331/Có 1121 | — |
| Nộp thuế GTGT | Nợ 33311/Có 1111 | Nợ 33311/Có 1121 | — |
| Nộp thuế TNDN | Nợ 3334/Có 1111 | Nợ 3334/Có 1121 | Nợ 8211/Có 3334 |
| Trả lương NV | Nợ 3341/Có 1111 | Nợ 3341/Có 1121 | — |
| Tạm ứng NV | Nợ 141/Có 1111 | Nợ 141/Có 1121 | — |
| Vay/trả vay | Nợ 1111/Có 3411 | Nợ 3411/Có 1111 (trả) | Nợ 331/Có 3411 |
| Thanh lý TSCĐ | Nợ 1111/Có 711 | Nợ 1121/Có 711 | — |
| Nhượng bán TSCĐ | Nợ 1111/Có 711 | Nợ 1121/Có 711 | — |
| Chi CP bán hàng | Nợ 6417/Có 1111 | Nợ 6417/Có 1121 | — |
| Chi CP QLDN | Nợ 642*/Có 1111 | Nợ 642*/Có 1121 | — |
| Đầu tư CK | Nợ 1211/Có 1111 | Nợ 1211/Có 1121 | — |
| Bù trừ công nợ | — | — | Nợ 331/Có 131 |
| Ký quỹ/ký cược | Nợ 1111/Có 344 | Nợ 1121/Có 344 | — |
| Thu hồi ký quỹ | Nợ 1111/Có 244 | Nợ 1121/Có 244 | — |
| Nộp thuế NK/XNk | Nợ 333*/Có 1111 | Nợ 333*/Có 1121 | — |

### Cách sử dụng AutoBusiness:

```
Quy trình:
1. User chọn AutoBusiness từ danh sách 81 bút toán
2. Hệ thống tự tạo CAReceipt/CAPayment/BADeposit/BAWithDraw/GLVoucher
   với DebitAccount và CreditAccount được điền sẵn
3. User chỉ cần nhập số tiền và đối tượng
4. Hệ thống tự động hạch toán qua SYSPostMappingRow
```

---

## 🔬 PHÂN TÍCH: CAReceipt → GeneralLedger Mapping

### Dữ liệu thực tế từ SYSPostMappingRow:

```
MasterTableName  = CAReceipt
DetailTableName  = CAReceiptDetail
TotalRowCount    = 2  ← Mỗi dòng Detail → 2 dòng GL (Nợ + Có)

Ánh xạ cột:
AccountNumber              = DebitAccount   (từ Detail)
CorrespondingAccountNumber = CreditAccount  (từ Detail)
AmountFinance              = Amount         (từ Detail)
AmountOCFinance            = AmountOC       (từ Detail)
AmountManagement           = Amount         (từ Detail)
AmountOCManagement         = AmountOC       (từ Detail)
```

### Cách hạch toán thực tế:

```sql
-- Với mỗi dòng CAReceiptDetail, tạo 2 dòng GeneralLedger:

-- DÒNG 1: Nợ
INSERT INTO GeneralLedger (
    RefID, RefDetailID, RefType, RefDate, PostedDate, RefNo,
    AccountNumber,              -- = CAReceiptDetail.DebitAccount (VD: 1111)
    CorrespondingAccountNumber, -- = CAReceiptDetail.CreditAccount (VD: 131)
    DebitAmount,                -- = CAReceiptDetail.Amount
    CreditAmount,               -- = 0
    DebitAmountOC,              -- = CAReceiptDetail.AmountOC
    CreditAmountOC,             -- = 0
    AccountObjectID, JournalMemo, ...
)

-- DÒNG 2: Có (đảo ngược AccountNumber/CorrespondingAccountNumber)
INSERT INTO GeneralLedger (
    AccountNumber,              -- = CAReceiptDetail.CreditAccount (VD: 131)
    CorrespondingAccountNumber, -- = CAReceiptDetail.DebitAccount (VD: 1111)
    DebitAmount,                -- = 0
    CreditAmount,               -- = CAReceiptDetail.Amount
    ...
)
```

### So sánh CAReceipt vs PUVoucher:

| Đặc điểm | CAReceipt | PUVoucher |
|----------|-----------|-----------|
| Số dòng mapping | **1** | **33** |
| Độ phức tạp | Rất đơn giản | CỰC KỲ phức tạp |
| Lý do | Chỉ có 1 kiểu hạch toán (thu tiền) | 9+ kiểu: kho, thuế GTGT (khấu trừ/trực tiếp/gộp), NK, TTĐB, BVMT |
| TotalRowCount | 2 (Nợ + Có) | 1-2 tùy kiểu |
| Dùng DetailCondition? | Không | Có (VATAccount, DeductionDebitAccount, StockID...) |

---

## 🔬 PHÂN TÍCH SÂU: 33 Dòng PUVoucher Mapping

### Tổng quan:

PUVoucher có **33 dòng mapping** — nhiều nhất trong tất cả các loại chứng từ. Lý do: mỗi dòng xử lý 1 kiểu hạch toán khác nhau dựa trên **DetailCondition**.

### 9 Kiểu hạch toán:

| # | Kiểu | DetailCondition | TK Nợ | TK Có | Số tiền | Dòng |
|---|------|----------------|-------|------|---------|------|
| 1 | **Kho** | `StockID IS NOT NULL` | DebitAccount | CreditAccount | InwardAmount | 1 |
| 2 | **Mua hàng (cơ bản)** | (mặc định) | DebitAccount | CreditAccount | Amount - DiscountAmount | 2 |
| 3 | **VAT khấu trừ** | `DeductionDebitAccount IS NOT NULL` | DeductionDebitAccount | VATAccount | VATAmount | 2 |
| 4 | **VAT trực tiếp** | `DeductionDebitAccount IS NULL` | DebitAccount | VATAccount | VATAmount | 2 |
| 5 | **VAT gộp vào giá** | `VATAccount IS NULL` | DebitAccount | CreditAccount | Amount - Discount + VAT | 2 |
| 6 | **VAT - dòng thuế** | `VATAccount IS NOT NULL` | VATAccount | CreditAccount | VATAmount | 2 |
| 7 | **Thuế nhập khẩu** | (mặc định) | DebitAccount | ImportTaxAccount | ImportTaxAmount | 2 |
| 8 | **Thuế TTĐB** | (mặc định) | DebitAccount | SpecialConsumeTaxAccount | SpecialConsumeTaxAmount | 2 |
| 9 | **Thuế BVMT** | (mặc định) | DebitAccount | EnvironmentalTaxAccount | EnvironmentalTaxAmount | 2 |

### Luồng quyết định mapping:

```
Với mỗi dòng PUVoucherDetail:
│
├─ StockID IS NOT NULL?
│  └─ YES → Mapping #1: hạch toán kho (InwardAmount, 1 dòng)
│
├─ Có VATAccount?
│  ├─ YES → Mapping #6: dòng thuế (VATAccount/CreditAccount, VATAmount)
│  │
│  ├─ Có DeductionDebitAccount (133)?
│  │  ├─ YES → Mapping #3: VAT khấu trừ (DeductionDebitAccount/VATAccount)
│  │  └─ NO  → Mapping #4: VAT trực tiếp (DebitAccount/VATAccount)
│  │
│  └─ NULL → Mapping #5: VAT gộp vào giá (DebitAccount/CreditAccount, Amount+VAT)
│
├─ Có ImportTaxAccount?
│  └─ YES → Mapping #7: thuế NK
│
├─ Có SpecialConsumeTaxAccount?
│  └─ YES → Mapping #8: thuế TTĐB
│
├─ Có EnvironmentalTaxAccount?
│  └─ YES → Mapping #9: thuế BVMT
│
└─ Default → Mapping #2: hạch toán cơ bản (DebitAccount/CreditAccount, Amount-Discount)
```

### Hai phiên bản mapping:

| Phiên bản | Description | Số dòng | Ghi chú |
|-----------|-------------|---------|---------|
| **Cũ** | NULL/empty | ~16 | Phiên bản gốc |
| **R7.0** | "R7.0" | ~16 | Phiên bản nâng cấp (TT200?) |
| **Đặc biệt** | "Sử dụng thêm điều kiện IncludeInvoice..." | 1 | Fix cho trường hợp không hiển thị tab hóa đơn |

### Bài học:

1. **PUVoucher là chứng từ phức tạp nhất** — 33 dòng mapping vs 1 dòng của CAReceipt
2. **DetailCondition quyết định tất cả** — mỗi dòng PUVoucherDetail được "routing" đến đúng mapping dựa trên các cột VATAccount, DeductionDebitAccount, StockID...
3. **Mapping được duplicate cho R7.0** — cho thấy hệ thống đã trải qua nâng cấp lớn
4. **Nên bắt đầu code từ CAReceipt** — đơn giản hơn 33 lần!

### Bài học cho phát triển:

1. **CAReceipt là chứng từ đơn giản nhất** → Nên bắt đầu code từ đây
2. **Chỉ cần 1 dòng SYSPostMappingRow** để hạch toán toàn bộ phiếu thu
3. **TotalRowCount=2**: tự động sinh 2 dòng GL (Nợ + Có) từ 1 dòng Detail
4. **PUVoucher phức tạp hơn nhiều** (~20 mapping) do có nhiều kiểu hạch toán

---

## 🔬 SYSRefType — Bảng Định Nghĩa TOÀN BỘ Loại Chứng Từ

> **Phát hiện quan trọng nhất!** SYSRefType là bảng metadata lõi — định nghĩa mọi loại chứng từ trong hệ thống.

### Schema:

| # | Column | Type | Ghi chú |
|---|--------|------|---------|
| 1 | **RefType** | int | PK — Mã loại chứng từ (VD: 1010 = Phiếu thu) |
| 2 | **RefTypeName** | nvarchar(100) | Tên loại chứng từ |
| 3 | **RefTypeCategory** | int | FK → SYSRefTypeCategory (nhóm) |
| 4 | **MasterTableName** | nvarchar(50) | Bảng Master tương ứng |
| 5 | **DetailTableName** | nvarchar(50) | Bảng Detail tương ứng |
| 6 | **Postable** | bit | Có thể hạch toán? |
| 7 | **Searchable** | bit | Có thể tìm kiếm? |
| 8 | **SortOrder** | int | Thứ tự |
| 9 | **SubSystem** | varchar(20) | Phân hệ (DI=Danh mục) |
| 10 | **PostType** | int | Kiểu hạch toán |
| 11 | **IsReference** | bit | Là dòng tham chiếu? (0=gốc, 1=ref) |

### Dữ liệu thực tế: **244 RefType** đã định nghĩa!

### 8 Bảng liên quan đến RefType:

| Bảng | Vai trò |
|------|---------|
| **SYSRefType** | Định nghĩa 244 loại chứng từ |
| **SYSRefTypeCategory** | 79 danh mục nhóm RefType |
| **SYSRefTypeDetail** | Chi tiết RefType (cột RefNo, RefDate...) |
| **SYSConvertMappingRefType** | Ánh xạ chuyển đổi RefType |
| **SYSSubSystemRefType** | RefType theo phân hệ |
| **VoucherTypeCategoryRefType** | Liên kết VoucherType → RefType |
| **SYSReportVoucherTypeCategory_RefType** | Báo cáo theo RefType |
| **SearchRefType** | RefType cho tìm kiếm |

### Phân tích SYSRefTypeCategory (79 nhóm):

| Category | Tên | Số RefType |
|----------|-----|-----------|
| 0 | Phi chứng từ (khai báo đầu kỳ, hóa đơn ref...) | 39 |
| 101 | Phiếu thu | 8 |
| 102 | Phiếu chi | 22 |
| 150 | Thu tiền gửi | 4 |
| 151 | Ủy nhiệm chi | 16 |
| 152 | Séc tiền mặt | 11 |
| 153 | Séc chuyển khoản | 11 |
| 201 | Nhập kho | 12 |
| 202 | Xuất kho | 8 |
| 353 | Bán hàng (SAVoucher) | 8 |
| 401 | Chứng từ nghiệp vụ khác (GLVoucher) | 8 |
| 500-505 | Tờ khai thuế | 5+ |
| 250-256 | TSCĐ | 7 |
| 450-455 | CCDC | 6 |

### Pattern quan trọng: Mỗi nghiệp vụ → Nhiều RefType theo phương thức TT

Ví dụ với **Mua hàng trong nước nhập kho**:

| RefType | Phương thức | Category |
|---------|------------|----------|
| 307 | Tiền mặt | 102 |
| 308 | Ủy nhiệm chi | 151 |
| 310 | Séc tiền mặt | 152 |
| 309 | Séc chuyển khoản | 153 |
| 302 | Chưa thanh toán | 201 |

→ **Cùng 1 bảng Master/Detail (PUVoucher/PUVoucherDetail)** nhưng khác RefType → khác cách hạch toán (TK Nợ/Có mặc định khác nhau)!

### Luồng sử dụng SYSRefType:

```
1. User chọn loại chứng từ (VD: "Phiếu thu" - RefType=1010)
2. Hệ thống tra SYSRefType → MasterTableName=CAReceipt, DetailTableName=CAReceiptDetail
3. Mở form CAReceipt, load template từ IPTemplate (nếu có)
4. Load SearchConfig cho CAReceipt (nếu có)
5. Khi hạch toán: SYSPostMappingRow WHERE MasterTableName='CAReceipt'
6. Khi tìm kiếm: dùng RefType để filter
```

### Tầm quan trọng:

**SYSRefType là "bộ não" của hệ thống** — thay vì hard-code, mọi thứ được drive bởi metadata:
- Thêm loại chứng từ mới = thêm 1 dòng SYSRefType + 1 dòng SYSPostMappingRow
- Không cần code mới!

---

## 🔬 SYSRefTypeDetail — Mapping Cột Động (331 dòng)

**Schema**:

| # | Column | Type | Ghi chú |
|---|--------|------|---------|
| 1 | **RefTypeDetailID** | int | PK |
| 2 | **RefType** | int | FK → SYSRefType |
| 3 | RefTypeName | nvarchar(255) | Tên (lặp từ SYSRefType) |
| 4 | RefTypeCategory | int | Nhóm |
| 5 | **RefNoFinanceColumnName** | nvarchar(50) | Tên cột Số CT (tài chính) |
| 6 | **RefNoManagementColumnName** | nvarchar(50) | Tên cột Số CT (quản trị) |
| 7 | **RefDateColumnName** | nvarchar(50) | Tên cột Ngày CT |
| 8 | **PostedDateColumnName** | nvarchar(50) | Tên cột Ngày hạch toán |
| 9 | MasterTableName | nvarchar(50) | Bảng Master |
| 10 | DetailTableName | nvarchar(50) | Bảng Detail |

### Cơ chế: Mỗi RefType → Nhiều dòng Detail (cùng bảng, khác góc nhìn)

Ví dụ **Mua hàng trong nước nhập kho - Tiền mặt (RefType=307)** có **3 dòng**:

| Dòng | RefNoFinance | RefDate | Mục đích |
|------|-------------|---------|----------|
| 1 | `RefNoFinance` | `RefDate` | Góc nhìn chứng từ mua (PUVoucher) |
| 2 | `CABARefNoFinance` | `CABARefDate` | Góc nhìn phiếu chi (CAPayment) đi kèm |
| 3 | `RefNoFinance` | `RefDate` | Góc nhìn chứng từ mua (lặp) |

→ Cùng 1 RefType, cùng 1 bảng Master, nhưng **3 cách hiển thị khác nhau** tùy vào ngữ cảnh người dùng đang xem!

### Pattern CABARef*:

Với các RefType thanh toán qua CA/BA (tiền mặt, UNC, séc...), SYSRefTypeDetail có thêm dòng với:
- `CABARefNoFinance` / `CABARefNoManagement`
- `CABARefDate` / `CABAPostedDate`

→ Cho phép hiển thị **số phiếu thu/chi** đi kèm với chứng từ mua hàng.

---

## 🔬 IsReference Pattern — 90 RefType "Tham Chiếu"

**IsReference = 1**: Đây không phải chứng từ gốc, mà là **góc nhìn tham chiếu** vào chứng từ gốc.

### Đặc điểm:

| Thuộc tính | IsReference=0 (Gốc) | IsReference=1 (Tham chiếu) |
|-----------|---------------------|---------------------------|
| Postable | 1 (có hạch toán) | 0 (không hạch toán) |
| Searchable | 1 | 1 |
| Vai trò | Tạo/sửa chứng từ | Xem chứng từ dưới dạng khác |

### Các nhóm IsReference=1:

| RefType | Nhóm | Bảng Master | Ý nghĩa |
|---------|------|-------------|---------|
| 2090-2094 | Sổ kho | INInventoryBook | Xem nhập/xuất dưới dạng sổ kho |
| 3400-3403 | Hóa đơn PU | PUInvoice | Xem hóa đơn mua (ref đến PUVoucher) |
| 3560-3565 | Hóa đơn SA | SAInvoice | Xem hóa đơn bán (ref đến SAVoucher) |
| 3030-3042 | Trả lại/CK mua | PUReturn/PUDiscount | Xem trả lại/CK (ref đến PUVoucher) |
| 3540-3555 | Trả lại/CK bán | SAReturn/SADiscount | Xem trả lại/CK (ref đến SAVoucher) |
| 9010-9130 | Danh mục | InventoryItem, AccountObject... | Xem danh mục như chứng từ |
| 250-256 | TSCĐ | FixedAsset, FA* | Xem TSCĐ như chứng từ |
| 450-455 | CCDC | SU* | Xem CCDC như chứng từ |

### Ví dụ: PUInvoice (3400) là "bóng" của PUVoucher (302)

```
PUVoucher (RefType=302, IsReference=0):
  → Chứng từ GỐC: tạo, sửa, hạch toán

PUInvoice (RefType=3400, IsReference=1):
  → Góc nhìn HÓA ĐƠN: xem PUVoucher dưới dạng hóa đơn
  → Không tạo mới, chỉ hiển thị
  → MasterTableName=PUInvoice, nhưng thực chất map đến PUVoucher
```

### Tầm quan trọng:

**IsReference cho phép 1 chứng từ có nhiều "mặt"**: 
- PUVoucher = chứng từ mua (gốc) → hạch toán kho + thuế + công nợ
- PUInvoice = hóa đơn mua (ref) → hiển thị thông tin hóa đơn
- PUReturn = trả lại (ref) → hiển thị góc nhìn trả lại
- INInventoryBook = sổ kho (ref) → hiển thị góc nhìn sổ kho

---

## 🔬 VoucherTypeCategoryRefType — Cầu Nối AutoBusiness ↔ SYSRefType (135 dòng)

**Schema**:

| # | Column | Type | Ghi chú |
|---|--------|------|---------|
| 1 | ID | uniqueidentifier | PK |
| 2 | **VoucherTypeCategory** | int | Mã nhóm chứng từ (23 nhóm) |
| 3 | **RefType** | int | FK → SYSRefType |

### 23 Nhóm VoucherTypeCategory:

| Cat | Tên nhóm | Số RefType | Ví dụ RefType |
|-----|----------|-----------|---------------|
| 1 | Phiếu thu (CAReceipt) | 3 | 1010, 1011, 1012 |
| 2 | Phiếu chi (CAPayment) | 6 | 1020-1026 |
| 3 | Thu tiền gửi (BADeposit) | 3 | 1012, 1500, 1502 |
| 4 | Chi tiền gửi (BAWithDraw) | 8 | 1510-1530, 1522-1523 |
| 5 | Chuyển tiền nội bộ | 1 | 1560 |
| 6 | Bán hàng (SAVoucher) | 8 | 3530-3538 |
| 7 | Giảm giá hàng bán (SADiscount) | 6 | 3550-3555 |
| 8 | Hàng bán trả lại (SAReturn) | 6 | 3540-3545 |
| **9** | **Mua hàng (PUVoucher)** | **40** | 302-378 (tất cả loại mua!) |
| 10 | Mua dịch vụ (PUService) | 5 | 330-334 |
| 11 | Giảm giá hàng mua (PUDiscount) | 4 | 3040-3043 |
| 12 | Hàng mua trả lại (PUReturn) | 4 | 3030-3033 |
| 13 | Nhập kho (INInward) | 8 | 2010-2017 |
| 14 | Xuất kho (INOutward) | 8 | 2020-2027 |
| 15 | Chuyển kho (INTransfer) | 3 | 2030-2032 |
| 16 | Phân bổ CCDC (SUAllocation) | 1 | 453 |
| 17 | Điều chỉnh TSCĐ (FAAdjustment) | 1 | 252 |
| 18 | Ghi giảm TSCĐ (FADecrement) | 1 | 251 |
| 19 | Khấu hao TSCĐ (FADepreciation) | 1 | 254 |
| 20 | Chứng từ khác (GLVoucher) | 10 | 4010-4018, 3400 |
| 21 | Hạch toán lương (PASalaryExpense) | 1 | 6030 |
| 22 | Nghiệm thu (JCAccepted) | 3 | 4090-4092 |
| 23 | Kết chuyển CP (JCExpenseTranfer) | 4 | 4080-4083 |

### Liên kết với AutoBusiness:

| AutoBusiness VoucherType | VoucherTypeCategory | Loại chứng từ |
|--------------------------|---------------------|---------------|
| 0 | 1 | CAReceipt (Phiếu thu) |
| 1 | 2 | CAPayment (Phiếu chi) |
| 2 | 3 | BADeposit (Thu tiền gửi) |
| 3 | 4 | BAWithDraw (Chi tiền gửi) |
| 4 | 20 | GLVoucher (Chứng từ khác) |

### Luồng sử dụng:

```
1. User chọn RefType (VD: 1020 = Phiếu chi)
2. Tra VoucherTypeCategoryRefType → VoucherTypeCategory = 2
3. Tra SYSRefType → MasterTableName = CAPayment
4. Hệ thống mở form CAPayment
5. Nếu dùng AutoBusiness (VoucherType=1) → lọc ra các RefType thuộc Category 2
   → Hiển thị: 1020, 1021, 1022, 1024, 1025, 1026
```

### Tầm quan trọng:

- **VoucherTypeCategory 9 (Mua hàng) có 40 RefType** — nhiều nhất, phản ánh độ phức tạp của PU
- **Mỗi VoucherTypeCategory = 1 form nhập liệu** (cùng MasterTableName)
- **AutoBusiness dùng VoucherType để lọc** — chỉ hiển thị RefType phù hợp với loại chứng từ đang tạo

---

## 🔬 SYSConvertMappingRefType — Data Migration Engine (165 dòng)

**Schema**: SYSConvertMappingRefTypeID, **TargetRefType** (đích), **SourceRefType** (nguồn - nvarchar, có thể là danh sách), TargetTableName, SourceTableName, SourceCondition, TableConfigType (1=thường, 8=đặc biệt), JoinType (0/1).

### Đây là **Data Migration Engine** — ánh xạ dữ liệu từ phiên bản CŨ → MỚI khi nâng cấp.

### 5 Pattern chuyển đổi:

**Pattern 1: RefType cũ → mới (1-1)**
- 101→1010 (Phiếu thu), 153→1500 (Thu TG), 175→1510 (UNC), 353→3530 (Bán hàng)

**Pattern 2: Nhiều RefType → 1 (gộp)**
- 106,108→1020 (Phiếu chi gộp 2 loại), 353,356,357→3560 (HĐ bán gộp 3 loại)

**Pattern 3: Cross-table (khác bảng)**
- BAInternalTransfer→CAReceipt (chuyển NB→phiếu thu chi nhánh nhận)
- CAReceipt→GLVoucher (phiếu thu có thuế→CT khác)

**Pattern 4: Multi→Single Invoice (hóa đơn→chứng từ)**
- PUInvoice→PUVoucher: gộp nhiều hóa đơn vào 1 chứng từ
- SAInvoice→SAVoucher: hóa đơn→chứng từ bán

**Pattern 5: Đặc biệt (TableConfigType=8, JoinType=1)**
- ProductNorm→INProductionOrder (lệnh SX từ định mức)
- Chuyển kho prefix "03XKNB"→Xuất kho kiêm vận chuyển nội bộ

### Ý nghĩa: SourceRefType là **lịch sử phiên bản** — cho thấy hệ thống đã nâng cấp ít nhất 1 lần, với cơ chế migration data tự động.

---

## 🔬 MSC — Hệ Thống Phân Quyền (RBAC) — 9 bảng

> **Phát hiện**: Hệ thống KHÔNG dùng Windows Auth thuần — có hệ thống RBAC đầy đủ riêng!

### Schema:

```
MSC_User (1 user)                     MSC_Role (14 roles)
├── UserID (PK)                       ├── RoleID (PK)
├── UserName, Password                ├── RoleCode, RoleName
├── FullName, Email, JobTitle         ├── IsSystem (vai trò hệ thống?)
├── IsWorkingWithFinanceBook           └── Description
├── IsWorkingWithManagementBook
└── OrganizationUnitID                 MSC_SubSystem (368 phân hệ)
                                       ├── SubSystemCode (PK)
MSC_UserJoinRole (1)                  ├── SubSystemName
├── UserID → MSC_User                 ├── ParentSubSystemCode (cây)
├── RoleID → MSC_Role                 └── SystemType
└── BranchID
                                       MSC_Permission (26 quyền)
MSC_RolePermissionMaping (4,802!)     ├── PermissionID (PK)
├── RoleID → MSC_Role                 ├── PermissionAlias (View/Add/Edit/Delete...)
├── SubSystemCode → MSC_SubSystem     └── PermissionName
└── PermissionID → MSC_Permission
                                       MSC_RegisPermisionForSubSystem
MSC_AudittingLog (7)                  ├── SubSystemCode
├── LoginName, ComputerName, ComputerIP├── PermissionID
├── ApplicationPartAlias              └── ID
├── PermissionTypeAlias
├── RefID, RefType (liên kết CT)
└── Description, Reference

SYSUserInfo (0 - log đăng nhập)
├── UserName, IPAddress, ComputerName
└── DateTimeLogin, OnlineWithOneUserName
```

### Dữ liệu thực tế:

| Bảng | Số dòng | Đánh giá |
|------|---------|----------|
| MSC_User | 1 | 1 tài khoản admin |
| MSC_Role | 14 | Vai trò đã định nghĩa |
| MSC_Permission | 26 | Quyền cơ bản |
| MSC_UserJoinRole | 1 | 1 user đã gán role |
| MSC_RolePermissionMaping | **4,802** | ⚡ Cực kỳ chi tiết! |
| MSC_SubSystem | **368** | Mỗi màn hình/chức năng = 1 SubSystem |
| MSC_AudittingLog | 7 | Có log hoạt động |

### Cách tính 4,802 dòng:

```
14 Roles × 368 SubSystems = 5,152 tổ hợp tối đa
4,802 / 14 / 368 ≈ 0.93 → trung bình mỗi Role có ~93% quyền trên mỗi SubSystem
→ Hệ thống phân quyền RẤT CHI TIẾT ở cấp màn hình!
```

### Kiến trúc RBAC:

```
User ──(UserJoinRole)──→ Role ──(RolePermissionMaping)──→ Permission × SubSystem
                                │
                                ├── SubSystem = "CAReceipt" (màn hình Phiếu thu)
                                │   Permission = "View" → Được xem
                                │   Permission = "Add"  → Được thêm
                                │   Permission = "Edit" → Được sửa
                                │   Permission = "Delete" → Được xóa
                                │
                                ├── SubSystem = "GeneralLedger" (Sổ cái)
                                │   Permission = "View" → Được xem
                                │   ...
```

### Tầm quan trọng khi phát triển:

1. **Mỗi màn hình mới = 1 SubSystem mới** trong MSC_SubSystem
2. **Phân quyền đến từng nút**: View, Add, Edit, Delete, Print, Export...
3. **MSC_AudittingLog**: Ghi log mọi thao tác (RefID, RefType → truy vết)
4. **IsWorkingWithFinanceBook/ManagementBook**: Dual book permission

### 🌳 Cấu trúc Menu từ MSC_SubSystem (368 SubSystem):

```
ROOT: "MISA SME.NET 2017"
├── FI (Tệp): FIDataInfo, FIImportFromExcel, FIImportData, FIExportData
├── Category (Danh mục)
│   ├── DIAccount (TK, Hệ thống TK, TK KC, TK ngầm định, Định khoản tự động)
│   ├── DIOrganizationUnit (Cơ cấu tổ chức)
│   ├── DIAccountingObject (Đối tượng: KH, NCC, Nhân viên)
│   ├── DIEmployeeSalary (Lương: Ký hiệu chấm công, Biểu thuế TNCN)
│   ├── popDIInventoryItem (Vật tư: Kho, Nhóm, VTHH, Đơn vị tính)
│   ├── DIBankGroup (Ngân hàng, TKNH)
│   ├── DICost (Chi phí: ĐT THCP, Công trình, Khoản mục CP)
│   └── DIOther (Điều khoản TT, Mã thống kê, Biểu thuế, Loại tiền, Loại CT)
├── Business (Nghiệp vụ)
│   ├── CA (Quỹ): Thu tiền, Chi tiền, Kiểm kê quỹ
│   ├── BA (Ngân hàng): Thu/Chi TG, Đối chiếu NH
│   ├── PU (Mua hàng): Đơn MH, HĐ mua, Mua hàng, Nhận HĐ, Trả lại, Giảm giá
│   ├── SA (Bán hàng): Báo giá, Đơn hàng, Bán hàng, Xuất HĐ, Trả lại, Giảm giá, Công nợ
│   ├── EI (Hóa đơn điện tử)
│   ├── IP (Quản lý hóa đơn): Mẫu HĐ, Đăng ký, Phát hành, Hủy, Mất/cháy/hỏng...
│   ├── IN (Kho): Nhập/Xuất/Chuyển kho, Lệnh SX, Lắp ráp/Tháo dỡ, Kiểm kê
│   ├── FA (TSCĐ): Sổ TS, Ghi tăng, Đánh giá lại, Điều chuyển, Khấu hao, Ghi giảm, Kiểm kê
│   ├── SU (CCDC): Sổ CCDC, Ghi tăng, Điều chuyển, Điều chỉnh, Phân bổ, Ghi giảm, Kiểm kê
│   ├── PA (Tiền lương): Chấm công, Tổng hợp CC, Tính lương, Hạch toán CP, Trả lương
│   ├── TA (Thuế): GTGT (01-04), TNDN (tạm tính + quyết toán), TNCN (02+05), TTĐB, Tài nguyên, BVMT
│   ├── JC (Giá thành): SX giản đơn, Hệ số/tỷ lệ, Phân bước, Công trình, Đơn hàng, Hợp đồng
│   ├── CTSale (Hợp đồng bán)
│   ├── BU (Ngân sách)
│   └── GL (Tổng hợp)
└── Báo cáo & Đối chiếu: GLB01/B02/B03/B09, S02c1/S03b/S10/S18/S21/S36/S37, GLReconcile*, Compare*...
```

**SystemType**: NULL/0 (chung), 15 (chỉ QĐ 15), 48 (chỉ QĐ 48)

---

## 🔬 SYSDBOption — Bảng Cấu Hình Hệ Thống (210 tham số)

> **Đây chính là bảng cấu hình khởi tạo!** Lưu toàn bộ thiết lập do người dùng cấu hình.

### Schema (key-value):

| Column | Type | Ghi chú |
|--------|------|---------|
| UserOptionID | uniqueidentifier | PK |
| OptionID | nvarchar(50) | **Tên tham số** (key) |
| OptionValue | nvarchar(max) | **Giá trị** |
| ValueType | int | 0=text, 6=date, 7=bool, 9=số |
| IsDefault | bit | Giá trị mặc định? |
| IsGlobalOption | bit | Cấu hình toàn cục |
| IsUserOption | bit | Cấu hình riêng theo User |
| IsBranchOption | bit | Cấu hình theo chi nhánh |
| BranchID | uniqueidentifier | Chi nhánh áp dụng |
| UserID | uniqueidentifier | User áp dụng |
| Lock | bit | Khóa? |
| Description | nvarchar(255) | Mô tả tiếng Việt |

### Các tham số QUAN TRỌNG NHẤT:

#### 🔧 Kế toán - Thuế:
| OptionID | Giá trị | Ý nghĩa |
|----------|---------|---------|
| **AccountingSystem** | 15 | QĐ 15 (doanh nghiệp lớn) / 48 |
| SubAccountSystem | 0 | Áp dụng đúng QĐ |
| **TaxMethod** | False | **Phương pháp khấu trừ** (False) / Trực tiếp (True) |
| MainCurrency | VND | Đồng tiền hạch toán |
| PostMultiCurrency | True | Hạch toán đa tiền tệ |
| **PostAfterSave** | True | Tự động ghi sổ sau khi cất |
| FiscalYear | 2026 | Năm tài chính |
| StartDate | 01/01/2026 | Ngày bắt đầu hạch toán |
| DBDateClosedFinance | 12/31/2025 | Ngày khóa sổ tài chính |

#### 📦 Kho - Tính giá:
| OptionID | Giá trị | Ý nghĩa |
|----------|---------|---------|
| **DefaultCostMethod** | 0 | **Phương pháp tính giá xuất kho mặc định** |
| **CalculatorByStock** | CalculatorByStock | Tính giá theo kho |
| AllowOverOutwardStock | False | **Không cho xuất quá tồn** |
| AllowUpdateSAreturnOWPrice | 1 | Cập nhật giá NK hàng bán trả lại |
| IsCaculateOutwardPriceOld | 0 | Tính giá theo cách cũ? |
| IsCaculateOutwardPriceOldFIFO | 0 | FIFO theo cách cũ? |
| IsCaculateUnitPriceWhenPost | 1 | Tính giá khi ghi sổ? |

#### 💰 Tiền tệ - Định dạng số:
| OptionID | Giá trị | Ý nghĩa |
|----------|---------|---------|
| AmountDecimalDigits | 0 | Số lẻ tiền quy đổi |
| AmountOCDecimalDigits | 2 | Số lẻ nguyên tệ |
| UnitPriceDecimalDigits | 2 | Số lẻ đơn giá |
| UnitPriceOCDecimalDigits | 2 | Số lẻ đơn giá NT |
| QuantityDecimalDigits | 2 | Số lẻ số lượng |
| ExchangeRateDecimalDigits | 2 | Số lẻ tỷ giá |
| CoefficientDecimalDigits | 2 | Số lẻ hệ số/tỷ lệ |
| **GeneralDecimalSeparator** | **,** | **Dấu phẩy thập phân** |
| **GeneralGroupSeparator** | **.** | **Dấu chấm nghìn** |
| DefaultCashOutMethod | 1 | Phương thức tính tỷ giá xuất quỹ |

#### 🏭 Sản xuất - Hoạt động:
| OptionID | Giá trị | Ý nghĩa |
|----------|---------|---------|
| ActiveArea | 0 | Lĩnh vực: 0=TM-DV, 1=SX, 2=Cả hai |
| IsMultiBranch | False | Đa chi nhánh |
| IsUsingAdditionalBookManagement | False | Sổ quản trị |
| AllowOverCashPayment | False | Cho chi quá tồn quỹ? |

#### 📄 Báo cáo - Hóa đơn:
| OptionID | Giá trị |
|----------|---------|
| FormNo15 | (Ban hành theo TT 200/2014/TT-BTC) |
| FormNo48 | (Ban hành theo TT 133/2016/TT-BTC) |
| ReadingMoneyWay | linh |
| ThousandReadingWay | nghìn |

### SYSDBInfo:

| Field | Giá trị |
|-------|---------|
| Application | **MISA SME.NET 2017** |
| Version | 2017 |
| MVC | 34.0.0.24 |
| DemoData | 0 (không phải dữ liệu demo) |

### SYSConfigForUpdateOutwardPrice (58 dòng):

Bảng ánh xạ cách lấy giá xuất kho từ các chứng từ:
- `MasterTableName` + `DetailTableName`: bảng nguồn
- `ColumnNameInLedger`: cột đích trong sổ cái
- `ColumnNameInMaster` / `ColumnNameInDetail`: cột nguồn
- `InOutWardType`: 1=nhập, 3=xuất
- `PostToBookType`: 0=QT, 1=TC, 2=Cả hai
