# 05-PU: Mua Hàng (Purchase)

> **Phân hệ**: Đơn hàng mua, hóa đơn mua, chứng từ mua, trả lại, chiết khấu
> **Prefix**: `PU`
> **Số bảng**: 18 | **Tổng số cột**: ~914
> **Ngày khảo sát**: 2026-05-01

---

## 1. TỔNG QUAN

Phân hệ Mua hàng quản lý toàn bộ quy trình mua hàng: từ đơn hàng → hóa đơn → chứng từ thanh toán → trả lại → chiết khấu. Đây là phân hệ có nhiều cột nhất (914 cột) do các bảng Detail rất phức tạp.

### Vai trò trong hệ thống:
- **PUOrder**: Đơn hàng mua (Purchase Order)
- **PUInvoice**: Hóa đơn mua (Purchase Invoice)
- **PUVoucher**: Chứng từ mua hàng (81 cột - bảng Master lớn)
- **PUVoucherDetail**: Chi tiết chứng từ mua (104 cột - bảng Detail lớn nhất)
- **PUContract**: Hợp đồng mua
- **PUReturn**: Trả lại hàng mua
- **PUDiscount**: Chiết khấu mua hàng

---

## 2. DANH SÁCH BẢNG

### 2.1 PUOrder — Đơn hàng mua

**Mô tả**: Đơn đặt hàng với nhà cung cấp. Là bước đầu tiên trong quy trình mua hàng.

**Dữ liệu**: 0 records

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **PUOrderID** | uniqueidentifier | NOT NULL | PK |
| 2 | BranchID | uniqueidentifier | NULL | FK → OrganizationUnit |
| 3 | **PUOrderDate** | datetime | NOT NULL | Ngày đơn hàng |
| 4 | **PUOrderNo** | nvarchar(20) | NULL | Số đơn hàng |
| 5 | **AccountObjectID** | uniqueidentifier | NULL | FK → AccountObject (NCC) |
| 6 | AccountObjectName | nvarchar(128) | NULL | Tên NCC |
| 7 | AccountObjectAddress | nvarchar(255) | NULL | Địa chỉ NCC |
| 8 | AccountObjectTaxCode | nvarchar(50) | NULL | MST NCC |
| 9 | AccountObjectContactName | nvarchar(128) | NULL | Người liên hệ |
| 10 | JournalMemo | nvarchar(255) | NULL | Diễn giải |
| 11 | CurrencyID | nvarchar(3) | NULL | FK → CCY |
| 12 | ExchangeRate | decimal | NULL | Tỷ giá |
| 13 | **TotalAmountOC** | decimal | NOT NULL | Tổng tiền NT |
| 14 | **TotalAmount** | decimal | NOT NULL | Tổng tiền VND |
| 15 | EmployeeID | uniqueidentifier | NULL | FK → AccountObject (nhân viên mua) |
| 16 | Status | int | NOT NULL | Trạng thái đơn hàng |
| 17 | PaymentTerm | nvarchar(255) | NULL | Điều khoản thanh toán |
| 18 | DeliverDueDate | datetime | NULL | Hạn giao hàng |
| 19 | DeliverAddress | nvarchar(255) | NULL | Địa điểm giao |
| 20 | PUContractID | uniqueidentifier | NULL | FK → PUContract |
| 21 | ... | ... | ... | |

---

