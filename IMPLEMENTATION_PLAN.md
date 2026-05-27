# Kế hoạch triển khai: SaaS báo cáo và phân tích dữ liệu kế toán

Phiên bản: v1.0 draft  
Ngày lập: 2026-05-13  
Trạng thái: Chờ review/phê duyệt

## 1. Kiến trúc tổng thể

```text
Browser
  |
React + Vite + TypeScript
  |
FastAPI Backend
  |
PostgreSQL SaaS Metadata DB
  |
Secret Manager/KMS hoặc lớp mã hóa secret
  |
SQL Server khách hàng
```

Nguyên tắc:

- PostgreSQL lưu metadata SaaS.
- SQL Server khách hàng chỉ đọc.
- Backend là nơi duy nhất kết nối SQL Server khách hàng.
- Frontend không có connection string SQL Server.
- Report được render từ metadata và dataset chuẩn.

## 2. Công nghệ đề xuất

### 2.1 Backend

- Python 3.11+
- FastAPI
- SQLAlchemy 2.x
- Alembic
- Pydantic v2
- pyodbc
- python-jose hoặc PyJWT
- passlib/bcrypt hoặc argon2
- httpx cho integration nếu cần
- structlog/loguru cho structured logs

### 2.2 Frontend

- React
- Vite
- TypeScript
- React Router
- TanStack Query
- Tailwind CSS
- shadcn/ui
- Lucide React
- Recharts hoặc Apache ECharts

Khuyến nghị chart:

- Recharts nếu ưu tiên nhanh, dễ làm dashboard.
- Apache ECharts nếu cần chart phức tạp, nhiều dữ liệu và tùy biến tooltip mạnh.

### 2.3 Database SaaS

- PostgreSQL 15+
- JSONB cho report definition
- UUID primary key
- Row-level tenant filtering ở application layer
- Có thể bổ sung PostgreSQL Row Level Security ở giai đoạn hardening

### 2.4 SQL Server khách hàng

- ODBC Driver 17 hoặc 18 for SQL Server
- Tài khoản chỉ đọc
- Connection encryption nếu môi trường hỗ trợ

## 3. Cấu trúc repository đề xuất

```text
backend/
  app/
    api/
      routes/
    core/
    db/
    models/
    schemas/
    services/
    repositories/
    report_engine/
    security/
  alembic/
  tests/

frontend/
  src/
    app/
    components/
    features/
      auth/
      tenants/
      reports/
      dashboard/
      datasources/
    lib/
    routes/

docs/
  PRD.md
  IMPLEMENTATION_PLAN.md
```

Nếu giữ tài liệu ở root, có thể di chuyển sau khi scaffold.

## 4. PostgreSQL schema đề xuất

### 4.1 tenants

```sql
CREATE TABLE tenants (
  id uuid PRIMARY KEY,
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
```

### 4.2 users

```sql
CREATE TABLE users (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  email text NOT NULL,
  full_name text,
  password_hash text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  is_tenant_admin boolean NOT NULL DEFAULT false,
  last_login_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, email)
);
```

### 4.3 roles

```sql
CREATE TABLE roles (
  id uuid PRIMARY KEY,
  tenant_id uuid REFERENCES tenants(id),
  code text NOT NULL,
  name text NOT NULL,
  scope text NOT NULL, -- global | tenant
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, code)
);
```

### 4.4 permissions

```sql
CREATE TABLE permissions (
  id uuid PRIMARY KEY,
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  module text NOT NULL
);
```

### 4.5 role_permissions

```sql
CREATE TABLE role_permissions (
  role_id uuid NOT NULL REFERENCES roles(id),
  permission_id uuid NOT NULL REFERENCES permissions(id),
  PRIMARY KEY (role_id, permission_id)
);
```

### 4.6 user_roles

```sql
CREATE TABLE user_roles (
  user_id uuid NOT NULL REFERENCES users(id),
  role_id uuid NOT NULL REFERENCES roles(id),
  PRIMARY KEY (user_id, role_id)
);
```

### 4.7 tenant_datasources

```sql
CREATE TABLE tenant_datasources (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  name text NOT NULL,
  db_type text NOT NULL DEFAULT 'sqlserver',
  host text NOT NULL,
  port integer,
  instance_name text,
  database_name text NOT NULL,
  username text NOT NULL,
  secret_ref text,
  encrypted_password bytea,
  encryption_key_version text,
  encrypt_connection boolean NOT NULL DEFAULT true,
  trust_server_certificate boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  last_tested_at timestamptz,
  last_test_status text,
  last_test_message text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
```

