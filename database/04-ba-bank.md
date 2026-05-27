# 04-BA: Ngân Hàng (Bank)

> **Phân hệ**: Nộp tiền, rút tiền, chuyển khoản nội bộ, đối chiếu ngân hàng
> **Prefix**: `BA`, `Bank`
> **Số bảng**: 17 | **Tổng số cột**: ~481
> **Ngày khảo sát**: 2026-05-01

---

## 1. TỔNG QUAN

Phân hệ Ngân hàng quản lý các giao dịch qua tài khoản ngân hàng: nộp tiền, rút tiền, chuyển khoản nội bộ giữa các TKNH, và đối chiếu số dư với sao kê ngân hàng.

### Vai trò trong hệ thống:
- **BADeposit**: Nộp tiền vào tài khoản ngân hàng
- **BAWithDraw**: Rút tiền khỏi tài khoản ngân hàng
- **BAInternalTransfer**: Chuyển khoản nội bộ (giữa các TKNH cùng công ty)
- **BAReconcile**: Đối chiếu số dư ngân hàng
- **Bank**: Danh mục ngân hàng
- **BankAccount**: Danh mục tài khoản ngân hàng của công ty

---

## 2. DANH SÁCH BẢNG

### 2.1 BADeposit — Nộp tiền ngân hàng (38 cột)

**Mô tả**: Chứng từ nộp tiền vào tài khoản ngân hàng. Cấu trúc tương tự CAReceipt nhưng có thêm BankAccountID.

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **RefID** | uniqueidentifier | NOT NULL | PK |
| 2 | **RefType** | int | NOT NULL | Loại |
| 3 | **RefDate** | datetime | NOT NULL | Ngày nộp |
| 4 | **PostedDate** | datetime | NOT NULL | Ngày hạch toán |
| 5 | RefNoFinance | nvarchar(20) | NULL | Số CT tài chính |
| 6 | RefNoManagement | nvarchar(20) | NULL | Số CT quản trị |
| 7 | **IsPostedFinance** | bit | NOT NULL | |
| 8 | **IsPostedManagement** | bit | NOT NULL | |
| 9 | AccountObjectID | uniqueidentifier | NULL | FK → AccountObject (người nộp) |
| 10 | AccountObjectName | nvarchar(128) | NULL | |
| 11 | AccountObjectAddress | nvarchar(255) | NULL | |
| 12 | **BankAccountID** | uniqueidentifier | NULL | FK → BankAccount (TKNH đích) |
| 13 | BankName | nvarchar(255) | NULL | Tên ngân hàng |
| 14 | ReasonTypeID | int | NULL | Loại lý do |
| 15 | JournalMemo | nvarchar(255) | NULL | Diễn giải |
| 16 | CurrencyID | nvarchar(3) | NULL | FK → CCY |
| 17 | ExchangeRate | decimal | NULL | Tỷ giá |
| 18 | **TotalAmountOC** | decimal | NOT NULL | Tổng tiền NT |
| 19 | **TotalAmount** | decimal | NOT NULL | Tổng tiền VND |
| 20 | EmployeeID | uniqueidentifier | NULL | FK → AccountObject |
| 21 | BranchID | uniqueidentifier | NULL | FK → OrganizationUnit |
| 22 | DisplayOnBook | int | NULL | |
| 23 | EditVersion | timestamp | NULL | |
| 24 | RefOrder | int | NOT NULL | |
| 25 | CreatedDate | datetime | NULL | |
| 26 | CreatedBy | nvarchar(50) | NULL | |
| 27 | ModifiedDate | datetime | NULL | |
| 28 | ModifiedBy | nvarchar(50) | NULL | |
| 29-38 | CustomField1-10 | nvarchar(255) | NULL | |

---

### 2.2 BADepositDetail — Chi tiết nộp tiền (70 cột)