### 2.2 PUOrderDetail — Chi tiết đơn hàng mua

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **RefDetailID** | uniqueidentifier | NOT NULL | PK |
| 2 | **PUOrderID** | uniqueidentifier | NOT NULL | FK → PUOrder |
| 3 | **InventoryItemID** | uniqueidentifier | NOT NULL | FK → InventoryItem |
| 4 | Description | nvarchar(255) | NULL | Diễn giải |
| 5 | UnitID | uniqueidentifier | NULL | ĐVT |
| 6 | **Quantity** | decimal | NOT NULL | Số lượng |
| 7 | **UnitPrice** | decimal | NOT NULL | Đơn giá |
| 8 | **AmountOC** | decimal | NOT NULL | Thành tiền NT |
| 9 | **Amount** | decimal | NOT NULL | Thành tiền VND |
| 10 | VATRate | decimal | NULL | Thuế suất GTGT |
| 11 | VATAmountOC | decimal | NOT NULL | Tiền thuế NT |
| 12 | VATAmount | decimal | NOT NULL | Tiền thuế VND |
| 13 | DiscountRate | decimal | NOT NULL | Tỷ lệ CK |
| 14 | DiscountAmountOC | decimal | NOT NULL | Tiền CK NT |
| 15 | DiscountAmount | decimal | NOT NULL | Tiền CK VND |
| 16 | **TotalAmountOC** | decimal | NOT NULL | Tổng TT NT |
| 17 | **TotalAmount** | decimal | NOT NULL | Tổng TT VND |
| 18 | MainUnitID | uniqueidentifier | NULL | ĐVT chính |
| 19 | MainUnitPrice | decimal | NOT NULL | Đơn giá chính |
| 20 | MainConvertRate | decimal | NOT NULL | Tỷ lệ quy đổi |
| 21 | MainQuantity | decimal | NOT NULL | SL quy đổi |
| 22 | ExchangeRateOperator | nvarchar(3) | NOT NULL | |
| 23 | SortOrder | int | NOT NULL | |
| 24-33 | CustomField1-10 | nvarchar(255) | NULL | |

---

### 2.3 PUInvoice — Hóa đơn mua

**Mô tả**: Hóa đơn đầu vào từ nhà cung cấp. Có thể tham chiếu đến PUOrder.

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **RefID** | uniqueidentifier | NOT NULL | PK |
| 2 | **RefType** | int | NOT NULL | |
| 3 | **RefDate** | datetime | NOT NULL | Ngày hóa đơn |
| 4 | **PostedDate** | datetime | NOT NULL | Ngày hạch toán |
| 5 | RefNoFinance | nvarchar(20) | NULL | Số CT |
| 6 | RefNoManagement | nvarchar(20) | NULL | |
| 7 | **IsPostedFinance** | bit | NOT NULL | |
| 8 | **IsPostedManagement** | bit | NOT NULL | |
| 9 | AccountObjectID | uniqueidentifier | NULL | FK → AccountObject (NCC) |
| 10 | AccountObjectName | nvarchar(128) | NULL | |
| 11 | AccountObjectAddress | nvarchar(255) | NULL | |
| 12 | AccountObjectTaxCode | nvarchar(50) | NULL | MST NCC |
| 13 | AccountObjectContactName | nvarchar(128) | NULL | |
| 14 | **InvNo** | nvarchar(500) | NULL | Số hóa đơn |
| 15 | **InvDate** | datetime | NULL | Ngày hóa đơn |
| 16 | **InvSeries** | nvarchar(20) | NULL | Ký hiệu hóa đơn |
| 17 | JournalMemo | nvarchar(255) | NULL | Diễn giải |
| 18 | CurrencyID | nvarchar(3) | NULL | FK → CCY |
| 19 | ExchangeRate | decimal | NULL | |
| 20 | **TotalAmountOC** | decimal | NOT NULL | |
| 21 | **TotalAmount** | decimal | NOT NULL | |
| 22 | **VATAmountOC** | decimal | NOT NULL | Tổng VAT NT |
| 23 | **VATAmount** | decimal | NOT NULL | Tổng VAT VND |
| 24 | **DiscountAmountOC** | decimal | NOT NULL | Tổng CK NT |
| 25 | **DiscountAmount** | decimal | NOT NULL | Tổng CK VND |
| 26 | PUOrderID | uniqueidentifier | NULL | FK → PUOrder (đơn hàng gốc) |
| 27 | EmployeeID | uniqueidentifier | NULL | |
| 28 | BranchID | uniqueidentifier | NULL | |
| 29 | ... | ... | ... | |

---

### 2.4 PUVoucher — Chứng từ mua hàng (81 cột)

