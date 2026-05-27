# UI Reference — Báo Cáo Công Nợ (HCW Survey)

Tài liệu này ghi lại kết quả khảo sát giao diện báo cáo Công Nợ trên hệ thống HCW, bao gồm cả phân tích kỹ thuật và nghiệp vụ, làm cơ sở thiết kế trang tương tự trong QTTC.

**Nguồn khảo sát:** https://hcw.com.vn/p/BF_gCvYT184XhkJ3JQnuNoo  
**Ngày khảo sát:** 2026-05-16

---

## 1. Kiến trúc kỹ thuật trang

Trang HCW là một CMS page nhúng ứng dụng Google Apps Script qua **iframe cross-origin**:

```
hcw.com.vn/p/<page-id>          ← CMS container (HCW platform)
  └── <iframe src="script.google.com/macros/s/<id>/exec">
        └── Toàn bộ UI Công Nợ  ← Google Apps Script Web App
```

**Hàm ý cho QTTC:** Chúng ta build trực tiếp trong React/FastAPI, không cần iframe. Toàn bộ UI là component thuần.

---

## 2. Cấu trúc layout tổng thể

```
┌──────────────────────────────────────────────────────────────────┐
│  [Sidebar 160px]  │  [Main Content Area]                         │
│                   │                                              │
│  Logo + menu      │  [Page Header: "Công Nợ" + Tab Bar]         │
│  navigation       │  [Action Buttons (Bảng tab only)]            │
│                   │  [Filter Bar]                                │
│                   │  ──────────────────────────────────────────  │
│                   │  [Tab Content: Dashboard | Bảng | Lịch]     │
└──────────────────────────────────────────────────────────────────┘
```

---

## 3. Sidebar Navigation

Sidebar tối màu (dark navy ~`#1e2235`), chiều rộng cố định ~160px.

### Nhóm KINH DOANH

| Icon color | Menu item | Trạng thái |
|---|---|---|
| 🟠 (cam) | Khách Hàng | Normal |
| 🟠 (cam xe tải) | Nhà Cung Cấp | Normal |
| 🟢 (xanh lá) | Quản Trị Dòng Tiền | Normal |
| 🟡 (vàng file) | **Công Nợ** | **Active** (nền sáng hơn, border trái) |
| 🔵 (xanh chart) | Dự báo dòng tiền | Normal |
| 🩷 (hồng chart) | Phân tích tài chính | Normal |

### Nhóm QUẢN TRỊ

Quản Lý Phòng Ban · Nhân Sự · Quản Lý Quyền · Cấu Hình · Bản Quyền và Hỗ Trợ

### Footer sidebar

- Avatar tròn + tên: **Quản trị hệ thống** / sub: "Sửa hồ sơ"
- Button "Đăng xuất" (outline, full width)

**Active state:** Item được chọn có nền nhạt hơn + border accent trái (~3px, màu vàng/gold).

---

## 4. Page Header & Tab Navigation

### Page Header

```
📄 Công Nợ  |  Bảng  |  📊 Dashboard  |  📅 Lịch Công Nợ
```

- Breadcrumb icon: 📄 màu vàng/cam trước "Công Nợ"
- Ba tab: **Bảng** · **Dashboard** · **Lịch Công Nợ**
- Tab active: Hiển thị với **nền cam/orange pill** (rounded chip)
- Tab không active: Text thuần, không có nền

### Action Buttons (chỉ xuất hiện ở tab Bảng)

Nhóm button ở góc trên phải:

| Button | Style | Hành động |
|---|---|---|
| **+ Thêm công nợ** | Primary (xanh/cam) | Mở form thêm công nợ inline |
| **Thêm 5** | Secondary dropdown | Thêm 5 bản ghi mẫu |
| **Làm mới** | Icon + text | Refresh dữ liệu |
| 📅 | Icon button | Chuyển tháng / calendar picker |
| **Khóa tháng** | Danger (đỏ/cam đậm) | Khóa không cho sửa tháng hiện tại |
| 👤 | Icon button | Filter theo người tạo |

---

## 5. Filter Bar (chung cho Bảng và Lịch Công Nợ)

