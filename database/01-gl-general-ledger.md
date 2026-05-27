# 01-GL: Kế Toán Tổng Hợp (General Ledger)

> **Phân hệ**: Sổ cái tổng hợp, chứng từ tổng hợp, bút toán
> **Prefix**: `GL`, `GeneralLedger`, `PurchaseLedger`, `SaleLedger`, `InventoryLedger`
> **Số bảng**: 16 | **Tổng số cột**: ~426
> **Ngày khảo sát**: 2026-05-01

---

## 1. TỔNG QUAN

Phân hệ Kế toán tổng hợp là "TRÁI TIM" của hệ thống. Mọi chứng từ từ các phân hệ (CA, BA, PU, SA, IN, FA...) sau khi hạch toán đều đổ dữ liệu về đây. `GeneralLedger` là bảng quan trọng nhất với 90+ cột.

### Vai trò trong hệ thống:
- **GeneralLedger**: Sổ cái tổng hợp — nơi lưu mọi bút toán
- **PurchaseLedger**: Sổ nhật ký mua hàng
- **SaleLedger**: Sổ nhật ký bán hàng
- **InventoryLedger**: Sổ nhật ký kho
- **AccountObjectLedger**: Sổ chi tiết công nợ theo đối tượng
- **GLVoucher**: Chứng từ tổng hợp (bút toán tổng hợp/thủ công)

---

## 2. DANH SÁCH BẢNG

### 2.1 GeneralLedger — Sổ cái tổng hợp (90+ cột)

**Mô tả**: BẢNG QUAN TRỌNG NHẤT. Lưu mọi bút toán từ tất cả các phân hệ. Mỗi dòng là 1 bút toán Nợ/Có.

