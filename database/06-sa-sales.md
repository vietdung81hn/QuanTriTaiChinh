# 06-SA: Bán Hàng (Sales)

> **Phân hệ**: Đơn hàng bán, hóa đơn bán, chứng từ bán, trả lại, chiết khấu
> **Prefix**: `SA`
> **Số bảng**: 22 | **Tổng số cột**: ~828
> **Ngày khảo sát**: 2026-05-01

---

## 1. TỔNG QUAN

Phân hệ Bán hàng quản lý toàn bộ quy trình bán hàng: từ đơn hàng → hóa đơn → chứng từ bán → trả lại → chiết khấu. Cấu trúc ĐỐI XỨNG hoàn toàn với PU (Mua hàng).

### Vai trò trong hệ thống:
- **SAOrder**: Đơn hàng bán (Sales Order)
- **SAInvoice**: Hóa đơn bán (Sales Invoice) — hóa đơn GTGT đầu ra
- **SAVoucher**: Chứng từ bán hàng (71 cột)
- **SAVoucherDetail**: Chi tiết chứng từ bán (74 cột)
- **SAReturn**: Trả lại hàng bán
- **SADiscount**: Chiết khấu bán hàng

---

## 2. DANH SÁCH BẢNG

### 2.1 SAOrder — Đơn hàng bán

**Mô tả**: Đơn đặt hàng từ khách hàng. Đối xứng với PUOrder.

**Dữ liệu**: 0 records

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **SAOrderID** | uniqueidentifier | NOT NULL | PK |
| 2 | BranchID | uniqueidentifier | NULL | FK → OrganizationUnit |
| 3 | **SAOrderDate** | datetime | NOT NULL | Ngày đơn hàng |
| 4 | **SAOrderNo** | nvarchar(20) | NULL | Số đơn hàng |
| 5 | **AccountObjectID** | uniqueidentifier | NULL | FK → AccountObject (KH) |
| 6 | AccountObjectName | nvarchar(128) | NULL | Tên KH |
| 7 | AccountObjectAddress | nvarchar(255) | NULL | Địa chỉ KH |
| 8 | AccountObjectTaxCode | nvarchar(50) | NULL | MST KH |
| 9 | AccountObjectContactName | nvarchar(128) | NULL | Người liên hệ |
| 10 | JournalMemo | nvarchar(255) | NULL | Diễn giải |
| 11 | CurrencyID | nvarchar(3) | NULL | FK → CCY |
| 12 | ExchangeRate | decimal | NULL | Tỷ giá |
| 13 | **TotalAmountOC** | decimal | NOT NULL | Tổng tiền NT |
| 14 | **TotalAmount** | decimal | NOT NULL | Tổng tiền VND |
| 15 | EmployeeID | uniqueidentifier | NULL | FK → AccountObject (NV bán) |
| 16 | Status | int | NOT NULL | Trạng thái |
| 17 | PaymentTerm | nvarchar(255) | NULL | Điều khoản TT |
| 18 | DeliverDueDate | datetime | NULL | Hạn giao hàng |
| 19 | DeliverAddress | nvarchar(255) | NULL | Địa điểm giao |
| 20 | ContractID | uniqueidentifier | NULL | FK → Contract |

---

### 2.2 SAOrderDetail — Chi tiết đơn hàng bán

Cấu trúc tương tự PUOrderDetail: InventoryItemID, Quantity, UnitPrice, Amount, VATRate, DiscountRate, TotalAmount...

---

### 2.3 SAInvoice — Hóa đơn bán hàng

**Mô tả**: Hóa đơn GTGT đầu ra cho khách hàng. Đối xứng với PUInvoice.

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
| 9 | AccountObjectID | uniqueidentifier | NULL | FK → AccountObject (KH) |
| 10 | AccountObjectName | nvarchar(128) | NULL | |
| 11 | AccountObjectAddress | nvarchar(255) | NULL | |
| 12 | AccountObjectTaxCode | nvarchar(50) | NULL | MST KH |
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
| 26 | SAOrderID | uniqueidentifier | NULL | FK → SAOrder |
| 27 | EmployeeID | uniqueidentifier | NULL | |
| 28 | BranchID | uniqueidentifier | NULL | |
| 29 | ContractID | uniqueidentifier | NULL | FK → Contract |
| 30 | IsVAT | bit | NOT NULL | |
| 31-40 | CustomField1-10 | nvarchar(255) | NULL | |

---

### 2.4 SAVoucher — Chứng từ bán hàng (71 cột)

**Mô tả**: Chứng từ bán hàng tổng hợp. Kết hợp thông tin từ SAInvoice và các khoản doanh thu, thuế, chiết khấu.