Filter bar nằm ngay dưới Tab Navigation, full width.

| Control | Type | Options / Giá trị mẫu |
|---|---|---|
| Tìm kiếm | Text input | Placeholder "Tìm kiếm..." |
| Tất cả loại | Dropdown | Tất cả loại / Phải thu / Phải trả |
| Đang nợ / Tất cả | Dropdown | Đang nợ / Tất cả / Đã thanh toán |
| Tất cả KH | Dropdown | Tất cả KH + list khách hàng |
| Tất cả NCC | Dropdown | Tất cả NCC + list nhà cung cấp (xem §5.1) |
| Người tạo | Dropdown | Tất cả người dùng trong hệ thống |
| Năm | Dropdown | 2026 (năm hiện tại) |
| Tháng | Dropdown | Tháng 5 (Bảng) · Tất cả tháng (Dashboard) |
| Ngày từ | Date picker | dd/mm/yyyy |
| Ngày đến | Date picker | dd/mm/yyyy |
| ✕ | Clear button | Xóa filter ngày |

### 5.1 — Danh sách NCC quan sát được

Tất cả NCC · Agency - Partners (nếu có) · ZENTOWER · Mintagral Ads · Unity Ads · Applovin Ads · Tiktok Ads · Apple Search Ads

**Lưu ý:** Dashboard dùng filter "Tất cả tháng" mặc định; Bảng và Lịch Công Nợ dùng tháng hiện tại.

---

## 6. Tab: Bảng (Transaction List)

Tab Bảng là nơi người dùng **xem và nhập thủ công từng bản ghi công nợ**.

### 6.1 — Summary Cards (3 cards ngang)

| Card | Label | Màu icon | Giá trị mẫu |
|---|---|---|---|
| 1 | TỔNG PHẢI THU | Mũi tên xuống xanh lá | 77,669,145,565 đ |
| 2 | TỔNG PHẢI TRẢ | Mũi tên lên đỏ | 0 đ |
| 3 | CÔNG NỢ RÒNG | Icon cân bằng xanh | 77,669,145,565 đ |

### 6.2 — Bảng giao dịch công nợ

Bảng danh sách các giao dịch công nợ đã nhập thủ công.

**Cột bảng (16 cột + checkbox):**

| # | Tên cột | Ghi chú |
|---|---|---|
| 0 | Checkbox | Select all / individual |
| 1 | Ngày tạo | Ngày nhập bản ghi |
| 2 | Người tạo | Tên người nhập |
| 3 | Loại | Phải thu / Phải trả |
| 4 | Trạng thái | Đang nợ / Đã thanh toán / ... |
| 5 | Hợp đồng | Mã hợp đồng |
| 6 | Hóa đơn | Số hóa đơn |
| 7 | Khách hàng / Nhà cung cấp | Tên đối tác |
| 8 | Giá trị | Tổng giá trị gốc |
| 9 | Sau ĐC | Sau điều chỉnh (supplemental) |
| 10 | Đã thanh toán | Số tiền đã thu/trả |
| 11 | Còn lại | Giá trị − Đã thanh toán |
| 12 | Hạn thanh toán | Due date |
| 13 | Mô tả | Ghi chú mô tả |
| 14 | Ghi chú | Ghi chú bổ sung |
| 15 | Note | Ghi chú tự do (EN) |
| 16 | Hành động | Edit / Delete buttons |

**Empty state:** Icon tài liệu + text "Chưa có công nợ nào" (căn giữa, màu xám).

### 6.3 — Form "Thêm công nợ"

Khi click "+ Thêm công nợ", mở form inline hoặc modal:

| Field | Type | Ghi chú |
|---|---|---|
| Người tạo | Text / select | Auto-fill người dùng hiện tại |
| Loại | Radio/Select | Phải thu / Phải trả |
| Khách hàng / Nhà cung cấp | Dropdown search | Danh sách từ hệ thống |
| Hợp đồng | Text | Mã hợp đồng |
| Hóa đơn số | Text | Số hóa đơn |
| Giá trị | Currency input | VND, format số |
| Hạn thanh toán | Date picker | dd/mm/yyyy |
| Trạng thái | Select | Đang nợ / Đã thanh toán |
| Mô tả | Textarea | Ghi chú tự do |

