# 10-Contract: Hợp Đồng (Contract Management)

> **Phân hệ**: Quản lý hợp đồng bán hàng, theo dõi doanh thu/chi phí/lợi nhuận
> **Prefix**: `Contract`
> **Số bảng**: 8 | **Tổng số cột**: ~167
> **Ngày khảo sát**: 2026-05-01

---

## 1. TỔNG QUAN

Phân hệ Hợp đồng quản lý các hợp đồng với khách hàng, bao gồm theo dõi giá trị hợp đồng, doanh thu, chi phí, lợi nhuận dự kiến và thực tế. Đây là phân hệ quan trọng cho doanh nghiệp làm theo dự án/công trình.

### Vai trò trong hệ thống:
- **Contract**: Hợp đồng bán hàng (76 cột — bảng Master phức tạp)
- **ContractDetailRevenue**: Chi tiết doanh thu theo hợp đồng
- **ContractDetailExpense**: Chi tiết chi phí theo hợp đồng
- **ContractDetailInventoryItem**: Chi tiết hàng hóa trong hợp đồng
- **ContractDetailContact**: Người liên hệ của hợp đồng
- **ContractAttachment**: File đính kèm hợp đồng
- **ContractStatus**: Trạng thái hợp đồng

---

## 2. DANH SÁCH BẢNG

### 2.1 Contract — Hợp đồng (76 cột)

**Mô tả**: BẢNG MASTER PHỨC TẠP. Quản lý toàn bộ vòng đời hợp đồng: ký kết → thực hiện → nghiệm thu → thanh toán → kết thúc.

**Dữ liệu**: 0 records

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **ContractID** | uniqueidentifier | NOT NULL | PK |
| 2 | BranchID | uniqueidentifier | NULL | FK → OrganizationUnit |
| 3 | IsProject | bit | NULL | Là dự án? |
| 4 | ProjectID | uniqueidentifier | NULL | FK → ProjectWork (nếu là dự án) |
| 5 | **ContractCode** | nvarchar(50) | NULL | Số hợp đồng |
| 6 | **SignDate** | datetime | NULL | Ngày ký |
| 7 | ContractSubject | nvarchar(255) | NULL | Nội dung HĐ |
| 8 | CurrencyID | nvarchar(3) | NULL | FK → CCY |
| 9 | ExchangeRate | decimal | NULL | Tỷ giá |
| 10 | **ContractAmountOC** | decimal | NULL | Giá trị HĐ NT |
| 11 | **ContractAmount** | decimal | NULL | Giá trị HĐ VND |
| 12 | **CloseAmountOC** | decimal | NULL | Đã thực hiện NT |
| 13 | **CloseAmount** | decimal | NULL | Đã thực hiện VND |
| 14 | PaymentDate | datetime | NULL | Ngày thanh toán |
| 15 | DeliveryDate | datetime | NULL | Ngày giao hàng |
| 16 | IsArisedBeforeUseSoftware | bit | NULL | PS trước PM? |
| 17 | **AccountObjectID** | uniqueidentifier | NULL | FK → AccountObject (KH) |
| 18 | AccountObjectName | nvarchar(128) | NULL | Tên KH |
| 19 | AccountObjectAddress | nvarchar(255) | NULL | Địa chỉ KH |
| 20 | AccountObjectContactName | nvarchar(128) | NULL | Người liên hệ |
| 21 | OrganizationUnitID | uniqueidentifier | NULL | FK → OrganizationUnit |
| 22 | EmployeeID | uniqueidentifier | NULL | FK → AccountObject (NV phụ trách) |
| 23 | **ContractStatusID** | int | NULL | FK → ContractStatus |
| 24 | CloseDate | datetime | NULL | Ngày kết thúc |
| 25 | CloseReason | nvarchar(255) | NULL | Lý do kết thúc |
| 26 | RevenueStatus | int | NULL | Trạng thái doanh thu |
| 27 | OtherTerms | nvarchar(?) | NULL | Điều khoản khác |
| 28 | IsCalculatedCost | bit | NULL | Đã tính giá thành? |
| 29 | IsInvoiced | bit | NULL | Đã xuất hóa đơn? |
| 30 | RevenueDate | datetime | NULL | Ngày ghi nhận DT |
| 31 | **TotalExpenseExpectAmount** | decimal | NULL | Tổng CP dự kiến |
| 32 | **TotalExpensedAmount** | decimal | NULL | Tổng CP thực tế |
| 33 | **BalanceExpenseAmountFinance** | decimal | NULL | CP còn lại (TC) |
| 34 | **TotalReceiptedAmount** | decimal | NULL | Tổng đã thu |
| 35 | **BalanceReceiptAmountFinance** | decimal | NULL | Còn phải thu (TC) |
| 36 | **ProfitAndLossExpectAmountFinance** | decimal | NULL | Lãi/lỗ dự kiến (TC) |
| 37-41 | CreatedBy, CreatedDate, ModifiedBy, ModifiedDate, RefType | | | Audit + Loại |
| 42 | SAOrderID | uniqueidentifier | NULL | FK → SAOrder |
| 43 | IsParent | bit | NULL | Là HĐ cha? |
| 44 | TotalInvoiceAmountFinance | decimal | NULL | Tổng tiền HĐ (TC) |
| 45 | TotalInvoiceAmountManagement | decimal | NULL | Tổng tiền HĐ (QT) |
| 46 | **AccumSaleAmountFinance** | decimal | NULL | Lũy kế DT (TC) |
| 47 | **AccumCostAmountFinance** | decimal | NULL | Lũy kế CP (TC) |
| 48 | **AccumOtherAmountFinance** | decimal | NULL | Lũy kế khác (TC) |
| 49-50 | ExpenseAmountFinance/Management | decimal | NULL | CP (TC/QT) |
| 51-52 | ReceiptAmountOCFinance/Management | decimal | NULL | Đã thu NT (TC/QT) |
| 53-54 | ReceiptAmountFinance/Management | decimal | NULL | Đã thu VND (TC/QT) |
| 55-56 | InvoiceAmountOCFinance/Management | decimal | NULL | Tiền HĐ NT (TC/QT) |
| 57-58 | InvoiceAmountFinance/Management | decimal | NULL | Tiền HĐ VND (TC/QT) |
| 59-60 | AccumSaleAmount/AccumCostAmount/AccumOtherAmount Management | | | Lũy kế (QT) |
| 61-62 | TotalInvoiceAmountOCFinance/Management | decimal | NULL | Tổng HĐ NT |
| 63-64 | BalanceReceiptAmountManagement/BalanceExpenseAmountManagement | | | Còn lại (QT) |
| 65 | ProfitAndLossExpectAmountManagement | decimal | NULL | Lãi/lỗ dự kiến (QT) |
| 66-75 | CustomField1-10 | nvarchar(255) | NULL | Trường tùy chỉnh |