**Dữ liệu**: 0 records (chưa có dữ liệu)

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **GeneralLedgerID** | int | NOT NULL | PK (IDENTITY) |
| 2 | **RefID** | uniqueidentifier | NOT NULL | ID chứng từ nguồn |
| 3 | RefDetailID | uniqueidentifier | NULL | ID dòng chi tiết nguồn |
| 4 | **RefType** | int | NOT NULL | Loại chứng từ (enum: 1=CA, 2=BA, 3=PU, 4=SA...) |
| 5 | RefNo | nvarchar(20) | NULL | Số chứng từ |
| 6 | **RefDate** | datetime | NOT NULL | Ngày chứng từ |
| 7 | **PostedDate** | datetime | NOT NULL | Ngày hạch toán |
| 8 | InvNo | nvarchar(500) | NULL | Số hóa đơn |
| 9 | InvDate | datetime | NULL | Ngày hóa đơn |
| 10 | InvSeries | nvarchar(20) | NULL | Ký hiệu hóa đơn |
| 11 | **AccountNumber** | nvarchar(20) | NULL | Số TK (bên Nợ hoặc Có) |
| 12 | **CorrespondingAccountNumber** | nvarchar(20) | NULL | Số TK đối ứng |
| 13 | BankAccountID | uniqueidentifier | NULL | FK → BankAccount |
| 14 | **CurrencyID** | nvarchar(3) | NULL | Mã tiền tệ (FK → CCY) |
| 15 | **ExchangeRate** | decimal | NOT NULL | Tỷ giá |
| 16 | **DebitAmountOC** | decimal | NOT NULL | Số tiền Nợ (nguyên tệ) |
| 17 | **DebitAmount** | decimal | NOT NULL | Số tiền Nợ (VND) |
| 18 | **CreditAmountOC** | decimal | NOT NULL | Số tiền Có (nguyên tệ) |
| 19 | **CreditAmount** | decimal | NOT NULL | Số tiền Có (VND) |
| 20 | JournalMemo | nvarchar(255) | NULL | Diễn giải bút toán |
| 21 | Description | nvarchar(255) | NULL | Mô tả |
| 22 | ContactName | nvarchar(128) | NULL | Tên người liên hệ |
| 23 | AccountObjectID | uniqueidentifier | NULL | FK → AccountObject |
| 24 | AccountObjectName | nvarchar(128) | NULL | Tên đối tượng |
| 25 | AccountObjectTaxCode | nvarchar(50) | NULL | MST đối tượng |
| 26 | AccountObjectAddress | nvarchar(255) | NULL | Địa chỉ đối tượng |
| 27 | AccountObjectBankAccount | nvarchar(50) | NULL | TKNH đối tượng |
| 28 | AccountObjectBankName | nvarchar(128) | NULL | Tên NH đối tượng |
| 29 | EmployeeID | uniqueidentifier | NULL | FK → AccountObject (nhân viên) |
| 30 | ExpenseItemID | uniqueidentifier | NULL | FK → ExpenseItem |
| 31 | OrganizationUnitID | uniqueidentifier | NULL | FK → OrganizationUnit |
| 32 | OrderID | uniqueidentifier | NULL | FK → Đơn hàng |
| 33 | JobID | uniqueidentifier | NULL | FK → Công việc/vụ việc |
| 34 | ProjectWorkID | uniqueidentifier | NULL | FK → Công trình/dự án |
| 35 | PUContractID | uniqueidentifier | NULL | FK → PUContract |
| 36 | ContractID | uniqueidentifier | NULL | FK → Contract |
| 37 | ListItemID | uniqueidentifier | NULL | FK → ListItem |
| 38 | BudgetItemID | uniqueidentifier | NULL | FK → BudgetItem |
| 39 | InventoryItemID | uniqueidentifier | NULL | FK → InventoryItem |
| 40 | UnitID | uniqueidentifier | NULL | Đơn vị tính |
| 41 | UnitPriceOC | decimal | NOT NULL | Đơn giá nguyên tệ |
| 42 | UnitPrice | decimal | NOT NULL | Đơn giá VND |
| 43 | Quantity | decimal | NOT NULL | Số lượng |
| 44 | MainUnitID | uniqueidentifier | NULL | Đơn vị tính chính |
| 45 | MainUnitPrice | decimal | NOT NULL | Đơn giá quy đổi |
| 46 | MainQuantity | decimal | NOT NULL | Số lượng quy đổi |
| 47 | MainConvertRate | decimal | NOT NULL | Tỷ lệ quy đổi |
| 48 | ExchangeRateOperator | nvarchar(3) | NOT NULL | Toán tử tỷ giá (* hoặc /) |
| 49 | BranchID | uniqueidentifier | NULL | FK → OrganizationUnit (chi nhánh) |
| 50 | IsPostedFinance | bit | NOT NULL | Đã hạch toán tài chính? |
| 51 | IsPostedManagement | bit | NOT NULL | Đã hạch toán quản trị? |
| 52 | RefOrder | int | NULL | Thứ tự chứng từ |
| 53 | SortOrder | int | NULL | Thứ tự dòng |
| 54 | DocumentIncluded | nvarchar(255) | NULL | Chứng từ kèm theo |
| 55 | BusinessType | int | NULL | Loại hình kinh doanh |
| 56 | DetailPostOrder | int | NULL | Thứ tự hạch toán chi tiết |
| 57 | IsUpdateRedundant | bit | NOT NULL | Cập nhật dư thừa? |
| 58 | CashOutExchangeRateLedger | decimal | NULL | Tỷ giá xuất quỹ |
| 59 | MainUnitPriceOC | decimal | NULL | Đơn giá chính nguyên tệ |
| 60-90+ | ... | ... | ... | Còn ~30 cột bổ sung |

**Cấu trúc nhận dạng nguồn gốc bút toán**:
- `RefType` xác định phân hệ nguồn (1=CA, 2=BA, 3=PU, 4=SA, 5=IN, 6=FA...)
- `RefID` trỏ đến bảng Master của chứng từ gốc
- `RefDetailID` trỏ đến dòng chi tiết (nếu có)

---

### 2.2 AccountObjectLedger — Sổ chi tiết công nợ đối tượng (73 cột)

