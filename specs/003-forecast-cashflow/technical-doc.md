# Tài Liệu Kỹ Thuật — Module Dự Báo Dòng Tiền

Nguồn khảo sát: `https://hcw.com.vn/p/BF_gCvYT184XhkJ3JQnuNoo`, module **Dự báo dòng tiền**  
Ngày khảo sát: 2026-05-13  
Stack hiện tại: FastAPI + React 18/Vite 5/TypeScript + PostgreSQL + pyodbc → SQL Server

---

## 1. Tổng quan kiến trúc

```
┌─────────────────────────────────────────────────────────────────┐
│                        Frontend (React)                          │
│  ForecastPage                                                    │
│  ├── ForecastFilterBar  (year, month dropdown)                   │
│  ├── ForecastPlanTab    (bảng kế hoạch 12 tháng, editable)       │
│  └── ForecastDashboardTab                                        │
│      ├── ForecastKpiGrid     (3 KPI cards)                       │
│      ├── ForecastBarChart    (thu/chi KH vs TT theo tháng)       │
│      ├── ForecastDonutChart  (tỷ trọng thu, tỷ trọng chi)       │
│      ├── ForecastCompletionChart (tỷ lệ hoàn thành thu)         │
│      ├── ForecastOverrunChart    (tỷ lệ chi/KH)                 │
│      └── ForecastComboChart      (tổng hợp 12 tháng)            │
└─────────────────────────────────────────────────────────────────┘
           │ REST API (/forecast/*)
┌─────────────────────────────────────────────────────────────────┐
│                       Backend (FastAPI)                          │
│  /forecast/plan          → đọc/ghi PostgreSQL (kế hoạch)        │
│  /forecast/dashboard     → tổng hợp KH + TT                    │
│  /forecast/comparison    → so sánh KH vs TT theo tháng          │
│  /forecast/completion    → tỷ lệ hoàn thành theo hạng mục       │
│  /forecast/overrun       → tỷ lệ chi vượt kế hoạch              │
│  /forecast/categories    → danh mục kế hoạch                    │
└─────────────────────────────────────────────────────────────────┘
           │                              │
  PostgreSQL (kế hoạch)         SQL Server kế toán (thực tế)
  forecast_plans                GeneralLedger / Cashflow tables
  forecast_plan_lines           (read-only qua pyodbc)
  forecast_categories
  forecast_category_mappings
```

---

## 2. Data Model

### 2.1 PostgreSQL — Dữ liệu kế hoạch

#### `forecast_plans`

```sql
CREATE TABLE forecast_plans (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    year            INTEGER NOT NULL,
    version         INTEGER NOT NULL DEFAULT 1,
    status          VARCHAR(20) NOT NULL DEFAULT 'draft',  -- draft | approved
    created_by      UUID REFERENCES users(id),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (tenant_id, year, version)
);
-- RLS: tenant_id = current_setting('app.tenant_id')
```

#### `forecast_categories`

```sql
CREATE TABLE forecast_categories (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID,  -- NULL = global template, UUID = tenant-specific
    flow_type       VARCHAR(10) NOT NULL,   -- 'inflow' | 'outflow'
    cost_type       VARCHAR(10),            -- 'fixed' | 'variable' | NULL
    group_name      VARCHAR(200) NOT NULL,  -- nhóm cấp 2 (vd: "Thu từ HĐKD")
    category_name   VARCHAR(200) NOT NULL,  -- hạng mục (vd: "Thu tiền IAP - 5113")
    sort_order      INTEGER NOT NULL DEFAULT 0,
    is_active       BOOLEAN NOT NULL DEFAULT true
);
```

**Dữ liệu seed — Inflow categories:**

| group_name | category_name | sort_order |
|-----------|--------------|------------|
| Thu từ hoạt động kinh doanh | Thu tiền IAP – 5113 | 10 |
| Thu từ hoạt động kinh doanh | Thu tiền IAA – 5118 | 20 |
| Thu từ hoạt động kinh doanh | Thu khác từ hoạt động kinh doanh | 30 |
| Thu từ hoạt động tài chính | Lãi do đánh giá CLTG | 40 |
| Luân chuyển tiền | Luân chuyển tiền nội bộ | 50 |
| Thu từ hoạt động đầu tư | Thu tiền lãi gửi tiết kiệm | 60 |
| Thu từ hoạt động đầu tư | Tiền thu gốc gửi tiết kiệm | 70 |
| Công nợ | Thu công nợ | 80 |

**Dữ liệu seed — Outflow categories:**

