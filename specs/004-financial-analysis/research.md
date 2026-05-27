# Research: Financial Analysis — HCW Reference Survey

Surveyed from live HCW platform (hcw.com.vn) on 2026-05-19.
The page is accessed via sidebar menu "Phân tích tài chính" under group KINH DOANH.

---

## 1. Tài liệu Nghiệp vụ (Business Document)

### 1.1 Mục tiêu chức năng

Module **Phân tích tài chính** cung cấp cho doanh nghiệp:
- Lập kế hoạch P&L (Profit & Loss) theo tháng cho cả năm
- So sánh kế hoạch vs thực tế từ dữ liệu kế toán SQL Server
- Phân tích điểm hòa vốn (break-even) và biên an toàn
- Mô phỏng kịch bản tài chính (what-if) theo các giả định đầu vào

### 1.2 Bố cục và Navigation

Module có 4 tabs:

| Tab | Icon | Mô tả ngắn |
|-----|------|------------|
| Dự báo P&L | line-chart | Bảng P&L 12 tháng — nhập kế hoạch, xem thực tế |
| Dashboard P&L | compass | KPI tổng hợp + 4 charts phân tích |
| Điểm Hòa Vốn | scales | BEP, MOS, phân tích độ nhạy định phí |
| Giả định Tài chính | sliders | Scenario simulator — kéo slider thay đổi biến số |

**Header controls** (xuất hiện ở tất cả 4 tabs):
- Dropdown chọn năm: Năm 2026
- Input thuế TNDN: `Thuế: 20 %` (áp dụng cho tab Dự báo P&L)
- Buttons (chỉ ở Dự báo P&L): **Xóa** (đỏ) · **Làm Mới** · **Lưu**

---

### 1.3 Tab 1: Dự báo P&L

#### Cấu trúc bảng

Bảng dạng spreadsheet, cột trái cố định (sticky), 12 cột tháng cuộn ngang.

**Các loại dòng:**

| Loại | Ví dụ | Mô tả |
|------|-------|-------|
| Section header | `DOANH THU`, `OPEX` | Tiêu đề nhóm, có nút `+` thêm dòng |
| Detail row | `Doanh thu IAP`, `Chi phí marketing` | Dòng kế hoạch có thể edit, có badges |
| Subtotal row | `TỔNG DOANH THU` | Tổng cộng, in đậm, nền màu |
| Calculated row | `= LỢI NHUẬN GỘP`, `= EBIT` | Tính tự động, không edit |
| Ratio row | `% Tỷ suất LN gộp` | Hiển thị KH% và TD% |

**Content trong mỗi ô (detail row):**
```
[Plan value in VND]  [%DT if applicable]
[± delta vs actual in B/M/K]
```

**Content trong summary/calculated row:**
```
[Plan value in VND]
TD: [Actual value in B]
```

**Content trong ratio row:**
```
KH: xx.x%
TD: xx.x%
```

#### Badge system (cost type indicators)

Mỗi detail row có tối đa 2 badges:

| Badge | Màu | Tên | Ý nghĩa kỹ thuật |
|-------|-----|-----|------------------|
| BD | Xanh dương | Biến Đổi | Chi phí biến đổi — dùng trong tính BEP VC |
| CD | Xanh lá | Cố Định | Chi phí cố định — dùng trong tính BEP FC |
| %DT | Cam | % Doanh Thu | Giá trị nhập là % của tổng doanh thu tháng |
| Số | Xám | Số cố định | Giá trị nhập là số tuyệt đối VND |

Tổ hợp badge thực tế quan sát:
- `BD + %DT`: biến phí, nhập bằng % doanh thu → VC
- `BD + Số`: biến phí, nhập số tiền tuyệt đối → VC
- `CD + Số`: định phí, nhập số tiền tuyệt đối → FC

#### Cấu trúc P&L đầy đủ