**Mô tả**: Theo dõi công nợ chi tiết theo từng đối tượng. Mỗi dòng ghi nhận 1 giao dịch ảnh hưởng đến công nợ.

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **AccountObjectLedgerID** | int | NOT NULL | PK (IDENTITY) |
| 2 | BranchID | uniqueidentifier | NULL | FK → OrganizationUnit |
| 3 | RefID | uniqueidentifier | NULL | ID chứng từ nguồn |
| 4 | RefDetailID | uniqueidentifier | NULL | ID dòng chi tiết nguồn |
| 5 | **EntryType** | int | NOT NULL | Loại bút toán (1=Nợ, 2=Có) |
| 6 | **RefType** | int | NOT NULL | Loại chứng từ |
| 7 | RefNo | nvarchar(20) | NULL | Số chứng từ |
| 8 | **RefDate** | datetime | NOT NULL | Ngày chứng từ |
| 9 | **PostedDate** | datetime | NOT NULL | Ngày hạch toán |
| 10 | InvRefID | uniqueidentifier | NULL | ID hóa đơn |
| 11 | InvNo | nvarchar(500) | NULL | Số hóa đơn |
| 12 | InvDate | datetime | NULL | Ngày hóa đơn |
| 13 | InvSeries | nvarchar(20) | NULL | Ký hiệu hóa đơn |
| 14 | AccountNumber | nvarchar(20) | NULL | Số TK |
| 15 | AccountName | nvarchar(128) | NULL | Tên TK |
| 16 | CorrespondingAccountNumber | nvarchar(20) | NULL | TK đối ứng |
| 17 | **ExchangeRate** | decimal | NOT NULL | Tỷ giá |
| 18 | CurrencyID | nvarchar(3) | NULL | Mã tiền tệ |
| 19 | UnitID | uniqueidentifier | NULL | Đơn vị tính |
| 20 | UnitPriceOC | decimal | NOT NULL | Đơn giá NT |
| 21 | UnitPrice | decimal | NOT NULL | Đơn giá VND |
| 22 | Quantity | decimal | NOT NULL | Số lượng |
| 23 | **DebitAmountOC** | decimal | NOT NULL | PS Nợ NT |
| 24 | **DebitAmount** | decimal | NOT NULL | PS Nợ VND |
| 25 | **CreditAmountOC** | decimal | NOT NULL | PS Có NT |
| 26 | **CreditAmount** | decimal | NOT NULL | PS Có VND |
| 27 | JournalMemo | nvarchar(255) | NULL | Diễn giải |
| 28 | Description | nvarchar(255) | NULL | Mô tả |
| 29 | DueDate | datetime | NULL | Ngày đáo hạn |
| 30 | OrganizationUnitID | uniqueidentifier | NULL | FK → OrganizationUnit |
| 31 | **AccountObjectID** | uniqueidentifier | NULL | FK → AccountObject |
| 32 | AccountObjectCode | nvarchar(25) | NULL | Mã đối tượng |
| 33 | AccountObjectName | nvarchar(128) | NULL | Tên đối tượng |
| 34 | AccountObjectNameDI | nvarchar(128) | NULL | Tên ĐT (đã bỏ dấu) |
| 35 | AccountObjectTaxCode | nvarchar(50) | NULL | MST |
| 36 | AccountObjectAddress | nvarchar(255) | NULL | Địa chỉ |
| 37 | AccountObjectAddressDI | nvarchar(255) | NULL | Địa chỉ (bỏ dấu) |
| 38 | EmployeeID | uniqueidentifier | NULL | FK → AccountObject |
| 39 | EmployeeCode | nvarchar(25) | NULL | Mã nhân viên |
| 40 | EmployeeName | nvarchar(128) | NULL | Tên nhân viên |
| 41 | OrderID | uniqueidentifier | NULL | Đơn hàng |
| 42 | JobID | uniqueidentifier | NULL | Công việc |
| 43 | ContractID | uniqueidentifier | NULL | Hợp đồng |
| 44 | ContractSignDate | datetime | NULL | Ngày ký HĐ |
| 45 | ContractCode | nvarchar(50) | NULL | Số HĐ |
| 46 | ContractName | nvarchar(255) | NULL | Tên HĐ |
| 47 | ListItemID | uniqueidentifier | NULL | Danh mục tùy chọn |
| 48 | BudgetItemID | uniqueidentifier | NULL | Khoản mục NS |
| 49 | ProjectWorkID | uniqueidentifier | NULL | Công trình |
| 50 | PaymentTermID | uniqueidentifier | NULL | Điều khoản TT |
| 51 | InventoryItemID | uniqueidentifier | NULL | Vật tư hàng hóa |
| 52 | InventoryItemCode | nvarchar(25) | NULL | Mã VTHH |
| 53 | InventoryItemName | nvarchar(255) | NULL | Tên VTHH |
| 54 | PUContractID | uniqueidentifier | NULL | HĐ mua |
| 55 | PUSignDate | datetime | NULL | Ngày ký HĐ mua |
| 56 | PUContractCode | nvarchar(50) | NULL | Số HĐ mua |
| 57 | PUContractName | nvarchar(255) | NULL | Tên HĐ mua |
| 58 | RefTypeName | nvarchar(100) | NULL | Tên loại chứng từ |
| 59 | IsPostToManagementBook | bit | NOT NULL | Hạch toán sổ quản trị? |
| 60 | RefOrder | int | NULL | Thứ tự CT |
| 61 | SortOrder | int | NULL | Thứ tự dòng |
| 62 | IsUpdateRedundant | bit | NOT NULL | |
| 63 | PUOrderRefID | uniqueidentifier | NULL | Đơn hàng mua |
| 64 | MainUnitID | uniqueidentifier | NULL | ĐVT chính |
| 65 | MainUnitPrice | decimal | NOT NULL | |
| 66 | MainQuantity | decimal | NOT NULL | |
| 67 | MainConvertRate | decimal | NOT NULL | |
| 68 | ExchangeRateOperator | nvarchar(3) | NOT NULL | |
| 69 | DocumentIncluded | nvarchar(255) | NULL | |
| 70 | DetailPostOrder | int | NULL | |
| 71 | MainUnitPriceOC | decimal | NULL | |
| 72 | CashOutExchangeRateLedger | decimal | NULL | |
| 73 | BusinessType | int | NULL | |