| group_name | category_name | cost_type | sort_order |
|-----------|--------------|-----------|------------|
| Chi phí cố định | Chi phí thuê văn phòng | fixed | 10 |
| Chi phí cố định | Phân bổ chi phí trả trước, CCDC | fixed | 20 |
| Chi phí cố định | Lãi vay | fixed | 30 |
| Chi phí cố định | Lương nhân viên, thưởng lễ tết, thưởng tháng 13 | fixed | 40 |
| Chi phí cố định | Điện nước, vệ sinh, điện thoại, mạng | fixed | 50 |
| Chi phí cố định | Bảo hiểm xã hội | fixed | 60 |
| Chi phí cố định | Công đoàn | fixed | 70 |
| Chi phí cố định | Phúc lợi (nghỉ hè, liên hoan, khám SK, BH sức khỏe) | fixed | 80 |
| Chi phí cố định | Outsource | fixed | 90 |
| Chi phí cố định | Chi phí hành chính, gửi xe, vệ sinh, chi phí thuê ngoài khác | fixed | 100 |
| Chi phí cố định | Giao tế, tiếp khách (Quà tết, YEP, Khai xuân) | fixed | 110 |
| Chi phí cố định | Tuyển dụng, đào tạo | fixed | 120 |
| Chi phí cố định | Chi khác từ hoạt động kinh doanh | fixed | 130 |
| Chi phí biến đổi | [danh sách hạng mục biến đổi] | variable | 200+ |

#### `forecast_plan_lines`

```sql
CREATE TABLE forecast_plan_lines (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_id         UUID NOT NULL REFERENCES forecast_plans(id) ON DELETE CASCADE,
    category_id     UUID NOT NULL REFERENCES forecast_categories(id),
    month           INTEGER NOT NULL CHECK (month BETWEEN 1 AND 12),
    amount          NUMERIC(18, 2) NOT NULL DEFAULT 0,
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (plan_id, category_id, month)
);
```

#### `forecast_category_mappings`

```sql
CREATE TABLE forecast_category_mappings (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id       UUID NOT NULL REFERENCES tenants(id),
    category_id     UUID NOT NULL REFERENCES forecast_categories(id),
    -- Cách 1: map với cashflow category
    cashflow_category_name  VARCHAR(200),
    -- Cách 2: map với account number pattern
    account_pattern         VARCHAR(50),   -- vd: '5113%', '131%'
    -- Cách 3: map với flow_type tổng quát
    flow_type_filter        VARCHAR(10),   -- 'inflow' | 'outflow'
    UNIQUE (tenant_id, category_id)
);
```

### 2.2 Pydantic Schemas (Backend)

```python
# apps/api/app/forecast/schemas.py

from pydantic import BaseModel
from decimal import Decimal
from typing import Optional

class ForecastPlanLine(BaseModel):
    category_id: str
    category_name: str
    group_name: str
    flow_type: str          # 'inflow' | 'outflow'
    cost_type: Optional[str]  # 'fixed' | 'variable' | None
    months: dict[int, Decimal]   # {1: amount, 2: amount, ..., 12: amount}
    annual_total: Decimal

class ForecastPlanGroup(BaseModel):
    group_name: str
    flow_type: str
    lines: list[ForecastPlanLine]
    group_total_by_month: dict[int, Decimal]
    group_annual_total: Decimal

class ForecastPlan(BaseModel):
    plan_id: str
    year: int
    version: int
    status: str
    inflow_groups: list[ForecastPlanGroup]
    outflow_groups: list[ForecastPlanGroup]
    total_inflow_by_month: dict[int, Decimal]
    total_outflow_by_month: dict[int, Decimal]
    net_by_month: dict[int, Decimal]
    total_inflow: Decimal
    total_outflow: Decimal
    net_total: Decimal

class ForecastDashboardKpi(BaseModel):
    planned_inflow: Decimal
    actual_inflow: Decimal
    inflow_completion_rate: Decimal   # %
    planned_outflow: Decimal
    actual_outflow: Decimal
    outflow_rate: Decimal             # %
    planned_net: Decimal
    actual_net: Decimal
    net_rate: Decimal                 # %

class ForecastByMonth(BaseModel):
    month: int
    planned_inflow: Decimal
    actual_inflow: Decimal
    planned_outflow: Decimal
    actual_outflow: Decimal
    planned_net: Decimal
    actual_net: Decimal

class ForecastCategoryCompletion(BaseModel):
    category_name: str
    planned_amount: Decimal
    actual_amount: Decimal
    completion_rate: Decimal    # %
    flow_type: str              # 'inflow' | 'outflow'

class ForecastSavePlanRequest(BaseModel):
    year: int
    lines: list[dict]   # [{category_id, month, amount}]
```

---

## 3. API Endpoints

### 3.1 GET `/forecast/categories`

Trả về danh sách hạng mục kế hoạch (inflow + outflow) đã sắp xếp theo nhóm.

```
Query params:
  tenant_id?: UUID

Response: list[ForecastCategoryResponse]
  id: str
  flow_type: 'inflow' | 'outflow'
  cost_type: 'fixed' | 'variable' | null
  group_name: str
  category_name: str
  sort_order: int
```

