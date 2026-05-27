# 15-SU: CCDC - Công Cụ Dụng Cụ (Supply)

> **Phân hệ**: Quản lý CCDC, ghi tăng/giảm, phân bổ, chuyển đổi, điều chỉnh, kiểm kê
> **Prefix**: `SU`
> **Số bảng**: ~17 | **Ngày khảo sát**: 2026-05-01
> **Phát hiện**: Từ SYSPostMappingRow (SupplyLedger) + kiểm tra schema

---

## 1. TỔNG QUAN

Phân hệ Supply (SU) quản lý Công cụ dụng cụ — tài sản ngắn hạn có giá trị nhỏ, được phân bổ dần vào chi phí qua nhiều kỳ. Đây là phân hệ **chưa được phát hiện** trong đợt khảo sát ban đầu, được tìm thấy khi phân tích SYSPostMappingRow (SupplyLedger).

### Vai trò trong hệ thống:
- **SUIncrement**: Ghi tăng CCDC (mua mới, cấp phát)
- **SUDecrement**: Ghi giảm CCDC (báo hỏng, mất, hết thời gian sử dụng)
- **SUTransfer**: Chuyển CCDC giữa các bộ phận
- **SUAdjustment**: Điều chỉnh giá trị/thời gian phân bổ CCDC
- **SUAllocation**: Phân bổ giá trị CCDC vào chi phí hàng kỳ
- **SUAudit**: Kiểm kê CCDC

**Dữ liệu hiện có**: 0 records (tất cả các bảng)

---

## 2. DANH SÁCH BẢNG

### 2.1 SUIncrement — Ghi tăng CCDC (34 cột)

**Mô tả**: Chứng từ ghi tăng CCDC khi mua mới hoặc nhận cấp phát. KHÔNG dùng pattern RefID như các chứng từ khác — dùng SupplyID làm PK.

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **SupplyID** | uniqueidentifier | NOT NULL | PK (khác pattern!) |
| 2 | **SupplyCode** | nvarchar(25) | NO | Mã CCDC |
| 3 | SupplyName | nvarchar(255) | YES | Tên CCDC |
| 4 | BranchID | uniqueidentifier | NO | FK → OrganizationUnit |
| 5 | **RefType** | int | NO | Loại chứng từ |
| 6 | RefDate | datetime | YES | Ngày ghi tăng |
| 7 | RefNo | nvarchar(20) | NO | Số chứng từ |
| 8 | IsPostedManagement | bit | NO | |
| 9 | Unit | nvarchar(20) | YES | Đơn vị tính |
| 10 | **Quantity** | decimal | NO | Số lượng |
| 11 | **UnitPrice** | decimal | NO | Đơn giá |
| 12 | **Amount** | decimal | NO | Nguyên giá |
| 13 | **AllocationTime** | int | NO | Số kỳ phân bổ (tháng) |
| 14 | **RemainingAllocationTime** | int | NO | Số kỳ còn lại |
| 15 | AllocatedAmount | decimal | NO | Đã phân bổ lũy kế |
| 16 | RemaingAmount | decimal | NO | Giá trị còn lại |
| 17 | **TermlyAllocationAmount** | decimal | NO | Giá trị phân bổ mỗi kỳ |
| 18 | SupplyCategoryID | uniqueidentifier | YES | FK → SupplyCategory |
| 19 | AllocationAccount | nvarchar(20) | YES | TK phân bổ (242) |
| 20 | DisplayOnBook | int | NO | |
| 21 | EditVersion | timestamp | YES | |
| 22 | RefOrder | int | NO | |
| 23 | CreatedDate | datetime | YES | |
| 24 | CreatedBy | nvarchar(50) | YES | |
| 25 | ModifiedDate | datetime | YES | |
| 26 | ModifiedBy | nvarchar(50) | YES | |
| 27 | IsPostedFinance | bit | NO | |
| 28 | SUAuditRefID | uniqueidentifier | YES | FK → SUAudit |
| 29 | SupplyOtherBookID | uniqueidentifier | YES | |
| 30 | FADecrementRefID | uniqueidentifier | YES | FK → FADecrement (nếu từ TSCĐ chuyển sang) |
| 31 | INPURefDetailID | nvarchar(max) | YES | FK → PU (nếu từ mua hàng) |
| 32 | ReasonIncrement | nvarchar(255) | YES | Lý do tăng |
| 33 | SuspendAllocate | bit | NO | Tạm dừng phân bổ? |
| 34 | SupplyGroup | nvarchar(255) | YES | Nhóm CCDC |

