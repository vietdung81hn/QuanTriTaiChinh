# 07-IN: Kho (Inventory)

> **Phân hệ**: Quản lý vật tư hàng hóa, nhập kho, xuất kho, kiểm kê, lắp ráp/tháo dỡ, sổ kho
> **Prefix**: `IN`, `Inventory`
> **Số bảng**: 47 | **Tổng số cột**: ~1,162 — LỚN NHẤT
> **Ngày khảo sát**: 2026-05-01

---

## 1. TỔNG QUAN

Phân hệ Kho là phân hệ PHỨC TẠP NHẤT với 47 bảng và 1,162 cột. Quản lý toàn bộ quy trình nhập-xuất-tồn kho, bao gồm nhiều phương pháp tính giá xuất kho (FIFO, bình quân...).

### Vai trò trong hệ thống:
- **InventoryItem**: Danh mục vật tư hàng hóa
- **INInward**: Nhập kho (mua hàng, sản xuất, điều chỉnh...)
- **INOutward**: Xuất kho (bán hàng, sản xuất, điều chỉnh...)
- **INBook**: Sổ kho
- **INAudit**: Kiểm kê kho
- **INTransfer**: Chuyển kho nội bộ
- **INAssemblyDisassembly**: Lắp ráp / tháo dỡ

---

## 2. DANH MỤC

### 2.1 InventoryItem — Danh mục vật tư hàng hóa

**Mô tả**: Danh mục hàng hóa, nguyên vật liệu, thành phẩm...

**Dữ liệu**: 2 records

| Nhóm cột | Mô tả |
|----------|-------|
| **Định danh** | InventoryItemID (PK), InventoryItemCode, InventoryItemName |
| **Phân loại** | InventoryItemCategoryID (FK), InventoryItemType (hàng hóa/NVL/TP...) |
| **Đơn vị tính** | UnitID (ĐVT chính), các UnitID phụ |
| **Giá** | UnitPrice, PurchasePrice, SalePrice, InwardPrice, OutwardPrice |
| **Tài khoản** | InwardAccount (TK nhập), OutwardAccount (TK xuất), InventoryAccount (TK tồn kho) |
| **Thuế** | VATRate, ImportTaxRate, SpecialTaxRate, EnvironmentTaxRate |
| **Tồn kho** | StockQuantity, MinStock, MaxStock |
| **Tùy chỉnh** | CustomField1-10, Inactive |

---

### 2.2 InventoryItemCategory — Nhóm vật tư hàng hóa

Cấu trúc cây (ParentID, Grade, IsParent). Phân loại: nguyên vật liệu, công cụ dụng cụ, thành phẩm, hàng hóa...

---

### 2.3 InventoryItemUnit — Đơn vị tính quy đổi

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | InventoryItemID | uniqueidentifier | NOT NULL | FK → InventoryItem |
| 2 | UnitID | uniqueidentifier | NOT NULL | ĐVT |
| 3 | ConvertRate | decimal | NULL | Tỷ lệ quy đổi về ĐVT chính |
| 4 | IsMainUnit | bit | NULL | Là ĐVT chính? |
| 5 | SalePrice | decimal | NULL | Giá bán theo ĐVT này |

---

## 3. CHỨNG TỪ NHẬP KHO (INInward)

### 3.1 INInward — Phiếu nhập kho

**Mô tả**: Master phiếu nhập kho. Nguồn nhập: mua hàng, sản xuất, điều chỉnh tăng...

Cấu trúc master chuẩn: RefID, RefType, RefDate, RefNo, AccountObjectID (NCC), TotalAmount, CurrencyID, ExchangeRate, IsPosted...

### 3.2 INInwardDetail — Chi tiết nhập kho

| Nhóm cột | Mô tả |
|----------|-------|
| **Định danh** | RefDetailID (PK), RefID (FK → INInward), RefType |
| **Hàng hóa** | InventoryItemID, UnitID, Quantity, UnitPrice, Amount |
| **TK đối ứng** | DebitAccount (TK kho), CreditAccount (TK nguồn) |
| **Quy đổi** | MainUnitID, MainUnitPrice, MainConvertRate, MainQuantity |
| **Tùy chỉnh** | CustomField1-10, LotNo, ExpiryDate, StockID (vị trí kho) |

---

## 4. CHỨNG TỪ XUẤT KHO (INOutward)

### 4.1 INOutward — Phiếu xuất kho

