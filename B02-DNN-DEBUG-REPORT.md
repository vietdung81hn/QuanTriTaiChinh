# 📊 BÁO CÁO DEBUG B02-DNN: DÒNG BÁNG CAO CẤP

**Ngày**: 2026-06-10 | **Trạng thái**: BACKEND ✅ / FRONTEND ❌

---

## 🎯 VẤN ĐỀ

Báo cáo **B02-DNN (Báo cáo kết quả hoạt động kinh doanh)** trên webapp thiếu dòng so với PMKT MISA:

| PMKT MISA | Webapp của ta |
|-----------|----------------|
| ✅ Doanh thu bán hàng & CCDV (mã 01) | ❌ Thiếu |
| ✅ Các khoản giảm trừ (mã 02) | ❌ Thiếu |
| ✅ Doanh thu thuần (mã 10) | ✅ Có |
| ✅ (20 dòng tổng) | ❌ Chỉ 2-3 dòng |

---

## ✅ BACKEND ĐÃ XÁC MINH ĐÚNG

### Procedure SQL Server trả về đầy đủ:
- **Tổng cộng 160 dòng** từ `Proc_GL_CreateFRReportDetail`:
  - ReportType=1 (B01): 67 dòng ✅
  - ReportType=2 (B02): **20 dòng** ✅
  - ReportType=3 (B03): 73 dòng ✅

### B02 Rows chi tiết (20 dòng):
```
Mã 01: Doanh thu bán hàng & cung cấp dịch vụ (Hidden=0)
Mã 02: Các khoản giảm trừ doanh thu (Hidden=0)
Mã 10: Doanh thu thuần (Hidden=0)
Mã 11: Giá vốn hàng bán (Hidden=0)
Mã 20: Lợi nhuận gộp (Hidden=0)
... (20 dòng, TẤT CẢ có Hidden=0)
```

### Hàm `_visible()` không lọc bất kỳ dòng B02 nào
- Debug log xác nhận: `_visible()` CHỈ lọc các dòng B03 sub-items (01.1, 02.1, 31.1...)
- **Tất cả 20 dòng B02 đều được giữ lại và trả về trong JSON API**

### ✅ API endpoint hoạt động chính xác:
```bash
GET http://localhost:8000/api/financial-statements/B02-DNN?year=2026&from_date=2026-01-01&to_date=2026-12-31
```
→ Trả về JSON với 20 dòng B02 đầy đủ, `Hidden=0` cho tất cả

---

## ❌ FRONTEND CÓ VẤN ĐỀ

Dù backend trả về đủ dữ liệu, **FinancialStatementGrid không hiển thị dòng 01, 02**.

### Nguyên nhân có thể:

1. **React Query Cache** — Frontend cache đang lưu data cũ
   - Cache key: `["financial-statement", "B02-DNN", filters, tenantId]`
   - Có thể cần force refresh hoặc clear cache

2. **Hidden Rows DB Table** — Dòng 01, 02 đã bị người dùng/admin ẩn vào
   - Bảng: `financial_statement_hidden_rows` (PostgreSQL)
   - Endpoint: `GET /api/financial-statements/B02-DNN/hidden-rows` → trả về `row_keys` bị ẩn
   - Frontend có state `hiddenKeys` + mutation `hiddenMutation`

3. **Grid Filter Logic** — `FinancialStatementGrid.tsx` có logic lọc riêng
   - Có thể filter theo `kind` (section, detail, total) hoặc `level`
   - Có thể chỉ hiển thị row có value > 0

4. **Frontend Code Bug** — Lỗi trong render hoặc data mapping

---

## 🔍 ĐÃ LOẠI TRỪ

| Nguyên nhân | Trạng thái | Lý do |
|-----------|-----------|-------|
| `@IsPrintByYear=True` | ❌ Loại trừ | Đã đổi `False`, vẫn không fix |
| Backend `_visible()` lọc | ❌ Loại trừ | Log xác nhận không lọc B02 rows |
| Procedure params sai | ❌ Loại trừ | Tất cả B02 rows có `Hidden=0` |
| SQL Server data empty | ❌ Loại trừ | Procedure trả về 20 dòng |

