# Data Model: Financial Analysis

Derived from HCW platform survey (2026-05-19). See research.md for full UX reference.

---

## 1. PostgreSQL Metadata Tables (persisted per tenant)

### 1.1 `financial_plans`

Một bản ghi = một kế hoạch tài chính năm của một tenant.

```sql
CREATE TABLE financial_plans (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    year            SMALLINT NOT NULL,              -- e.g. 2026
    tax_rate        NUMERIC(5,2) NOT NULL DEFAULT 20.00, -- % TNDN
    created_by      UUID NOT NULL REFERENCES users(id),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (tenant_id, year)
);
-- RLS: tenant_id = current_setting('app.tenant_id')
```

### 1.2 `financial_plan_sections`

Các nhóm/section trong P&L. Thứ tự cố định theo `sort_order`.

```sql
CREATE TABLE financial_plan_sections (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_id     UUID NOT NULL REFERENCES financial_plans(id) ON DELETE CASCADE,
    code        TEXT NOT NULL,          -- 'REVENUE', 'COGS', 'OPEX', 'FIN_INCOME', 'FIN_EXPENSE'
    label_vi    TEXT NOT NULL,          -- 'DOANH THU', 'GIÁ VỐN HÀNG BÁN (COGS)', ...
    sort_order  SMALLINT NOT NULL,
    UNIQUE (plan_id, code)
);
```

Seed cố định khi tạo plan mới:

| sort_order | code | label_vi |
|---|---|---|
| 1 | REVENUE | DOANH THU |
| 2 | COGS | GIÁ VỐN HÀNG BÁN (COGS) |
| 3 | OPEX | CHI PHÍ HOẠT ĐỘNG (OPEX) |
| 4 | FIN_INCOME | THU NHẬP TÀI CHÍNH |
| 5 | FIN_EXPENSE | CHI PHÍ TÀI CHÍNH |

### 1.3 `financial_plan_lines`

Mỗi dòng detail trong một section. User thêm/xóa/sửa.

```sql
CREATE TABLE financial_plan_lines (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    section_id      UUID NOT NULL REFERENCES financial_plan_sections(id) ON DELETE CASCADE,
    plan_id         UUID NOT NULL REFERENCES financial_plans(id) ON DELETE CASCADE,
    name            TEXT NOT NULL,              -- 'Doanh thu IAP', 'Chi phí marketing', ...
    cost_type       TEXT NOT NULL               -- 'variable' | 'fixed'
                    CHECK (cost_type IN ('variable', 'fixed')),
    input_method    TEXT NOT NULL               -- 'pct_revenue' | 'absolute'
                    CHECK (input_method IN ('pct_revenue', 'absolute')),
    sort_order      SMALLINT NOT NULL DEFAULT 0,
    -- Monthly plan values (12 months)
    -- For input_method='pct_revenue': values are % (e.g. 51.0 = 51%)
    -- For input_method='absolute': values are VND amount
    m01 NUMERIC(20,4),
    m02 NUMERIC(20,4),
    m03 NUMERIC(20,4),
    m04 NUMERIC(20,4),
    m05 NUMERIC(20,4),
    m06 NUMERIC(20,4),
    m07 NUMERIC(20,4),
    m08 NUMERIC(20,4),
    m09 NUMERIC(20,4),
    m10 NUMERIC(20,4),
    m11 NUMERIC(20,4),
    m12 NUMERIC(20,4)
);
-- Index for RLS via plan_id → tenant_id
CREATE INDEX ON financial_plan_lines(plan_id);
```

**Mapping badge → columns:**

| Badge UI | `cost_type` | `input_method` |
|----------|-------------|----------------|
| BD + %DT | variable | pct_revenue |
| BD + Số | variable | absolute |
| CD + Số | fixed | absolute |

### 1.4 `financial_account_mappings`

Map tài khoản SQL Server → section P&L để kéo số thực tế.

```sql
CREATE TABLE financial_account_mappings (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    section_code    TEXT NOT NULL,          -- 'REVENUE', 'COGS', 'OPEX', 'FIN_INCOME', 'FIN_EXPENSE'
    account_code    TEXT NOT NULL,          -- SQL Server account code, e.g. '511', '632'
    account_name    TEXT,
    sign            SMALLINT NOT NULL DEFAULT 1  -- 1 = cộng vào section, -1 = trừ
                    CHECK (sign IN (1, -1)),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (tenant_id, section_code, account_code)
);
-- RLS: tenant_id = current_setting('app.tenant_id')
```

### 1.5 `financial_scenarios` (optional — nếu persist)

Lưu kết quả scenario simulator nếu cần persist.

```sql
CREATE TABLE financial_scenarios (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_id         UUID NOT NULL REFERENCES financial_plans(id) ON DELETE CASCADE,
    name            TEXT NOT NULL DEFAULT 'Kịch bản',
    base_type       TEXT NOT NULL DEFAULT 'plan'   -- 'plan' | 'actual'
                    CHECK (base_type IN ('plan', 'actual')),
    -- Slider % adjustments (null = 0%)
    adj_revenue     NUMERIC(8,2),   -- %
    adj_cogs        NUMERIC(8,2),   -- %
    adj_opex        NUMERIC(8,2),   -- %
    adj_fin_income  NUMERIC(8,2),   -- %
    adj_fin_expense NUMERIC(8,2),   -- %
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

> **Decision pending**: Tab "Giả định Tài chính" MVP có thể là frontend-only (no persist). Table này chỉ cần nếu có approval.

---

## 2. Computed / Result Models (không persist — tính on-the-fly)

### 2.1 `PLMonthlyRow` — một dòng detail per tháng

```typescript
interface PLMonthlyRow {
  line_id:        string;
  section_code:   'REVENUE' | 'COGS' | 'OPEX' | 'FIN_INCOME' | 'FIN_EXPENSE';
  name:           string;
  cost_type:      'variable' | 'fixed';
  input_method:   'pct_revenue' | 'absolute';
  plan: {
    [month: number]: number;  // VND amount sau khi resolve %DT → VND
    pct_of_revenue?: number;  // nếu input_method = pct_revenue
  };
  actual: {
    [month: number]: number;  // từ SQL Server
  };
}
```

### 2.2 `PLSummaryByMonth` — tổng hợp P&L 12 tháng

```typescript
interface PLSummaryByMonth {
  year: number;
  tax_rate: number;
  months: Array<{
    month: number;  // 1–12
    plan: PLMonthlyValues;
    actual: PLMonthlyValues;
  }>;
}