Ghi chú:

- Ưu tiên dùng `secret_ref`.
- `encrypted_password` chỉ dùng nếu MVP chưa có Secret Manager.
- Không bao giờ trả `secret_ref` hoặc password về frontend nếu không cần.

### 4.8 datasets

```sql
CREATE TABLE datasets (
  id uuid PRIMARY KEY,
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  module text NOT NULL,
  description text,
  handler text NOT NULL,
  schema_json jsonb NOT NULL DEFAULT '{}',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
```

`handler` là key backend dùng để chọn hàm query, ví dụ:

- `cashflow.transactions`
- `cashflow.summary`
- `funds.balances`

### 4.9 report_templates

```sql
CREATE TABLE report_templates (
  id uuid PRIMARY KEY,
  tenant_id uuid REFERENCES tenants(id),
  scope text NOT NULL, -- global | tenant
  code text NOT NULL,
  name text NOT NULL,
  module text NOT NULL,
  description text,
  definition jsonb NOT NULL,
  required_permission text,
  version integer NOT NULL DEFAULT 1,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, code)
);
```

### 4.10 report_permissions

```sql
CREATE TABLE report_permissions (
  report_template_id uuid NOT NULL REFERENCES report_templates(id),
  permission_id uuid NOT NULL REFERENCES permissions(id),
  PRIMARY KEY (report_template_id, permission_id)
);
```

### 4.11 audit_logs

```sql
CREATE TABLE audit_logs (
  id uuid PRIMARY KEY,
  tenant_id uuid REFERENCES tenants(id),
  user_id uuid REFERENCES users(id),
  action text NOT NULL,
  resource_type text,
  resource_id uuid,
  ip_address inet,
  user_agent text,
  metadata jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
```

Không lưu secret vào `metadata`.

## 5. Data access SQL Server

### 5.1 Connection string

Ví dụ:

```text
DRIVER={ODBC Driver 17 for SQL Server};
SERVER={host}\{instance};
DATABASE={database_name};
UID={username};
PWD={password};
Encrypt=yes;
TrustServerCertificate=no;
```

Nếu khách hàng chưa có certificate đúng:

```text
TrustServerCertificate=yes
```

Nhưng cần đánh dấu đây là chế độ kém an toàn hơn.

### 5.2 Quy tắc query

- Không cho user nhập SQL tự do.
- Backend chỉ chạy dataset handler đã định nghĩa.
- Query parameterized.
- Timeout mặc định, ví dụ 30 giây.
- Pagination cho bảng chi tiết.
- Giới hạn khoảng ngày mặc định.
- Chỉ SELECT.

### 5.3 Unified transactions dataset

Nguồn SQL:

- `View_CAReceiptPayment`
- `View_BADepositWithDraw`

Pseudo SQL:

```sql
SELECT
  RefID,
  'CA' AS source_module,
  CASE WHEN CAType = 0 THEN 'inflow' ELSE 'outflow' END AS transaction_type,
  RefDate,
  PostedDate,
  RefNoFinance,
  AccountObjectID,
  AccountObjectName,
  ReasonTypeID,
  JournalMemo,
  NULL AS BankAccountID,
  TotalAmount,
  CreatedBy
FROM View_CAReceiptPayment

UNION ALL

SELECT
  RefID,
  'BA' AS source_module,
  CASE WHEN BAType = 0 THEN 'inflow' ELSE 'outflow' END AS transaction_type,
  RefDate,
  PostedDate,
  RefNoFinance,
  AccountObjectID,
  AccountObjectName,
  ReasonTypeID,
  JournalMemo,
  BankAccountID,
  TotalAmount,
  CreatedBy
FROM View_BADepositWithDraw
```

Join bổ sung:

- `CABAReasonType` để lấy `ReasonTypeName`.
- `BankAccount` để lấy tên quỹ/tài khoản.
- `AccountObject` để lấy code/type nếu cần.

## 6. Backend module

### 6.1 Auth module

Chức năng:

- Login.
- Refresh token nếu cần.
- Logout.
- Get current user.
- Password hashing.

API:

```http
POST /api/auth/login
POST /api/auth/logout
GET /api/auth/me
```

### 6.2 Tenant module

Chức năng:

- Quản lý tenant cho admin nội bộ.
- Lấy tenant hiện tại.