Cấu trúc tương tự INInward nhưng ngược chiều: DebitAccount (TK CP/giá vốn), CreditAccount (TK kho).

### 4.2 INOutwardDetail — Chi tiết xuất kho

Tương tự INInwardDetail + các cột đặc thù:
- OutwardPrice, OutwardAmount (giá xuất kho — tính theo FIFO/Bình quân)
- QuantityOnBook (số lượng tồn sổ sách)

---

## 5. CHUYỂN KHO (INTransfer)

**Mô tả**: Chuyển hàng giữa các kho, giữa các vị trí trong cùng kho.

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **RefID** | uniqueidentifier | NOT NULL | PK |
| 2 | RefType | int | NULL | |
| 3 | RefDate | datetime | NULL | Ngày chuyển |
| 4 | RefNo | nvarchar(20) | NULL | Số CT |
| 5 | **FromStockID** | uniqueidentifier | NULL | Kho nguồn |
| 6 | **ToStockID** | uniqueidentifier | NULL | Kho đích |
| 7 | JournalMemo | nvarchar(255) | NULL | Diễn giải |

**Detail**: InventoryItemID, Quantity, UnitPrice, FromStockDetailID, ToStockDetailID...

---

## 6. LẮP RÁP / THÁO DỠ (INAssemblyDisassembly)

### 6.1 INAssemblyDisassembly — Chứng từ lắp ráp/tháo dỡ (17 cột)

**Mô tả**: Lắp ráp nhiều NVL → 1 thành phẩm, hoặc tháo dỡ 1 thành phẩm → nhiều NVL.

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **RefID** | uniqueidentifier | NOT NULL | PK |
| 2 | BranchID | uniqueidentifier | NULL | |
| 3 | RefType | int | NULL | 1=Lắp ráp, 2=Tháo dỡ |
| 4 | RefDate | datetime | NULL | |
| 5 | RefNo | nvarchar(?) | NULL | |
| 6 | **InventoryItemID** | uniqueidentifier | NULL | FK → InventoryItem (TP/NVL chính) |
| 7 | UnitID | uniqueidentifier | NULL | ĐVT |
| 8 | **Quantity** | decimal | NULL | Số lượng |
| 9 | JournalMemo | nvarchar(255) | NULL | Diễn giải |
| 10 | IsOutWardedLastYear | bit | NULL | Đã xuất từ năm trước? |

### 6.2 INAssemblyDisassemblyDetail — Chi tiết lắp ráp/tháo dỡ (7 cột)

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | RefDetailID | uniqueidentifier | NOT NULL | PK |
| 2 | **RefID** | uniqueidentifier | NOT NULL | FK |
| 3 | InventoryItemID | uniqueidentifier | NULL | NVL thành phần (nếu lắp ráp) / TP con (nếu tháo dỡ) |
| 4 | Description | nvarchar(255) | NULL | |
| 5 | UnitID | uniqueidentifier | NULL | |
| 6 | **Quantity** | decimal | NULL | Số lượng |
| 7 | SortOrder | int | NULL | |
| 8 | StockID | uniqueidentifier | NULL | Vị trí kho |

---

## 7. KIỂM KÊ KHO (INAudit)

### 7.1 INAudit — Biên bản kiểm kê (47 cột)

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **RefID** | uniqueidentifier | NOT NULL | PK |
| 2 | BranchID | uniqueidentifier | NULL | |
| 3 | DisplayOnBook | int | NULL | |
| 4 | RefNo | nvarchar(20) | NULL | Số BBKK |
| 5 | RefType | int | NULL | |
| 6 | RefDate | datetime | NULL | Ngày KK |
| 7 | RefTime | datetime | NULL | Giờ KK |
| 8 | **StockID** | uniqueidentifier | NULL | Kho kiểm kê |
| 9 | JournalMemo | nvarchar(255) | NULL | Diễn giải |
| 10 | **AuditDate** | datetime | NULL | Ngày kiểm kê |
| 11 | **IsValueAudit** | bit | NULL | KK giá trị? |
| 12 | **IsQualityAudit** | bit | NULL | KK chất lượng? |
| 13 | Summary | nvarchar(?) | NULL | Kết luận |
| 14 | **IsExecuted** | bit | NULL | Đã xử lý? |
| 15 | INInwardRefID | uniqueidentifier | NULL | FK → INInward (điều chỉnh tăng) |
| 16 | INOutwardRefID | uniqueidentifier | NULL | FK → INOutward (điều chỉnh giảm) |
| 17 | **AuditType** | int | NULL | Loại kiểm kê |

