# Tài Liệu Nghiệp Vụ — Module Dự Báo Dòng Tiền

Nguồn khảo sát: `https://hcw.com.vn/p/BF_gCvYT184XhkJ3JQnuNoo`, module **Dự báo dòng tiền**  
Ngày khảo sát: 2026-05-13  
Trạng thái: Đã khảo sát đầy đủ, sẵn sàng triển khai

---

## 1. Mục đích nghiệp vụ

Module **Dự báo dòng tiền** phục vụ hai nhu cầu quản trị tài chính:

1. **Lập kế hoạch** — Nhập và quản lý ngân sách thu/chi theo từng tháng trong năm, chia theo nhóm hoạt động (kinh doanh, tài chính, đầu tư, công nợ).
2. **Theo dõi thực hiện** — So sánh kế hoạch với thực tế để đánh giá mức độ hoàn thành, kiểm soát vượt chi, dự báo thanh khoản.

Module này **không ghi ngược vào SQL Server kế toán** của khách hàng. Dữ liệu kế hoạch là dữ liệu quản trị SaaS, lưu trong PostgreSQL của platform. Dữ liệu thực tế lấy từ SQL Server kế toán (read-only) thông qua dataset dòng tiền đã có.

---

## 2. Cấu trúc màn hình

Module có **2 tab chính**:

| Tab | Mục đích | Tính năng chính |
|-----|----------|-----------------|
| **Kế Hoạch** | Nhập và chỉnh sửa ngân sách | Bảng 12 tháng, thao tác lưu/xóa/cân đối |
| **Dashboard** | Phân tích kế hoạch vs thực tế | 7 biểu đồ, 3 KPI lũy kế |

---

## 3. Tab Kế Hoạch

### 3.1 Thanh điều khiển

| Thành phần | Loại | Chức năng |
|------------|------|-----------|
| `Kế Hoạch` | Tab (active) | Màn hình lập kế hoạch |
| `Dashboard` | Tab | Chuyển sang màn hình phân tích |
| `Năm 2026` | Dropdown | Chọn năm kế hoạch |
| `Cân đối` | Button (vàng) | Tự động cân bằng các dòng hoặc kiểm tra chênh lệch thu/chi |
| `Xóa dữ liệu` | Button (đỏ) | Xóa toàn bộ kế hoạch của năm đang chọn |
| `Làm Mới` | Button (xám) | Tải lại dữ liệu từ server |
| `Lưu kế hoạch` | Button (xanh lá) | Ghi kế hoạch vào database |

### 3.2 Cấu trúc bảng

- **Cột "Danh mục"**: tên nhóm/hạng mục, cố định bên trái khi scroll ngang.
- **Cột "Tháng 1" → "Tháng 12"**: giá trị kế hoạch từng tháng, có thể chỉnh sửa trực tiếp.
- **Cột "Tổng năm"**: tổng 12 tháng, tính tự động.
- **Dòng thực tế nhỏ** (ký hiệu `TT:`) xuất hiện bên dưới số kế hoạch trong từng ô, hiển thị giá trị thực tế tương ứng và màu/badge tỷ lệ hoàn thành.

### 3.3 Nhóm DỰ BÁO DÒNG THU

Nền xanh lá (`#dcfce7`), chữ xanh đậm.

```
DỰ BÁO DÒNG THU                                [+ thêm hạng mục]
├── Thu từ hoạt động kinh doanh                 (nhóm cấp 2)
│   ├── Thu tiền IAP – 5113
│   ├── Thu tiền IAA – 5118
│   └── Thu khác từ hoạt động kinh doanh
├── Thu từ hoạt động tài chính                  (nhóm cấp 2)
│   └── Lãi do đánh giá CLTG
├── Luân chuyển tiền                            (nhóm cấp 2)
│   └── Luân chuyển tiền nội bộ
├── Thu từ hoạt động đầu tư                     (nhóm cấp 2)
│   ├── Thu tiền lãi gửi tiết kiệm
│   └── Tiền thu gốc gửi tiết kiệm
└── Công nợ                                     (nhóm cấp 2)
    └── Thu công nợ

TỔNG DÒNG THU DỰ KIẾN                          (dòng tổng – nền xanh lá đậm)
```

