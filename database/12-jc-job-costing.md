# 12-JC: Giá Thành (Job Costing)

> **Phân hệ**: Tập hợp chi phí, phân bổ chi phí, tính giá thành sản phẩm/dịch vụ/công trình
> **Prefix**: `JC`
> **Số bảng**: 24 | **Tổng số cột**: ~309
> **Ngày khảo sát**: 2026-05-01

---

## 1. TỔNG QUAN

Phân hệ Giá thành quản lý quy trình tập hợp chi phí sản xuất và tính giá thành. Hỗ trợ tính giá thành theo: công việc/vụ việc (Job), công trình (ProjectWork), đơn hàng (Order), hợp đồng (Contract).

### Vai trò trong hệ thống:
- **JCPeriod**: Kỳ tính giá thành
- **JCCost**: Chi phí tập hợp theo đối tượng
- **JCAllocate**: Phân bổ chi phí chung
- **JCProduct**: Sản phẩm hoàn thành trong kỳ
- **JCCompletion**: Xác định giá trị sản phẩm dở dang cuối kỳ

---

## 2. DANH SÁCH BẢNG CHÍNH

### 2.1 JCPeriod — Kỳ tính giá thành

**Mô tả**: Xác định kỳ tính giá thành (tháng/quý/năm). Mỗi kỳ tập hợp chi phí và tính giá thành 1 lần.

| Nhóm cột | Mô tả |
|----------|-------|
| **Định danh** | PeriodID (PK), PeriodName, PeriodType (tháng/quý/năm) |
| **Thời gian** | FromDate, ToDate, Year, Month, Quarter |
| **Trạng thái** | IsClosed (đã khóa?), IsCalculated (đã tính GT?) |
| **Đối tượng** | ObjectType (Job/ProjectWork/Order/Contract) |

### 2.2 JCCost — Chi phí tập hợp

**Mô tả**: Chi phí được tập hợp từ các phân hệ (GL, PU, IN...) cho từng đối tượng tính giá thành.

| Nhóm cột | Mô tả |
|----------|-------|
| **Liên kết** | CostID (PK), PeriodID (FK → JCPeriod), ObjectID (đối tượng tính GT) |
| **Chi phí** | CostType (NVLTT/NCTT/SXC...), CostAccount, Amount |
| **Nguồn** | RefID (CT gốc), RefType (loại CT), RefNo |
| **Đối tượng** | JobID / ProjectWorkID / OrderID / ContractID |

### 2.3 JCAllocate — Phân bổ chi phí chung

**Mô tả**: Phân bổ chi phí sản xuất chung (627) hoặc chi phí quản lý cho từng đối tượng.

| Nhóm cột | Mô tả |
|----------|-------|
| **Định danh** | AllocateID (PK), PeriodID |
| **Chi phí nguồn** | FromCostID, AllocateAmount |
| **Tiêu thức** | AllocationMethod (theo NVLTT, NCTT, SL...), AllocationRate |
| **Kết quả** | ToObjectID, AllocatedAmount |

### 2.4 JCProduct — Sản phẩm hoàn thành

**Mô tả**: Sản phẩm/dịch vụ hoàn thành trong kỳ.

| Nhóm cột | Mô tả |
|----------|-------|
| **Định danh** | ProductID (PK), PeriodID |
| **Sản phẩm** | InventoryItemID, ProductName, Quantity, UnitID |
| **Giá thành** | UnitCost (giá thành đơn vị), TotalCost (tổng giá thành) |
| **Kho** | ReceiptRefID (phiếu nhập kho TP) |

### 2.5 JCCompletion — Dở dang cuối kỳ

**Mô tả**: Xác định giá trị sản phẩm dở dang (chi phí chưa hoàn thành) cuối kỳ.

| Nhóm cột | Mô tả |
|----------|-------|
| ObjectID | Đối tượng tính GT |
| CompletionRate | Tỷ lệ hoàn thành (%) |
| RemainingCost | Chi phí dở dang |
| EvaluationMethod | Phương pháp đánh giá (theo NVLTT, theo SL hoàn thành tương đương...) |

