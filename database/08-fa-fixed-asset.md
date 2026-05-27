# 08-FA: Tài Sản Cố Định (Fixed Asset)

> **Phân hệ**: Quản lý TSCĐ, khấu hao, điều chỉnh, thanh lý, chuyển nhượng, kiểm kê
> **Prefix**: `FA`, `FixedAsset`
> **Số bảng**: 26 | **Tổng số cột**: ~340+
> **Ngày khảo sát**: 2026-05-01

---

## 1. TỔNG QUAN

Phân hệ Tài sản cố định quản lý toàn bộ vòng đời của TSCĐ: từ ghi tăng → khấu hao hàng kỳ → điều chỉnh → chuyển nhượng → thanh lý → kiểm kê. Mỗi nghiệp vụ đều có bảng Master + Detail + Member + Post.

### Vai trò trong hệ thống:
- **FixedAsset**: Danh mục TSCĐ
- **FADepreciation**: Khấu hao TSCĐ (định kỳ hàng tháng)
- **FAAdjustment**: Điều chỉnh TSCĐ (thay đổi nguyên giá, thời gian KH...)
- **FADecrement**: Ghi giảm TSCĐ (thanh lý, nhượng bán)
- **FATransfer**: Chuyển nhượng TSCĐ
- **FAChangeFinancialLeasingToOwner**: Chuyển từ thuê tài chính → sở hữu
- **FAAudit**: Kiểm kê TSCĐ

---

## 2. DANH SÁCH BẢNG

### 2.1 FixedAsset — Danh mục TSCĐ (~50+ cột)

**Mô tả**: Danh mục tài sản cố định. Mỗi dòng là 1 TSCĐ.

**Dữ liệu**: 0 records

| Nhóm cột | Mô tả |
|----------|-------|
| **Định danh** | FixedAssetID (PK), FixedAssetCode, FixedAssetName |
| **Phân loại** | FixedAssetCategoryID, OrganizationUnitID, BranchID |
| **Nguyên giá** | Cost, CostOC, CostAccount (TK nguyên giá) |
| **Khấu hao** | DepreciationRate, MonthlyDepreciationAmount, AccumDepreciationAmount, RemainingAmount |
| **Thời gian** | LifeTime (số tháng KH), UsedTime (đã KH), PurchaseDate, UseDate |
| **Tài khoản** | DepreciationAccount (TK KH), ExpenseAccount (TK CP) |
| **Số lượng** | Quantity, UnitID |
| **Trạng thái** | Status, Inactive, IsFinancialLeasing |
| **Phụ trợ** | Description, CustomField1-10, CreatedDate, ModifiedDate... |

---

### 2.2 FixedAssetCategory — Loại TSCĐ

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **FixedAssetCategoryID** | uniqueidentifier | NOT NULL | PK |
| 2 | FixedAssetCategoryCode | nvarchar(25) | NULL | Mã loại |
| 3 | FixedAssetCategoryName | nvarchar(255) | NULL | Tên loại |
| 4 | **DepreciationRate** | decimal | NULL | Tỷ lệ KH mặc định (%) |
| 5 | **LifeTime** | int | NULL | Thời gian KH mặc định (tháng) |
| 6 | ParentID | uniqueidentifier | NULL | FK → FixedAssetCategory (cây) |
| 7 | IsParent | bit | NULL | |
| 8 | Grade | int | NULL | Cấp |
| 9 | Inactive | bit | NULL | |

---

### 2.3 FixedAssetDetail — Chi tiết TSCĐ

**Mô tả**: Thông tin bổ sung: phụ kiện đi kèm, phân bổ cho phòng ban...

| Bảng | Mô tả |
|------|-------|
| `FixedAssetDetail` | Chi tiết chung |
| `FixedAssetDetailAccessory` | Phụ kiện đi kèm |
| `FixedAssetDetailAllocation` | Phân bổ TSCĐ cho phòng ban/công trình |
| `FixedAssetAttachment` | File đính kèm |

---