**Số liệu mẫu (năm 2026):**

| Hạng mục | T1 | T2 | T3 | T4 | T5 | T6 | T7 | Tổng năm |
|----------|----|----|----|----|----|----|----|---------:|
| Luân chuyển tiền nội bộ | 100M | 0 | 0 | 0 | 0 | 0 | 0 | 100M |
| Thu công nợ | 600M | 5B | 2.5B | 3B | 3B | 4B | 6B | 24.1B |
| **TỔNG DÒNG THU DỰ KIẾN** | 700M | 5B | 2.5B | 3B | 3B | 4B | 6B | **24.2B** |
| *(TT thực tế)* | *(TT: 21B)* | *(TT: 20B)* | *(TT: 24.8B)* | *(TT: 19.8B)* | | | | *(TT: 85.3B, 352%)* |

### 3.4 Nhóm DỰ BÁO DÒNG CHI

Nền đỏ nhạt (`#fee2e2`), chữ đỏ đậm.

```
DỰ BÁO DÒNG CHI                                [+ thêm hạng mục]
├── Chi phí cố định [CĐ]                        (nhóm cấp 2)
│   ├── Chi phí thuê văn phòng
│   ├── Phân bổ chi phí trả trước, CCDC (Tool, server, lark, workspace…)
│   ├── Lãi vay
│   ├── Lương nhân viên, thưởng lễ tết, thưởng tháng 13
│   ├── Điện nước, vệ sinh, điện thoại, mạng
│   ├── Bảo hiểm xã hội
│   ├── Công đoàn
│   ├── Phúc lợi (nghỉ hè, liên hoan, khám SK, BH sức khỏe)
│   ├── Outsource
│   ├── Chi phí hành chính, gửi xe, vệ sinh, chi phí thuê ngoài khác
│   ├── Giao tế, tiếp khách (Quà tết, YEP, Khai xuân)
│   ├── Tuyển dụng, đào tạo
│   └── Chi khác từ hoạt động kinh doanh
└── Chi phí biến đổi [BĐ]                       (nhóm cấp 2)
    └── [danh sách hạng mục biến đổi]

TỔNG DÒNG CHI DỰ KIẾN                          (dòng tổng – nền đỏ đậm)
```

**Số liệu mẫu — Chi phí cố định (năm 2026):**

| Hạng mục | Mỗi tháng (7T) | Tổng năm | TT thực tế | % hoàn thành |
|----------|---------------|---------|-----------|-------------|
| Chi phí thuê văn phòng | 30M | 210M | 172.9M | 82% |
| Phân bổ CCDC/tool | 50M | 350M | 383.3M | 109% |
| Lãi vay | 20M | 140M | 473M | 34% |
| Điện nước, vệ sinh... | 8M | 56M | 35M | 62% |
| **Chi phí cố định** | 108M | **756M** | | |

**Số liệu mẫu — Chi phí biến đổi (năm 2026):**

| Tháng | T1 | T2 | T3 | T4 | T5 | T6 | T7 | Tổng |
|-------|----|----|----|----|----|----|----|----|
| Chi phí biến đổi | 10.15B | 12.15B | 15.15B | 18.15B | 20.15B | 20.15B | 21.15B | ~117B |

**Tổng kế hoạch chi năm 2026:** 117,806,000,000đ = Cố định (756M) + Biến đổi (~117B)

### 3.5 Dòng tổng hợp cuối bảng

```
TỔNG DÒNG THU DỰ KIẾN     (xanh lá)
TỔNG DÒNG CHI DỰ KIẾN     (đỏ)
DÒNG TIỀN THUẦN DỰ KIẾN   (xanh dương – nền xanh nhạt)
```

**Công thức:**
```
Dòng tiền thuần dự kiến = Tổng dòng thu dự kiến − Tổng dòng chi dự kiến
```

Số liệu mẫu: `24.2B − 117.8B = −93.6B`

---