API:

```http
GET /api/tenants/current
GET /api/admin/tenants
POST /api/admin/tenants
PATCH /api/admin/tenants/{id}
```

### 6.3 Datasource module

Chức năng:

- Tạo/cập nhật datasource.
- Test connection.
- Không trả password về frontend.

API:

```http
GET /api/datasources
POST /api/datasources
PATCH /api/datasources/{id}
POST /api/datasources/{id}/test
```

### 6.4 Report module

Chức năng:

- List report được quyền xem.
- Get report definition.
- Run report/dataset.

API:

```http
GET /api/reports
GET /api/reports/{code}
POST /api/reports/{code}/run
```

### 6.5 Cashflow analytics module

API có thể public qua report engine hoặc endpoint riêng:

```http
GET /api/cashflow/transactions
GET /api/cashflow/summary
GET /api/cashflow/by-day
GET /api/cashflow/by-month
GET /api/cashflow/inflow-structure
GET /api/cashflow/outflow-structure
GET /api/cashflow/top-customers
GET /api/cashflow/top-suppliers
GET /api/cashflow/category-pivot
```

### 6.6 Fund module

```http
GET /api/funds/balances
GET /api/funds/balance-structure
GET /api/funds/history
```

### 6.7 Debt module

Module này bám theo khảo sát HCW ngày 2026-05-13 ở `hcw-page-survey/debt-2026-05-13-*.png`.

API đề xuất:

```http
GET /api/debt/items
GET /api/debt/summary
GET /api/debt/dashboard
GET /api/debt/by-customer
GET /api/debt/by-supplier
GET /api/debt/schedule
GET /api/debt/aging
```

Dataset cần hỗ trợ:

- `debt.items`: bảng công nợ chi tiết.
- `debt.summary`: tổng phải thu, tổng phải trả, công nợ ròng.
- `debt.dashboard`: đầu kỳ, phát sinh, đã thu/đã trả, cuối kỳ.
- `debt.by_customer`: dư nợ phải thu theo khách hàng.
- `debt.by_supplier`: dư nợ phải trả theo nhà cung cấp.
- `debt.schedule`: lịch công nợ theo hạn thanh toán.

Nguồn SQL Server cần xác minh:

- `DebtAgreement`, `DebtList`, `DebtListDetail`, `DebtListDetailVoucher`, `DebtPeriod`.
- `Func_GetBalanceByAccountObject` và các function công nợ liên quan.
- `GeneralLedger` theo tài khoản công nợ như `131`, `331`, join `AccountObject`.
- SA/PU/einvoice/contract nếu bảng Debt trực tiếp không đủ dữ liệu.

### 6.8 Forecast module

Module này bám theo khảo sát HCW ngày 2026-05-13 ở `hcw-page-survey/forecast-2026-05-13-*.png`.

API đề xuất:

```http
GET /api/forecast/plans/{year}
GET /api/forecast/summary
GET /api/forecast/by-month
GET /api/forecast/structure
GET /api/forecast/completion
GET /api/forecast/cashflow-comparison
```

API ghi dữ liệu chỉ bật nếu MVP cho tenant admin hoặc admin nội bộ nhập kế hoạch:

```http
POST /api/forecast/plans
PATCH /api/forecast/plans/{id}
POST /api/forecast/plans/{id}/balance
```

Nguồn dữ liệu:

- Kế hoạch/dự báo lưu trong PostgreSQL SaaS theo tenant.
- Thực tế lấy từ dataset `cashflow.*` đọc từ SQL Server khách hàng.
- Mapping hạng mục kế hoạch với danh mục thực tế lưu trong PostgreSQL.

Bảng PostgreSQL cần cân nhắc:

- `forecast_plans`
- `forecast_plan_lines`
- `forecast_category_mappings`

### 6.9 Financial analysis module

Module này bám theo khảo sát HCW ngày 2026-05-13 ở `hcw-page-survey/financial-2026-05-13-*.png`.

API đề xuất:

```http
GET /api/financial/pl-plan
GET /api/financial/pl-actual
GET /api/financial/pl-summary
GET /api/financial/by-month
GET /api/financial/margins
GET /api/financial/break-even
POST /api/financial/scenario/run
```

API ghi dữ liệu chỉ bật nếu MVP cho lưu kế hoạch/scenario:

```http
POST /api/financial/pl-plans
PATCH /api/financial/pl-plans/{id}
POST /api/financial/scenarios
```