```
DOANH THU  [+]
  Doanh thu IAP           [BD][%DT]
  LTRE
  Doanh thu hoạt động tài chính
  ── TỔNG DOANH THU

GIÁ VỐN HÀNG BÁN (COGS)  [+]
  Giá vốn hàng bán        [BD][%DT]
  ── TỔNG GIÁ VỐN HÀNG BÁN (COGS)

= LỢI NHUẬN GỘP  (auto)
  % Tỷ suất LN gộp

CHI PHÍ HOẠT ĐỘNG (OPEX)  [+]
  Chi phí marketing             [BD][%DT]
  Chi phí vận chuyển            [BD][Số]
  Lương và phúc lợi nhân viên   [CD][Số]
  Thuê văn phòng và CP khác     [CD][Số]
  Khấu hao & Phân bổ CCDC       [CD][Số]
  Chi phí Nghiên cứu & PT (R&D) [CD][Số]
  Chi phí hải quan và đối ngoại [BD][%DT]
  ── TỔNG CHI PHÍ HOẠT ĐỘNG (OPEX)

= LN HOẠT ĐỘNG (EBIT)  (auto)

THU NHẬP TÀI CHÍNH  [+]
  Lãi tiền gửi ngân hàng
  Lãi từ đầu tư chứng khoán/trái phiếu
  Chiết khấu thanh toán được hưởng
  Lãi cho thuê tài sản
  ── TỔNG THU NHẬP TÀI CHÍNH

CHI PHÍ TÀI CHÍNH  [+]
  Chi phí lãi vay               [CD]
  ── TỔNG CHI PHÍ TÀI CHÍNH

= THU NHẬP TRƯỚC THUẾ (EBT)  (auto)
(-) Thuế TNDN (20%)             (EBT × tax_rate, per month)
    * Tính theo từng tháng riêng lẻ. Quyết toán thực tế có thể khác.

= LỢI NHUẬN RÒNG  (auto)
  % Tỷ suất LN ròng
```

#### Hành vi edit

- Click vào ô giá trị → chuyển thành `<input type="number">` với giá trị thô (không format)
- Hover vào tên dòng → hiện icon ✏️ (sửa tên) và ✕ (xóa dòng)
- Click `+` trên section header → thêm dòng mới vào nhóm đó
- **Lưu**: persist toàn bộ plan vào backend
- **Xóa**: xóa toàn bộ plan năm đó (confirmation cần thiết)
- **Làm Mới**: reload dữ liệu thực tế từ SQL Server

---

### 1.4 Tab 2: Dashboard P&L

#### Filter bar
- Toggle buttons T1–T12: chọn tích lũy đến tháng nào (multi-select, active = filled purple)
- Label "Tổng lũy kế: 12 tháng" hiển thị số tháng đã chọn

#### KPI Summary (6 thẻ)

| Thẻ | Màu giá trị | Mô tả |
|-----|-------------|-------|
| DOANH THU | Xanh đậm | Plan vs Actual; % đạt |
| GIÁ VỐN (COGS) | Cam | Plan vs Actual; % đạt |
| LỢI NHUẬN GỘP | Xanh lá | Plan vs Actual; % đạt |
| CHI PHÍ HOẠT ĐỘNG | Đỏ | Plan vs Actual; % đạt (đỏ = vượt ngân sách) |
| LỢI NHUẬN TRƯỚC THUẾ | Tím | Plan vs Actual; % đạt |
| LỢI NHUẬN RÒNG | Tím đậm | Plan vs Actual; % đạt |

Format thẻ: `[Plan value] / TT: [Actual value] / [% achievement]`

#### Charts (4 biểu đồ, layout 2×2)

**Chart 1 — So sánh Doanh thu & Lợi nhuận Ròng**
- Type: Bar + Line combo
- X: 12 tháng
- Y: VND (tỷ)
- Series: Doanh thu Dự báo (bar tối), Doanh thu Thực tế (bar nhạt), LN ròng Dự báo (đường), LN ròng Thực tế (đường đứt)

**Chart 2 — Chỉ số Hiệu quả Lợi nhuận (% Biên LN)**
- Type: Multi-line
- X: 12 tháng
- Y: 0–100%
- Series: % Biên LN Gộp KH, % Biên LN Ròng KH, % Biên LN Gộp TT, % Biên LN Ròng TT

**Chart 3 — Cơ cấu 1 Đồng Doanh Thu Dự Báo**
- Type: 100% Horizontal Stacked Bar
- Subtitle: "Theo tháng Kế hoạch"
- Segments: % Giá Vốn HB | % Chi phí HĐ (OPEX) | % Thuế & TC (Khác) | % Lợi Nhuận Ròng (EAT)
- X: 0%–100%

**Chart 4 — Cơ cấu Ngân Sách Chi Phí Hoạt Động Kế Hoạch**
- Type: Donut
- Subtitle: "Tính trên tổng lũy kế các tháng được chọn"
- Segments & tỷ trọng mẫu:
  - Chi phí marketing: 18.8%
  - Chi phí vận chuyển: 8.2%
  - Lương và phúc lợi nhân viên: 61.6%
  - Thuê văn phòng và Chi phí khác: 6.5%
  - Khấu hao & Phân bổ CCDC: 2.5%
  - Chi phí Nghiên cứu & Phát triển (R&D): 2.5%