## 4. Tab Dashboard

### 4.1 Thanh điều khiển

| Thành phần | Loại | Chức năng |
|------------|------|-----------|
| `Kế Hoạch` | Tab | Chuyển sang lập kế hoạch |
| `Dashboard` | Tab (active) | Màn hình phân tích |
| `Năm 2026` | Dropdown | Chọn năm |
| `Tất cả các tháng` | Dropdown | Lọc theo tháng (T1–T12 hoặc tất cả) |

### 4.2 Bộ KPI lũy kế năm (3 thẻ ngang)

#### Thẻ 1 — TT / DỰ BÁO THU

| Thuộc tính | Giá trị mẫu |
|-----------|-------------|
| Nhãn | "TT / DỰ BÁO THU (Lũy kế năm)" |
| Kế hoạch | 24,200,000,000đ |
| Thực đạt | 85.3B |
| Tỷ lệ | 352% |
| Icon | Mũi tên xuống (màu đỏ nhạt) |
| Thanh tiến độ | Màu xanh lá, dài hơn 100% (tràn) |

**Công thức:**
```
Tỷ lệ hoàn thành thu = Tổng thu thực tế / Tổng dự báo thu kế hoạch × 100%
```

#### Thẻ 2 — TT / KẾ HOẠCH CHI

| Thuộc tính | Giá trị mẫu |
|-----------|-------------|
| Nhãn | "TT / KẾ HOẠCH CHI (Lũy kế năm)" |
| Kế hoạch | 117,806,000,000đ |
| Thực đạt | 84.6B |
| Tỷ lệ | 72% |
| Icon | Mũi tên lên (màu đỏ) |
| Thanh tiến độ | Màu đỏ, khoảng 72% chiều dài |

**Công thức:**
```
Tỷ lệ chi = Tổng chi thực tế / Tổng kế hoạch chi × 100%
```

#### Thẻ 3 — DÒNG TIỀN THUẦN

| Thuộc tính | Giá trị mẫu |
|-----------|-------------|
| Nhãn | "DÒNG TIỀN THUẦN (Lũy kế năm)" |
| Kế hoạch | −93,606,000,000đ (hiển thị màu đỏ) |
| Thực đạt | +699.1M (hiển thị màu xanh lá) |
| Tỷ lệ | −1% |
| Icon | Biểu đồ nhỏ |

**Công thức:**
```
Dòng tiền thuần kế hoạch = Tổng dự báo thu − Tổng kế hoạch chi
Dòng tiền thuần thực tế  = Tổng thu thực tế − Tổng chi thực tế
Tỷ lệ = Thực tế / |Kế hoạch| × 100%   (cẩn thận khi kế hoạch âm)
```

### 4.3 Biểu đồ 1 — Dự báo Thu (12 Tháng)

- **Loại:** Bar chart song song (grouped bar)
- **Dữ liệu:**
  - Cột nhạt (Kế hoạch) — xanh lá nhạt
  - Cột đậm (Thực tế) — xanh lá đậm
- **Trục X:** T1 → T12
- **Trục Y:** đơn vị tỷ đồng (`0`, `5.0B`, `10.0B`, `15.0B`, `20.0B`, `25.0B`)
- **Legend:** `Kế hoạch` | `Thực tế`
- **Vị trí:** Trái, ~65% chiều rộng

**Ý nghĩa:** Cho thấy tháng nào thu thực tế vượt/thấp hơn kế hoạch.

### 4.4 Biểu đồ 2 — Tỷ trọng Thu

- **Loại:** Donut chart
- **Vị trí:** Phải, ~35% chiều rộng, ngang hàng với biểu đồ 1
- **Chú thích trung tâm:** "TỔNG THU" + giá trị (`85.3B` hoặc kế hoạch)
- **Toggle trên biểu đồ:** `Thực tế` | `Kế hoạch`
- **Dữ liệu:** Tỷ trọng theo từng hạng mục thu (màu sắc phân biệt từng nhóm)

**Công thức:**
```
Tỷ trọng hạng mục A = Tổng thu hạng mục A / Tổng thu × 100%
```

