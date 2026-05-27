# 00-Index: Tổng Quan Database KETOAN2026

> **Server**: MRT_DZUNG\SQLEXPRESS | **Database**: KETOAN2026 | **Auth**: Windows
> **Ngày khảo sát**: 2026-05-01 | **Trạng thái**: HOÀN THÀNH — **15 phân hệ** (467 bảng) + **5 Engine** + **Dữ liệu thực tế**

---

## 1. THỐNG KÊ TỔNG QUAN

| Chỉ số | Giá trị |
|--------|---------|
| **Tổng số bảng** | 467 (schema `dbo`) |
| **Tổng số Views** | 69 |
| **Tổng số Functions** | ~160 |
| **Tổng số Foreign Keys** | 158+ |
| **Dữ liệu hiện có** | Account: 235 TK, InventoryItem: 2 mặt hàng |
| **Kiến trúc** | Master-Detail, GUID-based PK, Dual Posting (TC/QT) |

---

## 2. PHÂN HỆ & TIẾN ĐỘ KHẢO SÁT

### Đợt 1: Nghiệp vụ cốt lõi ✅ HOÀN THÀNH

| # | File | Phân hệ | Số bảng | Mô tả |
|---|------|---------|---------|-------|
| 1 | [01-gl-general-ledger.md](01-gl-general-ledger.md) | **GL - Kế toán tổng hợp** | 16 | Sổ cái, bút toán, chứng từ tổng hợp — TRÁI TIM hệ thống |
| 2 | [02-mdm-master-data.md](02-mdm-master-data.md) | **MDM - Danh mục gốc** | 8 | TK, Đối tượng, Nhóm ĐT — NỀN TẢNG |
| 3 | [03-ca-cash.md](03-ca-cash.md) | **CA - Tiền mặt** | 15 | Thu/chi tiền mặt, sổ quỹ, kiểm kê |
| 4 | [04-ba-bank.md](04-ba-bank.md) | **BA - Ngân hàng** | 17 | Nộp/rút NH, chuyển khoản nội bộ, đối chiếu |
| 5 | [05-pu-purchase.md](05-pu-purchase.md) | **PU - Mua hàng** | 18 | Đơn hàng, hóa đơn, chứng từ mua, hợp đồng mua |

### Đợt 2: Nghiệp vụ thứ cấp ✅ HOÀN THÀNH

| # | File | Phân hệ | Số bảng | Mô tả |
|---|------|---------|---------|-------|
| 6 | [06-sa-sales.md](06-sa-sales.md) | **SA - Bán hàng** | 22 | Đơn hàng, hóa đơn, chứng từ bán — ĐỐI XỨNG PU |
| 7 | [07-in-inventory.md](07-in-inventory.md) | **IN - Kho** | 47 | Nhập/xuất/tồn, FIFO, lắp ráp, kiểm kê — PHỨC TẠP NHẤT |
| 8 | [08-fa-fixed-asset.md](08-fa-fixed-asset.md) | **FA - TSCĐ** | 26 | Khấu hao, điều chỉnh, thanh lý, chuyển nhượng, kiểm kê |
| 9 | [09-debt.md](09-debt.md) | **Debt - Công nợ** | 5 | Thỏa thuận nợ, danh sách thu hồi, kỳ hạn, tuổi nợ |
| 10 | [10-contract.md](10-contract.md) | **Contract - Hợp đồng** | 8 | Hợp đồng bán, DT/CP/LN dự kiến & thực tế (76 cột) |

### Đợt 3: Nghiệp vụ chuyên sâu ✅ HOÀN THÀNH

| # | File | Phân hệ | Số bảng | Mô tả |
|---|------|---------|---------|-------|
| 11 | [11-ta-tax.md](11-ta-tax.md) | **TA - Thuế** | 45 | Tờ khai GTGT, TNDN, TNCN, tổng hợp mua vào/bán ra |
| 12 | [12-jc-job-costing.md](12-jc-job-costing.md) | **JC - Giá thành** | 24 | Tập hợp CP, phân bổ, tính Z, dở dang — QĐ 15 & 48 |
| 13 | [13-einvoice.md](13-einvoice.md) | **EInvoice - HĐĐT** | 2 | Trạng thái HĐĐT, thay thế HĐ, tích hợp CQT |
| 14 | [14-config.md](14-config.md) | **Config - Cấu hình** | 212 | Danh mục bổ trợ, lương (PA), template, report, search... |

### Đợt 4: Phân hệ phát hiện sau 🆕

| # | File | Phân hệ | Số bảng | Mô tả |
|---|------|---------|---------|-------|
| 15 | [15-su-supply.md](15-su-supply.md) | **SU - CCDC** | ~17 | Ghi tăng/giảm, phân bổ, điều chỉnh, kiểm kê CCDC |

**TỔNG CỘNG**: 467 bảng — **15 phân hệ** — KHẢO SÁT HOÀN TẤT 🎉

### 🆕 7 Ledger (sổ cái):

