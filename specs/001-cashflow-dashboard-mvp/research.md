# Research: Cashflow Dashboard MVP

## Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Fund balance formula | Full history accumulation from `GeneralLedger` | No dependency on `OpeningAccountEntry`; consistent with Feature 002 |
| Internal fund transfers | Excluded from cashflow KPIs | `BAInternalTransfer` is a separate table not exposed by `View_BADepositWithDraw`; UNION naturally excludes them |
| Chart library | Recharts | Lightweight (~100 KB), React-native declarative API, sufficient for bar/line/pie/donut |
| `DisplayOnBook` filter | `WHERE DisplayOnBook = 1` | Only posted/approved vouchers; consistent with standard accounting practice |
| `AccountObjectType` | `0 = Khách hàng`, `1 = Nhà cung cấp` | From `AccountObjectGroup.AccountObjectType` in MDM survey |

---

## Data Source: Transactions (cashflow.transactions)

Two views unified via UNION ALL. `type_indicator = 0` → inflow; `type_indicator = 1` → outflow — consistent across both CA and BA.

```sql
(
  SELECT
    RefDate,
    CreatedBy,
    CAType            AS type_indicator,   -- 0=inflow, 1=outflow
    'cash'            AS source,
    ReasonTypeID,
    AccountObjectID,
    AccountObjectName,
    TotalAmount,
    JournalMemo,
    NULL              AS BankAccountID,
    BranchID
  FROM View_CAReceiptPayment
  WHERE DisplayOnBook = 1
    AND (:year     IS NULL OR YEAR(RefDate)  = :year)
    AND (:month    IS NULL OR MONTH(RefDate) = :month)
    AND (:type     IS NULL OR CAType         = :type)
)
UNION ALL
(
  SELECT
    RefDate,
    CreatedBy,
    BAType            AS type_indicator,   -- 0=inflow, 1=outflow
    'bank'            AS source,
    ReasonTypeID,
    AccountObjectID,
    AccountObjectName,
    TotalAmount,
    JournalMemo,
    BankAccountID,
    BranchID
  FROM View_BADepositWithDraw
  WHERE DisplayOnBook = 1
    AND (:year     IS NULL OR YEAR(RefDate)  = :year)
    AND (:month    IS NULL OR MONTH(RefDate) = :month)
    AND (:type     IS NULL OR BAType         = :type)
)
```

**Internal transfer exclusion**: `BAInternalTransfer` is a distinct table not aggregated into `View_BADepositWithDraw`. The UNION above naturally excludes it. Confirm during T056 that KPI totals match HCW reference values.

**Fund name resolution**:
- `BankAccountID IS NULL` (CA cash, AccountNumber 111%) → `fund_name = 'Tiền mặt'`
- `BankAccountID IS NOT NULL` (BA bank, AccountNumber 112%) → JOIN `BankAccount` → use `BankAccount.BankAccountName`

**Group name resolution**: JOIN `OrganizationUnit` on `BranchID` → `OrganizationUnitName` for the "Nhóm" column and filter.

**Category lookup**: `LEFT JOIN CABAReasonType ON ReasonTypeID = v.ReasonTypeID` → `ReasonTypeName` as `category_name`.

**Customer vs Supplier classification for Top 10 charts**:
- Top 10 customers = GROUP BY `AccountObjectID` on inflow transactions (`type_indicator = 0`), order by `SUM(TotalAmount) DESC`, TOP 10.
- Top 10 suppliers = GROUP BY `AccountObjectID` on outflow transactions (`type_indicator = 1`), order by `SUM(TotalAmount) DESC`, TOP 10.
- If deeper classification is needed: JOIN `AccountObject` → parse `AccountObjectGroupList` → JOIN `AccountObjectGroup` → filter by `AccountObjectType = 0` (customer) or `1` (supplier). Defer to integration QA.

---

## Data Source: Fund Balance (funds.balances)

Full history accumulation from `GeneralLedger`, no `OpeningAccountEntry` dependency.

```sql
SELECT
    CASE
        WHEN gl.BankAccountID IS NOT NULL THEN ba.BankAccountName
        ELSE N'Tiền mặt'
    END                                   AS fund_name,
    gl.BankAccountID,
    SUM(gl.DebitAmount - gl.CreditAmount) AS balance
FROM GeneralLedger gl
LEFT JOIN BankAccount ba ON ba.BankAccountID = gl.BankAccountID
WHERE (gl.AccountNumber LIKE '111%' OR gl.AccountNumber LIKE '112%')
  AND gl.RefDate <= :as_of_date
GROUP BY gl.BankAccountID, ba.BankAccountName
HAVING SUM(gl.DebitAmount - gl.CreditAmount) <> 0
   OR gl.BankAccountID IS NULL   -- always show Tiền mặt even if zero
ORDER BY balance DESC
```

Multiple `111%` sub-accounts (1111, 1112…) with `BankAccountID IS NULL` are aggregated under `'Tiền mặt'`. The GROUP BY grouping on `NULL` handles this correctly in SQL Server.

`ratio` per fund = `fund.balance / SUM(all balances)` — computed in Python after fetching rows.

---

## Data Source: Fund History (funds.history)