---

### 1.5 Tab 3: Điểm Hòa Vốn

#### Summary KPIs (3 thẻ ngang)
1. **DOANH THU HÒA VỐN DỰ KIẾN**: kết quả tính BEP = FC / (1 − VC_ratio)
2. **CHI PHÍ CỐ ĐỊNH DỰ KIẾN**: tổng các dòng có badge `CD`
3. **CHI PHÍ BIẾN ĐỔI DỰ KIẾN**: tổng các dòng có badge `BD` tại mức doanh thu kế hoạch

#### Banner trạng thái
- Xanh: `ĐÃ VƯỢT ĐIỂM HÒA VỐN` với ✓
- Đỏ: `CHƯA ĐẠT ĐIỂM HÒA VỐN` (implied)
- Nội dung: DT thực đạt | Mốc hòa vốn | Chênh lệch (±)

#### Biên An Toàn (MOS)
```
MOS% = (Actual Revenue − BEP Revenue) / Actual Revenue × 100
Signal: TÍN HIỆU AN TOÀN / NGUY HIỂM
```

#### Section I — Tương Quan Doanh Thu Lũy Kế & Điểm Hòa Vốn

**Bảng:** Thời gian (T1–T12) | Doanh số lũy kế | Mức hòa vốn (constant) | Chênh lệch (±)

**Chart "MỨC ĐỘ TƯƠNG QUAN & ĐIỂM GIAO CẮT":**
- Bar: doanh số lũy kế tháng (green khi vượt BEP, red khi dưới)
- Line: ngưỡng hòa vốn (horizontal line)
- Điểm giao cắt = tháng đầu tiên doanh số lũy kế ≥ BEP

#### Section II — Chi Phí Cố Định (FC)

- Donut: tổng FC theo danh mục
- Bảng: Hạng mục | Chi phí ước tính | Tỷ trọng %
- Nguồn: các dòng OPEX/Finance có badge `CD`

Mẫu dữ liệu:
```
Lương và phúc lợi nhân viên  4,000,000,000  77.8%
Thuê văn phòng và CP khác      420,000,000   8.2%
Chi phí lãi vay                400,000,000   7.8%
Khấu hao & Phân bổ CCDC        160,000,000   3.1%
Chi phí R&D                    160,000,000   3.1%
```

#### Section III — Chi Phí Biến Đổi (VC) Tại Mức Điểm Hòa Vốn

- Donut: VC ratio = 53.0%
- Bảng: Hạng mục | CP tại điểm hòa vốn | Tỷ trọng %
- Nguồn: các dòng có badge `BD`, giá trị tại BEP revenue

Mẫu dữ liệu:
```
Giá vốn hàng bán   5,473,831,710  94.5%
Chi phí marketing    219,493,449   3.8%
Chi phí vận chuyển    96,332,236   1.7%
```

#### Section IV — Phân Tích Độ Nhạy (Định Phí)

- Bảng kịch bản: FC ±30%, ±20%, ±10%, Hiện tại, và các bước tương tự
  - Mỗi dòng: Kịch bản FC | Điểm cân bằng mới | Biến động bù trừ
  - Click dòng → chart cập nhật
- Chart "PHÂN TÍCH GIAO CẮT TUYẾN TÍNH":
  - Lines: Tổng Doanh Thu, Tổng Chi Phí Kịch Bản, Định Phí Hiện tại (dashed)
  - X/Y: VND value (linear relationship)

---

### 1.6 Tab 4: Giả định Tài chính (Scenario Simulator)

#### Bộ điều khiển
- **Base: Kế hoạch**: dùng giá trị plan làm baseline
- **Base: Thực đạt**: dùng giá trị actual làm baseline
- **Khôi phục**: reset tất cả sliders về 0%

#### KPI cards (2×4)
Row 1: LỢI NHUẬN GỘP | BIÊN LN GỘP | LỢI NHUẬN RÒNG | BIÊN LN RÒNG
Row 2: TỔNG ĐỊNH PHÍ (FC) | TỔNG BIẾN PHÍ (VC) | ĐIỂM HÒA VỐN (BEP) | HÒA VỐN CHẠM (THÁNG)

Format: `[Scenario value] / Base: xxx / ±%`

#### Charts (2 biểu đồ)