**Mô tả**: Chứng từ mua hàng - BẢNG MASTER LỚN NHẤT phân hệ PU. Kết hợp thông tin từ PUInvoice và các khoản thanh toán, thuế.

**Các cột quan trọng** (ngoài pattern master chuẩn):
- InvNo, InvDate, InvSeries: thông tin hóa đơn
- PUInvoiceRefID: liên kết đến PUInvoice
- PUOrderID: liên kết đến PUOrder
- PUContractID: liên kết đến PUContract
- VATAmount, DiscountAmount, ShippingFeeAmount: các khoản phụ
- IsImportVAT, IsSpecialVAT, IsEnvironmentVAT, IsVAT: cờ thuế
- CustomField1-10: trường tùy chỉnh

---

### 2.5 PUVoucherDetail — Chi tiết chứng từ mua (104 cột)

**Mô tả**: BẢNG CÓ NHIỀU CỘT NHẤT toàn hệ thống! Chi tiết từng dòng hàng hóa/dịch vụ mua vào.

**Các nhóm cột**:
- **Thông tin chung**: RefDetailID, RefID, Description, SortOrder
- **Tài khoản**: DebitAccount, CreditAccount
- **Hàng hóa**: InventoryItemID, UnitID, Quantity, UnitPrice
- **Thành tiền**: AmountOC, Amount
- **Thuế**: VATRate, VATAmountOC, VATAmount
- **Chiết khấu**: DiscountRate, DiscountAmountOC, DiscountAmount
- **Tổng cộng**: TotalAmountOC, TotalAmount
- **Quy đổi**: MainUnitID, MainUnitPrice, MainConvertRate, MainQuantity
- **Đối tượng chi tiết**: AccountObjectID, ExpenseItemID, OrganizationUnitID, JobID, ContractID, ProjectWorkID, OrderID, BudgetItemID, ListItemID, PUContractID
- **Tùy chỉnh**: CustomField1-10
- **Khác**: BusinessType, PUOrderRefID, IsUpdatedDecimalUnitPrice...

---

### 2.6 PUContract — Hợp đồng mua (45 cột)

**Mô tả**: Hợp đồng với nhà cung cấp. Theo dõi giá trị hợp đồng, đã thực hiện, đã thanh toán, còn lại.

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **PUContractID** | uniqueidentifier | NOT NULL | PK |
| 2 | BranchID | uniqueidentifier | NULL | |
| 3 | **ContractCode** | nvarchar(50) | NULL | Số hợp đồng |
| 4 | **SignDate** | datetime | NOT NULL | Ngày ký |
| 5 | Subject | nvarchar(255) | NULL | Nội dung HĐ |
| 6 | CurrencyID | nvarchar(3) | NULL | |
| 7 | ExchangeRate | decimal | NULL | |
| 8 | **AmountOC** | decimal | NOT NULL | Giá trị HĐ NT |
| 9 | **Amount** | decimal | NOT NULL | Giá trị HĐ VND |
| 10 | AccountObjectID | uniqueidentifier | NULL | NCC |
| 11 | AccountObjectName | nvarchar(128) | NULL | |
| 12 | AccountObjectAddress | nvarchar(255) | NULL | |
| 13 | AccountObjectTaxCode | nvarchar(50) | NULL | |
| 14 | AccountObjectContactName | nvarchar(128) | NULL | |
| 15 | **Status** | int | NOT NULL | Trạng thái HĐ |
| 16 | **CloseAmountOC** | decimal | NOT NULL | Giá trị đã thực hiện NT |
| 17 | **CloseAmount** | decimal | NOT NULL | Giá trị đã thực hiện VND |
| 18 | **PaidAmountOC** | decimal | NOT NULL | Đã thanh toán NT |
| 19 | **PaidAmount** | decimal | NOT NULL | Đã thanh toán VND |
| 20 | **PayableAmountOC** | decimal | NOT NULL | Còn phải trả NT |
| 21 | **PayableAmount** | decimal | NOT NULL | Còn phải trả VND |
| 22 | CloseDate | datetime | NULL | Ngày kết thúc |
| 23 | CloseReason | nvarchar(255) | NULL | Lý do kết thúc |
| 24 | DeliverDueDate | datetime | NULL | Hạn giao hàng |
| 25 | DeliverAddress | nvarchar(255) | NULL | Địa điểm giao |
| 26 | DueDate | datetime | NULL | Hạn thanh toán |
| 27 | EmployeeID | uniqueidentifier | NULL | |
| 28 | PaymentTerm | nvarchar(255) | NULL | Điều khoản TT |
| 29 | RefType | int | NOT NULL | |
| 30 | IsArisedBeforeUseSoftware | bit | NULL | Phát sinh trước PM? |
| 31 | ExecutedAmountFinance | decimal | NULL | |
| 32 | ExecutedAmountManagement | decimal | NULL | |
| 33 | PaidAmountFinance | decimal | NULL | |
| 34 | PaidAmountManagement | decimal | NULL | |
| 35 | PUOrderID | uniqueidentifier | NULL | FK → PUOrder |
| 36-45 | CustomField1-10 | nvarchar(255) | NULL | |