---

### 2.3 GLVoucher — Chứng từ tổng hợp (54 cột)

**Mô tả**: Chứng từ kế toán tổng hợp (bút toán thủ công, kết chuyển, phân bổ...). Đây là chứng từ "gốc" của phân hệ GL.

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **RefID** | uniqueidentifier | NOT NULL | PK |
| 2 | **RefType** | int | NOT NULL | Loại chứng từ |
| 3 | **RefDate** | datetime | NOT NULL | Ngày chứng từ |
| 4 | **PostedDate** | datetime | NOT NULL | Ngày hạch toán |
| 5 | RefNoFinance | nvarchar(20) | NULL | Số CT (tài chính) |
| 6 | RefNoManagement | nvarchar(20) | NULL | Số CT (quản trị) |
| 7 | **IsPostedFinance** | bit | NOT NULL | Đã hạch toán TC? |
| 8 | **IsPostedManagement** | bit | NOT NULL | Đã hạch toán QT? |
| 9 | AccountObjectID | uniqueidentifier | NULL | FK → AccountObject |
| 10 | AccountObjectName | nvarchar(128) | NULL | |
| 11 | AccountObjectAddress | nvarchar(255) | NULL | |
| 12 | AccountObjectContactName | nvarchar(128) | NULL | |
| 13 | ReasonTypeID | int | NULL | Loại lý do |
| 14 | JournalMemo | nvarchar(255) | NULL | Diễn giải |
| 15 | DocumentIncluded | nvarchar(255) | NULL | CT kèm theo |
| 16 | CurrencyID | nvarchar(3) | NULL | FK → CCY |
| 17 | ExchangeRate | decimal | NULL | Tỷ giá |
| 18 | **TotalAmountOC** | decimal | NOT NULL | Tổng tiền NT |
| 19 | **TotalAmount** | decimal | NOT NULL | Tổng tiền VND |
| 20 | BranchID | uniqueidentifier | NULL | FK → OrganizationUnit |
| 21 | EmployeeID | uniqueidentifier | NULL | FK → AccountObject |
| 22 | EditVersion | timestamp | NULL | |
| 23 | DisplayOnBook | int | NOT NULL | |
| 24 | RefOrder | int | NOT NULL | |
| 25 | CreatedDate | datetime | NULL | |
| 26 | CreatedBy | nvarchar(50) | NULL | |
| 27 | ModifiedDate | datetime | NULL | |
| 28 | ModifiedBy | nvarchar(50) | NULL | |
| 29 | DebitAccount | nvarchar(20) | NULL | TK Nợ mặc định |
| 30 | CreditAccount | nvarchar(20) | NULL | TK Có mặc định |
| 31 | IsImportVAT | bit | NOT NULL | |
| 32 | IsSpecialVAT | bit | NOT NULL | |
| 33 | IsEnvironmentVAT | bit | NOT NULL | |
| 34 | IsVAT | bit | NOT NULL | |
| 35-44 | CustomField1-10 | nvarchar(255) | NULL | Trường tùy chỉnh |
| 45-54 | ... | ... | ... | Các cột bổ sung |