### 3.2 GET `/forecast/plan`

Trả về bảng kế hoạch 12 tháng cho năm + tenant.

```
Query params:
  year: int (required)
  version?: int (default: latest)
  tenant_id?: UUID

Response: ForecastPlan
```

**Logic backend:**
1. Tìm `forecast_plans` theo `(tenant_id, year, version)`
2. JOIN `forecast_plan_lines` + `forecast_categories`
3. Pivot theo tháng
4. Tính group totals, annual totals, net by month

### 3.3 PUT `/forecast/plan`

Lưu kế hoạch (upsert toàn bộ lines).

```
Body: ForecastSavePlanRequest
  year: int
  lines: [{category_id, month, amount}]

Response: {plan_id: str, message: str}
```

**Logic backend:**
1. Upsert `forecast_plans` → lấy `plan_id`
2. Upsert tất cả `forecast_plan_lines` theo `(plan_id, category_id, month)`
3. Audit log: `forecast_plan_saved`

### 3.4 DELETE `/forecast/plan`

Xóa toàn bộ kế hoạch của năm.

```
Query params:
  year: int
  tenant_id?: UUID

Response: {message: str}
```

### 3.5 GET `/forecast/dashboard`

Trả về KPI tổng hợp kế hoạch vs thực tế.

```
Query params:
  year: int (required)
  month?: int (1-12, nếu không truyền = tất cả tháng)
  tenant_id?: UUID

Response: ForecastDashboardKpi
```

**Logic backend:**
1. Đọc kế hoạch từ PostgreSQL
2. Đọc thực tế từ SQL Server (cashflow inflow/outflow) theo cùng kỳ
3. Tính completion rates, net values

### 3.6 GET `/forecast/comparison`

Trả về so sánh KH vs TT theo từng tháng (dữ liệu biểu đồ bar + line).

```
Query params:
  year: int
  tenant_id?: UUID

Response: list[ForecastByMonth]
```

**Mỗi phần tử:**
```json
{
  "month": 1,
  "planned_inflow": 700000000,
  "actual_inflow": 21000000000,
  "planned_outflow": 10906000000,
  "actual_outflow": 10500000000,
  "planned_net": -10206000000,
  "actual_net": 10500000000
}
```

### 3.7 GET `/forecast/completion`

Tỷ lệ hoàn thành theo từng hạng mục thu.

```
Query params:
  year: int
  month?: int
  flow_type?: 'inflow' | 'outflow'   (default: inflow cho biểu đồ thu)
  tenant_id?: UUID

Response: list[ForecastCategoryCompletion]
```

### 3.8 GET `/forecast/overrun`

Tỷ lệ chi vượt kế hoạch theo từng hạng mục chi.

```
Query params:
  year: int
  month?: int
  tenant_id?: UUID

Response: list[ForecastCategoryCompletion]  (flow_type='outflow')
```

---

## 4. Dataset functions — Backend

### 4.1 Lấy thực tế từ SQL Server

```python
# apps/api/app/forecast/datasets.py

def get_actual_by_category(
    conn: Any,
    year: int,
    month: int | None,
    category_mappings: list[CategoryMapping],
) -> dict[str, Decimal]:
    """
    Trả về {category_id: actual_amount} từ SQL Server.
    Mỗi CategoryMapping chứa cashflow_category_name hoặc account_pattern.
    """
    period_start, period_end = _resolve_period(year, month)
    result = {}
    for mapping in category_mappings:
        if mapping.cashflow_category_name:
            amount = _query_by_category_name(
                conn, period_start, period_end,
                mapping.cashflow_category_name, mapping.flow_type
            )
        elif mapping.account_pattern:
            amount = _query_by_account_pattern(
                conn, period_start, period_end,
                mapping.account_pattern, mapping.flow_type
            )
        else:
            # Fallback: tổng inflow hoặc outflow
            amount = _query_by_flow_type(
                conn, period_start, period_end, mapping.flow_type
            )
        result[mapping.category_id] = amount
    return result
```

**SQL mẫu — lấy thực tế theo category name (từ GeneralLedger):**

```sql
SELECT ISNULL(SUM(
    CASE WHEN ? = 'inflow' THEN DebitAmount ELSE CreditAmount END
), 0)
FROM AccountObjectLedger
WHERE Description LIKE ?        -- '%Thu tiền IAP - 5113%'
  AND RefDate >= ?
  AND RefDate < ?
```

Hoặc từ cashflow categories đã map:
```sql
SELECT ISNULL(SUM(Amount), 0)
FROM GeneralLedger
WHERE AccountNumber LIKE ?      -- '5113%'
  AND RefDate >= ?
  AND RefDate < ?
```

### 4.2 Hàm _resolve_period (tái sử dụng từ debt/cashflow)