### 7.2 INAuditDetail — Chi tiết kiểm kê (72 cột)

**Mô tả**: Chi tiết từng mặt hàng được kiểm kê — BẢNG LỚN.

| Nhóm cột | Mô tả |
|----------|-------|
| **Định danh** | RefDetailID, RefID, InventoryItemID |
| **Đơn vị** | UnitID, UnitPrice |
| **Sổ sách** | QuantityOnBook, AmountOnBook |
| **Thực tế** | QuantityAudit, AmountAudit |
| **Chênh lệch** | DiffQuantity, DiffAmount |
| **Chất lượng** | GoodQuantity, LowQuantity, LostQuantity |
| **Xử lý** | ExecuteAction (xử lý thế nào?) |
| **Serial/Lot** | LotNo, ExpiryDate, SerialNumber1-5, IncludeSerialNotInStock |
| **Vị trí** | StockID, SortOrder |

### 7.3 INAuditMemberDetail — Thành viên kiểm kê (8 cột)

| # | Column | Type | Null |
|---|--------|------|------|
| 1 | RefDetailID | uniqueidentifier | NOT NULL |
| 2 | RefID | uniqueidentifier | NOT NULL |
| 3 | AccountObjectName | nvarchar(128) | NULL |
| 4 | Position | nvarchar(128) | NULL |
| 5 | Representative | nvarchar(255) | NULL |
| 6 | SortOrder | int | NULL |

---

## 8. SỔ KHO (INInventoryBook)

### 8.1 INInventoryBook — Sổ kho (101 cột)

**Mô tả**: Sổ kho tổng hợp, ghi nhận mọi biến động nhập-xuất-tồn.

| Nhóm cột | Mô tả |
|----------|-------|
| **Định danh** | InventoryBookID (PK), InventoryPostedDate |
| **Chứng từ gốc** | RefID, RefType, RefDate, PostedDate, RefNo |
| **Đối tượng** | AccountObjectID, AccountObjectName, ReceiptName (người nhận), Address |
| **Diễn giải** | JournalMemo, DocumentIncluded |
| **Tổ chức** | BranchID, RefOrder, VoucherRefType |
| **Hiển thị** | DisplayOnBook, Note, IsPostedManagement |
| **Audit** | CreatedDate, CreatedBy, ModifiedDate, ModifiedBy |

### 8.2 INInventoryBookDetail — Chi tiết sổ kho (124 cột)

**Mô tả**: Chi tiết từng dòng nhập/xuất trong sổ kho. **BẢNG LỚN NHẤT PHÂN HỆ IN**.

| Nhóm cột | Mô tả |
|----------|-------|
| **Liên kết** | InventoryBookDetailID (PK), InventoryBookID, RefDetailID |
| **Kho** | StockID, FromStockID, ToStockID |
| **Hàng hóa** | InventoryItemID, Description |
| **Số lượng** | UnitID, InwardQuantity, ActualInwardQuantity, OutwardQuantity, ActualOutwardQuantity |
| **Lot/HSD** | LotNo, ExpiryDate |
| **ĐVT chính** | MainUnitID, MainUnitPrice, MainConvertRate, MainActualInwardQuantity, MainActualOutwardQuantity |
| **Khác** | Note, ExchangeRateOperator, SortOrder |

---

## 9. TỔNG HỢP NHẬP XUẤT TỒN

### 9.1 INInwardOutwardList — Danh sách nhập xuất tồn (114 cột)

**Mô tả**: BẢNG TRUNG GIAN lớn — tổng hợp nhập/xuất/tồn cho báo cáo. Có thể được tạo tự động định kỳ.

---

## 10. CÁC BẢNG IN KHÁC

| Bảng | Mô tả |
|------|-------|
| `INAdjust` | Điều chỉnh kho (tăng/giảm không qua chứng từ) |
| `INProductionOrder` | Lệnh sản xuất |
| `INProductionOrderProduct` | Sản phẩm theo lệnh SX |
| `INInwardOutward` | Tổng hợp nhập xuất (dạng khác của INInwardOutwardList) |
| `INBook` | Sổ kho dạng legacy |
| `InventoryLedger` (86 cột) | Sổ cái kho (thuộc GL) |
| `InventoryItem_UpdatePriceLog` | Log cập nhật giá |
| `InventoryItemInSAPolicyInactive` | Mặt hàng trong chính sách bán - ngừng |
| `InventoryItemInSAPolicyNotInactive` | Mặt hàng trong chính sách bán - đang dùng |
| `INInwardDetailImport*` | Chi tiết nhập khẩu |
| `Stock` | Danh mục kho/vị trí kho |

