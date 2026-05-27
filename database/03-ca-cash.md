# 03-CA: Tiền Mặt (Cash)

> **Phân hệ**: Thu tiền, chi tiền, sổ quỹ, kiểm kê quỹ
> **Prefix**: `CA`
> **Số bảng**: 15 | **Tổng số cột**: ~452
> **Ngày khảo sát**: 2026-05-01

---

## 1. TỔNG QUAN

Phân hệ Tiền mặt quản lý toàn bộ giao dịch thu/chi tiền mặt, sổ quỹ và kiểm kê quỹ. Đây là phân hệ có tần suất sử dụng cao nhất trong kế toán hàng ngày.

### Vai trò trong hệ thống:
- **CAReceipt**: Phiếu thu tiền mặt
- **CAPayment**: Phiếu chi tiền mặt
- **CACashbook**: Sổ quỹ tiền mặt (tổng hợp từ Receipt + Payment)
- **CAAudit**: Biên bản kiểm kê quỹ
- **CAReceiptPaymentList**: Danh sách thu/chi (108 cột - bảng lớn)

---

## 2. DANH SÁCH BẢNG

### 2.1 CAReceipt — Phiếu thu (46 cột)

**Mô tả**: Chứng từ thu tiền mặt. Master của phiếu thu.

**Dữ liệu**: 0 records

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **RefID** | uniqueidentifier | NOT NULL | PK |
| 2 | **RefType** | int | NOT NULL | Loại phiếu thu |
| 3 | **RefDate** | datetime | NOT NULL | Ngày phiếu thu |
| 4 | **PostedDate** | datetime | NOT NULL | Ngày hạch toán |
| 5 | RefNoFinance | nvarchar(20) | NULL | Số CT (tài chính) |
| 6 | RefNoManagement | nvarchar(20) | NULL | Số CT (quản trị) |
| 7 | **IsPostedFinance** | bit | NOT NULL | Đã hạch toán TC? |
| 8 | **IsPostedManagement** | bit | NOT NULL | Đã hạch toán QT? |
| 9 | AccountObjectID | uniqueidentifier | NULL | FK → AccountObject |
| 10 | AccountObjectName | nvarchar(128) | NULL | Tên người nộp |
| 11 | AccountObjectAddress | nvarchar(255) | NULL | Địa chỉ |
| 12 | AccountObjectContactName | nvarchar(128) | NULL | Người liên hệ |
| 13 | ReasonTypeID | int | NULL | Loại lý do thu |
| 14 | JournalMemo | nvarchar(255) | NULL | Diễn giải |
| 15 | DocumentIncluded | nvarchar(255) | NULL | Chứng từ kèm theo |
| 16 | CurrencyID | nvarchar(3) | NULL | FK → CCY |
| 17 | ExchangeRate | decimal | NULL | Tỷ giá |
| 18 | **TotalAmountOC** | decimal | NOT NULL | Tổng tiền nguyên tệ |
| 19 | **TotalAmount** | decimal | NOT NULL | Tổng tiền VND |
| 20 | BranchID | uniqueidentifier | NULL | FK → OrganizationUnit |
| 21 | EmployeeID | uniqueidentifier | NULL | FK → AccountObject (nhân viên) |
| 22 | EditVersion | timestamp | NULL | |
| 23 | **DisplayOnBook** | int | NOT NULL | Hiển thị trên sổ? |
| 24 | IsPostedCashBookFinance | bit | NULL | Đã lên sổ quỹ TC? |
| 25 | IsPostedCashBookManagement | bit | NULL | Đã lên sổ quỹ QT? |
| 26 | CashBookPostedDate | datetime | NULL | Ngày lên sổ quỹ |
| 27 | RefOrder | int | NOT NULL | Thứ tự CT |
| 28 | CreatedDate | datetime | NULL | |
| 29 | CreatedBy | nvarchar(50) | NULL | |
| 30 | ModifiedDate | datetime | NULL | |
| 31 | ModifiedBy | nvarchar(50) | NULL | |
| 32-41 | CustomField1-10 | nvarchar(255) | NULL | Trường tùy chỉnh |
| 42 | IsImportVAT | bit | NOT NULL | VAT nhập khẩu? |
| 43 | IsSpecialVAT | bit | NOT NULL | VAT đặc biệt? |
| 44 | IsEnvironmentVAT | bit | NOT NULL | VAT môi trường? |
| 45 | IsVAT | bit | NOT NULL | Có VAT? |
| 46 | GLVoucherRefID | uniqueidentifier | NULL | FK → GLVoucher (nếu sinh từ GL) |