```python
def _resolve_period(year: int, month: int | None = None) -> tuple[date, date]:
    if month is not None:
        ps = date(year, month, 1)
        pe = date(year + 1, 1, 1) if month == 12 else date(year, month + 1, 1)
    else:
        ps = date(year, 1, 1)
        pe = date(year + 1, 1, 1)
    return ps, pe
```

---

## 5. Frontend Structure

### 5.1 File layout

```
apps/web/src/pages/forecast/
├── ForecastPage.tsx          -- route wrapper, tab state, filter state
├── ForecastFilterBar.tsx     -- year + month dropdowns
├── ForecastPlanTab.tsx       -- bảng kế hoạch 12 tháng (editable)
├── ForecastDashboardTab.tsx  -- tổng hợp dashboard
├── ForecastKpiGrid.tsx       -- 3 KPI cards ngang
├── ForecastBarChart.tsx      -- biểu đồ bar grouped (thu/chi)
├── ForecastDonutChart.tsx    -- donut tỷ trọng (toggle KH/TT)
├── ForecastCompletionChart.tsx -- horizontal bar tỷ lệ hoàn thành
├── ForecastComboChart.tsx    -- combo bar+line tổng hợp 12 tháng
└── api.ts                    -- fetch functions
```

### 5.2 ForecastPage.tsx

```typescript
type Tab = 'ke-hoach' | 'dashboard';

type ForecastFilter = {
  year: number;
  month?: number;   // undefined = tất cả tháng
};

export function ForecastPage() {
  const tenantId = useTenant();
  const [activeTab, setActiveTab] = useState<Tab>('ke-hoach');
  const [filter, setFilter] = useState<ForecastFilter>({
    year: new Date().getFullYear(),
  });

  return (
    <div className="cashflow-page">
      <div className="cashflow-tabs">
        <button className={`cashflow-tab-btn${activeTab === 'ke-hoach' ? ' active' : ''}`}
          onClick={() => setActiveTab('ke-hoach')}>
          Kế Hoạch
        </button>
        <button className={`cashflow-tab-btn${activeTab === 'dashboard' ? ' active' : ''}`}
          onClick={() => setActiveTab('dashboard')}>
          Dashboard
        </button>
      </div>

      <div className="module-header">
        <h1>Dự Báo Dòng Tiền</h1>
        <p>Lập kế hoạch và theo dõi tỷ lệ hoàn thành</p>
      </div>

      <ForecastFilterBar
        filter={filter}
        onChange={(updates) => setFilter(prev => ({ ...prev, ...updates }))}
        showMonthFilter={activeTab === 'dashboard'}
      />

      {activeTab === 'ke-hoach' && (
        <ForecastPlanTab
          year={filter.year}
          tenantId={tenantId || undefined}
        />
      )}
      {activeTab === 'dashboard' && (
        <ForecastDashboardTab
          year={filter.year}
          month={filter.month}
          tenantId={tenantId || undefined}
        />
      )}
    </div>
  );
}
```

### 5.3 ForecastPlanTab.tsx — Bảng kế hoạch

```typescript
// State management
const [editedLines, setEditedLines] = useState<Record<string, number>>({}); // {`${categoryId}_${month}`: amount}
const [isSaving, setIsSaving] = useState(false);
const [isBalancing, setIsBalancing] = useState(false);

// Queries
const planQuery = useQuery({
  queryKey: ['forecast-plan', year, tenantId],
  queryFn: () => fetchForecastPlan(year, tenantId),
});

const categoriesQuery = useQuery({
  queryKey: ['forecast-categories', tenantId],
  queryFn: () => fetchForecastCategories(tenantId),
});

// Actions
async function handleSave() {
  setIsSaving(true);
  await saveForecastPlan(year, editedLines, tenantId);
  queryClient.invalidateQueries({ queryKey: ['forecast-plan'] });
  setIsSaving(false);
}

async function handleDelete() {
  if (!confirm('Xác nhận xóa toàn bộ kế hoạch năm ' + year + '?')) return;
  await deleteForecastPlan(year, tenantId);
  queryClient.invalidateQueries({ queryKey: ['forecast-plan'] });
}
```

**Cấu trúc bảng render:**