### 2.2 SUIncrementDetail — Chi tiết CCDC

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | SupplyDetailID | uniqueidentifier | NO | PK |
| 2 | SupplyID | uniqueidentifier | NO | FK → SUIncrement |
| 3 | Description | nvarchar(255) | YES | Mô tả chi tiết |
| 4 | NumberNo | nvarchar(100) | YES | Số seri/Model |
| 5 | SortOrder | int | NO | |

### 2.3 SUIncrementDetailAllocation — Phân bổ CCDC cho bộ phận

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | SupplyDetailID | uniqueidentifier | NO | |
| 2 | SupplyID | uniqueidentifier | NO | FK → SUIncrement |
| 3 | SortOrder | int | NO | |
| 4 | **ObjectID** | uniqueidentifier | NO | FK → OrganizationUnit/Job/... |
| 5 | ObjectType | int | YES | Loại đối tượng |
| 6 | **AllocationRate** | decimal | NO | Tỷ lệ phân bổ (%) |
| 7 | CostAccount | nvarchar(20) | YES | TK chi phí (627, 642...) |
| 8 | ExpenseItemID | uniqueidentifier | YES | FK → ExpenseItem |

---

### 2.4 SUDecrement — Ghi giảm CCDC

**Mô tả**: Báo hỏng, mất, hết thời gian sử dụng CCDC.

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **RefID** | uniqueidentifier | NO | PK (pattern chuẩn) |
| 2 | BranchID | uniqueidentifier | NO | |
| 3 | RefType | int | NO | |
| 4 | RefDate | datetime | NO | |
| 5 | RefNo | nvarchar(20) | NO | |
| 6 | JournalMemo | nvarchar(255) | YES | |
| 7 | TotalAmount | decimal | NO | |
| 8 | IsPostedManagement | bit | NO | |
| 9 | DisplayOnBook | int | NO | |
| 10 | EditVersion | timestamp | YES | |
| 11 | RefOrder | int | NO | |
| 12 | CreatedDate | datetime | YES | |
| 13 | CreatedBy | nvarchar(50) | YES | |
| 14 | ModifiedDate | datetime | YES | |
| 15 | ModifiedBy | nvarchar(50) | YES | |
| 16 | IsPostedFinance | bit | NO | |

### 2.5 SUDecrementDetail — Chi tiết ghi giảm

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | RefDetailID | uniqueidentifier | NO | PK |
| 2 | RefID | uniqueidentifier | NO | FK → SUDecrement |
| 3 | SupplyID | uniqueidentifier | YES | FK → SUIncrement |
| 4 | OrganizationUnitID | uniqueidentifier | YES | Bộ phận sử dụng |
| 5 | UseQuantity | decimal | NO | SL đang dùng |
| 6 | DecrementQuantity | decimal | NO | SL ghi giảm |
| 7 | **DecrementAmount** | decimal | NO | Giá trị ghi giảm |
| 8 | RemainingDecrementAmount | decimal | NO | GTCL sau giảm |
| 9 | Reason | nvarchar(255) | YES | Lý do |
| 10 | SortOrder | int | YES | |
| 11 | SUAllocationID | uniqueidentifier | YES | FK → SUAllocation |
| 12 | SUAuditRefID | uniqueidentifier | YES | FK → SUAudit |

---

### 2.6 SUAdjustment — Điều chỉnh CCDC

**Mô tả**: Điều chỉnh nguyên giá, thời gian phân bổ.

