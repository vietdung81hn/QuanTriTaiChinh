# Data Model: Cashflow Dashboard MVP

These are API result shapes returned from SQL Server queries. They are not persisted in PostgreSQL.

---

## Filter Parameters

Shared filter for cashflow transaction endpoints.

```python
class CashflowFilter(BaseModel):
    q: str | None = None                                      # keyword search on JournalMemo, AccountObjectName
    type: Literal["all", "inflow", "outflow"] = "all"
    category_id: int | None = None                            # ReasonTypeID
    fund_id: str | None = None                                # BankAccountID (UUID str) or 'cash' for 111%
    year: int | None = None
    month: int | None = None
    date_from: date | None = None
    date_to: date | None = None
    group: str | None = None                                  # OrganizationUnitID (UUID str)
    created_by: str | None = None
    page: int = 1
    page_size: int = 50
```

---

## 1. CashflowTransaction — Tab Bảng Giao Dịch

One row in the transaction table. Represents one voucher (CAReceipt, CAPayment, BADeposit, or BAWithDraw).

```python
class CashflowTransaction(BaseModel):
    ref_date: datetime                              # Ngày giờ
    created_by: str | None                         # Người tạo
    flow_type: Literal["inflow", "outflow"]         # Loại: Thu / Chi
    source: Literal["cash", "bank"]                 # Nguồn: tiền mặt / ngân hàng
    group_name: str | None                          # Nhóm (OrganizationUnit name)
    category_name: str | None                       # Danh mục (ReasonTypeName)
    fund_name: str | None                           # Quỹ (BankAccountName or 'Tiền mặt')
    customer_name: str | None                       # Khách hàng — AccountObjectName when inflow
    supplier_name: str | None                       # Nhà cung cấp — AccountObjectName when outflow
    contract_code: str | None                       # Hợp đồng
    invoice_no: str | None                          # Hóa đơn
    amount: Decimal                                 # Số tiền
    description: str | None                         # Mô tả (JournalMemo)
    note: str | None                                # Ghi chú quan trọng

class CashflowTransactionPage(BaseModel):
    items: list[CashflowTransaction]
    total: int
    page: int
    page_size: int
```

Note: `customer_name` and `supplier_name` map from the same `AccountObjectName` field on the source view. For inflow transactions set `customer_name = AccountObjectName`, leave `supplier_name = None`. For outflow transactions, set `supplier_name = AccountObjectName`, leave `customer_name = None`. `contract_code` and `invoice_no` are nullable; expose if available from the view, else `None`.

---

## 2. CashflowSummary — 3 KPI Cards

Powers the three KPI cards present on all tabs (recalculated on filter change).

```python
class CashflowSummary(BaseModel):
    total_inflow: Decimal    # Tổng dòng thu
    total_outflow: Decimal   # Tổng dòng chi
    net_cashflow: Decimal    # Dòng tiền thuần = total_inflow - total_outflow
```

---

## 3. CashflowByDayPoint — Biểu Đồ Theo Ngày

One data point for the daily bar chart.

```python
class CashflowByDayPoint(BaseModel):
    date: date
    inflow: Decimal
    outflow: Decimal
```

---

## 4. CashflowByMonthPoint — Biểu Đồ Theo Tháng

One data point for the monthly combo bar+line chart.

```python
class CashflowByMonthPoint(BaseModel):
    year: int
    month: int
    inflow: Decimal
    outflow: Decimal
    net_cashflow: Decimal    # inflow - outflow for the line series
```

---

## 5. CashflowStructureSlice — Cơ Cấu Dòng Thu / Chi

One slice in the inflow or outflow donut/pie chart.

```python
class CashflowStructureSlice(BaseModel):
    category_name: str       # ReasonTypeName or 'Không phân loại'
    amount: Decimal
    ratio: float             # 0.0–1.0, fraction of total inflow or outflow
```

---

## 6. CashflowTopCounterparty — Top 10 Khách Hàng / Nhà Cung Cấp

One bar in the horizontal bar chart.

```python
class CashflowTopCounterparty(BaseModel):
    account_object_id: str
    account_object_name: str
    total_amount: Decimal
    ratio: float             # 0.0–1.0, fraction of total inflow (customers) or outflow (suppliers)
```

---

## 7. CashflowCategoryPivot — Bảng Pivot Danh Mục × Tháng

Full pivot result for the category analysis table.

```python
class CashflowCategoryPivotRow(BaseModel):
    flow_type: Literal["inflow", "outflow"]
    category_name: str
    monthly: dict[int, Decimal]    # month number (1–12) → amount; missing months default to 0
    grand_total: Decimal           # sum across all months

class CashflowCategoryPivot(BaseModel):
    year: int
    rows: list[CashflowCategoryPivotRow]
    net_by_month: dict[int, Decimal]    # month → (inflow - outflow) for the net row
    grand_net: Decimal                  # grand total net = sum(inflow rows) - sum(outflow rows)
```

---

## 8. FundBalance — Tab Số Dư Quỹ Hiện Tại (Bảng + Hero)

One row in the fund balance detail table.

```python
class FundBalance(BaseModel):
    fund_name: str                  # BankAccountName or 'Tiền mặt'
    bank_account_id: str | None     # None for cash (AccountNumber 111%)
    balance: Decimal                # SUM(DebitAmount - CreditAmount) from GeneralLedger
    ratio: float                    # balance / total_balance (0.0–1.0)

class FundBalanceSummary(BaseModel):
    as_of_date: date
    total_balance: Decimal          # Tổng số dư cuối kỳ (hero KPI)
    funds: list[FundBalance]        # sorted descending by balance
```

---

## 9. FundBalanceStructureSlice — Pie Chart Cơ Cấu Số Dư

One slice in the fund balance pie chart. Derived from `FundBalanceSummary.funds`.

```python
class FundBalanceStructureSlice(BaseModel):
    fund_name: str
    balance: Decimal
    ratio: float             # 0.0–1.0
```

Note: This can be computed frontend-side from `FundBalanceSummary.funds` without a separate endpoint, or served from `GET /funds/balance-structure` for convenience. See plan.md.

---

## 10. FundHistoryPoint — Lịch Sử Giao Dịch Vào / Ra

One data point in the fund history chart.

```python
class FundHistoryPoint(BaseModel):
    date: date
    inflow: Decimal     # SUM(DebitAmount) for the fund on this date
    outflow: Decimal    # SUM(CreditAmount) for the fund on this date
```

---

## Category Lookup (used by filter dropdowns)

```python
class CashflowCategory(BaseModel):
    category_id: int        # ReasonTypeID
    category_name: str      # ReasonTypeName
    flow_hint: Literal["inflow", "outflow", "both"] | None
```

---

## Fund Lookup (used by fund filter dropdown)

```python
class CashflowFund(BaseModel):
    fund_id: str            # BankAccountID (UUID str) or 'cash'
    fund_name: str          # BankAccountName or 'Tiền mặt'
```