Nguồn dữ liệu:

- Kế hoạch P&L, giả định và scenario lưu trong PostgreSQL SaaS.
- Số thực tế P&L tính từ SQL Server khách hàng theo mapping tài khoản.
- Tỷ lệ thuế có thể là metadata ở MVP, sau đó map từ bút toán thuế khi nghiệp vụ chốt.

Bảng PostgreSQL cần cân nhắc:

- `financial_plans`
- `financial_plan_lines`
- `financial_account_mappings`
- `financial_scenarios`

## 7. Frontend module

### 7.1 Layout

- Auth layout.
- App layout có sidebar.
- Tenant/user menu.
- Report navigation theo quyền.

### 7.2 Pages

- Login page.
- Dashboard list.
- Cashflow dashboard.
- Datasource settings.
- User/role management.
- Internal admin report management, nếu đưa vào MVP.

### 7.3 Components

- `Sidebar`
- `TopTabs`
- `FilterBar`
- `KpiCard`
- `ChartCard`
- `DataTable`
- `EmptyState`
- `ReportLoadingState`
- `ReportErrorState`
- `DataLoadingToast`
- `ReportRenderer`
- `PermissionGate`
- `DebtCalendar`
- `DebtAgingTable`
- `ForecastPlanTable`
- `ForecastCompletionChart`
- `ForecastCashflowComparisonChart`
- `FinancialPlanTable`
- `FinancialKpiGrid`
- `BreakEvenPanel`
- `ScenarioSimulator`

### 7.4 Report renderer

Nhận `definition_json` từ backend và render:

- KPI
- Bar chart
- Line chart
- Pie/doughnut chart
- Table
- Pivot table

MVP có thể hard-code dashboard dòng tiền trước, nhưng nên thiết kế component để sau đó render metadata.

Report renderer cần xử lý đủ 4 trạng thái:

```text
loading
success_with_data
success_empty
error
```

Theo page HCW khảo sát lại, loading state không thay toàn bộ app bằng spinner. Sidebar vẫn giữ nguyên, content area hiển thị `Data Loading` và có toast `Đang tải dữ liệu...`.

## 8. Report definition mẫu

```json
{
  "layout": {
    "type": "tabs",
    "tabs": [
      {
        "key": "transactions",
        "title": "Bảng Giao Dịch"
      },
      {
        "key": "analytics",
        "title": "Dashboard Phân Tích"
      },
    {
      "key": "funds",
      "title": "Số Dư Quỹ Hiện Tại"
    }
  ]
  },
  "filters": [
    "q",
    "transaction_type",
    "category_id",
    "fund_id",
    "year",
    "month",
    "date_from",
    "date_to",
    "created_by"
  ],
  "visuals": [
    {
      "key": "summary",
      "type": "kpi_group",
      "dataset": "cashflow.summary"
    },
    {
      "key": "by_day",
      "type": "bar_chart",
      "dataset": "cashflow.by_day"
    },
    {
      "key": "transactions",
      "type": "table",
      "dataset": "cashflow.transactions"
    }
  ]
}
```

Report definition mẫu cho module công nợ:

```json
{
  "layout": {
    "type": "tabs",
    "tabs": [
      {
        "key": "debt_table",
        "title": "Bảng"
      },
      {
        "key": "debt_dashboard",
        "title": "Dashboard"
      },
      {
        "key": "debt_schedule",
        "title": "Lịch Công Nợ"
      }
    ]
  },
  "filters": [
    "q",
    "debt_type",
    "debt_status",
    "customer_id",
    "supplier_id",
    "created_by",
    "year",
    "month",
    "date_from",
    "date_to"
  ],
  "visuals": [
    {
      "key": "summary",
      "type": "kpi_group",
      "dataset": "debt.summary"
    },
    {
      "key": "by_customer",
      "type": "table",
      "dataset": "debt.by_customer"
    },
    {
      "key": "schedule",
      "type": "calendar",
      "dataset": "debt.schedule"
    }
  ]
}
```

Report definition mẫu cho module dự báo dòng tiền:

```json
{
  "layout": {
    "type": "tabs",
    "tabs": [
      {
        "key": "forecast_plan",
        "title": "Kế Hoạch"
      },
      {
        "key": "forecast_dashboard",
        "title": "Dashboard"
      }
    ]
  },
  "filters": [
    "year",
    "month"
  ],
  "visuals": [
    {
      "key": "plan_table",
      "type": "forecast_plan_table",
      "dataset": "forecast.plan"
    },
    {
      "key": "summary",
      "type": "kpi_group",
      "dataset": "forecast.summary"
    },
    {
      "key": "cashflow_comparison",
      "type": "combo_chart",
      "dataset": "forecast.cashflow_comparison"
    }
  ]
}
```

