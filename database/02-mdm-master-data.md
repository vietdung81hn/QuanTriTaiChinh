# 02-MDM: Danh Mục Gốc (Master Data Management)

> **Phân hệ**: Hệ thống tài khoản, đối tượng, nhóm đối tượng
> **Prefix**: `Account`, `AccountObject`
> **Số bảng**: 8 | **Tổng số cột**: ~224
> **Ngày khảo sát**: 2026-05-01

---

## 1. TỔNG QUAN

Phân hệ Danh mục gốc là nền tảng của toàn bộ hệ thống kế toán. Mọi chứng từ, sổ sách đều tham chiếu đến các bảng trong phân hệ này.

### Vai trò trong hệ thống:
- **Account**: Hệ thống tài khoản kế toán — xương sống của mọi bút toán
- **AccountObject**: Đối tượng kế toán (khách hàng, nhà cung cấp, nhân viên...)
- **AccountObjectGroup**: Nhóm đối tượng (phân loại khách hàng/NCC)
- **AccountDefault**: Cấu hình tài khoản mặc định theo loại chứng từ
- **AccountTransfer**: Cấu hình chuyển khoản nội bộ
- **AccountObjectBankAccount**: Tài khoản ngân hàng của đối tượng
- **AccountObjectShippingAddress**: Địa chỉ giao hàng của đối tượng
- **AccountObjectLedger**: Sổ chi tiết công nợ theo đối tượng (73 cột)

---

## 2. DANH SÁCH BẢNG

### 2.1 Account — Hệ thống tài khoản kế toán

**Mô tả**: Bảng danh mục tài khoản kế toán. Hỗ trợ cấu trúc cây (ParentID). 235 tài khoản đã được khai báo sẵn.

**Dữ liệu**: 235 records (có sẵn)

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **AccountID** | uniqueidentifier | NOT NULL | Khóa chính (PK) |
| 2 | **AccountNumber** | nvarchar(20) | NOT NULL | Số hiệu tài khoản (VD: 111, 112, 131...) |
| 3 | **AccountName** | nvarchar(128) | NOT NULL | Tên tài khoản tiếng Việt |
| 4 | AccountNameEnglish | nvarchar(128) | NULL | Tên tiếng Anh |
| 5 | Description | nvarchar(255) | NULL | Diễn giải |
| 6 | ParentID | uniqueidentifier | NULL | FK → Account (cấu trúc cây) |
| 7 | MISACodeID | nvarchar(100) | NULL | Mã MISA tương ứng |
| 8 | Grade | int | NULL | Cấp bậc tài khoản |
| 9 | **IsParent** | bit | NOT NULL | Là tài khoản cha? |
| 10 | **AccountCategoryKind** | int | NOT NULL | Loại tài khoản (enum) |
| 11 | **IsPostableInForeignCurrency** | bit | NOT NULL | Cho phép hạch toán ngoại tệ |
| 12 | **DetailByAccountObject** | bit | NOT NULL | Chi tiết theo đối tượng |
| 13 | AccountObjectType | int | NULL | Loại đối tượng (nếu DetailByAccountObject=1) |
| 14 | **DetailByBankAccount** | bit | NOT NULL | Chi tiết theo tài khoản ngân hàng |
| 15 | **DetailByJob** | bit | NOT NULL | Chi tiết theo công việc/vụ việc |
| 16 | DetailByJobKind | int | NULL | Kiểu chi tiết công việc |
| 17 | **DetailByProjectWork** | bit | NOT NULL | Chi tiết theo công trình/dự án |
| 18 | DetailByProjectWorkKind | int | NULL | Kiểu chi tiết dự án |
| 19 | **DetailByOrder** | bit | NOT NULL | Chi tiết theo đơn hàng |
| 20 | DetailByOrderKind | int | NULL | Kiểu chi tiết đơn hàng |
| 21 | **DetailByContract** | bit | NOT NULL | Chi tiết theo hợp đồng |
| 22 | DetailByContractKind | int | NULL | Kiểu chi tiết hợp đồng |
| 23 | **DetailByExpenseItem** | bit | NOT NULL | Chi tiết theo khoản mục chi phí |
| 24 | DetailByExpenseItemKind | int | NULL | Kiểu chi tiết khoản mục CP |
| 25 | **DetailByDepartment** | bit | NOT NULL | Chi tiết theo phòng ban |
| 26 | DetailByDepartmentKind | int | NULL | Kiểu chi tiết phòng ban |
| 27 | **DetailByListItem** | bit | NOT NULL | Chi tiết theo danh mục tùy chọn |
| 28 | DetailByListItemKind | int | NULL | Kiểu chi tiết danh mục |
| 29 | **Inactive** | bit | NOT NULL | Ngừng sử dụng? |
| 30 | CreatedDate | datetime | NULL | Ngày tạo |
| 31 | CreatedBy | nvarchar(50) | NULL | Người tạo |
| 32 | ModifiedDate | datetime | NULL | Ngày sửa |
| 33 | ModifiedBy | nvarchar(50) | NULL | Người sửa |
| 34 | SortMISACodeID | nvarchar(100) | NULL | Mã sắp xếp MISA |
| 35 | **DetailByPUContract** | bit | NOT NULL | Chi tiết theo hợp đồng mua |
| 36 | DetailByPUContractKind | int | NULL | Kiểu chi tiết hợp đồng mua |