**Buttons trong form:** "Hủy" (secondary) · "Lưu" (primary)

---

## 7. Tab: Dashboard (Analytics)

Tab Dashboard hiển thị **phân tích tổng hợp** công nợ theo kỳ, tính từ dữ liệu SQL Server + supplemental data.

### 7.1 — Kỳ phân tích Banner

Full-width banner màu vàng nhạt:
- Icon: 📅
- Text: **"Kỳ phân tích: Năm 2026"**
- Bên phải: "Số liệu tính theo ngày phát sinh hợp đồng"

### 7.2 — KPI Cards (8 cards, 2 hàng × 4 cột)

**Hàng 1 — Phải Thu:**

| Card | Label | Icon | Màu value | Giá trị mẫu | Sub-label |
|---|---|---|---|---|---|
| 1 | ĐẦU KỲ · PHẢI THU | 🔄 xanh | Xanh đậm | 36,628,701,720 đ | Dư nợ trước kỳ |
| 2 | PHÁT SINH · PHẢI THU | ➕ xanh lá | Xanh lá | 41,040,443,845 đ | HĐ mới trong kỳ |
| 3 | ĐÃ THU · TRONG KỲ | ✅ xanh lá | Xanh lá | 0 đ | Thanh toán trong kỳ |
| 4 | CUỐI KỲ · PHẢI THU | 👤 xanh | Trắng (nền xanh đậm) | 77,669,145,565 đ | Đầu kỳ + Phát sinh – Đã thu |

Card 4 (CUỐI KỲ PHẢI THU): nền gradient **xanh đậm** `#1d4ed8`, text trắng, quan trọng nhất.

**Hàng 2 — Phải Trả:**

| Card | Label | Icon | Màu value | Giá trị mẫu | Sub-label |
|---|---|---|---|---|---|
| 5 | ĐẦU KỲ · PHẢI TRẢ | 🔄 cam | Cam | 0 đ | Dư nợ trước kỳ |
| 6 | PHÁT SINH · PHẢI TRẢ | ➕ hồng | Hồng/đỏ | 0 đ | HĐ mới trong kỳ |
| 7 | ĐÃ TRẢ · TRONG KỲ | ✅ xám | Xám | 0 đ | Thanh toán trong kỳ |
| 8 | CUỐI KỲ · PHẢI TRẢ | 📦 cam | Trắng (nền cam-đỏ) | 0 đ | Đầu kỳ + Phát sinh – Đã trả |

Card 8 (CUỐI KỲ PHẢI TRẢ): nền gradient **cam → đỏ** `#f97316` → `#ef4444`, text trắng.

### 7.3 — Hero Banner: Công Nợ Ròng Cuối Kỳ

Full-width banner màu tím:

- Background: Gradient tím `#7c3aed` → `#a855f7`
- Icon: ⚖️ (cân bằng)
- Label: **"CÔNG NỢ RÒNG CUỐI KỲ"**
- Value trái: **77,669,145,565 đ** (font ~28-32px, bold, trắng)
- Bên phải (2 dòng):
  - "Phải thu cuối kỳ: **77,669,145,565 đ**"
  - "Phải trả cuối kỳ: **0 đ**"

```
Công nợ ròng cuối kỳ = Phải thu cuối kỳ − Phải trả cuối kỳ
```

### 7.4 — Bảng "Dư Nợ Phải Thu Theo Khách Hàng"

- Icon: 👤 màu xanh · Badge: **"Năm 2026"** (pill xanh nhạt)
- Scroll riêng trong container (không cuộn toàn trang)

**Cột (9 cột):**