**Mô tả**: Dòng chi tiết nộp tiền. Ghi Nợ TK tiền gửi NH (112)/Có TK đối ứng.

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **RefDetailID** | uniqueidentifier | NOT NULL | PK |
| 2 | **RefID** | uniqueidentifier | NOT NULL | FK → BADeposit |
| 3 | Description | nvarchar(255) | NULL | Diễn giải |
| 4 | DebitAccount | nvarchar(20) | NULL | TK Nợ (thường là 112) |
| 5 | CreditAccount | nvarchar(20) | NULL | TK Có |
| 6 | **AmountOC** | decimal | NOT NULL | Số tiền NT |
| 7 | **Amount** | decimal | NOT NULL | Số tiền VND |
| 8 | AccountObjectID | uniqueidentifier | NULL | FK → AccountObject |
| 9 | ListItemID | uniqueidentifier | NULL | |
| 10 | BudgetItemID | uniqueidentifier | NULL | |
| 11 | OrderID | uniqueidentifier | NULL | |
| 12 | ContractID | uniqueidentifier | NULL | |
| 13 | ProjectWorkID | uniqueidentifier | NULL | |
| 14 | ExpenseItemID | uniqueidentifier | NULL | |
| 15 | DebtAgreementID | uniqueidentifier | NULL | |
| 16 | SortOrder | int | NULL | |
| 17-26 | CustomField1-10 | nvarchar(255) | NULL | |
| 27 | PUContractID | uniqueidentifier | NULL | |
| 28 | JobID | uniqueidentifier | NULL | |
| 29 | OrganizationUnitID | uniqueidentifier | NULL | |
| 30 | UnResonableCost | bit | NOT NULL | |
| 31 | BusinessType | int | NULL | |
| 32 | PUOrderRefID | uniqueidentifier | NULL | |
| ... | ... | ... | ... | (còn ~38 cột tương tự CAReceiptDetail) |

---

### 2.3 BAWithDraw — Rút tiền ngân hàng

**Mô tả**: Chứng từ rút tiền khỏi TKNH. Cấu trúc TƯƠNG TỰ BADeposit.

---

### 2.4 BAWithDrawDetail — Chi tiết rút tiền

**Mô tả**: Cấu trúc TƯƠNG TỰ BADepositDetail, nhưng thường ghi Có TK 112/Nợ TK đối ứng.

---

### 2.5 BAInternalTransfer — Chuyển khoản nội bộ

**Mô tả**: Chuyển tiền giữa các tài khoản ngân hàng cùng công ty.

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **RefID** | uniqueidentifier | NOT NULL | PK |
| 2 | **RefType** | int | NOT NULL | |
| 3 | **RefDate** | datetime | NOT NULL | |
| 4 | **PostedDate** | datetime | NOT NULL | |
| 5 | RefNoFinance | nvarchar(20) | NULL | |
| 6 | RefNoManagement | nvarchar(20) | NULL | |
| 7 | **IsPostedFinance** | bit | NOT NULL | |
| 8 | **IsPostedManagement** | bit | NOT NULL | |
| 9 | **FromBankAccountID** | uniqueidentifier | NULL | FK → BankAccount (TK nguồn) |
| 10 | FromBankName | nvarchar(255) | NULL | |
| 11 | **ToBankAccountID** | uniqueidentifier | NULL | FK → BankAccount (TK đích) |
| 12 | ToBankName | nvarchar(255) | NULL | |
| 13 | JournalMemo | nvarchar(255) | NULL | |
| 14 | CurrencyID | nvarchar(3) | NULL | FK → CCY |
| 15 | ExchangeRate | decimal | NULL | |
| 16 | **TotalAmountOC** | decimal | NOT NULL | |
| 17 | **TotalAmount** | decimal | NOT NULL | |
| 18 | FeeAmountOC | decimal | NOT NULL | Phí chuyển tiền NT |
| 19 | FeeAmount | decimal | NOT NULL | Phí chuyển tiền VND |
| 20 | BranchID | uniqueidentifier | NULL | |
| 21 | EmployeeID | uniqueidentifier | NULL | |
| 22 | DisplayOnBook | int | NULL | |
| 23 | EditVersion | timestamp | NULL | |
| 24 | RefOrder | int | NOT NULL | |
| 25 | CreatedDate | datetime | NULL | |
| 26 | CreatedBy | nvarchar(50) | NULL | |
| 27 | ModifiedDate | datetime | NULL | |
| 28 | ModifiedBy | nvarchar(50) | NULL | |
| 29-38 | CustomField1-10 | nvarchar(255) | NULL | |

