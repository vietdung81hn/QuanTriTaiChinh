# 11-TA: Thuế (Tax)

> **Phân hệ**: Tờ khai thuế GTGT, TNDN, TNCN, thuế nhập khẩu, thuế đặc biệt, thuế môi trường
> **Prefix**: `TA`, `TAGTGT`
> **Số bảng**: 45 | **Tổng số cột**: ~648
> **Ngày khảo sát**: 2026-05-01

---

## 1. TỔNG QUAN

Phân hệ Thuế quản lý toàn bộ quy trình kê khai thuế: từ việc tập hợp dữ liệu thuế phát sinh trong kỳ → lập tờ khai → theo dõi tình trạng nộp thuế. Hỗ trợ đầy đủ các sắc thuế: GTGT, TNDN, TNCN, thuế nhập khẩu, thuế tiêu thụ đặc biệt, thuế bảo vệ môi trường.

### Vai trò trong hệ thống:
- **TADeclaration**: Tờ khai thuế (Master)
- **TADeclarationDetail**: Chi tiết tờ khai (hóa đơn, chứng từ)
- **TADeclarationDetailPL**: Phụ lục tờ khai
- **TAGTGT**: Dữ liệu tổng hợp GTGT (bảng kê mua vào/bán ra)

---

## 2. DANH SÁCH BẢNG CHÍNH

### 2.1 TADeclaration — Tờ khai thuế

**Mô tả**: Master tờ khai thuế các loại (GTGT, TNDN, TNCN...).

| Nhóm cột | Mô tả |
|----------|-------|
| **Định danh** | RefID (PK), RefType, RefDate, RefNo |
| **Loại thuế** | TaxType (GTGT/TNDN/TNCN/TTĐB/BVMT), TaxPeriod (tháng/quý/năm) |
| **Kỳ thuế** | FromDate, ToDate, TaxYear, TaxMonth, TaxQuarter |
| **Số tiền** | TotalTaxAmount, PaidAmount, RemainingAmount |
| **Trạng thái** | Status (chưa nộp/đã nộp/quá hạn), IsPosted |
| **Cơ quan thuế** | TaxAuthorityID, TaxAuthorityName |
| **Người nộp** | AccountObjectID (công ty), TaxCode |

### 2.2 TADeclarationDetail — Chi tiết tờ khai

**Mô tả**: Chi tiết từng hóa đơn/chứng từ trong tờ khai thuế.

| Nhóm cột | Mô tả |
|----------|-------|
| **Liên kết** | RefDetailID (PK), TADeclarationID (FK) |
| **Hóa đơn gốc** | RefID, RefType (loại CT gốc), InvNo, InvDate, InvSeries |
| **Đối tượng** | AccountObjectID, AccountObjectName, TaxCode |
| **Số tiền** | Amount, VATRate, VATAmount |
| **Loại** | IsImportVAT, IsSpecialVAT, IsEnvironmentVAT, IsVAT |

### 2.3 TADeclarationDetailPL0102 — Phụ lục GTGT 01-02

**Mô tả**: Bảng kê hóa đơn, chứng từ hàng hóa, dịch vụ mua vào (PL 01-02/GTGT).

### 2.4 TAGTGT — Tổng hợp GTGT (bảng kê)

**Mô tả**: Bảng kê tổng hợp mua vào/bán ra phục vụ kê khai thuế GTGT.

- **TAGTGT_Detail**: Chi tiết bảng kê
- **TAGTGT_Detail_PU**: Chi tiết mua vào (từ PUVoucher/PUInvoice)
- **TAGTGT_Detail_SA**: Chi tiết bán ra (từ SAVoucher/SAInvoice)

---

## 3. CÁC LOẠI TỜ KHAI

| Bảng | Mô tả | Loại thuế |
|------|-------|-----------|
| `TADeclaration_01GTGT` | Tờ khai GTGT (mẫu 01/GTGT) | GTGT |
| `TADeclaration_02GTGT` | Tờ khai GTGT (mẫu 02/GTGT - trực tiếp) | GTGT |
| `TADeclaration_03TNDN` | Tờ khai TNDN tạm tính | TNDN |
| `TADeclaration_04TNDN` | Tờ khai quyết toán TNDN | TNDN |
| `TADeclaration_05TNDN` | Phụ lục chuyển lỗ TNDN | TNDN |
| `TADeclaration_TNCN` | Tờ khai TNCN | TNCN |
| `TADeclaration_TTDB` | Tờ khai thuế TTĐB | TTĐB |
| `TADeclaration_BVMT` | Tờ khai thuế BVMT | BVMT |