| # | Tên cột | Màu header | Ghi chú |
|---|---|---|---|
| 1 | Khách hàng | Đen | Tên đối tác |
| 2 | Dư nợ đầu kỳ | Xám | Số gạch chân |
| 3 | Phát sinh trong kỳ | Xám | Số gạch chân |
| 4 | **Sau điều chỉnh** | **Cam `#f97316`** | Nhập tay — hiện "—" nếu chưa có |
| 5 | **Đã thu trong kỳ** | **Xanh lá `#22c55e`** | Hiện "-" nếu chưa có |
| 6 | **Dư nợ cuối kỳ** | **Xanh đậm `#2563eb`** | Bold, gạch chân — KPI chính |
| 7 | Quá hạn (hiện tại) | Xám | "-" đỏ nếu không có |
| 8 | Tỷ lệ quá hạn / dư nợ cuối kỳ | Xám | Format "0.0%" |
| 9 | Tỷ trọng | Xám | Mini horizontal bar xanh + "X.X%" |

**Màu đặc biệt:**
- `Sau điều chỉnh` (cam): Đây là `report_supplemental_data` — người dùng nhập tay
- `Đã thu trong kỳ` (xanh): Có thể từ SQL Server hoặc nhập tay
- `Dư nợ cuối kỳ` (xanh đậm): Số tính toán quan trọng nhất

```
Dư nợ cuối kỳ (dòng) = Dư nợ đầu kỳ + Phát sinh + Sau điều chỉnh − Đã thu
```

**Dữ liệu mẫu (Năm 2026):**

| Khách hàng | Đầu kỳ | Phát sinh | Cuối kỳ | Tỷ trọng |
|---|---|---|---|---|
| IAP Apple - MATECH | 14,599,269,880 | 15,249,314,695 | **29,848,584,575** | 38.4% |
| IAP Apple - TVCAST | 8,463,434,720 | 7,507,746,472 | **15,971,181,192** | 20.6% |
| IAP Apple - 5SKAY | 3,941,995,460 | 6,354,956,740 | **10,296,952,200** | 13.3% |
| IAP Apple - FITNESS | 5,290,918,880 | 1,926,785,879 | **7,217,704,759** | 9.3% |
| IAP Apple - KANGJIN | 488,811,200 | 3,630,322,001 | **4,099,133,201** | 5.3% |
| IAP Apple - DIGICORP | — | 2,644,858,848 | **2,644,858,848** | 3.4% |
| IAA ADMOD | 1,319,803,180 | 1,266,493,012 | **2,586,296,172** | 3.3% |
| IAA - AppLovin | 1,032,768,880 | 804,505,551 | **1,837,274,431** | 2.4% |
| IAA - LiftOff - VUNGLE | 860,871,440 | 305,879,816 | **1,166,751,256** | ~1.5% |
| _(+10 dòng nữa)_ | | | | |
| **TỔNG** | | | **≈ 77,669,145,565** | 100% |

### 7.5 — Bảng "Dư Nợ Phải Trả Theo Nhà Cung Cấp"

- Icon: 📦 màu cam · Badge: **"Năm 2026"** (pill cam nhạt)
- Cột tương tự §7.4, đổi "Đã thu" → "Đã trả", "Khách hàng" → "Nhà cung cấp"
- **Empty state:** Text "Không có dữ liệu phải trả" (căn giữa, xám)

### 7.6 — Biểu đồ (2 pie charts ngang)

**Trái — CƠ CẤU DƯ NỢ PHẢI THU (TOP 10):**
- Type: Donut chart (tròn có lỗ giữa)
- Subtitle: "# Cơ cấu theo dư nợ cuối kỳ"
- Legend bên phải: Tên 10 khách hàng với màu tương ứng
- Các segment: màu sắc phân biệt mỗi khách hàng

**Phải — CƠ CẤU DƯ NỢ PHẢI TRẢ (TOP 10):**
- Hiển thị empty khi không có dữ liệu phải trả

### 7.7 — Phần Quá Hạn Chi Tiết (2 panel ngang)

**Trái — Phải Thu Quá Hạn Chi Tiết:**
- Badge: "Thời điểm hiện tại" (cam/vàng)
- Cột: Khách hàng · Số tiền · Quá hạn
- Empty: "🔥 Không có khoản quá hạn"

**Phải — Phải Trả Quá Hạn Chi Tiết:**
- Badge: "Thời điểm hiện tại"
- Cột: Nhà cung cấp · Số tiền · Quá hạn
- Empty: "🔥 Không có khoản quá hạn"

---