### 4.5 Biểu đồ 3 — Dự báo Chi (12 Tháng)

- **Loại:** Bar chart song song (grouped bar)
- **Dữ liệu:**
  - Cột nhạt (Kế hoạch) — đỏ nhạt
  - Cột đậm (Thực tế) — đỏ đậm
- **Trục X:** T1 → T12
- **Trục Y:** đơn vị tỷ đồng
- **Vị trí:** Trái, ~65% chiều rộng (bên dưới biểu đồ 1)

**Ý nghĩa:** Tháng nào chi thực tế vượt/thấp hơn kế hoạch.

### 4.6 Biểu đồ 4 — Tỷ trọng Chi

- **Loại:** Donut chart
- **Chú thích trung tâm:** "TỔNG CHI" + giá trị (`84.6B`)
- **Toggle:** `Thực tế` | `Kế hoạch`
- **Vị trí:** Phải, ngang hàng biểu đồ 3

### 4.7 Biểu đồ 5 — Tỷ lệ hoàn thành dự báo thu

- **Loại:** Horizontal bar chart
- **Vị trí:** Trái (chiếm ~50% chiều rộng)
- **Tiêu đề:** "Tỷ lệ hoàn thành dự báo thu"
- **Màu bar:** Xanh lá (`#10b981`)
- **Mỗi dòng:** Tên hạng mục thu | thanh bar ngang | phần trăm
- **Sắp xếp:** Không rõ thứ tự (theo % giảm dần hoặc theo thứ tự cố định)

**Số liệu mẫu:**

| Hạng mục | % hoàn thành |
|----------|-------------|
| Thu tiền IAP – 5113 | 100.00% |
| Thu tiền IAA – 5118 | 100.00% |
| Thu khác từ HĐKD | 100.00% |
| Lãi do đánh giá CLTG | 100.00% |
| Thu tiền lãi gửi tiết kiệm | 100.00% |
| Tiền thu gốc gửi tiết kiệm | 100.00% |
| Thu công nợ | 0.15% |
| Luân chuyển tiền nội bộ | 0.00% |

**Công thức:**
```
% hoàn thành hạng mục = Tổng thu thực tế hạng mục / Kế hoạch hạng mục × 100%
```

**Ý nghĩa:** "Thu công nợ" đạt 0.15% → kế hoạch 24.1B nhưng thực tế chỉ thu được ~36M từ công nợ trong kỳ lũy kế. "Luân chuyển tiền nội bộ" = 0.00% vì đây là luân chuyển nội bộ, không phản ánh là thu thực tế.

### 4.8 Biểu đồ 6 — Tỷ lệ chi theo kế hoạch chi

- **Loại:** Horizontal bar chart
- **Vị trí:** Phải (~50% chiều rộng)
- **Tiêu đề:** "Tỷ lệ chi theo kế hoạch chi"
- **Màu bar:** Tím (`#6366f1` hoặc `#8b5cf6`)
- **Số % hiển thị bên phải mỗi bar**
- **Bar vượt quá 100%:** Được phép, hiển thị tràn (overflow) với màu đậm hơn

**Số liệu mẫu:**

| Hạng mục | % chi/kế hoạch |
|----------|---------------|
| Thưởng doanh số | **280.60%** (vượt kế hoạch) |
| Lương nhân viên, thưởng lễ tết, thưởng T13 | **109.22%** (vượt kế hoạch) |
| Công đoàn | 100.00% |
| Outsource | 100.00% |
| Giao tế, tiếp khách (Quà tết, YEP, Khai xuân) | 100.00% |
| Chi khác từ HĐKD | 100.00% |
| Chi đầu tư mua sắm tài sản, CCDC | 100.00% |
| Chi tạm ứng, chi khác cho HĐKD | 100.00% |
| Chi phí thuê văn phòng | 92.35% |
| Phí chạy ADS | 97.14% / 63.42% / 35.07% |
| Lãi vay | 34.13% |

**Công thức:**
```
% chi/kế hoạch = Tổng chi thực tế hạng mục / Kế hoạch chi hạng mục × 100%
```