### 2.4 FADepreciation — Khấu hao TSCĐ (định kỳ)

**Mô tả**: Bút toán khấu hao hàng tháng. Được tạo tự động vào cuối kỳ.

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **RefID** | uniqueidentifier | NOT NULL | PK |
| 2 | RefType | int | NULL | |
| 3 | **RefDate** | datetime | NULL | Ngày KH |
| 4 | **PostedDate** | datetime | NULL | Ngày hạch toán |
| 5 | RefNo | nvarchar(20) | NULL | Số CT |
| 6 | **PeriodID** | uniqueidentifier | NULL | Kỳ kế toán |
| 7 | JournalMemo | nvarchar(255) | NULL | Diễn giải |
| 8 | **TotalAmountOC** | decimal | NULL | Tổng KH NT |
| 9 | **TotalAmount** | decimal | NULL | Tổng KH VND |
| 10 | BranchID | uniqueidentifier | NULL | |

---

### 2.5 FADepreciationDetail — Chi tiết khấu hao

**Mô tả**: Mỗi dòng là 1 TSCĐ được trích KH trong kỳ.

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | RefDetailID | uniqueidentifier | NOT NULL | PK |
| 2 | **RefID** | uniqueidentifier | NOT NULL | FK → FADepreciation |
| 3 | **FixedAssetID** | uniqueidentifier | NULL | FK → FixedAsset |
| 4 | **DepreciationAmount** | decimal | NULL | Số tiền KH kỳ này |
| 5 | **AccumDepreciationAmount** | decimal | NULL | Lũy kế KH |
| 6 | **RemainingAmount** | decimal | NULL | Giá trị còn lại |
| 7 | DepreciationAccount | nvarchar(20) | NULL | TK KH |
| 8 | ExpenseAccount | nvarchar(20) | NULL | TK CP |
| 9 | OrganizationUnitID | uniqueidentifier | NULL | Bộ phận sử dụng |

---

### 2.6 FADepreciationDetailAllocation — Phân bổ KH

**Mô tả**: Phân bổ chi phí KH cho từng bộ phận/công trình.

Cấu trúc tương tự FADepreciationDetail + AllocationPercent, AllocationAmount.

---

### 2.7 FADepreciationDetailPost — Hạch toán KH

**Mô tả**: Bút toán hạch toán khấu hao vào GeneralLedger. Liên kết FADepreciationDetail → GeneralLedger.

---

### 2.8 FAAdjustment — Điều chỉnh TSCĐ

**Mô tả**: Thay đổi nguyên giá, thời gian KH, giá trị còn lại của TSCĐ.

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **RefID** | uniqueidentifier | NOT NULL | PK |
| 2 | RefType | int | NULL | |
| 3 | **RefDate** | datetime | NULL | Ngày điều chỉnh |
| 4 | **DecisionDate** | datetime | NULL | Ngày quyết định |
| 5 | DecisionNo | nvarchar(?) | NULL | Số quyết định |
| 6 | BranchID | uniqueidentifier | NULL | |
| 7 | Reason | nvarchar(255) | NULL | Lý do điều chỉnh |
| 8 | JournalMemo | nvarchar(255) | NULL | Diễn giải |

---