## 8. Tab: Lịch Công Nợ (Debt Calendar)

Tab này hiển thị các bản ghi công nợ (từ tab Bảng) **trên giao diện lịch** theo ngày hạn thanh toán.

### 8.1 — Sub-navigation & Controls

```
📅 Lịch công nợ  [Tháng]  [Tuần]      [Tất cả]  [Phải thu]  [Phải trả]
                                                              < Tháng 5, 2026 >  [Hôm nay]
```

| Control | Mô tả |
|---|---|
| **Tháng** (active) | Chuyển sang Monthly calendar view |
| **Tuần** | Chuyển sang Weekly view |
| **Tất cả** / Phải thu / Phải trả | Filter loại công nợ hiển thị |
| < · > | Navigate tháng/tuần trước/sau |
| Kỳ label | "Tháng 5, 2026" — hiển thị kỳ đang xem |
| **Hôm nay** | Nhảy về ngày/tuần/tháng hiện tại |

### 8.2 — Summary KPI (4 cards ngang)

| Card | Label | Màu value |
|---|---|---|
| 1 | Dự kiến Thu (tháng) | Xanh lá |
| 2 | Dự kiến Chi (tháng) | Đỏ/cam |
| 3 | Dòng tiền thuần dự kiến | Xanh lá/teal |
| 4 | Quá hạn chưa thu/trả | Xám (số nguyên, không có đ suffix) |

```
Dòng tiền thuần dự kiến = Dự kiến Thu − Dự kiến Chi
```

### 8.3 — Calendar Grid (Tháng view)

Lưới lịch tháng, 7 cột × N hàng tuần:

```
CN      T2      T3      T4      T5      T6      T7
[26]    [27]    [28]    [29]    [30]    [ 1]    [ 2]   ← tuần đầu (số mờ = tháng khác)
[ 3]    [ 4]    [ 5]    [ 6]    [ 7]    [ 8]    [ 9]
[10]    [11]    [12]    [13]    [14]    [15]    [16]
[17]    [18]    [19]    [20]    [21]    [22]    [23]
[24]    [25]    [26]    [27]    [28]    [29]    [30]
[31]    [ 1]    [ 2]    [ 3]    [ 4]    [ 5]    [ 6]   ← tuần cuối (số mờ = tháng khác)
```

- Ngày thuộc tháng khác: text mờ/xám
- Mỗi ô ngày: hiển thị danh sách event công nợ đến hạn ngày đó
- Event card: tên đối tác + số tiền + loại (phải thu/trả)
- Empty: ô để trống

### 8.4 — Weekly View (Tuần)

Khi chọn "Tuần":
- Hiển thị 7 cột cho 7 ngày của tuần hiện tại
- Cùng KPI cards và period navigation như Tháng view
- Empty state khi không có công nợ đến hạn trong tuần

---

## 9. Visual Design System

### Bảng màu sắc chính

| Vai trò | Hex (ước tính) |
|---|---|
| Sidebar nền | `#1a2035` |
| Sidebar active border | `#f59e0b` (vàng/gold) |
| KPI card CUỐI KỲ PHẢI THU (nền) | `#1d4ed8` (xanh đậm) |
| KPI card CUỐI KỲ PHẢI TRẢ (nền gradient) | `#f97316` → `#ef4444` |
| Hero banner (gradient) | `#7c3aed` → `#a855f7` |
| Kỳ phân tích banner | `#fef9c3` (vàng rất nhạt) |
| Cột "Sau điều chỉnh" header | `#f97316` (cam) |
| Cột "Đã thu/trả" header | `#22c55e` (xanh lá) |
| Cột "Dư nợ cuối kỳ" header | `#2563eb` (xanh đậm) |
| Quá hạn / Phải trả value | `#ef4444` (đỏ) |
| Mini bar tỷ trọng | `#3b82f6` (xanh) |
| Số nguồn (đầu kỳ, phát sinh) | `#6b7280` (xám gạch chân) |
| Active tab pill | `#f97316` (cam/orange) |

### Typography