---

### 2.2 CAReceiptDetail — Chi tiết phiếu thu

**Mô tả**: Dòng chi tiết của phiếu thu. Mỗi dòng ghi Nợ TK tiền/Có TK đối ứng.

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **RefDetailID** | uniqueidentifier | NOT NULL | PK |
| 2 | **RefID** | uniqueidentifier | NOT NULL | FK → CAReceipt |
| 3 | Description | nvarchar(255) | NULL | Diễn giải |
| 4 | **DebitAccount** | nvarchar(20) | NULL | TK Nợ (thường là 111) |
| 5 | **CreditAccount** | nvarchar(20) | NULL | TK Có (TK đối ứng) |
| 6 | **AmountOC** | decimal | NOT NULL | Số tiền nguyên tệ |
| 7 | **Amount** | decimal | NOT NULL | Số tiền VND |
| 8 | AccountObjectID | uniqueidentifier | NULL | FK → AccountObject |
| 9 | ListItemID | uniqueidentifier | NULL | FK → ListItem |
| 10 | BudgetItemID | uniqueidentifier | NULL | FK → BudgetItem |
| 11 | OrderID | uniqueidentifier | NULL | FK → Đơn hàng |
| 12 | ContractID | uniqueidentifier | NULL | FK → Contract |
| 13 | ProjectWorkID | uniqueidentifier | NULL | FK → ProjectWork |
| 14 | ExpenseItemID | uniqueidentifier | NULL | FK → ExpenseItem |
| 15 | DebtAgreementID | uniqueidentifier | NULL | FK → DebtAgreement |
| 16 | SortOrder | int | NULL | Thứ tự |
| 17-26 | CustomField1-10 | nvarchar(255) | NULL | |
| 27 | PUContractID | uniqueidentifier | NULL | FK → PUContract |
| 28 | JobID | uniqueidentifier | NULL | FK → Job |
| 29 | OrganizationUnitID | uniqueidentifier | NULL | FK → OrganizationUnit |
| 30 | UnResonableCost | bit | NOT NULL | CP không hợp lý? |
| 31 | BusinessType | int | NULL | Loại hình KD |
| 32 | PUOrderRefID | uniqueidentifier | NULL | FK → PUOrder |
| 33 | BankAccountID | uniqueidentifier | NULL | FK → BankAccount |
| 34 | EmployeeID | uniqueidentifier | NULL | FK → AccountObject |
| 35 | VATRate | decimal | NULL | Thuế suất GTGT |
| 36 | VATAmountOC | decimal | NOT NULL | Tiền thuế NT |
| 37 | VATAmount | decimal | NOT NULL | Tiền thuế VND |
| 38 | DiscountRate | decimal | NOT NULL | Tỷ lệ chiết khấu |
| 39 | DiscountAmountOC | decimal | NOT NULL | Tiền CK NT |
| 40 | DiscountAmount | decimal | NOT NULL | Tiền CK VND |
| 41 | TotalAmountOC | decimal | NOT NULL | Tổng tiền NT |
| 42 | TotalAmount | decimal | NOT NULL | Tổng tiền VND |
| 43 | MainUnitID | uniqueidentifier | NULL | |
| 44 | MainUnitPrice | decimal | NOT NULL | |
| 45 | MainConvertRate | decimal | NOT NULL | |
| 46 | MainQuantity | decimal | NOT NULL | |
| 47 | ExchangeRateOperator | nvarchar(3) | NOT NULL | |