---

### 2.2 ContractDetailRevenue — Chi tiết doanh thu (11 cột)

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **RefDetailID** | uniqueidentifier | NOT NULL | PK |
| 2 | **ContractID** | uniqueidentifier | NOT NULL | FK → Contract |
| 3 | Description | nvarchar(255) | NULL | Mô tả khoản DT |
| 4 | AmountOC | decimal | NULL | Số tiền NT |
| 5 | Amount | decimal | NULL | Số tiền VND |
| 6 | SortOrder | int | NULL | |
| 7 | RevenueDate | datetime | NULL | Ngày DT |
| 8 | IsInvoiced | bit | NULL | Đã xuất HĐ? |

---

### 2.3 ContractDetailExpense — Chi tiết chi phí (9 cột)

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **RefDetailID** | uniqueidentifier | NOT NULL | PK |
| 2 | **ContractID** | uniqueidentifier | NOT NULL | FK → Contract |
| 3 | ExpenseItemID | uniqueidentifier | NULL | FK → ExpenseItem |
| 4 | Description | nvarchar(255) | NULL | Mô tả khoản CP |
| 5 | AmountOC | decimal | NULL | Số tiền NT |
| 6 | Amount | decimal | NULL | Số tiền VND |
| 7 | SortOrder | int | NULL | |

---

### 2.4 ContractDetailInventoryItem — Chi tiết hàng hóa HĐ (149 cột)

**Mô tả**: Bảng chi tiết lớn — liệt kê hàng hóa/dịch vụ trong hợp đồng, với đầy đủ thông tin số lượng, đơn giá, thuế, chiết khấu.

---

### 2.5 ContractDetailContact — Người liên hệ (10 cột)

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **RefDetailID** | uniqueidentifier | NOT NULL | PK |
| 2 | **ContractID** | uniqueidentifier | NOT NULL | FK → Contract |
| 3 | ContactName | nvarchar(128) | NULL | Tên |
| 4 | ContactTitle | nvarchar(128) | NULL | Chức danh |
| 5 | ContactMobile | nvarchar(50) | NULL | ĐT |
| 6 | ContactEmail | nvarchar(100) | NULL | Email |
| 7 | SortOrder | int | NULL | |

---

### 2.6 ContractStatus — Trạng thái hợp đồng (7 cột)

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **ContractStatusID** | int | NOT NULL | PK |
| 2 | ContractStatusCode | nvarchar(?) | NULL | Mã trạng thái |
| 3 | ContractStatusName | nvarchar(255) | NULL | Tên trạng thái |
| 4 | Description | nvarchar(255) | NULL | Diễn giải |
| 5 | SortOrder | int | NULL | |