| # | Column | Type | Null |
|---|--------|------|------|
| 1 | **RefID** | uniqueidentifier | NO |
| 2 | RefType | int | NO |
| 3 | RefDate | datetime | NO |
| 4 | RefNo | nvarchar(20) | NO |
| 5 | JournalMemo | nvarchar(255) | YES |
| 6 | BranchID | uniqueidentifier | YES |
| 7 | IsPostedManagement | bit | NO |
| 8 | DisplayOnBook | int | NO |
| 9 | EditVersion | timestamp | YES |
| 10 | RefOrder | int | NO |
| 11-14 | Created/CreatedBy/Modified/ModifiedBy | | |
| 15 | IsPostedFinance | bit | NO |

### 2.7 SUAdjustmentDetail — Chi tiết điều chỉnh

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | RefDetailID | uniqueidentifier | NO | PK |
| 2 | RefID | uniqueidentifier | NO | FK → SUAdjustment |
| 3 | **SupplyID** | uniqueidentifier | NO | FK → SUIncrement |
| 4 | Quantity | decimal | NO | |
| 5 | AllocationAccount | nvarchar(20) | YES | |
| 6 | **CurrentRemainingAmount** | decimal | NO | GTCL hiện tại |
| 7 | **NewRemainingAmount** | decimal | NO | GTCL mới |
| 8 | **CurrentRemainingAllocationTime** | int | NO | Số kỳ CL hiện tại |
| 9 | **NewRemainingAllocationTime** | int | NO | Số kỳ CL mới |
| 10 | **TermlyAllocationAmount** | decimal | NO | Phân bổ mỗi kỳ mới |
| 11 | Note | nvarchar(255) | YES | |
| 12 | SortOrder | int | YES | |
| 13 | DiffRemainingAmount | decimal | NO | CL GTCL |
| 14 | DiffAllocationTime | decimal | NO | CL số kỳ |

### 2.8 SUAdjustmentDetailVoucher — Chứng từ liên quan

| # | Column | Type | Null |
|---|--------|------|------|
| 1 | RefDetailID | uniqueidentifier | NO |
| 2 | RefID | uniqueidentifier | NO |
| 3 | VoucherRefType | int | NO |
| 4 | VoucherRefID | uniqueidentifier | NO |
| 5 | SortOrder | int | NO |

---

### 2.9 SUAllocation — Phân bổ CCDC hàng kỳ

**Mô tả**: Định kỳ phân bổ giá trị CCDC vào chi phí.

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **RefID** | uniqueidentifier | NO | PK |
| 2 | RefType | int | NO | |
| 3 | RefDate | datetime | YES | |
| 4 | PostedDate | datetime | YES | Ngày hạch toán |
| 5 | RefNo | nvarchar(20) | NO | |
| 6 | JournalMemo | nvarchar(255) | YES | |
| 7 | **Month** | int | NO | Tháng phân bổ |
| 8 | **Year** | int | NO | Năm phân bổ |
| 9 | TotalAmount | decimal | NO | Tổng phân bổ |
| 10 | BranchID | uniqueidentifier | YES | |
| 11 | IsPostedManagement | bit | NO | |
| 12 | DisplayOnBook | int | NO | |
| 13 | EditVersion | timestamp | YES | |
| 14 | RefOrder | int | NO | |
| 15-18 | Created/CreatedBy/Modified/ModifiedBy | | | |
| 19 | IsPostedFinance | bit | NO | |
| 20 | IsGetSupplyAllocated | bit | NO | Đã lấy CCDC để PB? |

### 2.10 SUAllocationDetailExpense — Chi tiết phân bổ (theo CCDC)

| # | Column | Type | Null |
|---|--------|------|------|
| 1 | RefDetailID | uniqueidentifier | NO |
| 2 | RefID | uniqueidentifier | NO |
| 3 | SupplyID | uniqueidentifier | NO |
| 4 | TotalAllocationAmount | decimal | NO |
| 5 | AllocationAmount | decimal | NO |
| 6 | RemainingAmount | decimal | NO |
| 7 | SortOrder | int | YES |
| 8 | SupplyCategoryID | uniqueidentifier | YES |