---

## 11. SƠ ĐỒ QUAN HỆ

```mermaid
erDiagram
    InventoryItem ||--o{ INInwardDetail : "InventoryItemID"
    InventoryItem ||--o{ INOutwardDetail : "InventoryItemID"
    InventoryItem ||--o{ INTransferDetail : "InventoryItemID"
    InventoryItem ||--o{ INAuditDetail : "InventoryItemID"
    InventoryItem }o--|| InventoryItemCategory : "InventoryItemCategoryID"
    
    INInward ||--o{ INInwardDetail : "RefID"
    INOutward ||--o{ INOutwardDetail : "RefID"
    INTransfer ||--o{ INTransferDetail : "RefID"
    
    INAssemblyDisassembly ||--o{ INAssemblyDisassemblyDetail : "RefID"
    
    INAudit ||--o{ INAuditDetail : "RefID"
    INAudit ||--o{ INAuditMemberDetail : "RefID"
    INAudit }o--|| INInward : "INInwardRefID"
    INAudit }o--|| INOutward : "INOutwardRefID"
    
    INInventoryBook ||--o{ INInventoryBookDetail : "InventoryBookID"
    
    INInwardOutwardList }o--|| INInward : "RefID"
    INInwardOutwardList }o--|| INOutward : "RefID"
```

---

## 12. VIEW LIÊN QUAN

| View | Mô tả |
|------|-------|
| `View_DIInventoryItem` | View danh mục vật tư hàng hóa |
| `View_DIInventoryItemByParam` | View VTHH theo tham số |
| `View_DIByBranchInventoryItemByParam` | VTHH theo chi nhánh |
| `View_DIInventoryItemCategory` | View nhóm VTHH |
| `View_DIViewAllocationObject` | View phân bổ đối tượng |
| `View_IN_InwardVoucher` | View chứng từ nhập kho |
| `View_InTransfer` | View chuyển kho |
| `View_IN_Adjust` | View điều chỉnh kho |
| `View_INBook` | View sổ kho |
| `View_INInwardOutward` | View nhập xuất |
| `View_INAssemblyDisassembly` | View lắp ráp/tháo dỡ |
| `View_INProductionOrderProduct` | View SP theo lệnh SX |
| `View_INProductionOrderProductWithInOutWardDone` | SP đã nhập/xuất xong |
| `View_DetailedInventoryBooks` | View sổ chi tiết kho |
| `View_SearchStock` | View tìm kiếm tồn kho |
| `View_InventoryItem_UpdatePriceLog` | View log cập nhật giá |
| `View_VoucherForInventoryItemHistory` | View lịch sử giao dịch VTHH |

---

## 13. FUNCTION LIÊN QUAN (Tính giá xuất kho)

### 13.1 FIFO (Nhập trước - Xuất trước)

| Function | Mô tả |
|----------|-------|
| `Func_UpdatePrice_FIFO_ListInwardLedgerID_ForAllocate` | Lấy danh sách ID nhập kho để phân bổ |
| `Func_UpdatePrice_FIFO_MainUnitPrice_InwardAfterAdjust` | Đơn giá nhập sau điều chỉnh |
| `Func_UpdatePrice_FIFOGet_OutwardAmount_ForAllocate_LastPart_OfInwardRow_FromTableInPriceFIFO` | Phân bổ phần cuối của dòng nhập |
| `Func_UpdatePrice_FIFOGetAmount_ForAllocate_OfRowQuantityZero_FromTableInPriceFIFO` | Phân bổ dòng SL=0 |
| `Func_UpdatePrice_FIFOGetAmountNotAllocate_Adjust_InwardNegative` | Chưa phân bổ - nhập âm |
| `Func_UpdatePrice_FIFOGetAmountNotAllocate_FromTableInPriceFIFO` | Chưa phân bổ |
| `Func_UpdatePrice_FIFOGetOutwardPriceMain_FromOneInwardRowTableInPriceFIFO` | Giá xuất từ 1 dòng nhập |

### 13.2 Bình quân tức thời

