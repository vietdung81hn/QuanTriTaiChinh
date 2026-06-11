# Task-10 — Lọc báo cáo theo Chi nhánh (Branch / OrganizationUnit) toàn dự án

> Trạng thái: **CHƯA TRIỂN KHAI** (mới lập kế hoạch & task, chưa viết code).
> Tham chiếu kế hoạch: `~/.claude/plans/tr-n-database-sql-c-rosy-crown.md`.
> Quy ước: chỉ tick `[x]` khi code đã được verify (test/E2E), không phải vừa viết xong.

## Mục tiêu
Thêm **bộ chọn chi nhánh toàn cục** (sidebar, mặc định Tổng công ty):
- Tổng công ty → gộp tất cả chi nhánh (giữ hành vi hiện tại).
- Một chi nhánh → chỉ lấy dữ liệu chi nhánh đó + các đơn vị phụ thuộc bên dưới.

Áp dụng: Cashflow, Công nợ, Báo cáo tài chính, Phân tích TC + Dự báo.

## Quyết định đã chốt
- Lọc theo cột giao dịch **`BranchID`** (= `OrganizationUnitID`, type 1/2).
- **Phân bổ kế hoạch theo chi nhánh** (thêm `org_unit_id` vào bảng kế hoạch trong `qtct`).
- Selector toàn cục ở sidebar, mặc định Tổng công ty.

## ⚠ Rủi ro dữ liệu (đã kiểm chứng trên SQL Server tenant MECO)
- Chỉ có 1 Tổng công ty + 7 Phòng ban (type 4), **chưa có Chi nhánh (type 2)**.
- 100% dòng `GeneralLedger` có `BranchID` = công ty.
- ⇒ Cần tenant/DB đa chi nhánh (hoặc seed `BranchID` khác nhau) để nghiệm thu lọc thực sự.

---

## PHASE 1 — Nền tảng + actuals Cashflow/Debt/Financial Statements

### Backend
- [ ] **T10-001** Tạo module `apps/api/app/org_units/`:
  - `service.py`:
    - `list_org_units(conn)` → `SELECT OrganizationUnitID, OrganizationUnitCode, OrganizationUnitName, OrganizationUnitTypeID, ParentID, Grade, IsParent, IsDependent FROM OrganizationUnit WHERE Inactive = 0 ORDER BY Grade, OrganizationUnitName`.
    - `resolve_branch_ids(conn, branch_id) -> list[UUID] | None` → `None` khi không chọn; ngược lại recursive CTE theo `ParentID` (gồm chính nó + đơn vị con phụ thuộc).
    - `branch_clause(alias, branch_ids) -> (sql, params)` → `"<alias>.BranchID IN (?,?,...)"`.
  - `schemas.py`: `OrgUnitOut(id, code, name, type_id, parent_id, grade, is_parent)`.
  - `routes.py`: `GET /org-units` (pattern `_get_tid` + `_get_conn` như các route khác).
  - Đăng ký router trong `apps/api/app/main.py`.
  - *Verify:* gọi `GET /org-units` (tenant context hợp lệ) trả về danh sách đơn vị; `resolve_branch_ids` trả đúng tập con qua test mock.
- [ ] **T10-002** Cashflow nhận `branch_id`:
  - `app/cashflow/schemas.py`: thêm `branch_id: UUID | None = None` vào `CashflowFilter`.
  - `app/cashflow/routes.py`: resolve `branch_ids` (qua `resolve_branch_ids`) trong các endpoint, truyền xuống datasets.
  - `app/cashflow/datasets.py`: chèn `branch_clause` vào `_build_outer_where` (≈ dòng 95-124) + truy vấn summary/by-day. Giữ nguyên filter `group` theo tên.
  - *Verify:* mở rộng `tests/test_cashflow_datasets.py` — `CashflowFilter(branch_id=...)` sinh WHERE `BranchID IN (...)`.
- [ ] **T10-003** Công nợ nhận `branch_id`:
  - `app/debt/schemas.py`: thêm `branch_id` vào `DebtFilter`.
  - `app/debt/datasets.py`: chèn `branch_clause` vào truy vấn `AccountObjectLedger`.
  - `app/debt/routes.py`: resolve + truyền.
  - *Verify:* thêm test debt datasets với `branch_id` set/none.
- [ ] **T10-004** Contract test: `GET /org-units` + report endpoints chấp nhận `branch_id`.
  - *Verify:* `DATABASE_URL=...qtct_test pytest` xanh.