**Các cột quan trọng**:
- RefID, RefType, RefDate, PostedDate, RefNo — pattern master chuẩn
- InvNo, InvDate, InvSeries — thông tin hóa đơn
- SAInvoiceRefID — liên kết đến SAInvoice
- SAOrderID — liên kết đến SAOrder
- ContractID — liên kết đến Contract
- VATAmount, DiscountAmount — các khoản phụ
- TotalAmountOC, TotalAmount — tổng tiền
- CustomField1-10 — trường tùy chỉnh

---

### 2.5 SAVoucherDetail — Chi tiết chứng từ bán (74 cột)

**Mô tả**: Chi tiết từng dòng hàng hóa/dịch vụ bán ra. Đối xứng PUVoucherDetail.

**Các nhóm cột**:
- **Thông tin chung**: RefDetailID, RefID, Description, SortOrder
- **Tài khoản**: DebitAccount, CreditAccount
- **Hàng hóa**: InventoryItemID, UnitID, Quantity, UnitPrice
- **Thành tiền**: AmountOC, Amount
- **Thuế GTGT đầu ra**: VATRate, VATAmountOC, VATAmount
- **Chiết khấu**: DiscountRate, DiscountAmountOC, DiscountAmount
- **Tổng cộng**: TotalAmountOC, TotalAmount
- **Quy đổi**: MainUnitID, MainConvertRate, MainQuantity
- **Đối tượng chi tiết**: AccountObjectID, ExpenseItemID, OrganizationUnitID, ContractID...
- **CustomField1-10**

---

### 2.6 SAReturn — Trả lại hàng bán

**Mô tả**: Hàng bán bị trả lại từ khách hàng. Giảm doanh thu, giảm công nợ KH.

Cấu trúc Master-Detail tương tự SAVoucher.

---

### 2.7 SADiscount — Chiết khấu bán hàng

**Mô tả**: Chiết khấu thương mại/thanh toán cho khách hàng.

---

### 2.8 Các bảng SA còn lại

| Bảng | Mô tả |
|------|-------|
| `SAInvoiceDetail` | Chi tiết hóa đơn bán |
| `SAVoucherService` | Chứng từ dịch vụ bán |
| `SAInvoiceReference` | Tham chiếu hóa đơn |
| `SAPolicy` | Chính sách bán hàng (nếu có) |
| `SAPolicyDetail` | Chi tiết chính sách |
| `SAVoucherDetail_NoReturn` | View dạng bảng: CT bán không bao gồm trả lại |
| `SAVoucherForDiscount` | CT bán cho chiết khấu |
| `SAVoucherFromSAReturn` | CT bán từ trả lại |
| `SAVoucherInvoiceReference` | Tham chiếu CT bán → hóa đơn |

---

## 3. SƠ ĐỒ QUAN HỆ

```mermaid
erDiagram
    SAOrder ||--o{ SAOrderDetail : "SAOrderID"
    SAInvoice ||--o{ SAInvoiceDetail : "RefID"
    SAVoucher ||--o{ SAVoucherDetail : "RefID"
    
    SAOrder }o--|| AccountObject : "AccountObjectID (KH)"
    SAOrder }o--|| Contract : "ContractID"
    
    SAInvoice }o--|| SAOrder : "SAOrderID"
    SAInvoice }o--|| AccountObject : "AccountObjectID"
    SAInvoice }o--|| Contract : "ContractID"
    
    SAVoucher }o--|| SAInvoice : "SAInvoiceRefID"
    SAVoucher }o--|| SAOrder : "SAOrderID"
    SAVoucher }o--|| Contract : "ContractID"
    SAVoucher }o--|| AccountObject : "AccountObjectID"
    
    SAOrderDetail }o--|| InventoryItem : "InventoryItemID"
    SAVoucherDetail }o--|| InventoryItem : "InventoryItemID"
    
    SAReturn }o--|| SAVoucher : "RefID tham chiếu"
    SADiscount }o--|| SAVoucher : "RefID tham chiếu"
```

---

## 4. VIEW LIÊN QUAN

| View | Mô tả |
|------|-------|
| `View_SAInvoice` | View hóa đơn bán |
| `View_SAOrder` | View đơn hàng bán |
| `View_SAOrderDetail` | View chi tiết đơn hàng bán |
| `View_SAVoucher` (83 cột) | View chứng từ bán — LỚN NHẤT |
| `View_SAVoucherDetail_NoReturn` | CT bán không bao gồm trả lại |
| `View_SAVoucherForDiscount` | CT bán áp dụng chiết khấu |
| `View_SAVoucherFromSAReturn` | CT bán từ trả lại |
| `View_SAVoucherInvoiceReference` | Tham chiếu CT → hóa đơn |
| `View_SAReturn` (76 cột) | View trả lại hàng bán |
| `View_SADiscount` | View chiết khấu bán |
| `View_SAInvoiceReference` | View tham chiếu hóa đơn |