---

### 2.6 BAInternalTransferDetail — Chi tiết chuyển khoản nội bộ

Cấu trúc tương tự BADepositDetail.

---

### 2.7 BAReconcile — Đối chiếu ngân hàng

**Mô tả**: Biên bản đối chiếu số dư giữa sổ sách kế toán và sao kê ngân hàng.

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **RefID** | uniqueidentifier | NOT NULL | PK |
| 2 | BranchID | uniqueidentifier | NULL | |
| 3 | **BankAccountID** | uniqueidentifier | NULL | FK → BankAccount |
| 4 | **ReconcileDate** | datetime | NOT NULL | Ngày đối chiếu |
| 5 | **BalanceInBook** | decimal | NOT NULL | Số dư sổ sách |
| 6 | **BalanceInBank** | decimal | NOT NULL | Số dư ngân hàng |
| 7 | **DifferenceAmount** | decimal | NOT NULL | Chênh lệch |
| 8 | CurrencyID | nvarchar(3) | NULL | |
| 9 | IsExecuted | bit | NOT NULL | Đã xử lý? |
| 10 | ... | ... | ... | |

---

### 2.8 Bank — Danh mục ngân hàng

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **BankID** | uniqueidentifier | NOT NULL | PK |
| 2 | **BankCode** | nvarchar(25) | NOT NULL | Mã ngân hàng |
| 3 | BankName | nvarchar(255) | NULL | Tên ngân hàng |
| 4 | BICCode | nvarchar(20) | NULL | Mã BIC/SWIFT |
| 5 | Inactive | bit | NOT NULL | |
| 6 | CreatedDate | datetime | NULL | |
| 7 | CreatedBy | nvarchar(50) | NULL | |
| 8 | ModifiedDate | datetime | NULL | |
| 9 | ModifiedBy | nvarchar(50) | NULL | |

---

### 2.9 BankAccount — Tài khoản ngân hàng của công ty

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **BankAccountID** | uniqueidentifier | NOT NULL | PK |
| 2 | **BankID** | uniqueidentifier | NULL | FK → Bank |
| 3 | **BankAccountNumber** | nvarchar(50) | NOT NULL | Số tài khoản |
| 4 | BankAccountName | nvarchar(255) | NULL | Tên tài khoản |
| 5 | CurrencyID | nvarchar(3) | NULL | FK → CCY (loại tiền) |
| 6 | BranchName | nvarchar(255) | NULL | Chi nhánh mở TK |
| 7 | AccountNumber2 | nvarchar(20) | NULL | TK kế toán (1121, 1122...) |
| 8 | IsDefault | bit | NULL | TK mặc định? |
| 9 | Inactive | bit | NOT NULL | |
| 10 | ... | ... | ... | |

---

### 2.10 Các bảng BA còn lại

| Bảng | Mô tả |
|------|-------|
| `BADepositWithdrawList` (101 cột) | Danh sách giao dịch gửi/rút |
| `BAReconcileTemporaryPaymentVoucher` | Phiếu chi tạm thời đối chiếu |
| `BAReconcileTemporaryReceiptVoucher` | Phiếu thu tạm thời đối chiếu |
| `BAWithdrawDetailImportMultiTax` | Chi tiết thuế khi rút tiền |
| `BAWithdrawDetailImportVAT` | Chi tiết VAT khi rút tiền |
| `BAWithdrawDetailPersonalIncomeTax` | Chi tiết TNCN khi rút |
| `BAWithdrawDetailSalary` | Chi tiết lương khi rút |
| `BAWithdrawDetailTax` | Chi tiết thuế chung |