| Function | Mô tả |
|----------|-------|
| `Func_IN_GetDictionaryForImmediateAverageOutwardPrice` | Từ điển giá bình quân |
| `Func_InventoryItem_PriceOutwardImmediate_GetRemainQuantity` | Số lượng còn lại |

### 13.3 Khác

| Function | Mô tả |
|----------|-------|
| `Func_GetStockQuantityByInventoryItem` | Tồn kho theo mặt hàng |
| `Func_GetAmountAccum_InventoryItem_OutWard` | Lũy kế giá trị xuất |
| `Func_GetQuantityAccum_InventoryItem_OutWard` | Lũy kế số lượng xuất |
| `Func_GetMainUnitQuantity_FromQuantity` | Quy đổi SL về ĐVT chính |
| `Func_Calculate_InwardProductQuantity` | Tính SL nhập từ SX |
| `Func_Calculate_OutwardInventoryQuantity` | Tính SL xuất |
| `Func_IN_GetInwardBalanceForRealName` | Tồn kho theo tên thật |
| `Func_GetInventoryCategoryListName` | Danh sách nhóm VTHH |
| `Func_GetInventoryItemCategoryChild_ByInventoryCategoryID` | Nhóm con |
| `Func_GetItemCodeInTree` | Mã hàng trong cây |
| `Func_IN_InventoryItemIDSortOrder` | Sắp xếp mã hàng |

---

## 14. LUỒNG NGHIỆP VỤ

```
QUY TRÌNH KHO CHUẨN:

1. Nhập kho (INInward):
   - Nguồn: Mua hàng (từ PUVoucher), Sản xuất, Điều chỉnh tăng
   - INInwardDetail: InventoryItemID, Quantity, UnitPrice, StockID
   - Hạch toán: Nợ TK kho (156/152/155) / Có TK nguồn
   - Cập nhật InventoryLedger + StockQuantity

2. Xuất kho (INOutward):
   - Đích: Bán hàng (SAVoucher), Sản xuất, Điều chỉnh giảm
   - Giá xuất = tính theo FIFO/Bình quân (qua Func_UpdatePrice_FIFO_*)
   - Hạch toán: Nợ TK CP/GV (632/621/627) / Có TK kho
   - Cập nhật InventoryLedger + StockQuantity

3. Chuyển kho (INTransfer):
   - Chuyển hàng giữa các StockID
   - Không thay đổi tổng tồn, chỉ thay đổi vị trí

4. Lắp ráp / Tháo dỡ (INAssemblyDisassembly):
   - Lắp ráp: Xuất NVL → Nhập thành phẩm
   - Tháo dỡ: Xuất thành phẩm → Nhập NVL

5. Kiểm kê (INAudit):
   - Đếm thực tế, so sánh sổ sách
   - Chênh lệch → tạo INInward/INOutward điều chỉnh

6. Lên sổ kho (INInventoryBook):
   - Tự động từ INInward + INOutward
   - InventoryBookDetail ghi nhận chi tiết từng dòng
   - Theo dõi ActualInwardQuantity vs InwardQuantity (thực nhập vs chứng từ)
```

---

## 15. GHI CHÚ ĐẶC BIỆT

1. **Tính giá xuất kho phức tạp**: 7 functions cho FIFO + bình quân tức thời. Đây là phần khó nhất của phân hệ.

2. **INInwardOutwardList (114 cột)**: Bảng tổng hợp lớn nhất, dùng cho báo cáo nhập-xuất-tồn.

3. **INInventoryBookDetail (124 cột)**: Bảng chi tiết sổ kho lớn nhất, ghi nhận mọi biến động.

4. **INAuditDetail (72 cột)**: Hỗ trợ kiểm kê cả SỐ LƯỢNG, GIÁ TRỊ, CHẤT LƯỢNG (Good/Low/Lost), SERIAL NUMBER (5 serial), LOT/EXPIRY DATE.

5. **Stock (vị trí kho)**: Hỗ trợ quản lý nhiều kho, nhiều vị trí trong cùng 1 kho.

6. **Đa đơn vị tính**: Mọi dòng nhập/xuất đều có UnitID + MainUnitID + ConvertRate.

7. **Actual vs Document**: Sổ kho phân biệt SL chứng từ (InwardQuantity) và SL thực nhập (ActualInwardQuantity).

---

> **Đây là phân hệ cuối cùng của Đợt 2. Tiếp theo: Đợt 3 — Thuế, Giá thành, Hóa đơn điện tử, Cấu hình.**