interface PLMonthlyValues {
  revenue:          number;
  cogs:             number;
  gross_profit:     number;
  gross_margin_pct: number;
  opex:             number;
  ebit:             number;
  fin_income:       number;
  fin_expense:      number;
  ebt:              number;
  tax:              number;
  net_profit:       number;
  net_margin_pct:   number;
}
```

### 2.3 `DashboardPLSummary` — KPI cho Dashboard tab

```typescript
interface DashboardPLSummary {
  selected_months: number[];       // e.g. [1,2,...,12]
  cumulative_plan: PLMonthlyValues;
  cumulative_actual: PLMonthlyValues;
  achievement_pcts: {              // actual / plan × 100
    revenue:        number;
    cogs:           number;
    gross_profit:   number;
    opex:           number;
    ebt:            number;
    net_profit:     number;
  };
}
```

### 2.4 `BreakEvenResult`

```typescript
interface BreakEvenResult {
  year: number;
  bep_revenue:          number;   // FC / (1 - VC_ratio)
  fc_total:             number;   // sum of fixed cost lines (annual)
  vc_total_at_revenue:  number;   // sum of variable cost lines at plan revenue
  vc_ratio:             number;   // vc_total / revenue_total
  contribution_margin_ratio: number; // 1 - vc_ratio
  mos_pct:              number;   // (actual_revenue - bep_revenue) / actual_revenue
  status:               'above' | 'below';  // ĐÃ VƯỢT vs CHƯA ĐẠT
  actual_revenue_cumulative: number;
  surplus_deficit:      number;   // actual - bep (+ = surplus)

  fc_breakdown: Array<{
    name: string;
    amount: number;
    pct: number;
  }>;
  vc_breakdown_at_bep: Array<{
    name: string;
    amount: number;    // vc_line × bep_revenue / plan_revenue
    pct: number;
  }>;
  monthly_cumulative: Array<{
    month: number;
    cumulative_actual_revenue: number;
    bep_revenue: number;
    delta: number;
  }>;
  sensitivity: Array<{
    fc_pct_change: number;   // -30, -20, -10, 0, +10, +20, +30
    bep_new: number;
    bep_delta: number;
  }>;
}
```

### 2.5 `ScenarioResult` — kết quả simulator

```typescript
interface ScenarioInput {
  base_type:          'plan' | 'actual';
  adj_revenue_pct:    number;   // % adjustment, e.g. +10.0
  adj_cogs_pct:       number;
  adj_opex_pct:       number;
  adj_fin_income_pct: number;
  adj_fin_expense_pct: number;
}

interface ScenarioResult {
  base:     PLMonthlyValues;   // annual totals for base
  scenario: PLMonthlyValues;   // annual totals for scenario
  bep_base:     BreakEvenResult;
  bep_scenario: BreakEvenResult;
  changes: {
    gross_profit_delta:     number;
    gross_margin_delta_pct: number;
    net_profit_delta:       number;
    net_margin_delta_pct:   number;
    fc_delta:               number;
    vc_delta:               number;
    bep_delta:              number;
    bev_month_delta:        number;
  };
}
```

---

## 3. SQL Server Actual Data Query

Khi load "thực tế", backend thực hiện read-only query trên SQL Server:

```sql
-- Ví dụ lấy doanh thu tháng từ bảng ct_phieuthu / sô cái tài khoản 5xx
SELECT
    MONTH(ngay_ct) AS month,
    SUM(so_tien)   AS actual_amount
FROM [KETOAN2026].[dbo].[so_cai]   -- tên bảng cần xác nhận từ account mapping
WHERE
    tk_no IN (SELECT account_code
              FROM financial_account_mappings
              WHERE tenant_id = :tenant_id
                AND section_code = :section_code)
    AND YEAR(ngay_ct) = :year
GROUP BY MONTH(ngay_ct)
ORDER BY month;
```

> **Open**: tên bảng, tên cột chính xác trong SQL Server KETOAN2026 phụ thuộc vào account mapping rules (chưa quyết định — xem research.md §1.8).

---

## 4. RLS & Tenancy

- Tất cả tables (`financial_plans`, `financial_plan_lines`, `financial_account_mappings`, `financial_scenarios`) đều có `tenant_id` và phải có RLS policy trong migration.
- Không có global rows (không như `report_templates` với `scope='global'`).
- `financial_plan_sections` không có `tenant_id` trực tiếp — cô lập qua `plan_id → financial_plans.tenant_id`.

---

## 5. Migration Plan

| Migration | Nội dung |
|-----------|----------|
| 0006 | `financial_plans`, `financial_plan_sections`, `financial_plan_lines`, `financial_account_mappings` + RLS |
| 0007 | `financial_scenarios` (nếu persist được approve) |