**FK**:
- `FK_GLVoucher_AccountObject` → AccountObject
- `FK_GLVoucher_CCY` → CCY
- `FK_GLVoucher_CreditAccount` → Account (CreditAccount → AccountNumber)
- `FK_GLVoucher_DebitAccount` → Account (DebitAccount → AccountNumber)
- `FK_GLVoucher_EmployeeID` → AccountObject (EmployeeID)
- `FK_GLVoucher_OrganizationUnit` → OrganizationUnit (BranchID)

---

### 2.4 GLVoucherDetail — Chi tiết chứng từ tổng hợp (66 cột)

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **RefDetailID** | uniqueidentifier | NOT NULL | PK |
| 2 | **RefID** | uniqueidentifier | NOT NULL | FK → GLVoucher |
| 3 | Description | nvarchar(255) | NULL | Diễn giải |
| 4 | **DebitAccount** | nvarchar(20) | NULL | TK Nợ |
| 5 | **CreditAccount** | nvarchar(20) | NULL | TK Có |
| 6 | **AmountOC** | decimal | NOT NULL | Số tiền NT |
| 7 | **Amount** | decimal | NOT NULL | Số tiền VND |
| 8 | AccountObjectID | uniqueidentifier | NULL | FK → AccountObject |
| 9 | ... | ... | ... | (tương tự GeneralLedger) |

---

### 2.5 Các bảng GLVoucherDetail* mở rộng

| Bảng | Số cột | Mô tả |
|------|--------|-------|
| `GLVoucherDetailAdvancedPayment` | 8 | Chi tiết tạm ứng |
| `GLVoucherDetailDebtPayment` | 21 | Chi tiết thanh toán công nợ |
| `GLVoucherDetailExpenses` | 6 | Chi tiết chi phí |
| `GLVoucherDetailExpensesAllocation` | 11 | Phân bổ chi phí |
| `GLVoucherCrossEntryDetail` | 49 | Bút toán chéo (cross entry) |
| `GLParalellVoucher` | 5 | Chứng từ song song |
| `ComparisonReport` | ? | Báo cáo so sánh |
| `OpeningAccountEntry` | ? | Bút toán đầu kỳ |

### 2.6 PurchaseLedger — Sổ nhật ký mua hàng (87 cột)

Cấu trúc tương tự GeneralLedger, bổ sung thêm các cột đặc thù mua hàng.

### 2.7 SaleLedger — Sổ nhật ký bán hàng (90 cột)

Cấu trúc tương tự GeneralLedger, bổ sung thêm các cột đặc thù bán hàng.

### 2.8 InventoryLedger — Sổ nhật ký kho (86 cột)

Cấu trúc tương tự GeneralLedger, bổ sung thêm các cột đặc thù kho.

### 2.9 TaxLedger — Sổ cái thuế 🆕 (16 mapping)

**Mô tả**: Sổ cái theo dõi thuế GTGT đầu vào/đầu ra. Được phát hiện khi phân tích SYSPostMappingRow.