### 2.9 FAAdjustmentDetail — Chi tiết điều chỉnh

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | RefDetailID | uniqueidentifier | NOT NULL | PK |
| 2 | **RefID** | uniqueidentifier | NOT NULL | FK → FAAdjustment |
| 3 | **FixedAssetID** | uniqueidentifier | NULL | FK → FixedAsset |
| 4 | OrganizationUnitID | uniqueidentifier | NULL | |
| 5 | **CurrentRemainingAmount** | decimal | NULL | GTCL hiện tại |
| 6 | **NewRemainingAmount** | decimal | NULL | GTCL mới |
| 7 | **DiffRemainingAmount** | decimal | NULL | Chênh lệch GTCL |
| 8 | **CurrentLifeTime** | int | NULL | TG KH hiện tại |
| 9 | **NewLifeTime** | int | NULL | TG KH mới |
| 10 | **CurrentAccumDepreciationAmount** | decimal | NULL | LK KH hiện tại |
| 11 | **NewAccumDepreciationAmount** | decimal | NULL | LK KH mới |
| 12 | **DiffAccumDepreciationAmount** | decimal | NULL | CL lũy kế KH |
| 13 | **CurrentDepreciationAmount** | decimal | NULL | KH kỳ hiện tại |
| 14 | **NewDepreciationAmount** | decimal | NULL | KH kỳ mới |
| 15 | **DiffDepreciationAmount** | decimal | NULL | CL KH kỳ |
| 16 | AdjustmentAccount | nvarchar(20) | NULL | TK điều chỉnh |
| 17 | **NewMonthlyDepreciationAmount** | decimal | NULL | KH tháng mới |

---

### 2.10 FADecrement — Ghi giảm TSCĐ

**Mô tả**: Thanh lý, nhượng bán TSCĐ. Ghi nhận giá trị thu hồi, chi phí thanh lý.

Cấu trúc Master-Detail, với Detail gồm:
- FixedAssetID, DecrementReason (thanh lý/nhượng bán/...)
- DecrementAmount (giá trị ghi giảm)
- RecoverAmount (giá trị thu hồi)
- DecrementAccount, RecoverAccount

---

### 2.11 FATransfer — Chuyển nhượng TSCĐ

**Mô tả**: Chuyển TSCĐ giữa các bộ phận, hoặc chuyển nhượng ra ngoài.

---

### 2.12 FAChangeFinancialLeasingToOwner — Chuyển thuê TC → sở hữu

**Mô tả**: Khi kết thúc hợp đồng thuê tài chính, chuyển TSCĐ từ thuê → sở hữu.

**Các cột quan trọng**:
- FixedAssetID, FinancialLeasingContractID
- FromAccount (TK thuê), ToAccount (TK sở hữu)
- RemainingAmount (giá trị còn lại)
- ChangeDate (ngày chuyển đổi)

---

### 2.13 FAAudit — Kiểm kê TSCĐ

**Mô tả**: Biên bản kiểm kê TSCĐ định kỳ. Tương tự CAAudit.

**Các cột quan trọng**:
- RefID, RefDate, AuditDate
- Summary (kết luận kiểm kê)
- IsExecuted (đã xử lý?)
- FAAuditDetail: chi tiết từng TSCĐ (số sách vs thực tế, chênh lệch)

---

### 2.14 Các bảng thành viên kiểm kê

| Bảng | Mô tả |
|------|-------|
| `FAAdjustmentMemberDetail` (8 cột) | Thành viên hội đồng điều chỉnh |
| `FAAuditMemberDetail` (8 cột) | Thành viên hội đồng kiểm kê |

---

## 3. SƠ ĐỒ QUAN HỆ

```mermaid
erDiagram
    FixedAsset ||--o{ FADepreciationDetail : "FixedAssetID"
    FixedAsset ||--o{ FAAdjustmentDetail : "FixedAssetID"
    FixedAsset ||--o{ FADecrementDetail : "FixedAssetID"
    FixedAsset ||--o{ FATransferDetail : "FixedAssetID"
    FixedAsset }o--|| FixedAssetCategory : "FixedAssetCategoryID"
    
    FADepreciation ||--o{ FADepreciationDetail : "RefID"
    FADepreciationDetail ||--o{ FADepreciationDetailAllocation : "RefDetailID"
    FADepreciationDetail ||--o| FADepreciationDetailPost : "RefDetailID"
    
    FAAdjustment ||--o{ FAAdjustmentDetail : "RefID"
    FAAdjustmentDetail ||--o| FAAdjustmentDetailPost : "RefDetailID"
    FAAdjustment ||--o{ FAAdjustmentMemberDetail : "RefID"
    
    FADecrement ||--o{ FADecrementDetail : "RefID"
    FADecrementDetail ||--o| FADecrementDetailPost : "RefDetailID"
    
    FATransfer ||--o{ FATransferDetail : "RefID"
    
    FAChangeFinancialLeasingToOwner ||--o{ FAChangeFinancialLeasingToOwnerDetail : "RefID"
    
    FAAudit ||--o{ FAAuditDetail : "RefID"
    FAAudit ||--o{ FAAuditMemberDetail : "RefID"
```