```typescript
// Frozen column + scrollable 12 columns + total column
<div className="forecast-table-wrapper">
  <table className="forecast-table">
    <thead>
      <tr>
        <th className="col-category">Danh mục</th>
        {[1..12].map(m => <th key={m}>Tháng {m}</th>)}
        <th>Tổng năm</th>
      </tr>
    </thead>
    <tbody>
      {/* Nhóm DÒNG THU — nền xanh */}
      <tr className="section-header inflow">
        <td colSpan={14}>↓ DỰ BÁO DÒNG THU <button>+</button></td>
      </tr>
      {inflowGroups.map(group => (
        <>
          <tr className="group-header inflow">
            <td>{group.group_name}</td>
            {[1..12].map(m => <td>{formatVND(group.group_total_by_month[m])}</td>)}
            <td>{formatVND(group.group_annual_total)}</td>
          </tr>
          {group.lines.map(line => (
            <tr key={line.category_id} className="detail-row">
              <td className="col-category">{line.category_name}</td>
              {[1..12].map(m => (
                <td key={m}>
                  <ForecastCell
                    planned={editedLines[`${line.category_id}_${m}`] ?? line.months[m]}
                    actual={line.actuals?.[m]}
                    onChange={(val) => setEditedLines(prev => ({
                      ...prev, [`${line.category_id}_${m}`]: val
                    }))}
                  />
                </td>
              ))}
              <td className="total-col">{formatVND(annualTotal(line))}</td>
            </tr>
          ))}
        </>
      ))}
      {/* Dòng TỔNG THU */}
      <tr className="summary-row inflow">
        <td>TỔNG DÒNG THU DỰ KIẾN</td>
        {[1..12].map(m => (
          <td key={m}>
            <div>{formatVND(totalInflowByMonth[m])}</div>
            <div className="actual-sub">TT: {formatShort(actualInflowByMonth[m])}</div>
          </td>
        ))}
        <td>
          {formatVND(totalInflow)}
          <BadgeCompletion rate={totalInflowCompletionRate} />
        </td>
      </tr>
      {/* Tương tự cho DÒNG CHI */}
      {/* Dòng DÒNG TIỀN THUẦN */}
    </tbody>
  </table>
</div>
```

### 5.4 ForecastCell — Ô nhập liệu

```typescript
type Props = {
  planned: number;
  actual?: number;
  onChange: (val: number) => void;
};

function ForecastCell({ planned, actual, onChange }: Props) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(planned);

  return (
    <div className="forecast-cell" onClick={() => setEditing(true)}>
      {editing ? (
        <input
          type="number"
          value={value}
          onChange={e => setValue(Number(e.target.value))}
          onBlur={() => { onChange(value); setEditing(false); }}
          autoFocus
        />
      ) : (
        <>
          <div className="planned-value">{formatVND(planned)}</div>
          {actual !== undefined && (
            <div className="actual-sub">TT: {formatShort(actual)}</div>
          )}
        </>
      )}
    </div>
  );
}
```

### 5.5 ForecastDashboardTab.tsx

```typescript
export function ForecastDashboardTab({ year, month, tenantId }: Props) {
  const kpiQuery = useQuery({
    queryKey: ['forecast-dashboard', year, month, tenantId],
    queryFn: () => fetchForecastDashboard(year, month, tenantId),
  });

  const comparisonQuery = useQuery({
    queryKey: ['forecast-comparison', year, tenantId],
    queryFn: () => fetchForecastComparison(year, tenantId),
  });

  const completionQuery = useQuery({
    queryKey: ['forecast-completion', year, month, tenantId],
    queryFn: () => fetchForecastCompletion(year, month, 'inflow', tenantId),
  });

  const overrunQuery = useQuery({
    queryKey: ['forecast-overrun', year, month, tenantId],
    queryFn: () => fetchForecastOverrun(year, month, tenantId),
  });

  return (
    <div className="tab-content">
      <ForecastKpiGrid data={kpiQuery.data} loading={kpiQuery.isLoading} />

      <div className="chart-pair">
        <ForecastBarChart
          title="Dự báo Thu (12 Tháng)"
          data={comparisonQuery.data}
          dataKey="inflow"
          plannedColor="#86efac"    /* xanh nhạt */
          actualColor="#16a34a"     /* xanh đậm */
        />
        <ForecastDonutChart
          title="Tỷ trọng Thu"
          completionData={completionQuery.data?.filter(d => d.flow_type === 'inflow')}
          centerLabel="TỔNG THU"
        />
      </div>

      <div className="chart-pair">
        <ForecastBarChart
          title="Dự báo Chi (12 Tháng)"
          data={comparisonQuery.data}
          dataKey="outflow"
          plannedColor="#fca5a5"    /* đỏ nhạt */
          actualColor="#dc2626"     /* đỏ đậm */
        />
        <ForecastDonutChart
          title="Tỷ trọng Chi"
          completionData={overrunQuery.data}
          centerLabel="TỔNG CHI"
        />
      </div>

      <div className="chart-pair">
        <ForecastCompletionChart
          title="Tỷ lệ hoàn thành dự báo thu"
          data={completionQuery.data}
          barColor="#10b981"
        />
        <ForecastOverrunChart
          title="Tỷ lệ chi theo kế hoạch chi"
          data={overrunQuery.data}
          barColor="#8b5cf6"
        />
      </div>

      <ForecastComboChart
        title="Tổng Hợp Dòng Tiền (12 Tháng)"
        data={comparisonQuery.data}
      />
    </div>
  );
}
```