**Nguồn dữ liệu**: Từ 8 loại chứng từ:
| Chứng từ gốc | Điều kiện |
|-------------|-----------|
| BAWithDraw → BAWithdrawDetailImportVAT | DebitAccount NOT LIKE '133%' |
| BAWithDraw → BAWithDrawDetailTax | — |
| CAPayment → CAPaymentDetailImportVAT | DebitAccount NOT LIKE '133%' |
| CAPayment → CAPaymentDetailTax | — |
| PUInvoice → PUInvoiceDetail | RefType=3400, IncludeInvoice=0 |
| PUInvoice → PUVoucherDetail | RefType=3400, IncludeInvoice=1 |
| PUInvoice → PUDiscountDetail | RefType=3402 |
| PUInvoice → SAReturnDetail | RefType=3403 (hóa đơn điều chỉnh) |
| SAInvoice → SAInvoiceDetail | IncludeInvoice=0 |
| SAInvoice → SAVoucherDetail | RefType IN (3560,3561), IncludeInvoice=1 |
| SAInvoice → SADiscountDetail | RefType=3565, IncludeInvoice=1 |
| SAInvoice → PUReturnDetail | RefType=3564 |
| PUService → PUServiceDetail | IncludeInvoice=1 |
| PUVoucher → PUVoucherDetail | Có DeductionDebitAccount LIKE '133%' |
| GLVoucher → GLVoucherDetail | RefType=4015 |
| GLVoucher → GLVoucherDetailTax | — |

### 2.10 SupplyLedger — Sổ cái CCDC (Công cụ dụng cụ) 🆕 (5 mapping)

**Mô tả**: Sổ cái theo dõi CCDC. Phân hệ **SU (Supply)** chưa được khảo sát riêng.

**Nguồn dữ liệu**: Từ 5 loại chứng từ SU:
| Chứng từ | Mô tả nghiệp vụ |
|----------|----------------|
| SUIncrement → SUIncrementDetailDepartment | Ghi tăng CCDC (mua, cấp phát) |
| SUDecrement → SUDecrementDetail | Ghi giảm CCDC (báo hỏng, mất) |
| SUTransfer → SUTransferDetail | Chuyển CCDC giữa các bộ phận |
| SUAdjustment → SUAdjustmentDetail | Điều chỉnh CCDC |
| SUAllocation → SUAllocationDetailExpense | Phân bổ giá trị CCDC |

> 💡 **SU (Supply)** là phân hệ con quản lý CCDC với 5 nghiệp vụ chính. Có thể bổ sung thành file `15-su-supply.md` nếu cần.

---

## 3. SƠ ĐỒ QUAN HỆ

```mermaid
erDiagram
    GLVoucher ||--o{ GLVoucherDetail : "RefID"
    GLVoucher ||--o{ GLVoucherDetailAdvancedPayment : "RefID"
    GLVoucher ||--o{ GLVoucherDetailDebtPayment : "RefID"
    GLVoucher ||--o{ GLVoucherDetailExpenses : "RefID"
    GLVoucher ||--o{ GLVoucherCrossEntryDetail : "RefID"
    
    GLVoucher }o--|| AccountObject : "AccountObjectID"
    GLVoucher }o--|| CCY : "CurrencyID"
    GLVoucher }o--|| Account : "DebitAccount → AccountNumber"
    GLVoucher }o--|| Account : "CreditAccount → AccountNumber"
    GLVoucher }o--|| OrganizationUnit : "BranchID"
    
    GeneralLedger }o--|| Account : "AccountNumber"
    GeneralLedger }o--|| AccountObject : "AccountObjectID"
    
    AccountObjectLedger }o--|| AccountObject : "AccountObjectID"
    AccountObjectLedger }o--|| Account : "AccountNumber"
```

---

## 4. VIEW LIÊN QUAN

| View | Mô tả |
|------|-------|
| `View_GLVoucher` | View chứng từ tổng hợp |
| `View_Post_AllMasterVoucher` | Tất cả chứng từ đã hạch toán |
| `View_ProcessUnPosted` | Chứng từ chưa hạch toán |
| `View_ProcessUnPosted_Voucher` | Chi tiết CT chưa hạch toán |
| `View_OpeningAccountEntry` | Bút toán đầu kỳ |
| `View_RelationVoucher` | Quan hệ giữa các chứng từ |
| `View_VoucherReference` | Tham chiếu chứng từ |

---

## 5. FUNCTION LIÊN QUAN

