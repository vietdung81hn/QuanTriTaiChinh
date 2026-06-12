# Báo cáo Review Frontend & Phương án Cải thiện Giao diện

**Sản phẩm:** QuanTriTaiChinh — Web app phân tích tài chính đa tenant (React 18 + Vite + TypeScript)
**Ngày:** 2026-06-12
**Phạm vi:** Toàn bộ frontend `apps/web` (hệ thống thiết kế, dashboard, responsive/mobile, accessibility)
**Trạng thái:** ✅ Đã chốt phạm vi — *toàn bộ 6 giai đoạn, ràng buộc giữ nguyên chức năng (xem mục 0)*

> Báo cáo này tổng hợp từ khảo sát mã nguồn thực tế. Mọi phát hiện đều kèm đường dẫn file/dòng làm
> bằng chứng. Phần cuối đề xuất lộ trình theo từng giai đoạn kèm **tiêu chuẩn ngành cụ thể** áp dụng.

---

## 0. Cam kết giữ nguyên chức năng (ràng buộc bắt buộc) 🔒

> Phạm vi đã chốt: **làm đủ 6 giai đoạn** nhưng theo cam kết **behavior-preserving** — *chỉ đổi lớp trình
> bày & cấu trúc hiển thị, tuyệt đối không đánh đổi chức năng đang có.* Đây là điều kiện nghiệm thu tối cao,
> override mọi mục tiêu thẩm mỹ: nếu một thay đổi giao diện làm hỏng/giảm chức năng → hủy thay đổi đó.

**Những điều KHÔNG được phép đổi (bất biến):**
- Không thêm/bớt/đổi **props, event handler, callback** của component (vd `onClick`, `onChange`, `onCommit`).
- Không đổi **API call, endpoint, payload, react-query key**, luồng dữ liệu, hay state logic.
- Không đổi **kết quả tính toán** (evaluator, formula, tổng hợp KH/TT/CL/%).
- Không đổi **quyền RBAC** (`canEdit`, `canManage`…) hay điều kiện hiển thị theo quyền.
- Không bỏ bất kỳ nút/menu/tab/bộ lọc/cột dữ liệu nào hiện có (mobile chỉ *sắp xếp lại*, không *xóa*).
- Không đổi văn bản nghiệp vụ, định dạng số tiền, hay đơn vị.

**Bản chất refactor "đổi vỏ giữ ruột":** gom markup/CSS, tách component dùng chung — nhưng **logic bên trong
giữ nguyên**. Mobile (drawer/hamburger/card-view) là **cộng thêm cho màn nhỏ**; **hành vi desktop giữ 100%**.

**Hàng rào kiểm soát (guardrails) mỗi giai đoạn:**
1. Mỗi giai đoạn = **1 PR nhỏ độc lập**, review riêng, có thể revert riêng.
2. **Đối chiếu ảnh trước/sau** từng trang (desktop 1440px + mobile 375px) trước khi merge.
3. Chạy `npm test` + `npm run build` xanh; nếu có test hành vi, phải pass nguyên trạng.
4. Với GĐ refactor component (GĐ2) & shell (GĐ1): **kiểm thử thủ công từng tương tác** (thêm/sửa/xóa
   dòng, đổi tab, lọc, đổi tenant, mở AI drawer…) xác nhận hoạt động y như trước.
5. Bất kỳ nghi ngờ "đổi giao diện có thể chạm chức năng" → dừng, hỏi trước khi tiếp tục.

---

## 1. Tóm tắt cho lãnh đạo (Executive Summary)

Khách hàng phản ánh đúng. Giao diện hiện tại **chạy tốt trên desktop nhưng thiếu nhất quán, dashboard
mất cân đối và gần như không dùng được trên điện thoại**. Nguyên nhân gốc không phải "xấu ở vài chỗ"
mà là **thiếu một hệ thống thiết kế (design system) làm nguồn chân lý duy nhất**:

| # | Vấn đề gốc | Mức độ | Bằng chứng định lượng |
|---|---|---|---|
| 1 | Không có design token (màu/spacing/typography hardcode khắp nơi) | 🔴 Nghiêm trọng | **186 mã màu hex** rời rạc, chỉ **13 CSS variable** (đều cục bộ cho bảng P&L) |
| 2 | Một concept UI được code nhiều kiểu khác nhau | 🔴 Nghiêm trọng | **5+ biến thể "KPI card"**; 3 kiểu empty-state; 2 class lưới KPI cùng làm 3 cột |
| 3 | Gần như không responsive / không dùng được trên mobile | 🔴 Nghiêm trọng | Chỉ **6 `@media`** trong **~5.500 dòng CSS**; **không có hamburger menu**; sidebar cố định 220px |
| 4 | Touch target dưới chuẩn | 🟠 Cao | Nút icon **26–28px** (chuẩn tối thiểu 44px) |
| 5 | Kiến trúc CSS phình to, khó bảo trì | 🟠 Cao | **1 file `app.css` ~5.500 dòng / 904 class**; **390 chỗ** dùng `style={{}}` inline |
| 6 | Tailwind đã cài nhưng không dùng | 🟡 Trung bình | `tailwindcss@4` trong deps + plugin Vite, nhưng toàn bộ là CSS thủ công |
| 7 | Typography & spacing không theo thang chuẩn | 🟡 Trung bình | Font-size lẻ `12.5px`, `13.5px`, `14.5px`; spacing tùy tiện `5/7/9px` |
| 8 | Màu lệch tài chính chỉ dựa vào đỏ/xanh | 🟡 Trung bình | Vi phạm WCAG 1.4.1 (không chỉ dùng màu để truyền tải) — bất lợi cho người mù màu |

**Khuyến nghị cốt lõi:** Triển khai theo lộ trình 6 giai đoạn, **bắt đầu bằng design token** (nền tảng),
sau đó hợp nhất component, thêm responsive/mobile shell, chuẩn hóa data-viz và accessibility. Cách tiếp
cận **tăng dần (incremental), không viết lại toàn bộ** — phù hợp nguyên tắc "surgical changes" của dự án.

---

## 2. Phương pháp đánh giá

- **Khảo sát mã nguồn:** toàn bộ `apps/web/src` (pages, features, styles, components).
- **Phân tích định lượng:** đếm mã màu, font-size, `@media`, inline-style, kích thước touch target.
- **Đối chiếu chuẩn ngành:** WCAG 2.2, Material Design 3, Apple HIG, hệ 8-point grid, W3C Design Tokens,
  bảng màu an toàn cho người mù màu (Okabe–Ito), nguyên tắc trực quan hóa dữ liệu tài chính (IBM Carbon).
- **Quan điểm domain:** đặc thù app phân tích tài chính (bảng số dày đặc, KPI, biểu đồ, định dạng tiền tệ VN).

---

## 3. Hiện trạng — Phát hiện chi tiết (kèm bằng chứng)

### 3.1. Hệ thống thiết kế: KHÔNG tồn tại token, mọi thứ hardcode 🔴

- **186 mã màu hex riêng biệt** trong `app.css`; chỉ **13 CSS custom property**, và tất cả đều cục bộ
  cho bảng P&L (`--pl-row-bg`, `--pl-text-align`). **Không có `:root` định nghĩa token toàn cục.**
- Màu thương hiệu lặp lại thủ công: xanh `#126c57` xuất hiện **42 lần**, đỏ `#c0392b` **16 lần**, và
  nhiều biến thể gần giống nhau (`#0f766e`, `#0e5a48`, `#047857`) → trôi dạt màu (color drift).
- **Hệ quả:** đổi một màu thương hiệu phải sửa hàng chục chỗ; không đảm bảo đồng nhất; chính là lý do
  bạn vừa phải nhờ tôi "đồng bộ thủ công" grid Dự báo dòng tiền sang grid P&L.

*Bằng chứng:* `apps/web/src/styles/app.css` (toàn file ~5.497 dòng), token cục bộ tại dòng ~2812–2870.

### 3.2. Typography & spacing không theo thang đo 🟡