Report definition mẫu cho module phân tích tài chính:

```json
{
  "layout": {
    "type": "tabs",
    "tabs": [
      {
        "key": "pl_plan",
        "title": "Dự báo P&L"
      },
      {
        "key": "pl_dashboard",
        "title": "Dashboard P&L"
      },
      {
        "key": "break_even",
        "title": "Điểm Hòa Vốn"
      },
      {
        "key": "scenario",
        "title": "Giả định Tài chính"
      }
    ]
  },
  "filters": [
    "year",
    "tax_rate",
    "months"
  ],
  "visuals": [
    {
      "key": "pl_summary",
      "type": "kpi_group",
      "dataset": "financial.pl_summary"
    },
    {
      "key": "pl_plan",
      "type": "financial_plan_table",
      "dataset": "financial.pl_plan"
    },
    {
      "key": "break_even",
      "type": "break_even_panel",
      "dataset": "financial.break_even"
    },
    {
      "key": "scenario",
      "type": "scenario_simulator",
      "dataset": "financial.scenario"
    }
  ]
}
```

## 9. Security plan

### 9.1 Secret handling

Ưu tiên:

```text
PostgreSQL stores secret_ref
Secret Manager stores SQL password
Backend retrieves secret only when needed
```

MVP fallback:

```text
PostgreSQL stores encrypted_password
Encryption key stored outside PostgreSQL
AES-256-GCM or equivalent authenticated encryption
```

### 9.2 Logging

Mask:

- password
- connection string
- tokens
- secret_ref nếu không cần thiết

### 9.3 Network

- Static outbound IP cho SaaS.
- Khách hàng whitelist IP.
- TLS/Encrypt connection tới SQL Server.

### 9.4 App security

- JWT expiration ngắn.
- Refresh token nếu cần.
- Password hash mạnh.
- Rate limit login.
- CSRF nếu dùng cookie auth.
- CORS giới hạn domain frontend.

## 10. Milestone triển khai

### Milestone 0: Chốt đặc tả

Thời lượng: 0.5-1 ngày.

Đầu ra:

- PRD được duyệt.
- Công thức số dư quỹ được chốt.
- Secret strategy được chốt.
- Scope MVP được chốt.

### Milestone 1: Scaffold nền tảng

Thời lượng: 1-2 ngày.

Backend:

- FastAPI project.
- PostgreSQL connection.
- Alembic.
- Base models.
- Health check.

Frontend:

- React/Vite/TypeScript.
- Tailwind/shadcn.
- Router.
- App layout cơ bản.

### Milestone 2: Auth và tenant

Thời lượng: 2-3 ngày.

- User login.
- Tenant isolation.
- Roles/permissions.
- Seed permissions.
- Basic admin tạo tenant/user.

### Milestone 3: Datasource

Thời lượng: 1-2 ngày.

- CRUD datasource metadata.
- Secure password handling.
- Test SQL Server connection.
- Audit log datasource actions.

### Milestone 4: Dataset và backend analytics

Thời lượng: 2-4 ngày.

- Unified transactions query.
- Filters/options.
- Summary KPI.
- By-day.
- By-month.
- Inflow/outflow structure.
- Top customers/suppliers.
- Fund balances.
- Pagination.

### Milestone 5: Frontend dashboard dòng tiền

Thời lượng: 3-5 ngày.

- Sidebar giống HCW.
- Tabs.
- Filter bar.
- KPI cards.
- Charts.
- Transactions table.
- Fund balance page.
- Debt dashboard page: `Bảng`, `Dashboard`, `Lịch Công Nợ` theo ảnh khảo sát HCW.
- Forecast dashboard page: `Kế Hoạch`, `Dashboard` theo ảnh khảo sát HCW.
- Financial analysis page: `Dự báo P&L`, `Dashboard P&L`, `Điểm Hòa Vốn`, `Giả định Tài chính` theo ảnh khảo sát HCW.
- Loading/empty/error states.
- Loading state giống mẫu HCW: sidebar giữ nguyên, content hiển thị `Data Loading`, có toast tiến trình.
- Empty state bảng giao dịch giống mẫu: KPI = 0, header bảng vẫn hiển thị, nội dung giữa bảng báo không có giao dịch.
- Empty state bảng công nợ giống mẫu: KPI vẫn hiển thị, bảng báo `Chưa có công nợ nào`.
- Forecast plan table cần hỗ trợ 12 cột tháng, cột tổng năm, row group thu/chi, so sánh kế hoạch với thực tế.
- Financial plan table cần hỗ trợ 12 cột tháng, tax rate, P&L row groups, KPI so sánh kế hoạch/thực tế, break-even và scenario simulator.