---

### 2.3 CAPayment — Phiếu chi (~46 cột)

**Mô tả**: Chứng từ chi tiền mặt. Cấu trúc TƯƠNG TỰ CAReceipt.

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1-46 | ... | ... | ... | Cấu trúc giống CAReceipt |

**Khác biệt**: 
- RefType khác (loại phiếu chi)
- GLVoucherRefID: liên kết đến GLVoucher nếu sinh từ bút toán tổng hợp

---

### 2.4 CAPaymentDetail — Chi tiết phiếu chi

**Mô tả**: Cấu trúc TƯƠNG TỰ CAReceiptDetail, nhưng thường ghi Có TK 111/Nợ TK đối ứng.

---

### 2.5 CACashbook — Sổ quỹ tiền mặt (26 cột)

**Mô tả**: Sổ quỹ được sinh tự động từ CAReceipt và CAPayment sau khi lên sổ quỹ.

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **CashBookID** | uniqueidentifier | NOT NULL | PK |
| 2 | **CashBookPostedDate** | datetime | NULL | Ngày lên sổ quỹ |
| 3 | IsPostedManagement | bit | NOT NULL | Đã lên QT? |
| 4 | RefID | uniqueidentifier | NULL | ID chứng từ gốc |
| 5 | **RefType** | int | NULL | Loại CT (1=Thu, 2=Chi) |
| 6 | RefTypeName | nvarchar(100) | NULL | Tên loại CT |
| 7 | BranchID | uniqueidentifier | NULL | FK → OrganizationUnit |
| 8 | RefDate | datetime | NULL | Ngày CT |
| 9 | PostedDate | datetime | NULL | Ngày hạch toán |
| 10 | RefNo | nvarchar(20) | NULL | Số CT |
| 11 | CurrencyID | nvarchar(3) | NULL | FK → CCY |
| 12 | ExchangeRate | decimal | NULL | Tỷ giá |
| 13 | JournalMemo | nvarchar(255) | NULL | Diễn giải |
| 14 | **ReceiptAmountOC** | decimal | NULL | Tiền thu NT |
| 15 | **ReceiptAmount** | decimal | NULL | Tiền thu VND |
| 16 | **PaymentAmountOC** | decimal | NULL | Tiền chi NT |
| 17 | **PaymentAmount** | decimal | NULL | Tiền chi VND |
| 18 | ContactName | nvarchar(128) | NULL | Người giao dịch |
| 19 | Note | nvarchar(255) | NULL | Ghi chú |
| 20 | CreatedDate | datetime | NULL | |
| 21 | CreatedBy | nvarchar(50) | NULL | |
| 22 | ModifiedDate | datetime | NULL | |
| 23 | ModifiedBy | nvarchar(50) | NULL | |
| 24 | CAType | int | NULL | Loại CA (thu/chi) |
| 25 | SortOrder | int | NULL | |
| 26 | EmployeeID | uniqueidentifier | NULL | FK → AccountObject |

---

### 2.6 CAAudit — Kiểm kê quỹ (22 cột)

**Mô tả**: Biên bản kiểm kê quỹ tiền mặt.

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **RefID** | uniqueidentifier | NOT NULL | PK |
| 2 | BranchID | uniqueidentifier | NULL | FK → OrganizationUnit |
| 3 | RefNo | nvarchar(20) | NULL | Số BBKK |
| 4 | **RefType** | int | NOT NULL | Loại |
| 5 | RefDate | datetime | NULL | Ngày KK |
| 6 | RefTime | datetime | NULL | Giờ KK |
| 7 | JournalMemo | nvarchar(255) | NULL | Diễn giải |
| 8 | **AuditDate** | datetime | NOT NULL | Ngày kiểm kê |
| 9 | CurrencyID | nvarchar(3) | NULL | FK → CCY |
| 10 | **TotalAuditAmount** | decimal | NOT NULL | Tổng tiền kiểm kê |
| 11 | **TotalBalanceAmount** | decimal | NOT NULL | Tổng tiền sổ sách |
| 12 | Reason | nvarchar(255) | NULL | Lý do chênh lệch |
| 13 | Conclusion | nvarchar(255) | NULL | Kết luận |
| 14 | **IsExecuted** | bit | NOT NULL | Đã xử lý? |
| 15 | DisplayOnBook | int | NOT NULL | |
| 16 | EditVersion | timestamp | NULL | |
| 17 | CreatedDate | datetime | NULL | |
| 18 | CreatedBy | nvarchar(50) | NULL | |
| 19 | ModifiedDate | datetime | NULL | |
| 20 | ModifiedBy | nvarchar(50) | NULL | |
| 21 | CAReceiptRefID | uniqueidentifier | NULL | FK → CAReceipt (phiếu thu điều chỉnh) |
| 22 | CAPaymentRefID | uniqueidentifier | NULL | FK → CAPayment (phiếu chi điều chỉnh) |