### Frontend
- [ ] **T10-005** `apps/web/src/lib/BranchContext.ts` (mirror `TenantContext.ts`) + hook `useBranch()`.
- [ ] **T10-006** `apps/web/src/features/shell/AppShell.tsx`:
  - state `branchSelectValue` / `confirmedBranch`; fetch `GET /org-units` khi `confirmedTenant` đổi.
  - render dropdown cây chi nhánh dưới tenant selector (≈ sau dòng 319), mặc định Tổng công ty (`""`), reset khi đổi tenant.
  - bọc `<BranchContext.Provider value={confirmedBranch}>` quanh children.
  - đổi chi nhánh **không** gọi API xác nhận — set `confirmedBranch` ngay.
  - *Verify:* dropdown hiện danh sách; đổi chi nhánh đổi `confirmedBranch`.
- [ ] **T10-007** Nối `branch_id` cho Cashflow & Debt:
  - `types/cashflow.ts`, `types/debt.ts`: thêm `branch_id?: string`.
  - `pages/cashflow/api.ts`, `pages/debt/api.ts`: `toQuery()`/`filterParams()` gắn `branch_id` (chỉ khi khác rỗng); thêm `branchId` vào `queryKey`.
  - `CashflowPage`/`DebtPage`: lấy `useBranch()` truyền vào API.
  - *Verify:* network request kèm `branch_id`; đổi chi nhánh tự refetch.
- [ ] **T10-008** Nối selector vào Financial Statements (backend đã có `branch_id`):
  - `types/financialStatements.ts`: thêm `branch_id?: string`.
  - `pages/financial-statements/api.ts`: gắn `branch_id`.
  - `FinancialStatementFilterBar.tsx`: dùng `branchId` toàn cục (giữ/bỏ checkbox `include_dependent_branch` tùy chọn).
  - *Verify:* báo cáo gọi proc với `@BranchID` đúng đơn vị đang chọn.

---

## PHASE 2 — Actuals Forecast & Financial Analysis

- [ ] **T10-009** BE: `forecast/datasets.py` (`get_actuals_by_list_item_ids` & hàm đọc `GeneralLedger`/cash-leg) nhận `branch_ids`, chèn `branch_clause`.
- [ ] **T10-010** BE: `financial` datasets actuals nhận `branch_ids`; `forecast/routes.py` & `financial/routes.py` resolve + truyền.
- [ ] **T10-011** FE: thêm `branch_id?` vào `types/forecast.ts`/`types/financial.ts`, nối vào `pages/forecast/api.ts` & `pages/financial/api.ts` + queryKey, truyền `useBranch()` từ trang.
  - *Verify:* actuals đổi theo chi nhánh; số kế hoạch tạm thời vẫn cấp công ty (chờ Phase 3).

---

## PHASE 3 — Phân bổ kế hoạch theo chi nhánh (data-model)

> `org_unit_id NULL` = kế hoạch cấp Tổng công ty (tương thích ngược toàn bộ dữ liệu cũ).

- [ ] **T10-012** Migration `apps/api/alembic/versions/0046_org_unit_id_forecast.py`:
  - `ALTER TABLE forecast_plan_rows ADD COLUMN org_unit_id UUID NULL;` + index `(tenant_id, org_unit_id)`.
  - Cập nhật `forecast/models.py` (`ForecastPlanRow.org_unit_id`).
- [ ] **T10-013** Migration `0047_org_unit_id_financial_plan.py`:
  - `ALTER TABLE financial_plans ADD COLUMN org_unit_id UUID NULL;` + unique `(tenant_id, year, org_unit_id)`.
  - Cập nhật `financial/models.py` (`FinancialPlan.org_unit_id`).
  - *Verify:* `alembic upgrade head` chạy sạch trên DB test.
- [ ] **T10-014** BE: service đọc-ghi forecast & financial lọc/lưu theo `org_unit_id` (Tổng công ty → bản `org_unit_id IS NULL`).
- [ ] **T10-015** FE: nhập/đối chiếu kế hoạch theo chi nhánh đang chọn (forecast & financial plan).
  - *Verify:* nhập kế hoạch ở 1 chi nhánh không ảnh hưởng chi nhánh khác/cấp tổng.

---

## Verification tổng thể
- BE: `DATABASE_URL=postgresql+psycopg://qtct_app:...@localhost:5432/qtct_test pytest`; `python -m ruff check app/`.
- FE: `npm test`; `npm run build`.
- E2E thủ công: đăng nhập → chọn chi nhánh ở sidebar → các trang refetch & số liệu đổi.
- ⚠ Cần tenant đa chi nhánh hoặc seed `BranchID` khác nhau để nghiệm thu lọc thực sự (dùng MCP `mssql` kiểm phân bố `BranchID`).

## Câu hỏi mở (giải quyết khi tới Phase 3)
1. Tổng công ty + kế hoạch: hiển thị bản `org_unit_id IS NULL` (đề xuất) hay tổng các chi nhánh?
2. Đơn vị phụ thuộc: mặc định gộp con phụ thuộc; có cần tùy chọn tắt (như `include_dependent_branch`) không?