- Font-size rải rác và có giá trị lẻ phi chuẩn: `12px` (84 lần), `13px` (85 lần), `11px` (46 lần),
  xen lẫn `12.5px`, `13.5px`, `14.5px`, `10.5px`, `11.5px` → thiếu nhịp thị giác (visual rhythm).
- Spacing tùy tiện, **không theo hệ 4/8px**: `5px`, `7px`, `9px`, `14px`, `20px`, `24px` lẫn lộn.
- Bo góc (`border-radius`) không theo thang: `4/5/6/8/10/20px`.
- Font **Inter khai báo trong CSS nhưng không được tải** (không có `<link>` font, không self-host) →
  máy không cài Inter sẽ rơi về font hệ thống, mất tính nhất quán typography giữa các máy.

*Bằng chứng:* `app.css` dòng 9 (font stack), `index.html` (không có link font).

### 3.3. Tính nhất quán: một concept, nhiều cách code 🔴

**"KPI card" có ít nhất 5 biến thể khác nhau** cho cùng một mục đích:

| Biến thể | Class / nơi dùng | Đặc điểm khác biệt |
|---|---|---|
| A | `.kpi-card` (Cashflow, Debt) | flex ngang + vòng tròn icon 36px, viền `1px #dde6ee`, radius 8px |
| B | `.dashboard-kpi-card` (Phân tích TC) | dạng khối, **không icon**, viền `1.5px #e8edf2`, radius 10px |
| C | `DebtDashboardKpiGrid` | `.kpi-card` + **gradient inline** `linear-gradient(135deg,#1d4ed8,#1e40af)` |
| D | `ForecastKpiCards` | `.kpi-card` + progress bar + badge inline |
| E | Banner cảnh báo Debt | **inline** `style={{background:"#fef9c3",...}}` thay vì class |

- **Lưới KPI:** `.kpi-row` (3 cột) và `.dashboard-kpi-grid` (3 cột) làm **cùng việc nhưng khác breakpoint
  và padding**; Debt lại dùng `.kpi-row--4col` (4 cột, 8 thẻ) → trang thì thoáng, trang thì chật.
- **Module header / filter:** đa số dùng `.module-header` + filter ở dải dưới, riêng Phân tích TC nhét
  filter **vào trong** header (`.dashboard-filter-bar`) → lệch bố cục.
- **Empty state:** 3 kiểu (`.table-empty` xám, `.dashboard-empty`, banner vàng inline).
- **Code trùng lặp 100%:** markup KPI card ở `CashflowSummaryKpi.tsx` và `DebtSummaryCards.tsx` giống hệt
  nhau nhưng không tách component dùng chung.

*Bằng chứng:* `app.css` (.kpi-card ~711–751, .dashboard-kpi-card ~3466–3513); `pages/cashflow/components/CashflowSummaryKpi.tsx`, `pages/debt/DebtSummaryCards.tsx`, `pages/debt/DebtDashboardKpiGrid.tsx`, `pages/forecast/ForecastKpiCards.tsx`, `pages/financial/PLDashboardTab.tsx`.

### 3.4. Dashboard mất cân đối 🟠

- **Chiều cao biểu đồ không nhất quán:** Cashflow ép **`grid-template-rows: 580px` cứng** cho cặp biểu đồ,
  trong khi Phân tích TC dùng `ResponsiveContainer height={240/220}`, Forecast `280px` → tỉ lệ khập khiễng
  trên các màn hình khác nhau.
- **Margin trộn hướng:** nơi dùng `margin-bottom: 16px`, nơi inline `style={{marginTop: 24}}` → khoảng cách
  dọc không đều giữa các trang.
- **Padding tab khác nhau:** `.tab-content` (16px 20px) vs `.dashboard-tab` (0 0 32px).

*Bằng chứng:* `app.css` `.chart-monthly-structure` ~1813–1843; `pages/cashflow/tabs/CashflowDashboardTab.tsx`; `pages/debt/DebtDashboardTab.tsx`.

### 3.5. Responsive & Mobile: gần như không hỗ trợ 🔴

- **Chỉ 6 `@media`** trong ~5.500 dòng CSS, breakpoint rời rạc (700/800/900/980/1024/1100px), **không có
  mobile thực sự (≤ 600px)**, không mobile-first.