---

### 2.7 CAAuditDetail — Chi tiết kiểm kê (7 cột)

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **RefDetailID** | uniqueidentifier | NOT NULL | PK |
| 2 | **RefID** | uniqueidentifier | NOT NULL | FK → CAAudit |
| 3 | Description | nvarchar(255) | NULL | Mệnh giá |
| 4 | **ValueOfMoney** | int | NOT NULL | Mệnh giá (500000, 200000...) |
| 5 | **Quantity** | int | NOT NULL | Số tờ |
| 6 | **Amount** | decimal | NOT NULL | Thành tiền |
| 7 | SortOrder | int | NOT NULL | |

---

### 2.8 CAAuditMemberDetail — Thành viên kiểm kê (6 cột)

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **RefDetailID** | uniqueidentifier | NOT NULL | PK |
| 2 | **RefID** | uniqueidentifier | NOT NULL | FK → CAAudit |
| 3 | AccountObjectName | nvarchar(128) | NULL | Tên thành viên |
| 4 | Position | nvarchar(128) | NULL | Chức vụ |
| 5 | Representative | nvarchar(255) | NULL | Đại diện |
| 6 | SortOrder | int | NOT NULL | |

---

### 2.9 CABAReasonType — Loại lý do thu/chi (4 cột)

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **ReasonTypeID** | int | NOT NULL | PK |
| 2 | RefType | int | NOT NULL | Loại (thu/chi) |
| 3 | ReasonTypeName | nvarchar(255) | NULL | Tên lý do |
| 4 | Description | nvarchar(255) | NULL | Diễn giải |

---

### 2.10 Các bảng CA còn lại

| Bảng | Số cột | Mô tả |
|------|--------|-------|
| `CAPaymentDetailImportMultiTax` | ? | Chi tiết thuế TNCN/TNDN trên phiếu chi |
| `CAPaymentDetailImportVAT` | ? | Chi tiết VAT đầu vào trên phiếu chi |
| `CAPaymentDetailPersonalIncomeTax` | ? | Chi tiết thuế TNCN |
| `CAPaymentDetailSalary` | ? | Chi tiết lương trên phiếu chi |
| `CAPaymentDetailTax` | ? | Chi tiết thuế chung |
| `CAReceiptPaymentList` | 108 | Danh sách tổng hợp thu/chi (bảng lớn nhất CA) |
| `ConfigListCABAAmount` | ? | Cấu hình hạn mức CA/BA |

---

## 3. SƠ ĐỒ QUAN HỆ