---

### 2.7 Các bảng PU còn lại

| Bảng | Mô tả |
|------|-------|
| `PUReturn` | Trả lại hàng mua |
| `PUDiscount` | Chiết khấu mua hàng |
| `PUVoucherService` | Chứng từ dịch vụ mua |
| `PUContractDetailInventoryItem` (78 cột) | Chi tiết hàng hóa trong HĐ mua |
| `PUContractDetailExpense` | Chi tiết chi phí trong HĐ mua |
| `PUDebtPeriod` | Kỳ hạn thanh toán mua |
| `PUInvoiceDetail` | Chi tiết hóa đơn mua |
| `PUVoucherDetailImportMultiTax` | Chi tiết thuế nhập khẩu |
| `PUVoucherDetailImportVAT` | Chi tiết VAT nhập khẩu |

---

## 3. SƠ ĐỒ QUAN HỆ

```mermaid
erDiagram
    PUOrder ||--o{ PUOrderDetail : "PUOrderID"
    PUInvoice ||--o{ PUInvoiceDetail : "RefID"
    PUVoucher ||--o{ PUVoucherDetail : "RefID"
    
    PUOrder }o--|| AccountObject : "AccountObjectID (NCC)"
    PUOrder }o--|| PUContract : "PUContractID"
    
    PUInvoice }o--|| PUOrder : "PUOrderID"
    PUInvoice }o--|| AccountObject : "AccountObjectID"
    
    PUVoucher }o--|| PUInvoice : "PUInvoiceRefID"
    PUVoucher }o--|| PUOrder : "PUOrderID"
    PUVoucher }o--|| PUContract : "PUContractID"
    PUVoucher }o--|| AccountObject : "AccountObjectID"
    
    PUOrderDetail }o--|| InventoryItem : "InventoryItemID"
    PUVoucherDetail }o--|| InventoryItem : "InventoryItemID"
    
    PUContract ||--o{ PUContractDetailInventoryItem : "PUContractID"
    PUContract ||--o{ PUContractDetailExpense : "PUContractID"
```

---

## 4. VIEW LIÊN QUAN

| View | Mô tả |
|------|-------|
| `View_PUContract` | View hợp đồng mua |
| `View_PUInvoice` | View hóa đơn mua |
| `View_PUOrder` | View đơn hàng mua |
| `View_PUOrderDetail` | View chi tiết đơn hàng mua |
| `View_PUVoucher` (80 cột) | View chứng từ mua |
| `View_PUVoucherService` (75 cột) | View chứng từ dịch vụ mua |
| `View_PUReturn` | View trả lại hàng mua |
| `View_PUDiscount` | View chiết khấu mua |
| `View_PU_ImportTax` | View thuế nhập khẩu |
| `View_VoucherPUInvoiceDetail` | View chi tiết hóa đơn mua |

---

## 5. FUNCTION LIÊN QUAN