| Function | Mô tả |
|----------|-------|
| `Func_Post_GetDataFor_PostVoucher` | Lấy dữ liệu để hạch toán |
| `Func_Post_GetDataFor_PostBatch` | Hạch toán hàng loạt |
| `Func_Post_GetDataFor_PostByRefIDList` | Hạch toán theo danh sách RefID |
| `Func_Post_GetDataFor_PostByMasterTableNameAndRefIDList` | Hạch toán theo bảng Master |
| `Func_Post_GetDataFor_Rebuild` | Xây dựng lại sổ cái |
| `Func_Post_GetDataFor_None` | Dữ liệu chưa hạch toán |
| `Func_Post_GetRelationRefIDFromVoucherRefID` | Lấy quan hệ CT → bút toán |
| `Func_Post_GetRelationRefIDFromVoucherRefID_TAX` | Lấy quan hệ CT → thuế |
| `Func_Post_GetSelectColumnForALLMaster` | Lấy danh sách cột cho post |
| `Func_GetScriptUnpostForRebuild` | Script hủy hạch toán |
| `Func_GLR_GetB01_DN` | Báo cáo B01 (Bảng CĐKT) |
| `Func_GLR_GetB02_DN` | Báo cáo B02 (KQKD) |
| `Func_GLR_GetB03_DN` | Báo cáo B03 (LCTT) |
| `Func_GLR_GetB09_DN` | Báo cáo B09 (Thuyết minh) |
| `Func_GLR_GetF01` | Báo cáo F01 (Tờ khai thuế) |
| `Func_GetData_Ledger_FinanceReport` | Dữ liệu sổ cái báo cáo TC |
| `Func_GLU_GetPaidAmountForDebtVoucher` | Số tiền đã trả theo CT nợ |
| `Func_GLU_GetPaidAmountForPayVoucher` | Số tiền đã trả theo CT chi |

---

## 6. LUỒNG NGHIỆP VỤ

```
QUY TRÌNH HẠCH TOÁN:

1. Tạo chứng từ gốc (CAReceipt, PUInvoice, SAVoucher...)
   ↓
2. Kiểm tra điều kiện hạch toán
   ↓
3. Gọi Func_Post_* để lấy dữ liệu cần hạch toán
   ↓
4. Insert vào GeneralLedger:
   - Mỗi dòng detail → 2 dòng GL (Nợ/Có)
   - RefType = loại chứng từ gốc
   - RefID = ID chứng từ gốc
   ↓
5. Insert vào AccountObjectLedger (nếu có đối tượng):
   - Theo dõi công nợ chi tiết
   - EntryType = 1 (Nợ) hoặc 2 (Có)
   ↓
6. Insert vào PurchaseLedger/SaleLedger/InventoryLedger (nếu liên quan)
   ↓
7. Update trạng thái IsPosted = 1 trên chứng từ gốc

HỦY HẠCH TOÁN:
1. Gọi Func_GetScriptUnpostForRebuild
2. Xóa dòng trong GeneralLedger (theo RefID + RefType)
3. Xóa dòng trong AccountObjectLedger
4. Update IsPosted = 0
```

---

## 7. GHI CHÚ ĐẶC BIỆT

1. **GeneralLedger là bảng append-only** — Không nên UPDATE trực tiếp, chỉ INSERT/DELETE khi hạch toán/hủy hạch toán.

2. **Cơ chế kép (Dual Posting)**: Mỗi chứng từ có thể hạch toán riêng cho sổ Tài chính (IsPostedFinance) và sổ Quản trị (IsPostedManagement).

3. **OC vs VND**: Mọi bút toán đều lưu cả AmountOC (nguyên tệ) và Amount (quy đổi VND), kèm ExchangeRate và CurrencyID.

4. **AccountObjectLedger dư thừa dữ liệu**: Chứa cả AccountObjectCode, AccountObjectName... để tối ưu truy vấn báo cáo, không cần JOIN.

5. **RefType Enum**: Cần xác định bảng mapping RefType → Tên phân hệ để hiểu đầy đủ luồng dữ liệu.

6. **Hạch toán qua Function**: Không INSERT trực tiếp vào GeneralLedger mà thông qua các Func_Post_*. Đây là cơ chế bảo vệ toàn vẹn dữ liệu.

---

> **File tiếp theo**: [03-CA: Tiền mặt](03-ca-cash.md)