### 5.6 ForecastComboChart — Biểu đồ tổng hợp

```typescript
type ViewMode = 'both' | 'actual-only' | 'plan-only';

export function ForecastComboChart({ data, title }: Props) {
  const [mode, setMode] = useState<ViewMode>('both');

  // Recharts ComposedChart với Bar + Line
  // Bar: Thu KH (xanh nhạt), Chi KH (đỏ nhạt), Thu TT (xanh đậm), Chi TT (đỏ đậm)
  // Line: Dòng tiền Thuần KH (dashed blue), Dòng tiền Thuần TT (solid blue nhạt)
  // Y-axis hỗ trợ âm (minima ~-20B)

  const chartData = (data ?? []).map(d => ({
    month: `T${d.month}`,
    'Thu KH': mode !== 'actual-only' ? d.planned_inflow : null,
    'Chi KH': mode !== 'actual-only' ? d.planned_outflow : null,
    'Thu TT': mode !== 'plan-only' ? d.actual_inflow : null,
    'Chi TT': mode !== 'plan-only' ? d.actual_outflow : null,
    'Thuần KH': mode !== 'actual-only' ? cumulativeNet(data, d.month, 'planned') : null,
    'Thuần TT': mode !== 'plan-only' ? cumulativeNet(data, d.month, 'actual') : null,
  }));

  return (
    <div className="chart-container">
      <div className="chart-header">
        <span>{title}</span>
        <div className="segmented-controls">
          <button className={mode === 'both' ? 'active' : ''} onClick={() => setMode('both')}>
            So sánh TT & KH
          </button>
          <button className={mode === 'actual-only' ? 'active' : ''} onClick={() => setMode('actual-only')}>
            Chỉ Thực tế
          </button>
          <button className={mode === 'plan-only' ? 'active' : ''} onClick={() => setMode('plan-only')}>
            Chỉ Kế hoạch
          </button>
        </div>
      </div>
      <ResponsiveContainer width="100%" height={350}>
        <ComposedChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
          <XAxis dataKey="month" />
          <YAxis tickFormatter={formatBillion} />
          <Tooltip formatter={(v) => formatVND(Number(v))} />
          <Legend />
          <Bar dataKey="Thu KH" fill="#86efac" />
          <Bar dataKey="Chi KH" fill="#fca5a5" />
          <Bar dataKey="Thu TT" fill="#16a34a" />
          <Bar dataKey="Chi TT" fill="#dc2626" />
          <Line dataKey="Thuần KH" stroke="#3b82f6" strokeDasharray="5 5" dot={{ r: 3 }} />
          <Line dataKey="Thuần TT" stroke="#93c5fd" dot={{ r: 3 }} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
```

### 5.7 api.ts — Frontend fetch functions

```typescript
// apps/web/src/pages/forecast/api.ts

export function fetchForecastPlan(year: number, tenantId?: string) {
  return apiFetch<ForecastPlan>(
    `/forecast/plan${toQuery({ year, tenant_id: tenantId })}`
  );
}

export function fetchForecastCategories(tenantId?: string) {
  return apiFetch<ForecastCategory[]>(
    `/forecast/categories${toQuery({ tenant_id: tenantId })}`
  );
}

export function saveForecastPlan(
  year: number,
  lines: Record<string, number>,
  tenantId?: string,
) {
  const payload = Object.entries(lines).map(([key, amount]) => {
    const [categoryId, month] = key.split('_');
    return { category_id: categoryId, month: Number(month), amount };
  });
  return apiFetch<{ plan_id: string }>(
    `/forecast/plan${toQuery({ tenant_id: tenantId })}`,
    { method: 'PUT', body: JSON.stringify({ year, lines: payload }) },
  );
}

export function deleteForecastPlan(year: number, tenantId?: string) {
  return apiFetch<{ message: string }>(
    `/forecast/plan${toQuery({ year, tenant_id: tenantId })}`,
    { method: 'DELETE' },
  );
}

export function fetchForecastDashboard(year: number, month?: number, tenantId?: string) {
  return apiFetch<ForecastDashboardKpi>(
    `/forecast/dashboard${toQuery({ year, month, tenant_id: tenantId })}`
  );
}

export function fetchForecastComparison(year: number, tenantId?: string) {
  return apiFetch<ForecastByMonth[]>(
    `/forecast/comparison${toQuery({ year, tenant_id: tenantId })}`
  );
}

export function fetchForecastCompletion(
  year: number, month?: number, flowType?: string, tenantId?: string
) {
  return apiFetch<ForecastCategoryCompletion[]>(
    `/forecast/completion${toQuery({ year, month, flow_type: flowType, tenant_id: tenantId })}`
  );
}

export function fetchForecastOverrun(year: number, month?: number, tenantId?: string) {
  return apiFetch<ForecastCategoryCompletion[]>(
    `/forecast/overrun${toQuery({ year, month, tenant_id: tenantId })}`
  );
}
```

