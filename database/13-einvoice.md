# 13-EInvoice: Hóa Đơn Điện Tử (E-Invoice)

> **Phân hệ**: Quản lý trạng thái hóa đơn điện tử, thay thế hóa đơn, tích hợp với cơ quan thuế
> **Prefix**: `EInvoice`
> **Số bảng**: 2 | **Tổng số cột**: ~25
> **Ngày khảo sát**: 2026-05-01

---

## 1. TỔNG QUAN

Phân hệ Hóa đơn điện tử là phân hệ nhỏ nhất (chỉ 2 bảng) nhưng quan trọng cho việc tuân thủ quy định về hóa đơn điện tử tại Việt Nam. Quản lý trạng thái phát hành hóa đơn và xử lý thay thế hóa đơn.

### Vai trò trong hệ thống:
- **EInvoiceStatus**: Trạng thái hóa đơn điện tử (đã phát hành, đã ký, đã gửi CQT...)
- **EInvoiceReplacement**: Thay thế hóa đơn (khi hóa đơn sai sót cần thay thế)

---

## 2. DANH SÁCH BẢNG

### 2.1 EInvoiceStatus — Trạng thái hóa đơn điện tử

**Mô tả**: Theo dõi trạng thái phát hành hóa đơn điện tử cho từng chứng từ bán hàng.

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **EInvoiceStatusID** | uniqueidentifier | NOT NULL | PK |
| 2 | RefID | uniqueidentifier | NULL | FK → SAInvoice / SAVoucher |
| 3 | RefType | int | NULL | Loại chứng từ gốc |
| 4 | **InvNo** | nvarchar(20) | NULL | Số hóa đơn |
| 5 | **InvSeries** | nvarchar(20) | NULL | Ký hiệu hóa đơn |
| 6 | **InvDate** | datetime | NULL | Ngày hóa đơn |
| 7 | **EInvoiceCode** | nvarchar(50) | NULL | Mã hóa đơn điện tử (CQT cấp) |
| 8 | **Status** | int | NULL | Trạng thái (0=Chưa PH, 1=Đã PH, 2=Đã ký, 3=Đã gửi CQT, 4=CQT chấp nhận, 5=CQT từ chối) |
| 9 | SignedDate | datetime | NULL | Ngày ký số |
| 10 | SentDate | datetime | NULL | Ngày gửi CQT |
| 11 | CQTResponseDate | datetime | NULL | Ngày CQT phản hồi |
| 12 | CQTMessage | nvarchar(500) | NULL | Thông báo từ CQT |
| 13 | XMLData | nvarchar(max) | NULL | Dữ liệu XML hóa đơn |
| 14 | IsConverted | bit | NULL | Đã chuyển đổi từ HĐ giấy? |

### 2.2 EInvoiceReplacement — Thay thế hóa đơn

**Mô tả**: Quản lý việc thay thế hóa đơn khi phát hiện sai sót.

| # | Column | Type | Null | Ghi chú |
|---|--------|------|------|---------|
| 1 | **ReplacementID** | uniqueidentifier | NOT NULL | PK |
| 2 | **OldRefID** | uniqueidentifier | NULL | FK → SAInvoice (HĐ cũ bị thay thế) |
| 3 | OldInvNo | nvarchar(20) | NULL | Số HĐ cũ |
| 4 | OldInvSeries | nvarchar(20) | NULL | Ký hiệu HĐ cũ |
| 5 | **NewRefID** | uniqueidentifier | NULL | FK → SAInvoice (HĐ mới thay thế) |
| 6 | NewInvNo | nvarchar(20) | NULL | Số HĐ mới |
| 7 | NewInvSeries | nvarchar(20) | NULL | Ký hiệu HĐ mới |
| 8 | **ReplacementReason** | nvarchar(500) | NULL | Lý do thay thế |
| 9 | ReplacementDate | datetime | NULL | Ngày thay thế |
| 10 | IsSentToCQT | bit | NULL | Đã gửi thông báo CQT? |

---

## 3. VIEW LIÊN QUAN

| View | Mô tả |
|------|-------|
| `View_EInvoice` | View tổng hợp hóa đơn điện tử (từ SAInvoice + EInvoiceStatus) |

---

## 4. LUỒNG NGHIỆP VỤ

```
QUY TRÌNH HÓA ĐƠN ĐIỆN TỬ:

1. Tạo hóa đơn bán (SAInvoice):
   - Nhập InvNo, InvSeries, InvDate
   - Dữ liệu hàng hóa, thuế, tổng tiền

2. Phát hành HĐĐT:
   - Tạo EInvoiceStatus (Status = 0: Chưa phát hành)
   - Xuất XML từ SAInvoice (Func_ReplaceXMLSpecialCharacters)
   - Ký số → Status = 2 (Đã ký)
   - Gửi CQT → Status = 3 (Đã gửi)

3. Nhận phản hồi CQT:
   - Status = 4 (CQT chấp nhận) hoặc 5 (CQT từ chối)
   - Lưu CQTMessage, CQTResponseDate
   - EInvoiceCode: mã HĐĐT do CQT cấp

4. Thay thế hóa đơn (EInvoiceReplacement):
   - Khi HĐ sai sót → tạo HĐ mới (SAInvoice mới)
   - EInvoiceReplacement liên kết OldRefID → NewRefID
   - Gửi thông báo điều chỉnh CQT
   - CQT chấp nhận → HĐ cũ bị hủy, HĐ mới có hiệu lực

5. Chuyển đổi HĐ giấy → HĐĐT:
   - IsConverted = 1
   - Lưu thông tin HĐ giấy cũ
```

---

## 5. GHI CHÚ ĐẶC BIỆT

1. **Chỉ 2 bảng nhưng quan trọng**: EInvoiceStatus + EInvoiceReplacement xử lý toàn bộ quy trình HĐĐT.

2. **Tích hợp SAInvoice**: EInvoiceStatus.RefID trỏ đến SAInvoice — mỗi hóa đơn bán hàng có thể được phát hành dưới dạng HĐĐT.

3. **XML Data**: Lưu trữ XML hóa đơn để gửi CQT (theo định dạng Tổng cục Thuế).

4. **CQT Response**: Theo dõi phản hồi từ CQT (chấp nhận/từ chối) với thông báo chi tiết.

5. **Thay thế có truy vết**: EInvoiceReplacement lưu cả OldRefID và NewRefID → dễ dàng kiểm tra lịch sử thay đổi.

---

> **File tiếp theo**: [14-Config: Cấu hình hệ thống](14-config.md)
