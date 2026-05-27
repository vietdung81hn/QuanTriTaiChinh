# 09-Debt: Công Nợ (Debt Management)

> **Phân hệ**: Quản lý công nợ phải thu, phải trả, thỏa thuận nợ, kỳ hạn thanh toán
> **Prefix**: `Debt`
> **Số bảng**: 5 | **Tổng số cột**: ~52
> **Ngày khảo sát**: 2026-05-01

---

## 1. TỔNG QUAN

Phân hệ Công nợ quản lý các thỏa thuận nợ (vay, cho vay), danh sách thu hồi/thanh toán nợ, và kỳ hạn thanh toán. Đây là phân hệ nhỏ nhưng quan trọng cho quản lý dòng tiền.

### Vai trò trong hệ thống:
- **DebtAgreement**: Thỏa thuận nợ (hợp đồng vay, cho vay)
- **DebtList**: Danh sách đối tượng cần thu hồi/thanh toán nợ
- **DebtListDetail**: Chi tiết từng đối tượng trong danh sách
- **DebtListDetailVoucher**: Chứng từ liên quan đến công nợ
- **DebtPeriod**: Kỳ hạn thanh toán nợ

---

## 2. DANH SÁCH BẢNG

### 2.1 DebtAgreement — Thỏa thuận nợ (16 cột)

**Mô tả**: Hợp đồng/thỏa thuận vay hoặc cho vay. Ghi nhận số tiền, lãi suất, kỳ hạn.

**Dữ liệu**: 0 records

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **DebtAgreementID** | uniqueidentifier | NOT NULL | PK |
| 2 | DebtAgreementCode | nvarchar(?) | NULL | Mã thỏa thuận nợ |
| 3 | **AgreementDate** | datetime | NULL | Ngày thỏa thuận |
| 4 | DebtDate | datetime | NULL | Ngày phát sinh nợ |
| 5 | CurrencyID | nvarchar(3) | NULL | FK → CCY |
| 6 | **Amount** | decimal | NULL | Số tiền nợ |
| 7 | Interest | decimal | NULL | Lãi suất (%) |
| 8 | OverdueInterest | decimal | NULL | Lãi suất quá hạn (%) |
| 9 | BankID | uniqueidentifier | NULL | FK → Bank |
| 10 | AccountObjectID | uniqueidentifier | NULL | FK → AccountObject (đối tác) |
| 11 | OrganizationUnitID | uniqueidentifier | NULL | FK → OrganizationUnit |
| 12 | PaymentCycle | int | NULL | Chu kỳ thanh toán (tháng) |
| 13 | PaymentTimes | int | NULL | Số lần thanh toán |
| 14 | DebtPeriod | int | NULL | Kỳ hạn nợ (tháng) |
| 15 | DueDate | datetime | NULL | Ngày đáo hạn |
| 16 | Inactive | bit | NULL | Ngừng sử dụng? |

---

### 2.2 DebtList — Danh sách nợ (thu hồi/thanh toán) (29 cột)

**Mô tả**: Danh sách các đối tượng cần theo dõi thu hồi nợ hoặc thanh toán nợ. Giống như "kế hoạch thu nợ".

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **DebtListID** | uniqueidentifier | NOT NULL | PK |
| 2 | BranchID | uniqueidentifier | NULL | FK → OrganizationUnit |
| 3 | **DebtListName** | nvarchar(?) | NULL | Tên danh sách |
| 4 | **FromDate** | datetime | NULL | Từ ngày |
| 5 | **ToDate** | datetime | NULL | Đến ngày |
| 6 | TotalReceiptableAmount | decimal | NULL | Tổng số phải thu |
| 7 | TargetPercent | decimal | NULL | Tỷ lệ mục tiêu (%) |
| 8 | TargetAmount | decimal | NULL | Số tiền mục tiêu |
| 9 | Description | nvarchar(?) | NULL | Diễn giải |
| 10+ | CreatedDate, CreatedBy, ModifiedDate, ModifiedBy | | | Audit columns |

---

### 2.3 DebtListDetail — Chi tiết danh sách nợ (35 cột)

**Mô tả**: Mỗi dòng là 1 đối tượng trong danh sách nợ, với số tiền phải thu/phải trả và ngày thanh toán dự kiến.

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **DebtListDetailID** | uniqueidentifier | NOT NULL | PK |
| 2 | **DebtListID** | uniqueidentifier | NOT NULL | FK → DebtList |
| 3 | **AccountObjectID** | uniqueidentifier | NULL | FK → AccountObject (đối tượng nợ) |
| 4 | ResultDebt | decimal | NULL | Số dư nợ hiện tại |
| 5 | PaymentDate | datetime | NULL | Ngày thanh toán dự kiến |
| 6 | Description | nvarchar(?) | NULL | Diễn giải |

---

### 2.4 DebtListDetailVoucher — Chứng từ liên quan nợ (41 cột)