---

## 6. TypeScript Types

```typescript
// apps/web/src/types/forecast.ts

export type ForecastCategory = {
  id: string;
  flow_type: 'inflow' | 'outflow';
  cost_type: 'fixed' | 'variable' | null;
  group_name: string;
  category_name: string;
  sort_order: number;
};

export type ForecastPlanLine = {
  category_id: string;
  category_name: string;
  group_name: string;
  flow_type: 'inflow' | 'outflow';
  cost_type: 'fixed' | 'variable' | null;
  months: Record<number, string>;   // Decimal as string
  annual_total: string;
  actuals?: Record<number, string>; // TT thực tế (optional)
};

export type ForecastPlanGroup = {
  group_name: string;
  flow_type: 'inflow' | 'outflow';
  lines: ForecastPlanLine[];
  group_total_by_month: Record<number, string>;
  group_annual_total: string;
};

export type ForecastPlan = {
  plan_id: string;
  year: number;
  version: number;
  status: string;
  inflow_groups: ForecastPlanGroup[];
  outflow_groups: ForecastPlanGroup[];
  total_inflow_by_month: Record<number, string>;
  total_outflow_by_month: Record<number, string>;
  net_by_month: Record<number, string>;
  total_inflow: string;
  total_outflow: string;
  net_total: string;
};

export type ForecastDashboardKpi = {
  planned_inflow: string;
  actual_inflow: string;
  inflow_completion_rate: string;
  planned_outflow: string;
  actual_outflow: string;
  outflow_rate: string;
  planned_net: string;
  actual_net: string;
  net_rate: string;
};

export type ForecastByMonth = {
  month: number;
  planned_inflow: string;
  actual_inflow: string;
  planned_outflow: string;
  actual_outflow: string;
  planned_net: string;
  actual_net: string;
};

export type ForecastCategoryCompletion = {
  category_name: string;
  planned_amount: string;
  actual_amount: string;
  completion_rate: string;
  flow_type: 'inflow' | 'outflow';
};
```

---

## 7. CSS / Styling

### 7.1 Màu sắc biểu đồ

```css
/* Forecast color tokens */
--forecast-inflow-plan:   #86efac;  /* xanh lá nhạt – kế hoạch thu */
--forecast-inflow-actual: #16a34a;  /* xanh lá đậm  – thực tế thu  */
--forecast-outflow-plan:  #fca5a5;  /* đỏ nhạt      – kế hoạch chi */
--forecast-outflow-actual:#dc2626;  /* đỏ đậm       – thực tế chi  */
--forecast-net-plan:      #3b82f6;  /* xanh dương   – thuần KH     */
--forecast-net-actual:    #93c5fd;  /* xanh dương nhạt – thuần TT  */
--forecast-completion:    #10b981;  /* xanh lá KPI  – tỷ lệ hoàn thành */
--forecast-overrun:       #8b5cf6;  /* tím          – tỷ lệ chi/KH */
```

### 7.2 Bảng kế hoạch

```css
.forecast-table-wrapper {
  overflow-x: auto;
  max-width: 100%;
}

.forecast-table {
  min-width: 1400px;   /* 14 cột × ~100px */
  border-collapse: collapse;
}

.forecast-table .col-category {
  position: sticky;
  left: 0;
  background: white;
  min-width: 280px;
  z-index: 1;
}

.forecast-table .section-header.inflow td {
  background: #dcfce7;
  color: #15803d;
  font-weight: 700;
  font-size: 13px;
}

.forecast-table .section-header.outflow td {
  background: #fee2e2;
  color: #b91c1c;
  font-weight: 700;
  font-size: 13px;
}

.forecast-table .summary-row.inflow td {
  background: #16a34a;
  color: white;
  font-weight: 700;
}

.forecast-table .summary-row.outflow td {
  background: #dc2626;
  color: white;
  font-weight: 700;
}

.forecast-table .summary-row.net td {
  background: #1d4ed8;
  color: white;
  font-weight: 700;
}

.forecast-cell {
  text-align: right;
  cursor: pointer;
  padding: 4px 8px;
  min-height: 44px;
}

.actual-sub {
  font-size: 11px;
  color: #64748b;
  margin-top: 2px;
}
```

### 7.3 KPI Card

```css
.forecast-kpi-card {
  background: white;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  padding: 20px;
  flex: 1;
}

.forecast-kpi-card .kpi-value {
  font-size: 28px;
  font-weight: 700;
  margin: 8px 0;
}

.forecast-kpi-card .kpi-value.positive { color: #16a34a; }
.forecast-kpi-card .kpi-value.negative { color: #dc2626; }

.forecast-kpi-card .kpi-actual {
  font-size: 13px;
  color: #475569;
}

.forecast-kpi-card .progress-bar-track {
  height: 4px;
  background: #f1f5f9;
  border-radius: 2px;
  margin-top: 12px;
}

.forecast-kpi-card .progress-bar-fill {
  height: 100%;
  border-radius: 2px;
  max-width: 100%;  /* hoặc cho phép overflow */
}
```