**Cơ chế chi tiết hóa (DetailBy*)**:
Mỗi tài khoản có thể yêu cầu chi tiết hóa theo 11 đối tượng khác nhau (AccountObject, BankAccount, Job, ProjectWork, Order, Contract, ExpenseItem, Department, ListItem, PUContract). Các bit này quy định khi hạch toán vào tài khoản, bắt buộc phải chọn đối tượng chi tiết tương ứng.

---

### 2.2 AccountObject — Đối tượng kế toán

**Mô tả**: Danh mục đối tượng (khách hàng, nhà cung cấp, nhân viên, đối tượng khác). Mỗi đối tượng thuộc một AccountObjectGroup.

**Dữ liệu**: 0 records (chưa có dữ liệu)

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **AccountObjectID** | uniqueidentifier | NOT NULL | Khóa chính (PK) |
| 2 | **AccountObjectCode** | nvarchar(25) | NOT NULL | Mã đối tượng |
| 3 | AccountObjectName | nvarchar(128) | NULL | Tên đối tượng |
| 4 | Gender | int | NULL | Giới tính (0=Nam, 1=Nữ) |
| 5 | BirthDate | datetime | NULL | Ngày sinh |
| 6 | BirthPlace | nvarchar(255) | NULL | Nơi sinh |
| 7 | AgreementSalary | decimal | NULL | Lương thỏa thuận |
| 8 | SalaryCoefficient | decimal | NULL | Hệ số lương |
| 9 | NumberOfDependent | int | NULL | Số người phụ thuộc |
| 10 | InsuranceSalary | decimal | NULL | Lương bảo hiểm |
| 11 | BankAccount | nvarchar(50) | NULL | Số tài khoản ngân hàng |
| 12 | BankName | nvarchar(128) | NULL | Tên ngân hàng |
| 13 | Address | nvarchar(255) | NULL | Địa chỉ |
| 14 | AccountObjectGroupList | nvarchar(max) | NULL | Danh sách nhóm (JSON/CSV) |
| 15 | AccountObjectGroupListCode | nvarchar(max) | NULL | Mã nhóm |
| 16 | CompanyTaxCode | nvarchar(50) | NULL | Mã số thuế công ty |
| 17 | Tel | nvarchar(50) | NULL | Điện thoại bàn |
| 18 | Mobile | nvarchar(50) | NULL | Di động |
| 19 | Fax | nvarchar(50) | NULL | Fax |
| 20 | EmailAddress | nvarchar(100) | NULL | Email |
| 21 | Website | nvarchar(100) | NULL | Website |
| 22 | PaymentTermID | uniqueidentifier | NULL | FK → PaymentTerm (điều khoản thanh toán) |
| 23 | MaximizeDebtAmount | decimal | NULL | Hạn mức công nợ tối đa |
| 24 | DueTime | int | NULL | Thời hạn thanh toán (ngày) |
| 25 | IdentificationNumber | nvarchar(20) | NULL | Số CMND/CCCD |
| 26 | IssueDate | datetime | NULL | Ngày cấp |
| 27 | IssueBy | nvarchar(120) | NULL | Nơi cấp |
| 28 | Country | nvarchar(100) | NULL | Quốc gia |
| 29 | ProvinceOrCity | nvarchar(100) | NULL | Tỉnh/Thành phố |
| 30 | District | nvarchar(100) | NULL | Quận/Huyện |
| 31 | WardOrCommune | nvarchar(100) | NULL | Phường/Xã |
| 32 | Prefix | nvarchar(60) | NULL | Danh xưng (Ông/Bà/Cty...) |
| 33 | ContactName | nvarchar(128) | NULL | Tên người liên hệ |
| 34 | ContactTitle | nvarchar(128) | NULL | Chức danh người liên hệ |
| 35 | ContactMobile | nvarchar(50) | NULL | ĐT người liên hệ |
| 36 | OtherContactMobile | nvarchar(50) | NULL | ĐT khác |
| 37 | ContactFixedTel | nvarchar(50) | NULL | ĐT bàn người liên hệ |
| 38 | ContactEmail | nvarchar(100) | NULL | Email người liên hệ |
| 39 | ContactAddress | nvarchar(255) | NULL | Địa chỉ liên hệ |