- Font: Sans-serif (Inter hoặc tương tự)
- KPI value (Dashboard cards): ~24px, bold
- Hero value: ~28-32px, bold, text trắng
- Table header: ~12-13px, bold
- Table body: ~13-14px
- Numbers: Right-aligned, format `X.XXX.XXX đ` (dấu chấm ngàn, suffix "đ")
- Placeholder chưa có dữ liệu nhập tay: "—" (em dash)
- Placeholder không có data nguồn: "-" (hyphen)

### Spacing

- Sidebar: 160px fixed
- Content padding: ~20px
- KPI card height: ~60-70px
- Table row height: ~36px
- Calendar cell height: ~80px (Tháng view)

---

## 10. Business Logic Tổng Hợp

### Luồng dữ liệu

```
SQL Server (KETOAN2026) — Read-only
  AccountObjectLedger
    AccountNumber LIKE '131%'  → Phải Thu (Receivable)
    AccountNumber LIKE '331%'  → Phải Trả (Payable)
        ↓
  Backend handler tính:
    Dư nợ đầu kỳ   = SUM(Debit - Credit) WHERE RefDate < period_start
    Phát sinh       = SUM(Debit - Credit) WHERE RefDate IN period
        ↓
  PostgreSQL (supplemental_data) — Read-write
    Sau điều chỉnh  = report_supplemental_data WHERE field_key='adjustment'
    Đã thu/trả      = report_supplemental_data WHERE field_key='manual_collected'
        ↓
  Backend merge → Response
        ↓
  Frontend render (Dashboard + Bảng + Lịch)
```

### Bảng công nợ thủ công (tab Bảng)

Tab Bảng cho phép nhập các bản ghi công nợ **riêng biệt** (không từ SQL Server). Đây là dữ liệu người dùng tự quản lý, được lưu vào PostgreSQL. Mỗi bản ghi có:
- Ngày tạo, người tạo, loại, trạng thái
- Hợp đồng, hóa đơn, đối tác
- Giá trị gốc, đã thanh toán, còn lại
- Hạn thanh toán (dùng để hiển thị trên Lịch Công Nợ)

### Công thức nghiệp vụ

```
Dư nợ cuối kỳ (dòng)     = Đầu kỳ + Phát sinh + Sau điều chỉnh − Đã thu/trả

Phải thu cuối kỳ (tổng)   = SUM(Dư nợ cuối kỳ) của tất cả khách hàng
Phải trả cuối kỳ (tổng)   = SUM(Dư nợ cuối kỳ) của tất cả nhà cung cấp
Công nợ ròng cuối kỳ      = Phải thu cuối kỳ − Phải trả cuối kỳ

Tỷ trọng (dòng)           = Dư nợ cuối kỳ (dòng) / Phải thu cuối kỳ (tổng) × 100%
Tỷ lệ quá hạn             = Quá hạn (hiện tại) / Dư nợ cuối kỳ × 100%

[Dashboard KPI]
ĐẦU KỲ PHẢI THU           = SUM(Dư nợ đầu kỳ) của tất cả KH
PHÁT SINH PHẢI THU         = SUM(Phát sinh trong kỳ)
ĐÃ THU TRONG KỲ            = SUM(Đã thu) — từ supplemental data
CUỐI KỲ PHẢI THU           = ĐẦU KỲ + PHÁT SINH − ĐÃ THU

[Lịch Công Nợ KPI]
Dự kiến Thu (tháng)        = SUM(Còn lại) của bản ghi Phải thu có Hạn trong tháng
Dự kiến Chi (tháng)        = SUM(Còn lại) của bản ghi Phải trả có Hạn trong tháng
Dòng tiền thuần dự kiến    = Dự kiến Thu − Dự kiến Chi
Quá hạn chưa thu/trả       = COUNT(bản ghi quá hạn chưa thanh toán)
```

### Danh mục đối tác

Từ dữ liệu thực tế:
- **IAP Apple - [tên]**: Đối tác phát hành ứng dụng qua Apple App Store
- **IAA - [tên]**: In-App Advertising networks (Meta, Google, TikTok, AppLovin, Inmobi, LiftOff...)
- **IAP Google - [tên]**: Đối tác phát hành qua Google Play

---

## 11. Mapping sang QTTC Implementation