---

## 5. FUNCTION LIÊN QUAN

| Function | Mô tả |
|----------|-------|
| `Func_SA_CheckExistsPolicySale` | Kiểm tra chính sách bán |
| `Func_SA_CheckExistsRecentPrice` | Kiểm tra giá gần nhất |
| `Func_SA_GetPaiedAmountForAccountObject` | Số đã thu từ KH |
| `Func_SA_GetPaiedAmountForDebtVoucher` | Số đã thu theo CT nợ |
| `Func_SA_GetPaiedAmountForPayVoucher` | Số đã thu theo CT chi |
| `Func_SAVoucher_NoReturn` | CT bán không bao gồm trả lại |
| `Func_SAVoucherDetail_NoReturn` | Chi tiết CT bán không trả lại |
| `Func_SumAmount_AfterReturn` | Tổng tiền sau trả lại |
| `Func_SumAmountOC_AfterReturn` | Tổng tiền NT sau trả lại |
| `Func_SumDiscountAmount_AfterReturn` | Tổng CK sau trả lại |
| `Func_SumVATAmount_AfterReturn` | Tổng VAT sau trả lại |
| `Func_GetInvoForSAVoucher` | Lấy hóa đơn cho CT bán |
| `Func_GetParentAccountOfSAInvoiceDetail` | Lấy TK mặc định HĐ bán |
| `Func_GetParentCreditAccountOfSADiscountDetail` | Lấy TK Có mặc định CK |
| `Func_GetParentCreditAccountOfSAReturnDetail` | Lấy TK Có mặc định trả lại |

---

## 6. LUỒNG NGHIỆP VỤ

```
QUY TRÌNH BÁN HÀNG CHUẨN:

1. Tạo đơn hàng (SAOrder):
   - Chọn KH, nhập hàng hóa (SAOrderDetail)
   - Status: Chờ duyệt → Đã duyệt → Đang giao

2. Xuất hóa đơn (SAInvoice):
   - Có thể tham chiếu SAOrder
   - Nhập InvNo, InvSeries, InvDate
   - VATAmount = SUM(VATAmount từ Detail)

3. Lập chứng từ bán (SAVoucher):
   - Tổng hợp từ SAInvoice
   - SAVoucherDetail ghi nhận từng mặt hàng
   - Hạch toán: Nợ TK công nợ KH (131) / Có TK doanh thu (511) + thuế (3331)
   - Cập nhật Contract.CloseAmount (nếu có HĐ)

4. Thu tiền:
   - Tạo CAReceipt/BADeposit thu tiền từ KH
   - Update Contract.PaidAmount

5. Trả lại (SAReturn):
   - KH trả hàng → SAReturn
   - Giảm doanh thu, giảm công nợ KH

6. Chiết khấu (SADiscount):
   - CK thương mại/CK thanh toán → SADiscount
   - Hạch toán giảm doanh thu
```

---

## 7. SO SÁNH SA vs PU (Đối xứng)

| SA (Bán hàng) | PU (Mua hàng) | Ghi chú |
|---------------|---------------|---------|
| SAOrder | PUOrder | Đơn hàng |
| SAInvoice | PUInvoice | Hóa đơn |
| SAVoucher | PUVoucher | Chứng từ |
| SAVoucherDetail | PUVoucherDetail | Chi tiết |
| SAReturn | PUReturn | Trả lại |
| SADiscount | PUDiscount | Chiết khấu |
| Contract (bán) | PUContract (mua) | Hợp đồng |
| AccountObject (KH) | AccountObject (NCC) | Đối tượng |
| Nợ 131/Có 511 | Nợ 156/Có 331 | Hạch toán ngược |

---

## 8. GHI CHÚ ĐẶC BIỆT

1. **Đối xứng hoàn toàn với PU**: Nếu đã hiểu PU, hiểu SA rất nhanh. Chỉ khác chiều hạch toán và loại đối tượng.

2. **View_SAVoucher (83 cột)**: View lớn nhất phân hệ SA, tổng hợp toàn bộ thông tin chứng từ bán.

3. **Hóa đơn GTGT đầu ra**: SAInvoice lưu thông tin hóa đơn (InvNo, InvSeries, InvDate) — quan trọng cho kê khai thuế.

4. **Liên kết Contract**: SA có FK đến Contract (hợp đồng bán), PU có FK đến PUContract (hợp đồng mua).

5. **Hàm SumAfterReturn**: Cho phép tính lại tổng tiền sau khi đã trừ hàng bán trả lại — đảm bảo doanh thu thuần chính xác.

---

> **File tiếp theo**: [07-IN: Kho](07-in-inventory.md)