| Ledger | Mapping | Vai trò |
|--------|---------|---------|
| **GeneralLedger** | 88 | Sổ cái tổng hợp — 67% |
| **TaxLedger** | 16 | Sổ cái thuế (mới phát hiện) |
| **InventoryLedger** | 8 | Sổ cái kho |
| **FixedAssetLedger** | 6 | Sổ cái TSCĐ |
| **SupplyLedger** | 5 | Sổ cái CCDC (mới phát hiện) |
| **PurchaseLedger** | 4 | Sổ nhật ký mua |
| **SaleLedger** | 3 | Sổ nhật ký bán |

### 🔧 5 Engine cốt lõi:

| Engine | Cột | Dữ liệu thực tế |
|--------|-----|----------------|
| **SYSPostMappingRow** | 37 | **130 mapping** (25+ loại CT → 7 Ledger) |
| **AutoBusiness** | 11 | **81 bút toán** tự động (thu/chi TM + NH + tổng hợp) |
| **PASalarySheetColumn** | 25 | **445 cột** lương động (Formula Engine) |
| **IPTemplate** | 77 | 0 template (chưa cấu hình) |
| **SearchConfig** | 67 | 0 cấu hình (chưa cấu hình) |

---

## 3. KIẾN TRÚC TỔNG THỂ

```mermaid
graph TD
    subgraph "Danh mục gốc"
        ACC[Account<br/>235 TK]
        AO[AccountObject<br/>KH/NCC/NV]
        AOG[AccountObjectGroup]
    end

    subgraph "Chứng từ đầu vào"
        CA[CA Receipt/Payment<br/>Thu/Chi tiền mặt]
        BA[BA Deposit/Withdraw<br/>Nộp/Rút ngân hàng]
        PU[PU Order/Invoice/Voucher<br/>Mua hàng]
    end

    subgraph "Chứng từ đầu ra"
        SA[SA Order/Invoice/Voucher<br/>Bán hàng]
    end

    subgraph "Sổ sách"
        GL[GeneralLedger<br/>Sổ cái tổng hợp]
        AOL[AccountObjectLedger<br/>Sổ chi tiết đối tượng]
        PL[PurchaseLedger]
        SL[SaleLedger]
        IL[InventoryLedger]
    end

    subgraph "Báo cáo"
        B01[B01 - Bảng CĐKT]
        B02[B02 - KQKD]
        B03[B03 - LCTT]
        B09[B09 - Thuyết minh]
    end

    ACC --> CA
    ACC --> BA
    ACC --> PU
    ACC --> SA
    AO --> CA
    AO --> BA
    AO --> PU
    AO --> SA

    CA --> GL
    BA --> GL
    PU --> GL
    SA --> GL
    CA --> AOL
    PU --> AOL
    SA --> AOL
    PU --> PL
    SA --> SL

    GL --> B01
    GL --> B02
    GL --> B03
    GL --> B09
```

---

## 4. PATTERN THIẾT KẾ CHUNG

### 4.1 Pattern Master-Detail

Tất cả chứng từ đều theo pattern:

```
[XXX]Master:         [XXX]Detail:
- RefID (GUID, PK)   - RefDetailID (GUID, PK)
- RefType (int)       - RefID (GUID, FK → Master)
- RefDate (datetime)  - Description
- PostedDate          - DebitAccount / CreditAccount
- RefNoFinance        - AmountOC / Amount
- RefNoManagement     - AccountObjectID (FK)
- IsPostedFinance     - ...các FK đến đối tượng chi tiết
- IsPostedManagement  - CustomField1-10
- TotalAmountOC
- TotalAmount
- CurrencyID (FK → CCY)
- ExchangeRate
- AccountObjectID (FK)
- BranchID (FK → OrganizationUnit)
- EmployeeID (FK → AccountObject)
- CustomField1-10
- CreatedDate/CreatedBy
- ModifiedDate/ModifiedBy
```

### 4.2 Quy tắc đặt tên cột

| Pattern | Ý nghĩa | Ví dụ |
|---------|---------|-------|
| `*OC` | Original Currency (nguyên tệ) | AmountOC, DebitAmountOC |
| `*ID` | Khóa ngoại GUID | AccountObjectID, BankAccountID |
| `Is*` | Cờ boolean (bit) | IsPosted, IsParent, Inactive |
| `*Kind` | Kiểu/mức độ (int enum) | AccountCategoryKind, DetailByJobKind |
| `CustomField1-10` | Trường mở rộng | Có trong hầu hết bảng Master/Detail |

### 4.3 Cơ chế Dual Posting

Mỗi chứng từ có thể hạch toán độc lập cho 2 sổ:
- **Sổ Tài chính** (Finance): Theo chuẩn mực kế toán, báo cáo thuế
- **Sổ Quản trị** (Management): Theo yêu cầu quản lý nội bộ

Các cột: `IsPostedFinance`, `IsPostedManagement`, `RefNoFinance`, `RefNoManagement`

---

## 5. DANH SÁCH CÁC BẢNG KHÔNG THUỘC PHÂN HỆ CHÍNH (14-Config-Other: 214 bảng)

Các bảng này sẽ được khảo sát trong Đợt 3:

| Nhóm | Số bảng | Ví dụ |
|------|---------|-------|
| Cấu hình hệ thống | ~10 | ConfigListTable, ConfigChangePostAccount, AutoBusiness |
| Danh mục bổ trợ | ~15 | CCY (ngoại tệ), BudgetItem, ExpenseItem, PaymentTerm |
| Quản lý file | 2 | DocumentManager, FileAttachment |
| Tùy chỉnh giao diện | ~3 | ExplorebarVisible, ConfigTabVisibleByUser |
| Từ điển dữ liệu | 2 | DataColumnDictionary, DataTableDictionary |
| Template | 1 | IPTemplate (77 cột) |
| Khác | ~181 | Các bảng bổ trợ, log, tạm... |

---

## 6. CÂU HỎI NGHIỆP VỤ ĐÃ TRẢ LỜI

1. ✅ **GeneralLedger có những trường nào?** → 90+ cột, bao gồm RefType để phân biệt nguồn (CA/BA/PU/SA...)
2. ✅ **Cơ chế sinh mã chứng từ?** → Func_GetNewCode, Func_GetNewAutoRefNo, Func_GetNewPrefixAliasAuto
3. ✅ **Quy trình hạch toán?** → Func_Post_* → GeneralLedger + AccountObjectLedger + PurchaseLedger/SaleLedger
4. ✅ **Xử lý thuế GTGT?** → Bảng Detail có VATRate, VATAmount; cờ IsVAT, IsImportVAT...
5. ✅ **Tính giá xuất kho?** → Func_UpdatePrice_FIFO_* (7 functions)
6. ✅ **Đối chiếu ngân hàng?** → BAReconcile — đã mô tả
7. ✅ **Bút toán tự động?** → AutoBusiness — 81 bút toán đã cấu hình
8. ✅ **Đa tiền tệ?** → CCY (169 ngoại tệ) + CurrencyID + ExchangeRate trong mọi bảng
9. ✅ **Phân quyền?** → MSC (9 bảng): User, Role (14), Permission (26), SubSystem (368), RolePermissionMaping (4,802 dòng!) — RBAC đầy đủ
10. ✅ **Contract → PU/SA?** → PUContract và Contract có FK đến PUOrder, PUVoucher...
11. ✅ **CAReceipt mapping?** → Chỉ 1 dòng SYSPostMappingRow, TotalRowCount=2
12. ✅ **PUVoucher mapping?** → 33 dòng — phức tạp nhất: 9 kiểu hạch toán (kho, VAT, NK, TTĐB, BVMT)
13. ✅ **SU (CCDC)?** → 17 bảng — phân hệ thứ 15, quản lý CCDC với SupplyLedger
14. ✅ **SYSRefType?** → 244 loại chứng từ được định nghĩa, 79 danh mục, 8 bảng liên quan
15. ✅ **IsReference pattern?** → 90 RefType "bóng" — 1 chứng từ gốc có nhiều góc nhìn
16. ✅ **Data Migration?** → SYSConvertMappingRefType (165 dòng) — cơ chế nâng cấp phiên bản
17. ✅ **Phân quyền (RBAC)?** → MSC: 9 bảng, 14 Role, 26 Permission, 368 SubSystem, 4,802 RolePermissionMaping!

---

## 7. KINH NGHIỆM & BÀI HỌC

1. **Dùng GUID cho PK**: Tất cả bảng Master dùng uniqueidentifier — không dùng IDENTITY int. Điều này giúp đồng bộ dữ liệu giữa các chi nhánh dễ dàng hơn.

2. **FK trỏ đến cột UNIQUE thay vì PK**: Một số bảng dùng AccountNumber (nvarchar) làm FK reference thay vì AccountID (GUID). Pattern này "lạ" nhưng giúp truy vấn nhanh hơn (không cần JOIN).

3. **Dư thừa dữ liệu có chủ đích**: AccountObjectLedger lưu cả AccountObjectCode, AccountObjectName... dù có thể JOIN từ AccountObject. Đây là chiến lược tối ưu cho báo cáo (đánh đổi storage lấy performance).

4. **CustomField1-10**: Giải pháp mở rộng không cần ALTER TABLE. Rất linh hoạt cho khách hàng tùy chỉnh.

5. **Đa đơn vị tính**: Mỗi dòng hàng có UnitID (đơn vị mua/bán) và MainUnitID (đơn vị chính) + MainConvertRate. Hỗ trợ quy đổi linh hoạt.

---

## 8. KẾ HOẠCH TIẾP THEO

- [ ] **Đợt 2**: Khảo sát SA (Bán hàng), IN (Kho), FA (TSCĐ), Debt (Công nợ), Contract (Hợp đồng)
- [ ] **Đợt 3**: Khảo sát TA (Thuế), JC (Giá thành), EInvoice, Config
- [ ] Tạo file `99-cross-reference.md`: Bảng tham chiếu chéo tất cả FK
- [ ] Tạo file `98-naming-conventions.md`: Tổng hợp quy tắc đặt tên
- [ ] Tạo file `97-business-rules.md`: Tổng hợp quy tắc nghiệp vụ từ Functions

---

> **Version**: 1.0 | **Ngày tạo**: 2026-05-01 | **Người thực hiện**: GitHub Copilot