---

## 3. SƠ ĐỒ QUAN HỆ

```mermaid
erDiagram
    Bank ||--o{ BankAccount : "BankID"
    
    BADeposit ||--o{ BADepositDetail : "RefID"
    BAWithDraw ||--o{ BAWithDrawDetail : "RefID"
    BAInternalTransfer ||--o{ BAInternalTransferDetail : "RefID"
    
    BADeposit }o--|| BankAccount : "BankAccountID"
    BADeposit }o--|| AccountObject : "AccountObjectID"
    BADeposit }o--|| CCY : "CurrencyID"
    
    BAWithDraw }o--|| BankAccount : "BankAccountID"
    BAWithDraw }o--|| AccountObject : "AccountObjectID"
    
    BAInternalTransfer }o--|| BankAccount : "FromBankAccountID"
    BAInternalTransfer }o--|| BankAccount : "ToBankAccountID"
    
    BAReconcile }o--|| BankAccount : "BankAccountID"
    
    BADepositWithdrawList }o--|| BADeposit : "RefID"
    BADepositWithdrawList }o--|| BAWithDraw : "RefID"
```

---

## 4. VIEW LIÊN QUAN

| View | Mô tả |
|------|-------|
| `View_BA_AllBankAccount` | Tất cả tài khoản ngân hàng |
| `View_BADepositWithDraw` | Tổng hợp nộp/rút |
| `View_BAWithDraw` | View rút tiền |
| `View_SYSDB_AllBankAccount` | View hệ thống TKNH |

---

## 5. LUỒNG NGHIỆP VỤ

```
1. Nộp tiền NH (BADeposit):
   - Chọn BankAccount (TKNH nhận tiền)
   - Nhập các dòng BADepositDetail:
     + DebitAccount = 112 (TK tiền gửi NH)
     + CreditAccount = TK nguồn (111, 131...)
   - Lưu → hạch toán

2. Rút tiền NH (BAWithDraw):
   - Chọn BankAccount (TKNH rút tiền)
   - Nhập BAWithDrawDetail:
     + CreditAccount = 112
     + DebitAccount = TK đích (111, 331...)

3. Chuyển khoản nội bộ (BAInternalTransfer):
   - Chọn FromBankAccountID và ToBankAccountID
   - Hệ thống tự sinh bút toán:
     + Nợ 112 (TK đích) / Có 112 (TK nguồn)
   - FeeAmount: phí chuyển tiền

4. Đối chiếu (BAReconcile):
   - Chọn BankAccount
   - Nhập BalanceInBook và BalanceInBank
   - Tự động tính DifferenceAmount
   - Tạo phiếu thu/chi tạm thời nếu có chênh lệch
```

---

## 6. GHI CHÚ ĐẶC BIỆT

1. **Pattern Master-Detail giống CA**: BA thừa hưởng cấu trúc từ CA (RefID, RefType, RefDate...).

2. **BAInternalTransfer đặc thù**: Có FromBankAccountID + ToBankAccountID, FeeAmount.

3. **BAReconcile là quy trình 2 bước**: Đối chiếu → phát hiện chênh lệch → tạo phiếu tạm thời → xử lý → hoàn thành.

4. **BADepositWithdrawList (101 cột)**: Bảng tổng hợp lớn, có thể là bảng trung gian cho báo cáo.

5. **BankAccount.AccountNumber2**: Liên kết với Account.AccountNumber (TK 112*), cho phép tự động ánh xạ TKNH → TK kế toán.

---

> **File tiếp theo**: [05-PU: Mua hàng](05-pu-purchase.md)