- **Không có hamburger / drawer / bottom-nav.** Sidebar là lưới cố định `grid-template-columns: 220px 1fr`,
  chỉ thu còn **52px icon-only ở ≤1024px**. Trên điện thoại 375px: hoặc sidebar 220px đẩy nội dung ra
  ngoài, hoặc 52px icon không nhãn → khó dùng.
- **Tenant selector (đổi tenant cho internal admin) bị ẩn hoàn toàn** khi sidebar thu gọn
  (`.sidebar--collapsed .sidebar-tenant { display: none }`) → chức năng quan trọng mất trên mobile.
- **Bảng dữ liệu rộng giả định desktop:** `forecast-table` cột nhãn `min-width: 200px` (53% màn 375px) +
  nhiều cột tháng → tràn ngang nghiêm trọng. Bảng giao dịch Cashflow **14 cột** (~1.400px). Có
  `overflow-x:auto` nhưng không có giải pháp mobile (card view / ẩn cột phụ).
- **AI drawer `MIN_WIDTH = 380px`** > màn 375px → đè kín màn hình, không có fallback bottom-sheet.

*Bằng chứng:* `features/shell/AppShell.tsx` (logic collapse 1024px, dòng ~171–206); `app.css` `.shell` ~283–292, `.sidebar--collapsed ...` ~350–392; `pages/cashflow/components/CashflowPivotTable.tsx`; `features/ai-assistant/AIDrawer.tsx` ~36–39.

### 3.6. Accessibility (A11y) 🟠

- **Touch target dưới chuẩn:** `.icon-btn` 28×28px, `.user-actions button` 26px, nút bảng (`.pl-icon-btn`,
  `.forecast-remove-btn`) ~20–24px — đều dưới **44×44px** (Apple HIG) / **48dp** (Material) / **24px tối thiểu
  WCAG 2.2 AA**.
- **Truyền tải chỉ bằng màu:** số liệu tăng/giảm chỉ tô xanh/đỏ (`.pl-pos/.pl-neg`, `.forecast-variance-*`)
  → vi phạm **WCAG 1.4.1 Use of Color**; bất lợi cho ~8% nam giới mù màu (rất phổ biến ở dân tài chính).
- Chưa kiểm chứng tương phản màu (WCAG 1.4.3 ≥ 4.5:1) cho chữ phụ xám nhạt (`#94a3b8`, `#9aadb9`) trên nền trắng.
- Chưa rà soát focus-visible, ARIA cho menu/drawer (một số nơi có `role="tablist"`, nhiều nơi không).

### 3.7. Kiến trúc & bảo trì 🟠

- **`app.css` ~5.500 dòng / 904 class** trong một file → khó tìm, dễ xung đột, dễ trôi dạt.
- **390 chỗ `style={{}}` inline** trong `.tsx` → trộn lẫn style với logic, không tái sử dụng được.
- **Tailwind v4 đã cài nhưng bỏ không** (`@import "tailwindcss"` ở đầu file nhưng không dùng utility) →
  vừa gánh chi phí build, vừa không hưởng lợi.

---

## 4. Tiêu chuẩn ngành áp dụng

Phương án dưới đây bám sát các chuẩn/khung tham chiếu cụ thể sau:

| Lĩnh vực | Tiêu chuẩn áp dụng | Yêu cầu cụ thể sẽ tuân thủ |
|---|---|---|
| **Design tokens** | [W3C Design Tokens Community Group format](https://www.w3.org/community/design-tokens/) | Một nguồn token duy nhất (màu/spacing/type/radii/shadow/z-index) ở `:root`, đồng thời ánh xạ sang Tailwind v4 `@theme`. |
| **Spacing & layout** | Hệ **8-point grid** (Material Design 3) | Thang spacing 4·n: 4/8/12/16/24/32/48/64px. Bỏ giá trị lẻ 5/7/9px. |
| **Typography** | **Modular scale** ~1.25 (Major Third) + Inter (tabular numerals) | Thang: 12/14/16/18/20/24/30px; line-height 1.4–1.5; `font-feature-settings: "tnum"` cho cột số (canh số tài chính). Self-host Inter. |
| **Màu sắc & tương phản** | **WCAG 2.1 AA — 1.4.3** (≥ 4.5:1 chữ thường, ≥ 3:1 chữ lớn/icon) | Ramp màu 50→900 cho primary/neutral/semantic; kiểm tra contrast tự động. |
| **Không chỉ dùng màu** | **WCAG 1.4.1 Use of Color** + bảng màu **Okabe–Ito** (color-blind safe) | Số tăng/giảm kèm dấu +/− và mũi tên ▲/▼, không chỉ tô màu. |
| **Touch target** | **WCAG 2.2 — 2.5.8** (AA, ≥ 24px) & **Apple HIG 44pt / Material 48dp** (mục tiêu chính ≥ 44px) | Mọi nút bấm/chạm ≥ 44×44px trên mobile (desktop có thể 32–36px nhưng vùng chạm ≥ 24px). |
| **Responsive** | Breakpoint chuẩn **Tailwind/Material**: 640 / 768 / 1024 / 1280 / 1536 | Mobile-first; sidebar → drawer ở < 1024px; bảng → card view ở < 768px. |
| **Trực quan hóa dữ liệu** | **IBM Carbon Charts** & nguyên tắc tài chính (data-ink, trục/grid nhẹ) | Chiều cao biểu đồ thống nhất qua token; palette categorical nhất quán; donut ≤ 6 lát + gộp "Khác". |
| **Định dạng số tài chính** | Locale `vi-VN`, canh phải, **tabular figures** | Đã có `toLocaleString("vi-VN")`; bổ sung canh cột số bằng tnum + đơn vị (₫, tr, tỷ) nhất quán. |
| **Kiến trúc component** | **Atomic Design** (Brad Frost) | Atoms (Button, Input, Badge) → Molecules (KpiCard, FilterBar) → Organisms (Dashboard sections). |
| **Cấu trúc CSS** | **ITCSS / lớp `@layer`** (nếu giữ CSS thuần) | Tách token → base → components → utilities; giảm xung đột specificity. |

---

## 5. Phương án kỹ thuật được khuyến nghị

Có 3 hướng; tôi khuyến nghị **Hướng A** vì cân bằng giữa hiệu quả và rủi ro, đúng tinh thần dự án.

| Hướng | Nội dung | Ưu | Nhược | Khuyến nghị |
|---|---|---|---|---|
| **A. Token-first + hợp nhất dần** | Định nghĩa design token (CSS vars + Tailwind v4 `@theme`); refactor class hiện có để dùng token; tách component dùng chung; thêm responsive/mobile shell | Rủi ro thấp, làm tăng dần, giữ được phần lớn UI quen thuộc; tận dụng Tailwind đã cài | Cần kỷ luật để không phát sinh class mới ngoài hệ token | ✅ **Chọn** |
| B. Viết lại bằng Tailwind utility + thư viện component (shadcn-style) | Bỏ phần lớn `app.css`, dựng lại bằng utility + primitives (Radix) | Hiện đại, đồng bộ cao | Công sức lớn, rủi ro hồi quy cao, lệch tiến độ tính năng | ⚠️ Cân nhắc về sau |
| C. Đưa vào UI lib nặng (MUI/Mantine) | Thay component bằng thư viện | Nhanh có sẵn component | Lệ thuộc, bundle lớn, khó khớp brand, viết lại nhiều | ❌ Không khuyến nghị |

---

## 6. Đề xuất Design Token cụ thể (bản nháp để chốt)

> Giữ lại bản sắc hiện có: **primary = xanh `#126c57`**, header bảng tông xanh dương `#c4dced` (đã dùng ở grid P&L).

```css
:root {
  /* ----- Màu thương hiệu (primary) ----- */
  --color-primary-50:  #e8f8f0;
  --color-primary-100: #c9efdd;
  --color-primary-500: #1a8a6f;
  --color-primary-600: #126c57;   /* brand chính (hiện tại) */
  --color-primary-700: #0e5a48;
  --color-primary-800: #0a4536;

  /* ----- Trung tính (neutral/slate) ----- */
  --color-neutral-0:   #ffffff;
  --color-neutral-50:  #f7f9fb;
  --color-neutral-100: #eef2f6;
  --color-neutral-200: #dde6ee;   /* viền */
  --color-neutral-400: #94a3b8;   /* chữ phụ (cần kiểm contrast) */
  --color-neutral-600: #5a6f7f;
  --color-neutral-800: #344654;   /* chữ chính */
  --color-neutral-900: #17202a;   /* tiêu đề */

  /* ----- Ngữ nghĩa (semantic) ----- */
  --color-success: #126c57;  /* dương/đạt KH */
  --color-danger:  #c0392b;  /* âm/vượt chi */
  --color-warning: #b45309;  /* cảnh báo (thay #fef9c3 inline) */
  --color-info:    #2c7be5;  /* trung tính/net */

  /* ----- Nền header bảng (giữ tông hiện tại) ----- */
  --table-head-bg: #c4dced;
  --table-head-fg: #17324d;
  --table-stripe:  #eef4fb;

  /* ----- Spacing (8-point grid) ----- */
  --space-1: 4px;  --space-2: 8px;  --space-3: 12px; --space-4: 16px;
  --space-5: 24px; --space-6: 32px; --space-7: 48px; --space-8: 64px;

  /* ----- Typography (modular scale ~1.25) ----- */
  --font-sans: "Inter", ui-sans-serif, system-ui, "Segoe UI", sans-serif;
  --text-xs: 12px; --text-sm: 14px; --text-base: 16px;
  --text-lg: 18px; --text-xl: 20px; --text-2xl: 24px; --text-3xl: 30px;
  --leading-tight: 1.25; --leading-normal: 1.5;

  /* ----- Bo góc / đổ bóng / z-index ----- */
  --radius-sm: 4px; --radius-md: 6px; --radius-lg: 8px; --radius-xl: 12px; --radius-pill: 999px;
  --shadow-sm: 0 1px 2px rgb(16 24 40 / 0.06);
  --shadow-md: 0 4px 12px rgb(16 24 40 / 0.10);
  --shadow-lg: 0 8px 24px rgb(16 24 40 / 0.12);
  --z-header: 10; --z-drawer: 200; --z-modal: 300;

  /* ----- Biểu đồ (data-viz) ----- */
  --chart-height-sm: 220px; --chart-height-md: 280px; --chart-height-lg: 360px;
  /* Palette categorical an toàn mù màu (Okabe–Ito tinh chỉnh) */
  --chart-1: #126c57; --chart-2: #2c7be5; --chart-3: #d97706;
  --chart-4: #7c3aed; --chart-5: #0e9488; --chart-6: #b45309;
}

/* Breakpoint chuẩn: 640 / 768 / 1024 / 1280 / 1536 */
```

---

## 7. Lộ trình triển khai (6 giai đoạn)

> Effort là ước lượng tương đối (S ≤ 1 ngày, M 2–3 ngày, L 4–6 ngày), sẽ tinh chỉnh khi vào việc.
> Mỗi giai đoạn có thể merge độc lập, không chặn tính năng đang phát triển.

### Giai đoạn 0 — Nền tảng Design Token (M) 🔴 *bắt buộc trước*
- Tạo `src/styles/tokens.css` định nghĩa `:root` (mục 6); ánh xạ sang Tailwind v4 `@theme`.
- Bổ sung self-host **Inter** (có tabular numerals); thêm `@layer` (ITCSS) để tổ chức CSS.
- **Tiêu chuẩn:** W3C Design Tokens, 8-point grid, modular scale.
- **Nghiệm thu:** token dùng được ở cả CSS lẫn Tailwind; chưa đổi giao diện (regression = 0).

### Giai đoạn 1 — Shell & Navigation Responsive (L) 🔴
- Sidebar → **off-canvas drawer** + **hamburger 44px** ở `< 1024px`; overlay khi mở; khóa scroll nền.
- Đưa **tenant selector** ra chỗ luôn truy cập được trên mobile (trong drawer/header).
- AI drawer: `< 768px` chuyển **full-screen / bottom-sheet**, bỏ `MIN_WIDTH` cứng.
- **Tiêu chuẩn:** Material navigation drawer, breakpoint 768/1024, touch target 44px, focus-trap (WAI-ARIA).
- **Nghiệm thu:** dùng được trọn vẹn ở 375/390/412px; bàn phím + screen reader điều hướng được menu.

### Giai đoạn 2 — Hợp nhất Component dùng chung (L) 🟠
- Một **`<KpiCard>`** duy nhất (props: label, value, delta, icon, variant) thay cho 5 biến thể.
- Một **`<DashboardGrid>`**/`<CardGrid cols>` thống nhất breakpoint (3→2→1).
- Một **`<ModuleHeader>`** + **`<FilterBar>`** dùng chung; thống nhất vị trí filter (dải dưới header).
- Một **`<EmptyState variant>`** thay 3 kiểu hiện tại; bỏ banner inline.
- **Tiêu chuẩn:** Atomic Design; DRY; loại bỏ `style={{}}` inline → class/token.
- **Nghiệm thu:** mọi dashboard dùng chung component; giảm ≥ 60% chỗ inline-style ở các trang dashboard.

### Giai đoạn 3 — Cân đối Dashboard & Data-viz (M) 🟠
- Chuẩn hóa chiều cao biểu đồ qua `--chart-height-*`; bỏ `580px` cứng; tất cả dùng `ResponsiveContainer`.
- Thống nhất palette biểu đồ (color-blind safe); donut gộp "Khác" khi > 6 lát; nhãn/đơn vị nhất quán.
- Thống nhất margin/padding dọc theo thang spacing (chỉ dùng `margin-bottom`).
- **Tiêu chuẩn:** IBM Carbon Charts, Okabe–Ito, data-ink ratio.
- **Nghiệm thu:** dashboard cân đối ở 1280/1440/1920; biểu đồ không méo; khoảng cách đều.

### Giai đoạn 4 — Bảng dữ liệu trên Mobile (L) 🟠
- Bảng rộng (`forecast-table`, `pl-table`, bảng giao dịch, pivot) có **card/stacked view ở < 768px**
  hoặc ẩn cột phụ + cuộn ngang có chỉ báo; giữ cột nhãn sticky nhưng thu hẹp trên mobile.
- **Tiêu chuẩn:** Responsive data table patterns (progressive disclosure), touch target 44px.
- **Nghiệm thu:** xem được số liệu chính trên 375px không cần zoom; thao tác sửa/xóa dễ chạm.

### Giai đoạn 5 — Accessibility & Hoàn thiện (M) 🟡
- Tăng mọi touch target chính ≥ 44px; thêm dấu +/− & ▲/▼ cho số lệch (không chỉ màu).
- Kiểm tra & sửa tương phản (≥ 4.5:1); thêm `:focus-visible`, ARIA cho menu/drawer/tab/modal.
- **Tiêu chuẩn:** WCAG 2.2 AA (1.4.1, 1.4.3, 2.5.8, 2.4.7).
- **Nghiệm thu:** đạt AA ở các luồng chính; kiểm bằng axe DevTools không lỗi nghiêm trọng.

### (Tùy chọn) Giai đoạn 6 — Tách CSS & dọn nợ kỹ thuật (M) 🟡
- Tách `app.css` 5.500 dòng theo feature/`@layer`; gỡ class chết; gỡ cấu hình Tailwind nếu vẫn không dùng utility.

---

## 8. Ma trận ưu tiên

| Ưu tiên | Hạng mục | Lý do |
|---|---|---|
| **P0 — làm ngay** | GĐ0 Token, GĐ1 Mobile shell | Nền tảng cho mọi thứ + khắc phục đúng phàn nàn "không dùng được trên mobile" |
| **P1** | GĐ2 Hợp nhất component, GĐ3 Cân đối dashboard | Khắc phục "thiếu nhất quán, mất cân đối, xấu" |
| **P2** | GĐ4 Bảng mobile, GĐ5 A11y | Nâng chất lượng & tuân thủ chuẩn |
| **P3** | GĐ6 Dọn CSS | Bảo trì dài hạn |

**Quick wins (có thể làm sớm, độc lập):** self-host Inter; thêm `+/−`/mũi tên cho số lệch; tăng touch
target; gỡ `580px` cứng; gộp 2 component KPI card trùng 100% (Cashflow/Debt).

---

## 9. Rủi ro & giảm thiểu

| Rủi ro | Giảm thiểu |
|---|---|
| Hồi quy giao diện khi refactor token | Làm GĐ0 không đổi pixel (token = giá trị hiện tại); chụp ảnh đối chiếu trước/sau từng trang |
| Phình phạm vi (scope creep) | Cố định Definition of Done mỗi giai đoạn; mỗi GĐ một PR nhỏ, review riêng |
| Xung đột với tính năng đang phát triển (branch filter) | Mỗi GĐ merge độc lập; ưu tiên token + shell trước, ít chạm logic |
| Thiếu thiết bị test thật | Test bằng Chrome DevTools device emulation + Playwright viewport 375/768/1024/1440 |

---

## 10. Định nghĩa Hoàn thành tổng thể (Definition of Done)

- [ ] Có `tokens.css` + `@theme`; **0 mã màu hardcode mới** trong code refactor.
- [ ] Dùng được trọn vẹn ở **375 / 768 / 1024 / 1440px**; có hamburger + drawer; tenant selector truy cập được mobile.
- [ ] Một `<KpiCard>`/`<ModuleHeader>`/`<FilterBar>`/`<EmptyState>` dùng chung toàn app.
- [ ] Biểu đồ dùng `ResponsiveContainer` + chiều cao theo token; palette color-blind safe.
- [ ] Touch target chính ≥ 44px; số lệch có dấu/biểu tượng; đạt WCAG 2.2 AA luồng chính (axe sạch lỗi nặng).
- [ ] `npm run build` xanh; đối chiếu ảnh trước/sau không có hồi quy ngoài ý muốn.

---

## 11. Phụ lục — Bảng bằng chứng (file/dòng)

| Chủ đề | File | Vị trí |
|---|---|---|
| CSS monolith, token cục bộ | `apps/web/src/styles/app.css` | ~5.497 dòng; vars ~2812–2870 |
| Shell/sidebar cố định | `apps/web/src/features/shell/AppShell.tsx` | ~171–206, ~304–322 |
| Sidebar CSS / ẩn tenant | `apps/web/src/styles/app.css` | `.shell` ~283–292; `.sidebar--collapsed` ~350–392 |
| KPI card biến thể A/B | `apps/web/src/styles/app.css` | `.kpi-card` ~711–751; `.dashboard-kpi-card` ~3466–3513 |
| KPI card trùng lặp | `pages/cashflow/components/CashflowSummaryKpi.tsx`, `pages/debt/DebtSummaryCards.tsx` | toàn file |
| KPI gradient inline | `pages/debt/DebtDashboardKpiGrid.tsx` | ~17–55 |
| Biểu đồ cao 580px cứng | `apps/web/src/styles/app.css` | `.chart-monthly-structure` ~1813–1843 |
| Bảng rộng desktop-only | `pages/cashflow/components/CashflowPivotTable.tsx`; `app.css` `.forecast-table` ~1999–2186 | — |
| Touch target nhỏ | `apps/web/src/styles/app.css` | `.icon-btn` ~1595; `.user-actions button` ~1408 |
| AI drawer min 380px | `features/ai-assistant/AIDrawer.tsx` | ~36–39 |
| 6 `@media` | `apps/web/src/styles/app.css` | 1502, 3462, 3521, 3620, 4380, 4489 |
| Viewport meta (có), font (thiếu) | `apps/web/index.html` | dòng 5 |

---

*Hết báo cáo. Phạm vi đã chốt: **toàn bộ 6 giai đoạn theo cam kết giữ nguyên chức năng (mục 0)**.
Bước tiếp theo: triển khai **Giai đoạn 0 — Design Token** (không đổi pixel, regression = 0) làm nền tảng,
rồi lần lượt các giai đoạn sau, mỗi giai đoạn một PR có đối chiếu trước/sau.*