**Mô tả**: Liên kết giữa danh sách nợ và các chứng từ gốc (CAReceipt, SAVoucher,...).

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **DebtListDetailVoucherID** | uniqueidentifier | NOT NULL | PK |
| 2 | AccountObjectID | uniqueidentifier | NULL | FK → AccountObject |
| 3 | **RefID** | uniqueidentifier | NULL | ID chứng từ gốc |
| 4 | **RefType** | int | NULL | Loại chứng từ gốc |
| 5 | DebtStatus | int | NULL | Trạng thái nợ (chưa trả/đã trả/quá hạn) |
| 6 | DisplayOnBook | int | NULL | |

---

### 2.5 DebtPeriod — Kỳ hạn thanh toán (52 cột)

**Mô tả**: Cấu hình kỳ hạn thanh toán, phân tích tuổi nợ (1-30 ngày, 31-60 ngày...).

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **DebtPeriodID** | uniqueidentifier | NOT NULL | PK |
| 2 | **DebtPeriodName** | nvarchar(255) | NULL | Tên kỳ hạn (VD: "1-30 ngày") |
| 3 | **DebtPeriodType** | int | NULL | Loại kỳ hạn |
| 4 | **FromDay** | int | NULL | Từ ngày thứ... |
| 5 | **ToDay** | int | NULL | Đến ngày thứ... |
| 6 | SortOrder | int | NULL | Thứ tự |
| 7 | IsReadOnly | bit | NULL | Chỉ đọc? |
| 8 | CreatedBy, CreatedDate, ModifiedBy, ModifiedDate | | | Audit columns |
| 9 | ReportID | nvarchar(100) | NULL | ID báo cáo liên quan |

---

## 3. SƠ ĐỒ QUAN HỆ

```mermaid
erDiagram
    DebtList ||--o{ DebtListDetail : "DebtListID"
    DebtListDetail ||--o{ DebtListDetailVoucher : "AccountObjectID + RefID"
    
    DebtAgreement }o--|| AccountObject : "AccountObjectID"
    DebtAgreement }o--|| Bank : "BankID"
    DebtAgreement }o--|| OrganizationUnit : "OrganizationUnitID"
    
    DebtListDetail }o--|| AccountObject : "AccountObjectID"
    DebtListDetailVoucher }o--|| AccountObject : "AccountObjectID"
    
    DebtPeriod ||--o{ DebtAgreement : "Tham chiếu kỳ hạn"
```

---

## 4. VIEW LIÊN QUAN

| View | Mô tả |
|------|-------|
| `View_DebtList` | View danh sách nợ (nếu có) |

---

## 5. FUNCTION LIÊN QUAN

| Function | Mô tả |
|----------|-------|
| `Func_GetBalanceByAccountObject` | Lấy số dư theo đối tượng |
| `Func_GetBalanceByListAccountObject` | Lấy số dư theo danh sách đối tượng |
| `Func_GetBalanceByListAccountObject_ForSAReturn` | Số dư cho trả lại bán hàng |
| `Func_GetTotalPayAmountByDebtVoucher` | Tổng số đã trả theo CT nợ |
| `Func_GLU_GetPaidAmountForDebtVoucher` | Số đã trả cho CT nợ (GL) |
| `Func_PU_GetPaiedAmountForDebtVoucher` | Số đã trả cho CT nợ (PU) |
| `Func_SA_GetPaiedAmountForDebtVoucher` | Số đã trả cho CT nợ (SA) |

---

## 6. LUỒNG NGHIỆP VỤ

```
1. Tạo thỏa thuận nợ (DebtAgreement):
   - Nhập số tiền, lãi suất, kỳ hạn
   - Liên kết với AccountObject (đối tác) và Bank (nếu vay NH)

2. Tạo danh sách nợ (DebtList):
   - Lập danh sách các đối tượng cần thu/trả
   - Đặt mục tiêu (TargetPercent, TargetAmount)

3. Thêm đối tượng vào danh sách (DebtListDetail):
   - Mỗi dòng là 1 AccountObject
   - ResultDebt = số dư nợ hiện tại
   - PaymentDate = ngày dự kiến thanh toán

4. Liên kết chứng từ (DebtListDetailVoucher):
   - Khi có thanh toán, liên kết CT gốc (CAReceipt/CAPayment)
   - DebtStatus cập nhật: Chưa trả → Đã trả → Quá hạn

5. Phân tích tuổi nợ:
   - Dùng DebtPeriod để phân nhóm: 1-30 ngày, 31-60 ngày, >90 ngày
   - Dùng Func_GetBalanceByAccountObject để lấy số dư
```

---

## 7. GHI CHÚ ĐẶC BIỆT

1. **Phân hệ nhỏ nhưng quan trọng**: 5 bảng nhưng là cốt lõi cho quản lý dòng tiền và phân tích tuổi nợ.

2. **DebtPeriod hỗ trợ phân tích tuổi nợ**: Cấu hình linh hoạt các khoảng tuổi nợ (1-30, 31-60, 61-90, >90 ngày).

3. **Tích hợp với mọi phân hệ**: DebtListDetailVoucher liên kết đến RefID từ CA, BA, PU, SA — theo dõi nợ toàn diện.

4. **DebtAgreement hỗ trợ lãi suất**: Interest (lãi trong hạn) + OverdueInterest (lãi quá hạn).

---

> **File tiếp theo**: [10-Contract: Hợp đồng](10-contract.md)