### 2.11 SUAllocationDetailTable — Phân bổ theo đối tượng

| # | Column | Type | Null |
|---|--------|------|------|
| 1 | RefDetailID | uniqueidentifier | NO |
| 2 | RefID | uniqueidentifier | NO |
| 3 | SupplyID | uniqueidentifier | NO |
| 4 | TotalAllocationAmount | decimal | NO |
| 5 | AllocationObjectID | uniqueidentifier | YES |
| 6 | AllocationRate | decimal | NO |
| 7 | AllocationAmount | decimal | NO |
| 8 | CostAccount | nvarchar(20) | YES |
| 9 | SortOrder | int | NO |
| 10 | ExpenseItemID | uniqueidentifier | YES |

### 2.12 SUAllocationDetailPost — Hạch toán phân bổ

| # | Column | Type | Null |
|---|--------|------|------|
| 1 | RefDetailID | uniqueidentifier | NO |
| 2 | RefID | uniqueidentifier | NO |
| 3 | Description | nvarchar(255) | YES |
| 4 | DebitAccount | nvarchar(20) | YES |
| 5 | CreditAccount | nvarchar(20) | YES |
| 6 | Amount | decimal | NO |
| 7-14 | Các FK đối tượng chi tiết | | |
| 15 | UnResonableCost | bit | NO |
| 16 | SortOrder | int | YES |

---

### 2.13 SUAudit — Kiểm kê CCDC

**Mô tả**: Biên bản kiểm kê CCDC định kỳ.

| # | Column | Type | Null |
|---|--------|------|------|
| 1 | RefID | uniqueidentifier | NO |
| 2 | BranchID | uniqueidentifier | NO |
| 3 | RefType | int | NO |
| 4 | RefDate | datetime | NO |
| 5 | RefTime | datetime | NO |
| 6 | RefNo | nvarchar(20) | NO |
| 7 | JournalMemo | nvarchar(255) | YES |
| 8 | BalanceDate | datetime | YES |
| 9 | Summary | nvarchar(255) | YES |
| 10 | IsExecuted | bit | NO |
| 11 | DisplayOnBook | int | NO |
| 12-15 | Created/CreatedBy/Modified/ModifiedBy | | |

### 2.14 SUAuditDetail — Chi tiết kiểm kê

| # | Column | Type | Null |
|---|--------|------|------|
| 1 | RefDetailID | uniqueidentifier | NO |
| 2 | RefID | uniqueidentifier | NO |
| 3 | SupplyID | uniqueidentifier | NO |
| 4 | OrganizationUnitID | uniqueidentifier | NO |
| 5 | QuantityOnBook | decimal | NO |
| 6 | QuantityInventory | decimal | NO |
| 7 | DiffQuantity | decimal | NO |
| 8 | GoodQuantity | decimal | NO |
| 9 | damageQuantity | decimal | NO |
| 10 | Note | nvarchar(255) | YES |
| 11 | SortOrder | int | NO |
| 12 | ExecuteQuantity | decimal | NO |
| 13 | Action | int | NO |

### 2.15 SUAuditMemberDetail — Thành viên kiểm kê

| # | Column | Type | Null |
|---|--------|------|------|
| 1 | RefDetailID | uniqueidentifier | NO |
| 2 | RefID | uniqueidentifier | NO |
| 3 | AccountObjectName | nvarchar(128) | YES |
| 4 | Position | nvarchar(128) | YES |
| 5 | Representative | nvarchar(128) | YES |
| 6 | SortOrder | int | NO |

---

## 3. SƠ ĐỒ QUAN HỆ