**Ý nghĩa:** Hạng mục > 100% đang vượt ngân sách, cần chú ý kiểm soát. Hạng mục < 100% đang tiết kiệm chi. "Lãi vay" chỉ 34.13% vì nợ vay thực tế thấp hơn kế hoạch.

### 4.9 Biểu đồ 7 — Tổng Hợp Dòng Tiền (12 Tháng)

- **Loại:** Combo chart (grouped bar + đa đường line)
- **Vị trí:** Toàn bộ chiều rộng, ở cuối dashboard
- **Tiêu đề:** "Tổng Hợp Dòng Tiền (12 Tháng)"
- **Segmented controls (góc phải trên):** `So sánh TT & KH` | `Chỉ Thực tế` | `Chỉ Kế hoạch`

**Dữ liệu và màu sắc:**

| Chuỗi | Loại | Màu | Mô tả |
|-------|------|-----|-------|
| Thu KH | Bar | Xanh lá nhạt | Dòng thu kế hoạch từng tháng |
| Chi KH | Bar | Đỏ nhạt | Dòng chi kế hoạch từng tháng |
| Thu TT | Bar | Xanh lá đậm | Dòng thu thực tế từng tháng |
| Chi TT | Bar | Đỏ đậm | Dòng chi thực tế từng tháng |
| Dòng tiền Thuần KH | Line (dashed) | Xanh dương | Dòng tiền thuần kế hoạch lũy kế |
| Dòng tiền Thuần TT | Line (solid) | Xanh dương nhạt | Dòng tiền thuần thực tế lũy kế |

**Trục Y:** −20B → 25B (âm vì dòng tiền thuần KH đang rất âm)

**Ý nghĩa:** Từ T8 trở đi kế hoạch không còn thu/chi (bar = 0), nhưng đường Thuần KH tiếp tục giảm xuống ~-20B vì đây là lũy kế cộng dồn âm từ các tháng trước.

---

## 5. Logic nghiệp vụ quan trọng

### 5.1 Quan hệ giữa kế hoạch và thực tế

```
Thu thực tế      → lấy từ SQL Server (cashflow transactions, inflow)
Chi thực tế      → lấy từ SQL Server (cashflow transactions, outflow)
Thu kế hoạch     → lấy từ PostgreSQL (forecast_plan_lines, type=inflow)
Chi kế hoạch     → lấy từ PostgreSQL (forecast_plan_lines, type=outflow)
```

### 5.2 Mapping hạng mục kế hoạch → thực tế

Mỗi hạng mục kế hoạch cần map với category hoặc account_number trong SQL Server để tính thực tế tương ứng:

```
"Thu tiền IAP – 5113"  →  cashflow category "Thu tiền IAP - 5113"  (hoặc account 5113)
"Thu tiền IAA – 5118"  →  cashflow category "Thu tiền IAA - 5118"  (hoặc account 5118)
"Thu công nợ"          →  cashflow category "Thu công nợ" hoặc account 131%
"Lãi vay"              →  cashflow category "Lãi vay" hoặc account 635%
```

### 5.3 Tính tỷ lệ hoàn thành

```
Công thức chung:
  % hoàn thành = Thực tế / Kế hoạch × 100%

Trường hợp đặc biệt:
  - Kế hoạch = 0 và Thực tế = 0 → hiển thị N/A hoặc 100%
  - Kế hoạch = 0 và Thực tế > 0  → hiển thị "Không có kế hoạch" hoặc ∞
  - Kế hoạch > 0 và Thực tế = 0  → hiển thị 0.00%
```

### 5.4 Dòng tiền thuần lũy kế

```
DTT Lũy kế tháng M = Σ(Thu T1..TM) - Σ(Chi T1..TM)
                   = DTT T1 + DTT T2 + ... + DTT TM
```

Dấu hiệu: Đường Thuần KH trong biểu đồ 7 bắt đầu từ 0 và giảm xuống ~-20B sau 7 tháng → tháng nào chi kế hoạch cũng lớn hơn thu kế hoạch rất nhiều.