---

### 2.7 ContractAttachment / ContractAttachmentFile

**Mô tả**: Quản lý file đính kèm của hợp đồng.

| Bảng | Cột chính |
|------|-----------|
| `ContractAttachment` (12 cột) | ContractAttachmentID, ContractID, AttachmentName, AttachmentType... |
| `ContractAttachmentFile` (2 cột) | ContractAttachmentID, FileData (varbinary?) |

---

## 3. SƠ ĐỒ QUAN HỆ

```mermaid
erDiagram
    Contract ||--o{ ContractDetailRevenue : "ContractID"
    Contract ||--o{ ContractDetailExpense : "ContractID"
    Contract ||--o{ ContractDetailInventoryItem : "ContractID"
    Contract ||--o{ ContractDetailContact : "ContractID"
    Contract ||--o{ ContractAttachment : "ContractID"
    ContractAttachment ||--|| ContractAttachmentFile : "ContractAttachmentID"
    
    Contract }o--|| AccountObject : "AccountObjectID (KH)"
    Contract }o--|| OrganizationUnit : "OrganizationUnitID"
    Contract }o--|| AccountObject : "EmployeeID"
    Contract }o--|| ContractStatus : "ContractStatusID"
    Contract }o--|| SAOrder : "SAOrderID"
    Contract }o--|| ProjectWork : "ProjectID"
    
    ContractDetailExpense }o--|| ExpenseItem : "ExpenseItemID"
    ContractDetailInventoryItem }o--|| InventoryItem : "InventoryItemID"
```

---

## 4. VIEW LIÊN QUAN

| View | Mô tả |
|------|-------|
| `View_CTContract` (76 cột) | View hợp đồng tổng hợp |
| `View_ContractInventoryDetail` | View chi tiết hàng hóa HĐ |

---

## 5. FUNCTION LIÊN QUAN

| Function | Mô tả |
|----------|-------|
| `Func_CT_GetPaymentAmount` | Lấy số tiền đã thanh toán |
| `Func_CT_GetReceiptAmount` | Lấy số tiền đã thu |
| `Func_GetDependentByOrganizationUnitID` | Lấy đơn vị phụ thuộc |

---

## 6. LUỒNG NGHIỆP VỤ

```
VÒNG ĐỜI HỢP ĐỒNG:

1. Tạo hợp đồng (Contract):
   - Nhập thông tin KH, giá trị HĐ, ngày ký
   - ContractStatus = "Đang thực hiện"
   - ContractDetailRevenue: dự kiến các khoản doanh thu
   - ContractDetailExpense: dự kiến các khoản chi phí
   - Lãi/lỗ dự kiến = DT dự kiến - CP dự kiến

2. Thực hiện hợp đồng:
   - Tạo SAOrder/SAInvoice/SAVoucher cho KH
   - Mỗi chứng từ bán → cập nhật AccumSaleAmount
   - Mỗi chứng từ mua/chi phí → cập nhật AccumCostAmount

3. Thu tiền:
   - CAReceipt/BADeposit từ KH
   - Cập nhật TotalReceiptedAmount, BalanceReceiptAmount

4. Nghiệm thu / Kết thúc:
   - CloseDate = ngày kết thúc
   - ContractStatus = "Đã kết thúc"
   - Tính ProfitAndLoss thực tế

5. Báo cáo:
   - So sánh DT/CP/LN dự kiến vs thực tế
   - Phân tích hiệu quả từng hợp đồng
```

---

## 7. GHI CHÚ ĐẶC BIỆT

1. **Dual Posting trong Contract**: Tất cả chỉ số tài chính đều có 2 phiên bản Finance và Management (TC/QT).

2. **Lũy kế (Accum)**: Contract có các cột AccumSaleAmount, AccumCostAmount, AccumOtherAmount — được cập nhật liên tục khi có chứng từ phát sinh.

3. **Theo dõi Lãi/Lỗ**: ProfitAndLossExpectAmount cho phép dự báo và so sánh với thực tế.

4. **Tích hợp SA + ProjectWork**: Contract liên kết với SAOrder (bán hàng) và ProjectWork (dự án/công trình).

5. **ContractDetailInventoryItem (149 cột)**: Bảng chi tiết rất lớn — chứa đầy đủ thông tin hàng hóa trong HĐ.

6. **Khác biệt với PUContract**: Contract là HĐ BÁN (với KH), PUContract là HĐ MUA (với NCC). Cấu trúc tương tự nhưng khác chiều.

---

> **File tiếp theo**: [08-FA: Tài sản cố định](08-fa-fixed-asset.md)