### 11.1 — Cấu trúc page (React)

```tsx
<DebtPage>
  <PageHeader title="Công Nợ">
    <TabNav tabs={["Bảng", "Dashboard", "Lịch Công Nợ"]} />
    <ActionButtons /> {/* chỉ hiện ở tab Bảng */}
  </PageHeader>
  <FilterBar />
  
  <TabPanel tab="bang">
    <DebtSummaryCards />       {/* 3 cards: Phải Thu, Phải Trả, Ròng */}
    <DebtTransactionTable />   {/* Bảng giao dịch thủ công */}
    <AddDebtForm />            {/* Form inline/modal */}
  </TabPanel>
  
  <TabPanel tab="dashboard">
    <KyPhanTichBanner />       {/* "Kỳ phân tích: Năm 2026" */}
    <KpiCards8 />              {/* 8 cards, 2 hàng × 4 cột */}
    <HeroBanner />             {/* Công nợ ròng cuối kỳ - tím */}
    <DebtReceivableTable />    {/* Phải thu theo KH */}
    <DebtPayableTable />       {/* Phải trả theo NCC */}
    <DebtCharts />             {/* 2 donut charts */}
    <OverdueDetail />          {/* Quá hạn chi tiết */}
  </TabPanel>
  
  <TabPanel tab="lich">
    <CalendarHeader />         {/* Tháng/Tuần toggle + Tất cả/Phải thu/Phải trả + nav */}
    <CalendarKpiCards />       {/* 4 KPI summary */}
    <MonthCalendar />          {/* hoặc WeekCalendar */}
  </TabPanel>
</DebtPage>
```

### 11.2 — API endpoints cần thiết

```
# Dashboard analytics (từ SQL Server)
GET /debt/summary?year=2026
  → { opening_receivable, incurred_receivable, collected, closing_receivable,
      opening_payable, incurred_payable, paid, closing_payable, net }

GET /debt/receivable?year=2026
  → list[{ account_object_id, name, opening, incurred, adjustment,
            collected, closing, overdue, overdue_ratio, weight, _row_key }]

GET /debt/payable?year=2026
  → list[{ account_object_id, name, opening, incurred, adjustment,
            paid, closing, overdue, overdue_ratio, weight, _row_key }]

# Supplemental data (điều chỉnh nhập tay)
GET /reports/debt_report/supplemental?period=2026
  → list[SupplementalDataRead]

PUT /reports/debt_report/supplemental
  body: { scope: "row", period: "2026", row_key: "{obj_id}|2026",
          data: { adjustment: 5000000, manual_collected: 0 } }

# Bảng giao dịch thủ công (entity riêng, không phải supplemental)
GET  /debt/transactions?month=2026-05
POST /debt/transactions          (tạo mới)
PUT  /debt/transactions/{id}     (cập nhật)
DEL  /debt/transactions/{id}

# Lịch Công Nợ
GET /debt/calendar?month=2026-05&type=all
  → { kpi: { expected_in, expected_out, net, overdue_count },
      events: list[{ date, name, amount, type, status }] }
```

### 11.3 — Filter năm / tháng

- Thay badge tĩnh "Năm 2026" bằng `<YearSelector>` dropdown
- Options: min/max năm từ `RefDate` trong SQL Server
- Bảng và Lịch dùng month filter → default = tháng hiện tại

---

## 12. Điểm khác biệt / Cải thiện so với HCW

| HCW (gốc) | QTTC (cải thiện) |
|---|---|
| Filter "Năm 2026" không tương tác | Dropdown chọn năm có dữ liệu |
| "Sau điều chỉnh" hiển thị "—" tĩnh | Inline edit click → input → PUT /supplemental |
| Không có totals row trong bảng | Thêm sticky footer tổng cuối bảng |
| Tab Bảng: không filter tháng linh hoạt | Month picker linh hoạt + filter range |
| Lịch Công Nợ: chỉ Tháng/Tuần | Có thể thêm List view |
| Không có export | Nút export CSV/Excel |
| Không có sort trong bảng | Sort theo cột số |
| Không drill-down từ bảng Dashboard | Click KH → drawer chi tiết công nợ |
