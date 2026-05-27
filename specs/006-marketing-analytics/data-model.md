# Data Model — Feature 006: Marketing Analytics

## ERD (Text)

```
tenants (existing)
  └─< app_portfolio (tenant_id FK)
        └─< app_monthly_performance (app_id FK)
        └─< scenario_lines (app_id FK)
              └── marketing_scenarios (scenario_id FK, tenant_id FK)
        └─< marketing_campaigns (app_id FK, tenant_id FK)
```

## Tables

### `app_portfolio`

Danh sách master các apps trong portfolio.

```sql
CREATE TABLE app_portfolio (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    code            VARCHAR(20) NOT NULL,
    name            TEXT NOT NULL,
    category        TEXT NOT NULL CHECK (category IN ('iap_pure','hybrid','old','new','discontinued')),
    monetization_model TEXT NOT NULL CHECK (monetization_model IN ('iap','ads','hybrid')),
    status          TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','discontinued','paused')),
    launch_date     DATE,
    notes           TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (tenant_id, code)
);
```

**RLS:** `tenant_id = current_setting('app.tenant_id')::uuid`

---

### `app_monthly_performance`

Doanh thu và chi phí thực tế + kế hoạch hàng tháng của từng app.

```sql
CREATE TABLE app_monthly_performance (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    app_id               UUID NOT NULL REFERENCES app_portfolio(id) ON DELETE CASCADE,
    year                 SMALLINT NOT NULL CHECK (year BETWEEN 2000 AND 2100),
    month                SMALLINT NOT NULL CHECK (month BETWEEN 1 AND 12),
    revenue_actual       NUMERIC(18,2) NOT NULL DEFAULT 0,
    revenue_plan         NUMERIC(18,2) NOT NULL DEFAULT 0,
    spend_actual         NUMERIC(18,2) NOT NULL DEFAULT 0,
    spend_plan           NUMERIC(18,2) NOT NULL DEFAULT 0,
    kpi_target_days      SMALLINT,
    kpi_actual_days      SMALLINT,
    kpi_achievement_pct  NUMERIC(6,2),
    period_mid_actual    NUMERIC(18,2),   -- dữ liệu giữa tháng (01-15/16)
    notes                TEXT,
    created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (app_id, year, month)
);
```

**RLS (via app_portfolio):**
```sql
CREATE POLICY amp_tenant ON app_monthly_performance
  USING (app_id IN (
    SELECT id FROM app_portfolio
    WHERE tenant_id = current_setting('app.tenant_id')::uuid
  ));
```

**Computed (backend-side):**
- `kpi_pct = revenue_actual / revenue_plan * 100` (nếu plan > 0)
- `romi = revenue_actual / spend_actual` (nếu spend > 0)
- `kpi_status = 'on_track' | 'warning' | 'behind'` (≥95 / 80–95 / <80)

---

### `marketing_scenarios`

Kịch bản dự báo (Safe / Light Growth / Aggressive).

```sql
CREATE TABLE marketing_scenarios (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id    UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    name         TEXT NOT NULL,
    type         TEXT NOT NULL CHECK (type IN ('safe','light_growth','aggressive','custom')),
    version      SMALLINT NOT NULL DEFAULT 1,
    period_start DATE NOT NULL,
    period_end   DATE NOT NULL,
    is_active    BOOLEAN NOT NULL DEFAULT false,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

**RLS:** `tenant_id = current_setting('app.tenant_id')::uuid`

---

### `scenario_lines`

Dự báo từng app trong từng kịch bản.

```sql
CREATE TABLE scenario_lines (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scenario_id         UUID NOT NULL REFERENCES marketing_scenarios(id) ON DELETE CASCADE,
    app_id              UUID NOT NULL REFERENCES app_portfolio(id) ON DELETE CASCADE,
    year                SMALLINT NOT NULL,
    month               SMALLINT NOT NULL,
    revenue_projected   NUMERIC(18,2) NOT NULL DEFAULT 0,
    spend_projected     NUMERIC(18,2) NOT NULL DEFAULT 0,
    growth_factor       NUMERIC(6,4) NOT NULL DEFAULT 1.0,  -- 0.9=safe, 1.1=light, 1.25=aggressive
    UNIQUE (scenario_id, app_id, year, month)
);
```

**RLS (via marketing_scenarios):**
```sql
CREATE POLICY sl_tenant ON scenario_lines
  USING (scenario_id IN (
    SELECT id FROM marketing_scenarios
    WHERE tenant_id = current_setting('app.tenant_id')::uuid
  ));
```

---

### `marketing_campaigns`

Chiến dịch marketing theo từng app.

```sql
CREATE TABLE marketing_campaigns (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    app_id          UUID NOT NULL REFERENCES app_portfolio(id) ON DELETE CASCADE,
    name            TEXT NOT NULL,
    start_date      DATE NOT NULL,
    end_date        DATE,
    budget_plan     NUMERIC(18,2) NOT NULL DEFAULT 0,
    spend_actual    NUMERIC(18,2) NOT NULL DEFAULT 0,
    revenue_target  NUMERIC(18,2) NOT NULL DEFAULT 0,
    objective       TEXT CHECK (objective IN ('launch','growth','retention','recovery','test')),
    status          TEXT NOT NULL DEFAULT 'planned'
                    CHECK (status IN ('planned','active','completed','paused','cancelled')),
    notes           TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

**RLS:** `tenant_id = current_setting('app.tenant_id')::uuid`

---

## Indexes

```sql
-- Performance lookups
CREATE INDEX idx_amp_app_year_month ON app_monthly_performance(app_id, year, month);
CREATE INDEX idx_amp_year_month ON app_monthly_performance(year, month);
CREATE INDEX idx_app_portfolio_tenant ON app_portfolio(tenant_id);
CREATE INDEX idx_campaigns_app ON marketing_campaigns(app_id, status);
CREATE INDEX idx_campaigns_dates ON marketing_campaigns(start_date, end_date);
CREATE INDEX idx_scenarios_tenant_active ON marketing_scenarios(tenant_id, is_active);
```

---

## Seed Data Mapping (từ Marketting.xlsx T5 sheet)

### Column mapping cho import CLI

**app_portfolio:**
```
Excel Column B  → code (e.g. "CPK", "AUTH")
Excel Column C  → category mapping:
  "1. IAP Thuần" → 'iap_pure'
  "2. Hybrid"    → 'hybrid'
  "3. Old"       → 'old'
  "4. New"       → 'new'
  "5. Bỏ"       → 'discontinued'
```

**app_monthly_performance:**
```
Excel Columns E–AZ (Jan 2023 – Dec 2026):
  → year = 2023–2026
  → month = 1–12
  → revenue_actual = cell value (nếu trong quá khứ/hiện tại)
  → revenue_plan = từ row KH tương ứng (sheet scenario "An toàn" hoặc KPI sheet)
```

**marketing_scenarios:**
```
Sheet "Ver 1 - An toàn"  → type='safe', version=1
Sheet "Ver 2 - Grow nhẹ" → type='light_growth', version=1
Sheet "Ver 3 - Grow Mạnh" → type='aggressive', version=1
Sheet "Q2_draf"          → type='custom', version=1
```