Daily inflow and outflow for a specific fund (or all funds), within a year/month window.

```sql
SELECT
    CAST(gl.RefDate AS DATE)                         AS txn_date,
    SUM(gl.DebitAmount)                              AS inflow,
    SUM(gl.CreditAmount)                             AS outflow
FROM GeneralLedger gl
WHERE (gl.AccountNumber LIKE '111%' OR gl.AccountNumber LIKE '112%')
  AND (:bank_account_id IS NULL
       OR gl.BankAccountID = :bank_account_id
       OR (:bank_account_id = 'cash' AND gl.BankAccountID IS NULL))
  AND YEAR(gl.RefDate) = :year
  AND (:month IS NULL OR MONTH(gl.RefDate) = :month)
GROUP BY CAST(gl.RefDate AS DATE)
ORDER BY txn_date
```

---

## Data Source: Summary and Aggregations

All aggregation queries (by_day, by_month, inflow_structure, outflow_structure, top_customers, top_suppliers, category_pivot) use the same UNION base above with the appropriate GROUP BY. Python dataset functions build the WHERE clause from filter parameters and apply grouping.

### cashflow.summary
```sql
SELECT
    SUM(CASE WHEN type_indicator = 0 THEN TotalAmount ELSE 0 END) AS total_inflow,
    SUM(CASE WHEN type_indicator = 1 THEN TotalAmount ELSE 0 END) AS total_outflow
FROM (<union_base>) t
WHERE <filter_conditions>
```

### cashflow.by_day
```sql
SELECT
    CAST(RefDate AS DATE)                                          AS txn_date,
    SUM(CASE WHEN type_indicator = 0 THEN TotalAmount ELSE 0 END) AS inflow,
    SUM(CASE WHEN type_indicator = 1 THEN TotalAmount ELSE 0 END) AS outflow
FROM (<union_base>) t
WHERE YEAR(RefDate) = :year AND (:month IS NULL OR MONTH(RefDate) = :month)
GROUP BY CAST(RefDate AS DATE)
ORDER BY txn_date
```

### cashflow.by_month
```sql
SELECT
    YEAR(RefDate)  AS yr,
    MONTH(RefDate) AS mo,
    SUM(CASE WHEN type_indicator = 0 THEN TotalAmount ELSE 0 END) AS inflow,
    SUM(CASE WHEN type_indicator = 1 THEN TotalAmount ELSE 0 END) AS outflow
FROM (<union_base>) t
WHERE YEAR(RefDate) = :year
GROUP BY YEAR(RefDate), MONTH(RefDate)
ORDER BY yr, mo
```

### cashflow.inflow_structure / cashflow.outflow_structure
```sql
SELECT
    COALESCE(ReasonTypeName, N'Không phân loại') AS category_name,
    SUM(TotalAmount)                              AS amount
FROM (<union_base>) t
WHERE type_indicator = :flow_type   -- 0 for inflow, 1 for outflow
  AND <year/month filters>
GROUP BY ReasonTypeName
ORDER BY amount DESC
```
`ratio` = `amount / SUM(all amounts)` — computed in Python.

### cashflow.top_customers / cashflow.top_suppliers
```sql
SELECT TOP 10
    AccountObjectID,
    AccountObjectName,
    SUM(TotalAmount) AS total_amount
FROM (<union_base>) t
WHERE type_indicator = :flow_type   -- 0 for customers, 1 for suppliers
  AND <year/month filters>
GROUP BY AccountObjectID, AccountObjectName
ORDER BY total_amount DESC
```

### cashflow.category_pivot
```sql
SELECT
    type_indicator,
    COALESCE(ReasonTypeName, N'Không phân loại') AS category_name,
    MONTH(RefDate)                                AS mo,
    SUM(TotalAmount)                              AS amount
FROM (<union_base>) t
WHERE YEAR(RefDate) = :year
GROUP BY type_indicator, ReasonTypeName, MONTH(RefDate)
ORDER BY type_indicator, category_name, mo
```
Python pivots the result into the nested `monthly: dict[int, Decimal]` structure.

---

## Validation Targets

After connecting to the test SQL Server tenant (`MATECH MOBILE`), these values must match:

| Metric | Expected | Source |
|---|---:|---|
| Tổng dòng thu (Năm 2026, all months) | 85.279.298.407 đ | FINANCE_DASHBOARD_NOTES.md §3 |
| Tổng dòng chi (Năm 2026, all months) | 84.580.227.586 đ | FINANCE_DASHBOARD_NOTES.md §3 |
| Dòng tiền thuần | +699.070.821 đ | FINANCE_DASHBOARD_NOTES.md §3 |
| Tổng số dư cuối kỳ | 3.257.026.644 đ | FINANCE_DASHBOARD_NOTES.md §6 |
| TIẾT KIỆM balance | 2.000.000.000 đ | FINANCE_DASHBOARD_NOTES.md §6 |
| Tiền mặt balance | 958.553.509 đ | FINANCE_DASHBOARD_NOTES.md §6 |
| Thu danh mục "Thu tiền IAP - 5113" | 71.877.283.560 đ | FINANCE_DASHBOARD_NOTES.md §5 |