**FK**:
- `FK_AccountObject_AccountObject_EmployeeID` → AccountObject (EmployeeID → AccountObjectID)
- `FK_AccountObject_OrganizationUnit` → OrganizationUnit (OrganizationUnitID)
- `FK_AccountObject_OrganizationUnit_BranchID` → OrganizationUnit (BranchID)
- `FK_AccountObject_PaymentTerm` → PaymentTerm (PaymentTermID)

---

### 2.3 AccountObjectGroup — Nhóm đối tượng

**Mô tả**: Phân nhóm đối tượng (VD: Khách hàng VIP, NCC nguyên liệu, NCC dịch vụ...)

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **AccountObjectGroupID** | uniqueidentifier | NOT NULL | Khóa chính (PK) |
| 2 | **AccountObjectGroupCode** | nvarchar(25) | NOT NULL | Mã nhóm |
| 3 | AccountObjectGroupName | nvarchar(128) | NULL | Tên nhóm |
| 4 | AccountObjectType | int | NULL | Loại đối tượng (0=KH, 1=NCC, 2=NV...) |
| 5 | ParentID | uniqueidentifier | NULL | FK → AccountObjectGroup (cây) |
| 6 | IsParent | bit | NOT NULL | Là nhóm cha? |
| 7 | Grade | int | NULL | Cấp |
| 8 | Description | nvarchar(255) | NULL | Diễn giải |
| 9 | Inactive | bit | NOT NULL | Ngừng sử dụng? |
| 10 | CreatedDate | datetime | NULL | |
| 11 | CreatedBy | nvarchar(50) | NULL | |
| 12 | ModifiedDate | datetime | NULL | |
| 13 | ModifiedBy | nvarchar(50) | NULL | |

---

### 2.4 AccountDefault — Tài khoản mặc định

**Mô tả**: Cấu hình tài khoản mặc định cho từng loại chứng từ. VD: Phiếu thu luôn mặc định Nợ TK 111.

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **AccountDefaultID** | uniqueidentifier | NOT NULL | PK |
| 2 | **RefType** | int | NOT NULL | Loại chứng từ (enum) |
| 3 | RefTypeName | nvarchar(255) | NULL | Tên loại chứng từ |
| 4 | **VoucherType** | int | NOT NULL | Loại phiếu |
| 5 | **ColumnName** | nvarchar(50) | NOT NULL | Tên cột (DebitAccount/CreditAccount) |
| 6 | ColumnCaption | nvarchar(100) | NULL | Tiêu đề hiển thị |
| 7 | FilterCondition | nvarchar(max) | NULL | Điều kiện lọc |
| 8 | DefaultValue | nvarchar(20) | NULL | Giá trị mặc định (số TK) |
| 9 | SortOrder | int | NULL | Thứ tự |
| 10 | CreatedDate | datetime | NULL | |
| 11 | CreatedBy | nvarchar(50) | NULL | |
| 12 | ModifiedDate | datetime | NULL | |
| 13 | ModifiedBy | nvarchar(50) | NULL | |

**FK**: `FK_AccountDefault_Account` → Account (DefaultValue → AccountNumber)

---

### 2.5 AccountTransfer — Chuyển khoản nội bộ

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **AccountTransferID** | uniqueidentifier | NOT NULL | PK |
| 2 | RefType | int | NULL | Loại chứng từ |
| 3 | FromAccount | nvarchar(20) | NULL | TK nguồn |
| 4 | ToAccount | nvarchar(20) | NULL | TK đích |
| 5 | Description | nvarchar(255) | NULL | Diễn giải |
| 6 | SortOrder | int | NULL | Thứ tự |

**FK**: `FK_AccountTransfer_Account` → Account (ToAccount → AccountNumber)

---

### 2.6 AccountObjectBankAccount — TK ngân hàng của đối tượng

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **AccountObjectBankAccountID** | uniqueidentifier | NOT NULL | PK |
| 2 | **AccountObjectID** | uniqueidentifier | NOT NULL | FK → AccountObject |
| 3 | BankAccount | nvarchar(50) | NULL | Số tài khoản |
| 4 | BankName | nvarchar(255) | NULL | Tên ngân hàng |
| 5 | BranchName | nvarchar(255) | NULL | Chi nhánh |
| 6 | ProvinceOrCity | nvarchar(100) | NULL | Tỉnh/TP |

**FK**: `FK_AccountObjectBankAccount_AccountObject` → AccountObject

---