---

## 3. CÁC BẢNG JC KHÁC

| Bảng | Mô tả |
|------|-------|
| `JCPeriodDetail` | Chi tiết kỳ tính GT |
| `JCAllocateDetail` | Chi tiết phân bổ |
| `JCProductDetail` | Chi tiết sản phẩm hoàn thành |
| `JCCompletionDetail` | Chi tiết dở dang |
| `JCCostLedger` | Sổ chi tiết chi phí |
| `JCGeneralCost` | Chi phí chung |
| `JCOpening` | Số dư đầu kỳ |
| `JCOpeningUncompleted` | Dở dang đầu kỳ |
| `JCAccount` | Tài khoản giá thành |
| `JCConfig` | Cấu hình tính GT |

---

## 4. FUNCTION LIÊN QUAN

| Function | Mô tả |
|----------|-------|
| `Func_JC_Get_JCAllocateGeneralCost_ByPeriodIDAndAccountingSystem_15` | Phân bổ CP chung theo QĐ 15 |
| `Func_JC_Get_JCAllocateGeneralCost_ByPeriodIDAndAccountingSystem_48` | Phân bổ CP chung theo QĐ 48 |
| `Func_JC_GetOpeningUncompletedForJob` | Dở dang đầu kỳ theo Job |
| `Func_JC_GetOpeningUncompletedForPeriod` | Dở dang đầu kỳ theo kỳ |

---

## 5. LUỒNG NGHIỆP VỤ

```
QUY TRÌNH TÍNH GIÁ THÀNH:

1. Mở kỳ tính GT (JCPeriod):
   - Xác định kỳ (tháng/quý), đối tượng (Job/Project/Order/Contract)
   - Chuyển dở dang đầu kỳ từ kỳ trước (JCOpeningUncompleted)

2. Tập hợp chi phí (JCCost):
   - Từ GL/AccountObjectLedger: chi phí NVLTT (621), NCTT (622), SXC (627)
   - Từ INOutward: xuất NVL cho sản xuất
   - Từ FADepreciation: khấu hao TSCĐ dùng cho SX
   - Từ CAPayment: chi phí bằng tiền

3. Phân bổ chi phí chung (JCAllocate):
   - CP SXC (627) → phân bổ cho từng Job/Product
   - Tiêu thức: theo NVLTT, NCTT, số lượng, giờ công...
   - Func_JC_Get_JCAllocateGeneralCost_ByPeriodIDAndAccountingSystem_*

4. Tính dở dang cuối kỳ (JCCompletion):
   - Xác định CompletionRate (% hoàn thành)
   - Tính RemainingCost (CP dở dang)

5. Tính giá thành (JCProduct):
   - Z = Dở dang ĐK + CP trong kỳ - Dở dang CK
   - UnitCost = TotalCost / Quantity
   - Tạo phiếu nhập kho thành phẩm (INInward)

6. Khóa kỳ:
   - IsClosed = 1
   - Chuyển dở dang CK → dở dang ĐK kỳ sau
```

---

## 6. GHI CHÚ ĐẶC BIỆT

1. **Hỗ trợ 2 chế độ kế toán**: QĐ 15 (doanh nghiệp lớn) và QĐ 48 (doanh nghiệp nhỏ) — thể hiện qua 2 function AllocateGeneralCost riêng.

2. **Nhiều đối tượng tính GT**: Job (công việc), ProjectWork (công trình), Order (đơn hàng), Contract (hợp đồng).

3. **Tích hợp sâu với IN, FA, PU, CA**: Chi phí được tự động tập hợp từ nhiều phân hệ.

4. **Dở dang linh hoạt**: Nhiều phương pháp đánh giá dở dang (theo NVLTT, theo SLHT tương đương...).

---

> **File tiếp theo**: [13-EInvoice: Hóa đơn điện tử](13-einvoice.md)