---

## 📋 TODO CẦN LÀM NGAY

### 1️⃣ Xác nhận Frontend nhận đủ dữ liệu
```
Mở browser DevTools → Network tab
Reload trang B02-DNN
Click request POST /api/financial-statements/B02-DNN
Xem Response → JSON có 20 dòng không?
```

### 2️⃣ Kiểm tra hiddenKeys
```
Browser console:
queryClient.getQueryData(["fs-hidden", "B02-DNN", tenantId])
// Nếu có row_keys = ["b02-dnn-01", "b02-dnn-02"] → đó là nguyên nhân
```

### 3️⃣ Clear cache + reload
```
Nếu API data đủ nhưng Grid thiếu:
- Click "Tải dữ liệu" button
- Hoặc hard-refresh F12 → Ctrl+Shift+R
- Hoặc clear React Query cache trong console
```

### 4️⃣ Debug Grid component
- Mở `apps/web/src/pages/financial-statements/FinancialStatementGrid.tsx`
- Kiểm tra `reportQuery.data?.rows.filter(...)` logic
- Kiểm tra `hiddenKeys` có filter những dòng không?

### 5️⃣ Sau khi fix
- Revert debug logging trong `apps/api/app/financial_statements/sqlserver.py:99-112`
- So sánh giá trị Năm nay/Năm trước từng dòng với PMKT MISA
- Kiểm tra B01a-DNN, B03-DNN

---

## 💻 TECH STACK

| Thành phần | Chi tiết |
|-----------|---------|
| **Backend** | FastAPI + SQLAlchemy 2.x + pyodbc |
| **Frontend** | React 18 + Vite 5 + TanStack Query + TypeScript |
| **DB** | PostgreSQL (metadata) + SQL Server (khách) |
| **Docker** | docker-api-1 (port 8000, hot-reload), docker-web-1 (port 5173, HMR) |
| **Tenant** | MATECH MOBILE |
| **Procedure** | `dbo.Proc_GL_CreateFRReportDetail` (14 params) |

---

## 📁 FILE LIÊN QUAN

### Backend (đã sửa):
- ✏️ `apps/api/app/financial_statements/sqlserver.py`:
  - Dòng 99-112: Debug logging `_visible()` (CẦN REVERT)
  - Dòng 346: `@IsPrintByYear = False` (giữ lại, không gây hại)

### Frontend (cần debug):
- 🔍 `apps/web/src/pages/financial-statements/FinancialStatementsPage.tsx` — state `hiddenKeys`
- 🔍 `apps/web/src/pages/financial-statements/FinancialStatementGrid.tsx` — render logic
- 🔍 `apps/web/src/pages/financial-statements/api.ts` — fetch functions

### Database:
- 📍 PostgreSQL `qtct`: bảng `financial_statement_hidden_rows`
- 📍 SQL Server `MATECH MOBILE`: procedure `dbo.Proc_GL_CreateFRReportDetail`

---

## 🎬 ACTION NGAY HÔM NAY

1. Mở webapp → F12 → Network → reload B02-DNN → kiểm tra JSON response
2. Nếu JSON có 20 dòng nhưng Grid thiếu → vấn đề 100% frontend
3. Debug Grid render logic hoặc hiddenKeys
4. Fix + revert debug code
5. Test lại + so sánh với PMKT

---

## ❗ CHÚ Ý

- Backend debug logging tạm thời đang active (`_visible()` log để stdout) — sẽ revert sau khi xác nhận frontend
- Docker API auto-reload khi code thay đổi (volume mount + uvicorn --reload)
- Docker Web cũng auto-reload (Vite HMR)
- Không cần rebuild image khi sửa code Python/TypeScript