---

## 4. VIEW LIÊN QUAN

| View | Mô tả |
|------|-------|
| `View_FAAllocationObject` | View phân bổ TSCĐ |

---

## 5. FUNCTION LIÊN QUAN

| Function | Mô tả |
|----------|-------|
| `Func_CheckDepreciation` | Kiểm tra KH đã đúng chưa |
| `Func_CheckRemainingDepreciationAmount` | Kiểm tra GTCL |
| `Func_GetUserDayByFixedAssetID` | Số ngày sử dụng của TSCĐ |
| `Func_GetDataForFixedAssetType16_B09` | Dữ liệu TSCĐ cho B09 |
| `Func_CheckRemainingSUAllocationAmount` | Kiểm tra phân bổ còn lại |

---

## 6. LUỒNG NGHIỆP VỤ

```
VÒNG ĐỜI TSCĐ:

1. Ghi tăng TSCĐ:
   - Tạo FixedAsset (từ mua sắm, XDCB, thuê TC...)
   - Nhập nguyên giá, thời gian KH, tỷ lệ KH
   - FixedAssetDetailAllocation: phân bổ cho bộ phận sử dụng

2. Khấu hao hàng kỳ (FADepreciation):
   - Cuối tháng, tạo FADepreciation tự động
   - FADepreciationDetail: từng TSCĐ được KH
   - FADepreciationDetailAllocation: phân bổ CP KH
   - FADepreciationDetailPost: hạch toán Nợ CP/Có KH
   - Cập nhật AccumDepreciationAmount, RemainingAmount

3. Điều chỉnh (FAAdjustment):
   - Khi có thay đổi: nguyên giá, TG KH, tỷ lệ KH
   - FAAdjustmentDetail ghi nhận giá trị CŨ → MỚI → CHÊNH LỆCH
   - Có quyết định (DecisionNo, DecisionDate)

4. Ghi giảm (FADecrement):
   - Thanh lý, nhượng bán TSCĐ
   - Ghi nhận giá trị thu hồi, chi phí thanh lý
   - Hạch toán xóa sổ TSCĐ

5. Chuyển nhượng (FATransfer):
   - Chuyển TSCĐ giữa các bộ phận
   - Hoặc chuyển nhượng ra ngoài

6. Kiểm kê (FAAudit):
   - Kiểm kê định kỳ
   - So sánh số sách vs thực tế
   - Xử lý chênh lệch (thừa/thiếu)
```

---

## 7. GHI CHÚ ĐẶC BIỆT

1. **Pattern DetailPost**: Các nghiệp vụ FA đều có bảng DetailPost để liên kết với GeneralLedger — phân tách rõ phần nghiệp vụ và phần hạch toán.

2. **FAAdjustment phức tạp**: Ghi nhận cả giá trị CŨ và MỚI cho từng chỉ tiêu (GTCL, LK KH, KH kỳ, TG KH...) → dễ dàng truy vết lịch sử thay đổi.

3. **Hỗ trợ thuê tài chính**: FAChangeFinancialLeasingToOwner xử lý nghiệp vụ chuyển từ thuê → sở hữu.

4. **FAAudit toàn diện**: Kiểm kê TSCĐ không chỉ đếm số lượng mà còn đánh giá chất lượng (IsQualityAudit, IsValueAudit).

5. **Phân bổ KH linh hoạt**: FADepreciationDetailAllocation cho phép phân bổ KH cho nhiều bộ phận/công trình từ 1 TSCĐ.

---

> **File tiếp theo**: [07-IN: Kho](07-in-inventory.md) — Phân hệ phức tạp nhất (47 bảng)