```mermaid
erDiagram
    CAReceipt ||--o{ CAReceiptDetail : "RefID"
    CAPayment ||--o{ CAPaymentDetail : "RefID"
    
    CAReceipt }o--|| AccountObject : "AccountObjectID"
    CAReceipt }o--|| CCY : "CurrencyID"
    CAReceipt }o--|| OrganizationUnit : "BranchID"
    CAReceipt }o--|| AccountObject : "EmployeeID"
    CAReceipt ||--o| GLVoucher : "GLVoucherRefID"
    
    CAPayment }o--|| AccountObject : "AccountObjectID"
    CAPayment }o--|| CCY : "CurrencyID"
    CAPayment }o--|| OrganizationUnit : "BranchID"
    
    CAReceiptDetail }o--|| Account : "DebitAccount → AccountNumber"
    CAReceiptDetail }o--|| Account : "CreditAccount → AccountNumber"
    
    CAAudit ||--o{ CAAuditDetail : "RefID"
    CAAudit ||--o{ CAAuditMemberDetail : "RefID"
    CAAudit }o--|| CAReceipt : "CAReceiptRefID"
    CAAudit }o--|| CAPayment : "CAPaymentRefID"
    
    CACashbook }o--|| OrganizationUnit : "BranchID"
```

---

## 4. VIEW LIÊN QUAN

| View | Mô tả |
|------|-------|
| `View_CAReceiptPayment` | Tổng hợp thu/chi tiền mặt |
| `View_CABookReceiptPayment` | Sổ thu/chi |
| `View_CACashBook` | Sổ quỹ |
| `View_CashOut_MasterVoucher` | Chứng từ chi tiền |
| `View_CAVoucherIsSettlementAdvanced` | Đối trừ tạm ứng |
| `View_AdvanceVoucher` | Chứng từ tạm ứng |

---

## 5. FUNCTION LIÊN QUAN

| Function | Mô tả |
|----------|-------|
| `Func_CA_GetAllExchangeRate` | Lấy tỷ giá cho phiếu thu/chi |
| `Func_GetParentCreditAccountOfCAPaymentDetail` | Lấy TK Có mặc định |
| `Func_CT_GetPaymentAmount` | Tính số tiền đã chi |
| `Func_CT_GetReceiptAmount` | Tính số tiền đã thu |

---

## 6. LUỒNG NGHIỆP VỤ

```
1. Lập phiếu thu (CAReceipt):
   - Chọn AccountObject (người nộp)
   - Nhập các dòng CAReceiptDetail:
     + DebitAccount = 111 (hoặc TK tiền mặt tương ứng)
     + CreditAccount = TK đối ứng (131, 511, 3331...)
   - Lưu → RefNo được sinh tự động

2. Lập phiếu chi (CAPayment):
   - Tương tự phiếu thu nhưng ngược lại:
     + CreditAccount = 111
     + DebitAccount = TK đối ứng (331, 156, 642...)

3. Lên sổ quỹ:
   - Chọn phiếu thu/chi đã hạch toán
   - Hệ thống tạo dòng trong CACashbook
   - Update IsPostedCashBookFinance = 1

4. Kiểm kê quỹ (CAAudit):
   - Tạo biên bản với CAAuditDetail (mệnh giá, số tờ)
   - So sánh TotalAuditAmount vs TotalBalanceAmount
   - Nếu chênh lệch → tạo phiếu thu/chi điều chỉnh
```

---

## 7. GHI CHÚ ĐẶC BIỆT

1. **RefID là uniqueidentifier** — KHÔNG dùng IDENTITY cho bảng Master, dùng GUID. Pattern này áp dụng cho TẤT CẢ các bảng chứng từ.

2. **Dual Posting**: IsPostedFinance + IsPostedManagement cho phép hạch toán riêng sổ TC và QT.

3. **CustomField1-10**: 10 trường tùy chỉnh cho phép mở rộng không cần sửa schema.

4. **CACashbook là bảng derived**: Không nhập trực tiếp, được sinh tự động từ Receipt + Payment.

5. **GLVoucherRefID**: Cho phép phiếu thu/chi được sinh tự động từ bút toán tổng hợp (kết chuyển, phân bổ...).

6. **Pattern Master-Detail nhất quán**:
   - Master: RefID, RefType, RefDate, PostedDate, RefNo, IsPosted, TotalAmount, Currency, ExchangeRate
   - Detail: RefDetailID, RefID, Description, DebitAccount, CreditAccount, Amount

---

> **File tiếp theo**: [04-BA: Ngân hàng](04-ba-bank.md)
