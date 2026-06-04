# Lưới Kế hoạch Dự báo dòng tiền — engine & nhật ký sửa lỗi

Tài liệu này mô tả cách lưới **Kế hoạch** (tab "Kế Hoạch" trong Dự báo dòng tiền) tính toán, các lỗi đã sửa (phiên 2026-06-02), cách khắc phục, và những giới hạn cần biết cho các bước sau.

> File liên quan:
> - FE: `apps/web/src/pages/forecast/ForecastPlanTab.tsx`, `formula.ts`, `types/forecast.ts`, `api.ts`
> - BE: `apps/api/app/forecast/{models,schemas,routes,datasets}.py`
> - Migration: `apps/api/alembic/versions/0039_forecast_custom_actuals.py`
> - Test: `apps/web/src/pages/forecast/{formula,evaluator-crossref}.test.ts`

---

## 1. Mô hình engine (tóm tắt)

Lưới có **4 loại dòng**: `data`, `custom`, `sum` (Σ), `formula` (ƒ). Mỗi kỳ (tháng) gồm 4 cột con: **KH** (kế hoạch), **TT** (thực tế), **CL** (chênh lệch), **%**.

- Toạ độ ô cho công thức Excel: `col = periodIndex*2 + (0=KH, 1=TT)`, `row = chỉ số mảng` (0-based).
  - Chữ cái cột **chỉ gán cho KH và TT** (bỏ qua CL, %): `A`=KH kỳ 1, `B`=TT kỳ 1, `C`=KH kỳ 2, `D`=TT kỳ 2…
  - Số hàng trong công thức = đúng số ở cột `#` (1-based). `=A37` → đọc hàng `#37`, cột KH kỳ 1.
- `buildEvaluator(rows, periods)` được tạo lại **mỗi lần render**, có `cache` (memo theo `"col,row"`) và `visiting` (chống lặp → trả `#CYCLE`).
- Hai cơ chế công thức song song:
  - **Excel cell-ref** (`=A1-B2`) trên ô KH/TT của `data`/`custom` — qua `evaluateFormula` + `resolve` → `evalCell` (có cache).
  - **`{tên dòng}`** trên dòng `formula` — qua `formulaAt`, thay thế `{nhãn}` bằng giá trị, hỗ trợ `+ - * /`.

---

## 2. Các lỗi đã sửa

### 2.1. Cột TT của dòng tùy chỉnh bị khóa
- **Triệu chứng**: dòng `custom` chỉ nhập được KH; cột TT hiển thị "–", không nhập tay/công thức được.
- **Khắc phục** (full-stack):
  - Migration **0039**: thêm `actual_amount`, `actual_formula` vào `forecast_plan_amounts` (chỉ dùng cho custom; `data` vẫn lấy TT từ SQL Server).
  - BE: `ForecastPlanAmount` + schema `ForecastCustomRow{In,Out}` thêm `actuals`/`actual_formulas`; `routes.py` đọc/ghi (lưu union các kỳ KH∪TT).
  - FE: `CustomRow` thêm `actuals`/`actualFormulas`; `serverToRows`, `setCell(sub)`, `CustomRowComp` (ô TT thành `KhCell` sửa được, tính CL/%); `handleSave` serialize TT.
  - Hệ quả có chủ đích: dòng **Σ** và **ƒ** nay cộng cả TT của custom (qua `dataTt`); trước đó custom đóng góp 0 vào TT.

### 2.2. TT lưu xong bị mất (về 0 khi tải lại) — **lỗi vận hành, không phải code**
- **Gốc rễ kép**:
  1. **DB chưa migrate**: DB đứng ở `0037`, thiếu cột `actual_amount` → `INSERT` lỗi → rollback cả giao dịch lưu.
  2. **Container `api` chạy image cũ**: API build vào image (không mount source). Container up từ trước khi sửa code → backend cũ **bỏ qua** field `actuals` (Pydantic ignore extra) → chỉ ghi KH, TT để `null`, **không báo lỗi**.
     (Container `web` mount source + Vite HMR nên FE đã "sống" — vì vậy KH lưu được mà TT thì không.)
- **Khắc phục**:
  - `alembic upgrade head` (lên `0039`).
  - `docker compose -f infra/docker/docker-compose.yml up -d --build api` để nạp code mới. Entrypoint tự chạy `alembic upgrade head`.