### 2.7 AccountObjectShippingAddress — Địa chỉ giao hàng

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **ShippingAddressID** | uniqueidentifier | NOT NULL | PK |
| 2 | **AccountObjectID** | uniqueidentifier | NOT NULL | FK → AccountObject |
| 3 | ShippingAddress | nvarchar(255) | NULL | Địa chỉ giao hàng |
| 4 | ContactName | nvarchar(128) | NULL | Người liên hệ |
| 5 | ContactMobile | nvarchar(50) | NULL | ĐT |
| 6 | IsDefault | bit | NULL | Mặc định? |
| 7 | SortOrder | int | NULL | |

**FK**: `FK_AccountObjectShippingAddress_AccountObject` → AccountObject

---

### 2.8 AccountObjectLedger — Sổ chi tiết công nợ đối tượng

> ⚠️ Bảng này THUỘC CẢ MDM VÀ GL — xem chi tiết tại [01-GL](01-gl-general-ledger.md)

---

## 3. SƠ ĐỒ QUAN HỆ

```mermaid
erDiagram
    Account ||--o{ Account : "ParentID"
    Account ||--o{ AccountDefault : "DefaultValue → AccountNumber"
    Account ||--o{ AccountTransfer : "ToAccount → AccountNumber"
    
    AccountObject ||--o{ AccountObject : "EmployeeID"
    AccountObject ||--o{ AccountObjectBankAccount : "AccountObjectID"
    AccountObject ||--o{ AccountObjectShippingAddress : "AccountObjectID"
    AccountObject }o--|| OrganizationUnit : "BranchID"
    AccountObject }o--|| OrganizationUnit : "OrganizationUnitID"
    AccountObject }o--|| PaymentTerm : "PaymentTermID"
    
    AccountObjectGroup ||--o{ AccountObjectGroup : "ParentID"
```

---

## 4. VIEW LIÊN QUAN

| View | Mô tả |
|------|-------|
| `View_DIAccountObject` | View đối tượng (71 cột) - tổng hợp từ AccountObject |
| `View_OPNAccountObject` | View số dư đầu kỳ đối tượng |
| `View_SYSDB_AccountObjectOnMaster` | Đối tượng trên chứng từ Master |

---

## 5. FUNCTION LIÊN QUAN

| Function | Mô tả |
|----------|-------|
| `Func_GetAccountObjectGroupChild_ByAccountObjectGroupID` | Lấy nhóm con |
| `Func_GetAccountObjectGroupListName` | Lấy danh sách tên nhóm |
| `Func_GetNewCode` | Sinh mã tự động |
| `Func_GetOPNAccountObject` | Lấy số dư đầu kỳ đối tượng |
| `Func_Account_FollowingCustomer` | Lấy TK theo dõi khách hàng |
| `Func_Account_FollowingSupplier` | Lấy TK theo dõi nhà cung cấp |

---

## 6. LUỒNG NGHIỆP VỤ

```
1. Khai báo danh mục:
   AccountObjectGroup → AccountObject → AccountObjectBankAccount

2. Cấu hình mặc định:
   AccountDefault quy định TK mặc định khi tạo chứng từ

3. Khi tạo chứng từ (CA/BA/PU/SA):
   - Chọn AccountObject → tự động điền Address, TaxCode, BankAccount
   - Chọn Account theo AccountDefault
   - Nếu Account có DetailBy* = 1 → bắt buộc chọn đối tượng tương ứng

4. Khi hạch toán:
   - Dữ liệu đổ về GeneralLedger + AccountObjectLedger
   - AccountObjectLedger theo dõi công nợ chi tiết
```

---

## 7. GHI CHÚ ĐẶC BIỆT

1. **Cột AccountNumber là UNIQUE** — dùng làm FK reference thay vì AccountID ở nhiều bảng (VD: AccountDefault.DefaultValue, AccountTransfer.ToAccount). Đây là pattern lạ: FK trỏ đến cột unique thay vì PK.

2. **Cấu trúc cây (Tree)**: Account và AccountObjectGroup đều có ParentID + IsParent + Grade. Cần hàm đệ quy để duyệt cây.

3. **DetailBy* flags**: 11 bit quy định chi tiết hóa bắt buộc. Khi xây dựng giao diện nhập liệu, cần đọc các bit này để hiển thị/ẩn các trường chi tiết.

4. **AccountObject đa năng**: Cùng 1 bảng lưu cả Khách hàng, Nhà cung cấp, Nhân viên — phân biệt qua AccountObjectType và AccountObjectGroupList.

5. **Audit columns chuẩn**: Tất cả bảng đều có CreatedDate, CreatedBy, ModifiedDate, ModifiedBy.

6. **Dữ liệu có sẵn**: Chỉ Account có 235 records. Các bảng khác trống → cần nhập liệu danh mục trước khi dùng.

---

> **File tiếp theo**: [01-GL: Kế toán tổng hợp](01-gl-general-ledger.md)