**Chart 1 — MÔ HÌNH KHẢ NĂNG SINH LỜI (PROFITABILITY)**
- Type: Grouped Bar
- Groups: Doanh Thu | Lợi Nhuận Gộp | Lợi Nhuận Ròng
- Series per group: Base (gray) + Scenario (blue/purple)

**Chart 2 — MÔ HÌNH CHI PHÍ & HÒA VỐN (COST & BEP)**
- Type: Grouped Bar + secondary axis
- Groups: Định Phí (FC) | Hòa Vốn (BEP) | Thời Điểm (Tháng)
- Primary Y: VND; Secondary Y: số tháng

#### Sliders (BẢNG TINH CHỈNH BIẾN SỐ ĐẦU VÀO)

5 sliders, range −50% đến +50% (ước đoán):

| Slider | Màu | Giá trị gốc mẫu |
|--------|-----|-----------------|
| Doanh Thu | Xanh lá | 60.7B |
| Giá Vốn Hàng Bán (COGS) | Cam | 30.4B |
| Chi Phí Hoạt Động (OPEX) | Xanh dương | 6.5B |
| Thu Nhập Tài Chính | Xanh lá | 1.4B |
| Chi Phí Tài Chính | Đỏ | 400.0M |

Mỗi slider hiển thị:
- Label + màu icon
- `0% ↓` (current %)
- `→ 60.7B` (current computed value)
- Slider handle

---

### 1.7 Business Rules (Quy tắc nghiệp vụ)

**Công thức tính BEP:**
```
Contribution_Margin_Ratio = (Revenue - VC_total) / Revenue
BEP_Revenue = FC_total / Contribution_Margin_Ratio
             = FC_total / (1 - VC_ratio)

VC_ratio = VC_total_at_full_revenue / Revenue_plan

MOS = (Actual_Revenue - BEP_Revenue) / Actual_Revenue × 100%

Break_even_month = min month where cumulative_actual_revenue >= BEP_Revenue
```

**Công thức tính P&L theo dòng:**
```
for each detail_row with badge %DT:
    value[month] = that_month_revenue * input_percentage / 100

for each detail_row with badge Số:
    value[month] = direct_input_amount

TỔNG_DOANH_THU = sum(detail rows in DOANH THU)
TỔNG_COGS = sum(detail rows in COGS)
LỢI_NHUẬN_GỘP = TỔNG_DOANH_THU - TỔNG_COGS
TỔNG_OPEX = sum(detail rows in OPEX)
EBIT = LỢI_NHUẬN_GỘP - TỔNG_OPEX
TỔNG_THU_NHẬP_TC = sum(Thu nhập tài chính rows)
TỔNG_CHI_PHÍ_TC = sum(Chi phí tài chính rows)
EBT = EBIT + TỔNG_THU_NHẬP_TC - TỔNG_CHI_PHÍ_TC
Thuế_TNDN = EBT × tax_rate / 100
LỢI_NHUẬN_RÒNG = EBT - Thuế_TNDN

% Biên LN gộp = LỢI_NHUẬN_GỘP / TỔNG_DOANH_THU × 100
% Biên LN ròng = LỢI_NHUẬN_RÒNG / TỔNG_DOANH_THU × 100
```

**Scenario simulator:**
```
scenario_value = base_value × (1 + slider_pct / 100)
All P&L formulas re-apply with scenario values → new BEP, new profit
```

**Tax note:** Tính per-tháng riêng lẻ trên EBT tháng đó, không phải quyết toán năm.

**Sensitivity analysis (FC scenarios):**
```
BEP_new = FC_base × (1 + fc_scenario_pct / 100) / (1 - VC_ratio_base)
Delta = BEP_new - BEP_base
```

---

### 1.8 Quyết định còn mở (Open Questions)

Các câu hỏi từ spec.md gốc + phân tích mới:

1. **Account mappings**: Doanh thu IAP, LTRE tương ứng với tài khoản SQL Server nào? (module nào trong 15 modules, bảng nào trong 467 tables)
2. **Tax source**: `Thuế: 20%` là metadata do user nhập hay lấy từ cấu hình tenant?
3. **Scenario persistence**: Tab "Giả định Tài chính" hiện tại là frontend-only hay lưu vào DB? HCW lưu scenarios không?
4. **Plan ownership**: Mỗi tenant có một plan/năm hay nhiều plan versions?
5. **Actual data timing**: "Làm Mới" kéo SQL Server data realtime hay có cache?
6. **Row ordering**: User có thể kéo thả thứ tự dòng không?
7. **Multi-year**: Chỉ hỗ trợ 1 năm hay nhiều năm lịch sử?