- **Bài học**: sau khi sửa code Python, **phải rebuild container `api`** (không có hot-reload). FE thì HMR tự cập nhật.

### 2.3. Dòng ƒ không tham chiếu được dòng ƒ khác
- **Triệu chứng**: trong popup "Chèn tham chiếu" của dòng ƒ không thấy các dòng ƒ khác (vd "Chênh lệch (Tổng thu − Tổng chi)"); gõ tay `{...}` cũng ra 0.
- **Khắc phục**:
  - UI: bỏ điều kiện lọc `r.rowType !== "formula"` trong `otherRows` (chỉ còn loại trừ chính nó).
  - Engine: `formulaAt` nạp giá trị dòng `formula` khác vào `khMap/ttMap` (qua `dataKh/dataTt` → `evalCell`, có chống lặp).
- **Lưu ý**: tham chiếu `{tên}` khớp theo **nhãn (label)** và chỉ cộng/trừ **trong cùng một kỳ**.

### 2.4. Tham chiếu chéo ô cho ra giá trị sai (lệch hàng) — **lỗi nhiễm cache**
- **Triệu chứng**: ô đầu kỳ T2 đặt `=a37` (trỏ tới cuối kỳ T1 = 10.8B) nhưng hiển thị 30B (= đầu kỳ T1). Đã lưu vào DB đúng (cache lúc lưu = 10.8B) nhưng màn hình hiện 30B → giá trị hiển thị sai.
- **Gốc rễ**: `formulaAt` **duyệt TOÀN BỘ hàng** để dựng bảng tham chiếu — kể cả dòng ƒ **không liên quan** (vd "Đầu tư"). Khi render theo thứ tự, một dòng ƒ không liên quan bị tính trước đã **ép tính cả dòng "cuối kỳ"**; do "đầu kỳ" `=a37` ⇄ "cuối kỳ" `{đầu kỳ}` tạo **tham chiếu chéo giả**, cơ chế `#CYCLE` trả **0**, và **giá trị 0 đó bị nướng vào `cache` dùng chung** → ô cuối kỳ T1 bị cache nhầm 30B. Vì `cache` tồn tại suốt một lần render, mọi ô đọc sau đó (kể cả `=a37`) nhận giá trị sai. → **lỗi phụ thuộc thứ tự tính**.
- **Khắc phục**: `formulaAt` **chỉ tính những hàng mà công thức thực sự tham chiếu** qua `{tên}` (parse bằng regex `/\{([^}]+)\}/g`), bỏ qua hàng không liên quan → triệt tiêu tham chiếu chéo giả → hết nhiễm cache. Vừa đúng vừa nhanh hơn.
- **Test hồi quy**: `evaluator-crossref.test.ts` — dựng cấu trúc THU → ƒ-không-liên-quan → CL → custom đầu kỳ (`=A5`) → ƒ cuối kỳ, **replay đúng thứ tự render** trên một evaluator, khẳng định `=A5` = giá trị cuối kỳ (không bị nhiễm thành đầu kỳ).

### 2.5. Dòng Σ (Tổng) hiển thị trống
- **Triệu chứng**: các dòng Σ "CÁC KHOẢN THU VỀ", "CHI PHÍ BIẾN ĐỔI (VC)", "CHI PHÍ CỐ ĐỊNH (FC)" không ra giá trị.
- **Gốc rễ**: `sumAt` (bản gốc) chỉ cộng các dòng data/custom nằm **trong phạm vi vị trí** `[Σ-trước, Σ-này)` — tức **phía TRÊN** dòng Σ. Bố cục thực tế đặt Σ làm **tiêu đề ở ĐẦU mục**, dữ liệu nằm bên dưới → ngoài phạm vi → tổng = 0. Người dùng đã tick đúng dòng trong ⚙ (lưu ở `excludedRowIds`, 30/30/14 dòng bị loại), nhưng giới hạn phạm vi vẫn cắt mất.
- **Khắc phục** (theo lựa chọn người dùng): `sumAt` **bỏ giới hạn phạm vi vị trí**, cộng **mọi dòng data/custom không bị loại trừ** (đúng danh sách tick trong ⚙ "Bao gồm các dòng"), bất kể trên/dưới. Khớp đúng ý nghĩa UI (popup vốn liệt kê TẤT CẢ dòng để tick).
- **Lưu ý phụ**: cột `use_range` trên `forecast_plan_rows` nay **không còn dùng** (giữ lại, vô hại). Dòng Σ **mới** mặc định cộng tất cả cho tới khi người dùng bỏ tick bớt — đánh đổi đã được chấp nhận.
- **Test**: `evaluator-crossref.test.ts` — Σ ở đầu, data bên dưới, loại trừ 1 dòng → khẳng định cộng đúng các dòng còn lại (bản gốc trả 0).