| Function | Mô tả |
|----------|-------|
| `Func_PU_Get_PUContractGetAmount` | Lấy giá trị hợp đồng mua |
| `Func_PU_Get_PUContractGetPaidAmount` | Lấy số đã thanh toán HĐ mua |
| `Func_PU_GetListInvoiceForByRefIDAndReftype` | Lấy danh sách hóa đơn |
| `Func_PU_GetListInvoiceForPULotVoucher` | Lấy hóa đơn cho chứng từ lô |
| `Func_PU_GetPaiedAmountForAccountObject` | Số đã trả cho NCC |
| `Func_PU_GetPaiedAmountForDebtVoucher` | Số đã trả theo CT nợ |
| `Func_PU_GetPaiedAmountForPayVoucher` | Số đã trả theo CT chi |
| `Func_PU_GetPUServiceInvNo` | Lấy số hóa đơn dịch vụ |
| `Func_GetParentAccountOfPUVoucherDetail` | Lấy TK mặc định CT mua |
| `Func_GetParentAccountOfPUServiceDetail` | Lấy TK mặc định DV mua |
| `Func_GetParentCreditAccountOfPUInvoiceDetail` | Lấy TK Có mặc định HĐ mua |

---

## 6. LUỒNG NGHIỆP VỤ

```
QUY TRÌNH MUA HÀNG CHUẨN:

1. Ký hợp đồng mua (PUContract):
   - Ghi nhận giá trị HĐ, NCC, thời hạn
   - Status = Đang thực hiện

2. Tạo đơn hàng (PUOrder):
   - Có thể tham chiếu PUContract
   - Nhập PUOrderDetail (hàng hóa, SL, đơn giá)
   - Status = Chờ duyệt → Đã duyệt → Đang giao

3. Nhận hóa đơn (PUInvoice):
   - Có thể tham chiếu PUOrder
   - Nhập thông tin hóa đơn: InvNo, InvSeries, InvDate
   - VATAmount được tính tự động

4. Lập chứng từ mua (PUVoucher):
   - Tổng hợp từ PUInvoice (có thể gộp nhiều hóa đơn)
   - PUVoucherDetail ghi nhận từng mặt hàng
   - Hạch toán: Nợ TK hàng tồn kho/Có TK công nợ NCC
   - Update PUContract.CloseAmount

5. Thanh toán:
   - Tạo CAPayment/BAWithDraw thanh toán cho NCC
   - Update PUContract.PaidAmount

6. Trả lại (PUReturn):
   - Nếu hàng lỗi → tạo PUReturn
   - Giảm công nợ NCC

7. Chiết khấu (PUDiscount):
   - Nếu được hưởng CK thanh toán → PUDiscount
   - Hạch toán giảm giá trị hàng mua
```

---

## 7. GHI CHÚ ĐẶC BIỆT

1. **PUVoucherDetail (104 cột)**: Bảng có nhiều cột nhất hệ thống. Chứa toàn bộ thông tin từ hàng hóa, thuế, chiết khấu, quy đổi đơn vị, đối tượng chi tiết.

2. **Quy trình 3 bước**: PUOrder → PUInvoice → PUVoucher. Mỗi bước có thể độc lập hoặc tham chiếu bước trước.

3. **PUContract theo dõi lũy kế**: CloseAmount (đã thực hiện), PaidAmount (đã TT), PayableAmount (còn lại). Được cập nhật mỗi khi có PUVoucher hoặc thanh toán.

4. **Đa đơn vị tính**: Mỗi dòng hàng có UnitID (đơn vị mua) + MainUnitID (đơn vị chính) + MainConvertRate (tỷ lệ quy đổi).

5. **CustomField1-10**: Có mặt trong hầu hết bảng Master và Detail, cho phép mở rộng linh hoạt.

6. **Tương đồng SA**: Cấu trúc PU gần như đối xứng với SA (Sales). Nếu hiểu PU, sẽ hiểu SA nhanh chóng.

---

> **File tiếp theo**: [06-SA: Bán hàng](06-sa-sales.md) (Đợt 2)