---

## 4. CÁC BẢNG TA KHÁC

| Nhóm | Bảng | Mô tả |
|------|------|-------|
| **Tờ khai** | `TADeclaration` | Master tờ khai |
| | `TADeclarationDetail` | Chi tiết tờ khai |
| | `TADeclarationDetail_*` | Các phụ lục |
| **Tổng hợp** | `TAGTGT` | Tổng hợp GTGT |
| | `TAGTGT_Detail` | Chi tiết tổng hợp |
| | `TAGTGT_Detail_PU` | Chi tiết mua vào |
| | `TAGTGT_Detail_SA` | Chi tiết bán ra |
| **Cấu hình** | `TAConfig` | Cấu hình thuế |
| | `TATaxRate` | Biểu thuế suất |
| | `TATaxAuthority` | Cơ quan thuế |
| **Nộp thuế** | `TATaxPayment` | Giấy nộp tiền vào NSNN |
| | `TATaxPaymentDetail` | Chi tiết nộp thuế |
| **Báo cáo** | `TAReport*` | Các báo cáo thuế |

---

## 5. VIEW LIÊN QUAN

| View | Mô tả |
|------|-------|
| `View_TAGTGT_Detail` | View tổng hợp GTGT chi tiết |

---

## 6. FUNCTION LIÊN QUAN

| Function | Mô tả |
|----------|-------|
| `Func_TA_EnoughtTaxPayment` | Kiểm tra đã nộp đủ thuế chưa |
| `Func_TA_EnoughtTaxPayment_VATAccount` | Kiểm tra VAT đã nộp đủ |
| `Func_TA_TADeclarationDetail_01GTGT_PL0102` | Dữ liệu PL 01-02/GTGT |
| `Func_GetDefaultTADeclarationGeneral` | Lấy tờ khai mặc định |
| `Func_Post_GetRelationRefIDFromVoucherRefID_TAX` | Quan hệ CT → thuế |
| `Func_SelectVoucher_GetRelationRefIDFromVoucherRefID_TAX` | Chọn CT → quan hệ thuế |
| `Func_SelectVoucher_GetRelationRefIDFromVoucherRefID_VatDeclare` | Chọn CT → kê khai VAT |

---

## 7. LUỒNG NGHIỆP VỤ

```
QUY TRÌNH KÊ KHAI THUẾ:

1. Tập hợp dữ liệu:
   - Từ PUVoucher/PUInvoice → hóa đơn mua vào (VAT đầu vào)
   - Từ SAVoucher/SAInvoice → hóa đơn bán ra (VAT đầu ra)
   - TAGTGT_Detail_PU / TAGTGT_Detail_SA: bảng kê tự động

2. Lập tờ khai (TADeclaration):
   - Chọn loại thuế (GTGT/TNDN/TNCN...)
   - Chọn kỳ thuế (tháng/quý/năm)
   - Hệ thống tự động tổng hợp số liệu từ TAGTGT

3. Điền phụ lục:
   - PL 01-02/GTGT: bảng kê mua vào (Func_TA_TADeclarationDetail_01GTGT_PL0102)
   - Các phụ lục khác tùy loại thuế

4. Nộp tờ khai:
   - Xuất XML gửi cơ quan thuế
   - Cập nhật Status = "Đã nộp"

5. Nộp tiền thuế:
   - Tạo TATaxPayment (giấy nộp tiền)
   - Liên kết với CAPayment/BAWithDraw
   - Cập nhật PaidAmount, RemainingAmount

6. Theo dõi:
   - Func_TA_EnoughtTaxPayment: kiểm tra đã nộp đủ chưa
   - Báo cáo tình hình nộp thuế
```

---

## 8. GHI CHÚ ĐẶC BIỆT

1. **Tự động tổng hợp từ chứng từ**: TAGTGT được tạo tự động từ PU và SA, giảm thiểu nhập liệu thủ công.

2. **Hỗ trợ đầy đủ sắc thuế VN**: GTGT (khấu trừ + trực tiếp), TNDN (tạm tính + quyết toán + chuyển lỗ), TNCN, TTĐB, BVMT.

3. **Theo dõi nộp thuế**: TATaxPayment liên kết với chứng từ chi (CAPayment/BAWithDraw) → truy vết đầy đủ.

4. **Phụ lục XML**: Hỗ trợ xuất XML theo định dạng Tổng cục Thuế (Func_ReplaceXMLSpecialCharacters).

---

> **File tiếp theo**: [12-JC: Giá thành](12-jc-job-costing.md)