### 5.5 Phân loại chi phí

**Chi phí cố định (CĐ):** Không thay đổi theo doanh thu — thuê văn phòng, lãi vay, công cụ, bảo hiểm, lương cơ bản. Giá trị mỗi tháng gần như bằng nhau.

**Chi phí biến đổi (BĐ):** Tăng theo quy mô hoạt động — thưởng doanh số, marketing, logistics, nguyên vật liệu. Giá trị tháng sau lớn hơn tháng trước trong mẫu (10.15B → 21.15B qua 7 tháng).

---

## 6. Luồng người dùng (User Flow)

### Luồng lập kế hoạch

```
1. Vào module "Dự báo dòng tiền"
2. Tab "Kế Hoạch" → chọn năm (mặc định năm hiện tại)
3. Nhập số liệu kế hoạch vào từng ô (Tháng × Hạng mục)
4. Quan sát "Tổng dòng thu dự kiến" và "Tổng dòng chi dự kiến" cập nhật tự động
5. [Tuỳ chọn] Nhấn "Cân đối" để kiểm tra chênh lệch
6. Nhấn "Lưu kế hoạch" để ghi vào database
```

### Luồng theo dõi thực hiện

```
1. Vào tab "Dashboard"
2. Chọn năm + tháng muốn xem
3. Xem 3 KPI lũy kế: So sánh kế hoạch thu/chi với thực đạt
4. Xem biểu đồ "Tỷ lệ hoàn thành dự báo thu" → xác định hạng mục nào chưa thu được
5. Xem biểu đồ "Tỷ lệ chi theo kế hoạch chi" → xác định hạng mục nào đang vượt chi
6. Xem "Tổng hợp dòng tiền 12 tháng" → dự báo thanh khoản cuối năm
```

---

## 7. Trạng thái UI cần xử lý

| Trạng thái | Mô tả | Xử lý |
|-----------|-------|-------|
| Loading | Đang tải dữ liệu kế hoạch/thực tế | Skeleton loader trong bảng, spinner KPI |
| Có dữ liệu | Bình thường | Hiện đầy đủ bảng + biểu đồ |
| Chưa có kế hoạch | Năm được chọn chưa có plan nào | Thông báo "Chưa có kế hoạch năm X. Nhấn để tạo mới." |
| Kế hoạch = 0 | Hạng mục có kế hoạch = 0 | Ô trống hoặc hiển thị 0đ, tỷ lệ = N/A |
| Không có thực tế | Chưa có transaction nào | TT: 0, thanh bar = 0%, biểu đồ empty |
| Lỗi kết nối | SQL Server không phản hồi | Toast error, hiện dữ liệu kế hoạch nhưng cột TT trống |

---

## 8. Quyền truy cập

| Hành động | Quyền cần thiết |
|-----------|----------------|
| Xem Dashboard | `forecast.view` |
| Xem Kế hoạch | `forecast.view` |
| Nhập/sửa kế hoạch | `forecast.edit` |
| Lưu kế hoạch | `forecast.edit` |
| Xóa dữ liệu | `forecast.delete` |
| Cân đối | `forecast.edit` |

---

## 9. Câu hỏi nghiệp vụ còn mở

1. **"Cân đối"** làm gì cụ thể? Tự phân bổ đều hay chỉ kiểm tra chênh lệch?
2. **Phê duyệt kế hoạch:** Có workflow phê duyệt (draft → submitted → approved) hay lưu là xong?
3. **Nhiều phiên bản:** Một năm có thể có nhiều version kế hoạch không?
4. **Luân chuyển tiền nội bộ:** Có phải loại trừ khỏi "Tổng dòng thu dự kiến" không (vì nó không phải thu từ bên ngoài)?
5. **Thưởng doanh số 280%:** Là vượt kế hoạch hay kế hoạch đặt quá thấp? Hệ thống có cảnh báo không?
6. **Lọc theo tháng ở Dashboard:** Khi chọn T1–T3, KPI lũy kế tính theo T1+T2+T3 hay chỉ hiện T1..T3 riêng lẻ?