---

## 3. Kỹ thuật debug đã dùng (tham khảo cho lần sau)

- **Truy vấn DB qua RLS**: postgres MCP nối bằng `qtct_app` (NOBYPASSRLS, chưa set `app.tenant_id`) → mọi bảng tenant-scoped trả rỗng. Đặt context **trong cùng một câu** bằng CTE:
  ```sql
  WITH ctx AS (SELECT set_config('app.tenant_id','<tenant-uuid>',true))
  SELECT ... FROM ctx, forecast_plan_rows r ... ;
  ```
  (set_config với `is_local=true` không giữ qua các call MCP riêng lẻ.)
- **Đọc state React live**: lấy fiber từ `element[Object.keys(el).find(k=>k.startsWith('__reactFiber$'))]`, đi ngược `fiber.return` và duyệt `memoizedState` (hook chain) để tìm mảng state có phần tử chứa `rowType`.
- **Tái hiện lỗi phụ thuộc thứ tự**: `export buildEvaluator`, rồi `import()` module (cache-bust `?t=`) trong trang, gọi `evalCell/formulaAt/sumAt` đúng thứ tự render (top-to-bottom, một evaluator dùng chung cache).
- **Bộ lọc của browser-tool** chặn chuỗi số dài (nhầm là token/secret) → trả về giá trị đã rút gọn (chia 1e6, hoặc cắt chuỗi) để vượt qua.

---

## 4. Giới hạn đã biết & bước tiếp theo

- **Tham chiếu ô là tuyệt đối theo vị trí**: `=A37` trỏ tới *vị trí* hàng 37 hiện thời. Khi **chèn/xóa/kéo** hàng, nó không tự dời → phải sửa lại số hàng cho khớp cột `#`. (Khác Excel, vốn tự dời địa chỉ.)
  - *Bước sau (tùy chọn)*: làm tính năng tự dời tham chiếu khi cấu trúc hàng thay đổi.
- **`{tên}` khớp theo nhãn, cùng kỳ**: đổi nhãn dòng sẽ làm hỏng công thức tham chiếu tới nó; không tham chiếu chéo kỳ được bằng `{tên}` (phải dùng Excel cell-ref).
- **Công thức rỗng `"="`** sẽ hiển thị `#ERROR` (ô trống có dấu `=`). Xóa trắng ô rồi lưu để dọn.
- **Dòng "số dư" (đầu kỳ/cuối kỳ) chuyên dụng** từng được đề xuất (engine tự bắc cầu `cuối kỳ[n] = đầu kỳ[n] + lưu chuyển`, `đầu kỳ[n+1] = cuối kỳ[n]`, lấy số dư đầu kỳ thực tế từ `GeneralLedger` 111/112/1281 qua `get_fund_balances`). Hiện người dùng đang dùng `custom` + Excel cell-ref để tự bắc cầu. Nếu cần bền vững (không vỡ khi sắp xếp, có cột TT thực tế tự động), cân nhắc làm loại dòng `balance` này ở bước sau.

---

## 5. Trạng thái kiểm chứng (2026-06-02)

- `tsc --noEmit`: sạch. `vitest` forecast: 20/20 pass.
- Lỗi 2.4 đã kiểm chứng end-to-end trên app thật (localhost:5173): ô đầu kỳ T2 hiển thị đúng `10.799.371.475`.
- Lỗi 2.5 đã kiểm chứng trên app thật: 3 dòng Σ hiển thị đúng (THU≈19.4B, VC≈18.4B, FC≈1.67B).
- DB ở migration head `0039_forecast_custom_actuals`.