---

## 8. Migrations Database

### 8.1 Migration mới — forecast tables

```sql
-- migration 0006_forecast_tables.sql

CREATE TABLE forecast_categories (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id    UUID REFERENCES tenants(id),
    flow_type    VARCHAR(10) NOT NULL CHECK (flow_type IN ('inflow', 'outflow')),
    cost_type    VARCHAR(10) CHECK (cost_type IN ('fixed', 'variable')),
    group_name   VARCHAR(200) NOT NULL,
    category_name VARCHAR(200) NOT NULL,
    sort_order   INTEGER NOT NULL DEFAULT 0,
    is_active    BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE forecast_plans (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id    UUID NOT NULL REFERENCES tenants(id),
    year         INTEGER NOT NULL,
    version      INTEGER NOT NULL DEFAULT 1,
    status       VARCHAR(20) NOT NULL DEFAULT 'draft',
    created_by   UUID REFERENCES users(id),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (tenant_id, year, version)
);

CREATE TABLE forecast_plan_lines (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_id      UUID NOT NULL REFERENCES forecast_plans(id) ON DELETE CASCADE,
    category_id  UUID NOT NULL REFERENCES forecast_categories(id),
    month        INTEGER NOT NULL CHECK (month BETWEEN 1 AND 12),
    amount       NUMERIC(18, 2) NOT NULL DEFAULT 0,
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (plan_id, category_id, month)
);

CREATE TABLE forecast_category_mappings (
    id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id               UUID NOT NULL REFERENCES tenants(id),
    category_id             UUID NOT NULL REFERENCES forecast_categories(id),
    cashflow_category_name  VARCHAR(200),
    account_pattern         VARCHAR(50),
    flow_type_filter        VARCHAR(10),
    UNIQUE (tenant_id, category_id)
);

-- RLS
ALTER TABLE forecast_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY forecast_plans_tenant ON forecast_plans
    USING (tenant_id = current_setting('app.tenant_id')::uuid);

ALTER TABLE forecast_plan_lines ENABLE ROW LEVEL SECURITY;
CREATE POLICY forecast_plan_lines_tenant ON forecast_plan_lines
    USING (plan_id IN (
        SELECT id FROM forecast_plans
        WHERE tenant_id = current_setting('app.tenant_id')::uuid
    ));
```

---

## 9. Checklist triển khai MVP

### Backend

- [ ] Tạo migration `0006_forecast_tables.sql`
- [ ] Seed `forecast_categories` với danh mục mặc định (inflow + outflow)
- [ ] Implement `apps/api/app/forecast/schemas.py`
- [ ] Implement `apps/api/app/forecast/datasets.py` — hàm lấy thực tế từ SQL Server
- [ ] Implement `apps/api/app/forecast/routes.py` — 6 endpoints
- [ ] Đăng ký router trong `apps/api/app/main.py`
- [ ] Viết permission `forecast.view` và `forecast.edit` vào seed RBAC
- [ ] Thêm audit event `forecast_plan_saved`, `forecast_plan_deleted`

### Frontend

- [ ] Tạo `apps/web/src/types/forecast.ts`
- [ ] Tạo `apps/web/src/pages/forecast/api.ts`
- [ ] Implement `ForecastPage.tsx`
- [ ] Implement `ForecastFilterBar.tsx`
- [ ] Implement `ForecastPlanTab.tsx` (bảng editable 12 tháng)
- [ ] Implement `ForecastCell.tsx` (ô nhập/xem có actual sub)
- [ ] Implement `ForecastDashboardTab.tsx`
- [ ] Implement `ForecastKpiGrid.tsx`
- [ ] Implement `ForecastBarChart.tsx`
- [ ] Implement `ForecastDonutChart.tsx` (với toggle KH/TT)
- [ ] Implement `ForecastCompletionChart.tsx`
- [ ] Implement `ForecastComboChart.tsx` (với segmented controls)
- [ ] Đăng ký route trong `App.tsx` hoặc router config
- [ ] Thêm "Dự báo dòng tiền" vào sidebar navigation

### MVP scope (read + plan + save)

- Xem kế hoạch ✅
- Nhập/sửa kế hoạch inline ✅
- Lưu / Xóa kế hoạch ✅
- Dashboard so sánh KH/TT ✅
- **Cân đối** — có thể bỏ qua MVP nếu chưa có spec rõ
- **Import Excel** — Phase 2
- **Workflow phê duyệt** — Phase 2
- **Multi-version plan** — Phase 2