```mermaid
erDiagram
    SUIncrement ||--o{ SUIncrementDetail : "SupplyID"
    SUIncrement ||--o{ SUIncrementDetailAllocation : "SupplyID"
    SUIncrement ||--o{ SUDecrementDetail : "SupplyID"
    SUIncrement ||--o{ SUAdjustmentDetail : "SupplyID"
    SUIncrement ||--o{ SUAllocationDetailExpense : "SupplyID"
    
    SUDecrement ||--o{ SUDecrementDetail : "RefID"
    SUAdjustment ||--o{ SUAdjustmentDetail : "RefID"
    SUAdjustment ||--o{ SUAdjustmentDetailVoucher : "RefID"
    SUAllocation ||--o{ SUAllocationDetailExpense : "RefID"
    SUAllocation ||--o{ SUAllocationDetailTable : "RefID"
    SUAllocation ||--o{ SUAllocationDetailPost : "RefID"
    
    SUAudit ||--o{ SUAuditDetail : "RefID"
    SUAudit ||--o{ SUAuditMemberDetail : "RefID"
    
    SUAllocationDetailPost ||--o| SupplyLedger : "SYSPostMappingRow"
```

---

## 4. LUỒNG NGHIỆP VỤ

```
QUY TRÌNH CCDC:

1. Ghi tăng (SUIncrement):
   - Mua CCDC → SUIncrement (có thể từ PUVoucher: INPURefDetailID)
   - Nhập: SupplyCode, SupplyName, Quantity, UnitPrice, Amount
   - AllocationTime: số tháng phân bổ (VD: 12 tháng)
   - TermlyAllocationAmount = Amount / AllocationTime
   - SUIncrementDetailAllocation: phân bổ cho bộ phận nào

2. Phân bổ hàng kỳ (SUAllocation):
   - Cuối mỗi tháng, tạo SUAllocation
   - Hệ thống tự lấy các CCDC còn thời gian phân bổ
   - SUAllocationDetailExpense: giá trị phân bổ từng CCDC
   - SUAllocationDetailTable: phân bổ cho từng bộ phận/đối tượng
   - SUAllocationDetailPost: hạch toán Nợ CP/Có 242
   - Cập nhật RemainingAmount, RemainingAllocationTime

3. Điều chỉnh (SUAdjustment):
   - Thay đổi nguyên giá hoặc thời gian phân bổ
   - Current → New → Diff (tương tự FAAdjustment)

4. Ghi giảm (SUDecrement):
   - Báo hỏng, mất CCDC
   - Tính DecrementAmount (giá trị còn lại chưa phân bổ)
   - Hạch toán xóa sổ

5. Kiểm kê (SUAudit):
   - So sánh QuantityOnBook vs QuantityInventory
   - Xử lý chênh lệch → SUDecrement hoặc SUAdjustment
```

---

## 5. GHI CHÚ ĐẶC BIỆT

1. **SUIncrement dùng SupplyID thay vì RefID**: Pattern khác biệt so với các chứng từ CA/BA/PU/SA. CCDC được quản lý như 1 danh mục (tương tự FixedAsset) chứ không phải chứng từ.

2. **Phân bổ tương tự TSCĐ**: CCDC có AllocationTime, TermlyAllocationAmount, RemainingAmount — giống hệt cơ chế khấu hao TSCĐ.

3. **Tích hợp PU + FA**: SUIncrement có INPURefDetailID (mua hàng) và FADecrementRefID (từ TSCĐ chuyển sang).

4. **Phân bổ 3 cấp**: SUAllocation → DetailExpense (theo CCDC) → DetailTable (theo bộ phận) → DetailPost (hạch toán).

5. **SUAudit chi tiết**: Hỗ trợ GoodQuantity, damageQuantity — phân loại chất lượng CCDC khi kiểm kê.

6. **Không có SUTransfer trong schema**: Mặc dù SupplyLedger có mapping SUTransfer, nhưng không thấy bảng SUTransfer/SUTransferDetail. Có thể bảng này nằm trong nhóm khác hoặc chưa được tạo.

---

> **Đây là phân hệ thứ 15. Kết hợp với SU đã có trong SYSPostMappingRow (SupplyLedger), hệ thống thực sự có 15 phân hệ.**