### Milestone 6: Report template và phân quyền report

Thời lượng: 2-3 ngày.

- Report registry.
- Global reports.
- Tenant reports.
- Permission gate.
- List reports theo tenant/user.

### Milestone 7: QA và đối chiếu

Thời lượng: 2-3 ngày.

- Đối chiếu số liệu với SQL query.
- Kiểm tra phân quyền tenant.
- Kiểm tra không lộ password.
- Kiểm tra query timeout.
- Kiểm tra UI trên desktop.

Tổng ước lượng MVP: 13-23 ngày làm việc tùy mức polish UI và bảo mật secret ngay từ đầu.

## 11. Test plan

### 11.1 Backend tests

- Auth login success/failure.
- Tenant isolation.
- Permission check.
- Datasource encryption.
- SQL Server connection builder không log password.
- Dataset query parameterization.
- Aggregation correctness.

### 11.2 Frontend tests

- Login flow.
- Report visibility by role.
- Filter changes reload data.
- Empty states.
- Error states khi SQL Server không kết nối được.
- Loading state khi API trả chậm.
- Tab switching không làm mất filter state ngoài ý muốn.

### 11.3 Security tests

- User tenant A không truy cập được report tenant B.
- API không trả password.
- Audit log không chứa secret.
- User không có permission bị 403.
- Không có endpoint nhận raw SQL từ frontend.

## 12. Rủi ro và xử lý

### Rủi ro: SQL Server khách hàng không mở mạng

Xử lý:

- MVP yêu cầu khách hàng whitelist IP SaaS.
- Sau này cân nhắc on-prem agent.

### Rủi ro: Password datasource bị lộ

Xử lý:

- Secret Manager/KMS.
- Không trả password về frontend.
- Mask log.
- Phân quyền admin chặt.

### Rủi ro: Số dư quỹ lệch nghiệp vụ

Xử lý:

- Chốt công thức.
- Tạo màn đối chiếu GL vs chứng từ.
- Có cờ chọn sổ tài chính/quản trị nếu cần.

### Rủi ro: Report riêng nhiều biến thể

Xử lý:

- Report template JSONB.
- Versioning report.
- Copy global report thành tenant report.
- Chuẩn hóa dataset để không viết query tùy tiện.

### Rủi ro: Query nặng

Xử lý:

- Index phía SQL Server nếu được phép đề xuất.
- Query theo khoảng ngày.
- Pagination.
- Timeout.
- Sau MVP có thể cache aggregate ngắn hạn nếu cần.

## 13. Checklist trước khi code

- [ ] Duyệt PRD.
- [ ] Duyệt implementation plan.
- [ ] Chọn Secret Manager/KMS hoặc MVP encryption fallback.
- [ ] Chốt công thức số dư quỹ.
- [ ] Chốt bộ report MVP.
- [ ] Chốt nguồn dữ liệu công nợ: bảng/function Debt hay `GeneralLedger` 131/331.
- [ ] Chốt ngày dùng cho Lịch Công Nợ: payment date, due date hóa đơn/hợp đồng, hay mapping riêng.
- [ ] Chốt phạm vi Dự báo dòng tiền: chỉ xem kế hoạch nội bộ cấu hình hay cho tenant admin nhập/lưu kế hoạch.
- [ ] Chốt nơi lưu kế hoạch dự báo: PostgreSQL metadata, import Excel, hay tích hợp nguồn ngoài.
- [ ] Chốt mapping tài khoản P&L: doanh thu, COGS, OPEX, thu nhập tài chính, chi phí tài chính, thuế.
- [ ] Chốt phạm vi scenario tài chính: mô phỏng tạm thời hay lưu scenario theo tenant.
- [ ] Chốt framework chart: Recharts hay ECharts.
- [ ] Chốt auth token dùng cookie hay bearer token.
- [ ] Chốt ai được tạo user công ty trong MVP.
