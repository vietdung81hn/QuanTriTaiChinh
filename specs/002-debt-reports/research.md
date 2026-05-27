# Research: Debt Reports

## Data Source Decision

**Source: `AccountObjectLedger`** filtered by `AccountNumber LIKE '131%'` (receivable) or `'331%'` (payable).

Rationale:
- `AccountObjectLedger` is the GL-level detail ledger per counterparty. Every SA invoice, PU invoice, CA/BA payment posts a row here automatically.
- The Debt module tables (`DebtAgreement`, `DebtList`, `DebtListDetail`) are planning/collection-tracking tools. `DebtAgreement` had 0 records in the May 2026 survey — these tables are not used by the test tenant.
- `AccountObjectLedger` already denormalizes `AccountObjectName`, `ContractCode`, `InvNo`, `DueDate`, `RefNo` — no extra JOINs needed for the Tab Bảng columns.
- HCW note confirms: "Số liệu tính theo ngày phát sinh hợp đồng" — data originates from invoice/contract entries, consistent with SA/PU posting into `AccountObjectLedger`.

## Opening Balance Strategy

Accumulated from full transaction history — no reliance on `OpeningAccountEntry`.

```sql
-- Opening receivable for AccountObjectID X as of date D:
SELECT
    SUM(DebitAmount) - SUM(CreditAmount) AS opening_balance
FROM AccountObjectLedger
WHERE AccountObjectID = X
  AND AccountNumber LIKE '131%'
  AND RefDate < D
```

This avoids dependency on whether the customer has correctly populated `OpeningAccountEntry`.

## Debt Item "Còn lại" Per Voucher

Each unique invoice in `AccountObjectLedger` corresponds to one original Debit entry (RefType = SA invoice or PU invoice) and zero or more Credit entries (CA/BA payments referencing the same AccountObjectID).

Grouping by `RefID` gives per-voucher amounts:

```sql
SELECT
    MIN(RefDate)               AS ref_date,
    MIN(InvNo)                 AS inv_no,
    MIN(ContractCode)          AS contract_code,
    AccountObjectName,
    SUM(DebitAmount)           AS amount,          -- Giá trị
    SUM(CreditAmount)          AS paid_amount,     -- Đã thanh toán
    SUM(DebitAmount) - SUM(CreditAmount) AS remaining,  -- Còn lại
    MIN(DueDate)               AS due_date
FROM AccountObjectLedger
WHERE AccountNumber LIKE '131%'
GROUP BY RefID, AccountObjectID, AccountObjectName
HAVING SUM(DebitAmount) > 0   -- exclude pure-credit rows
```

Status derivation:
- `remaining > 0` → `outstanding` (Đang nợ).
- `remaining <= 0` → `paid` (Đã thanh toán).
- `remaining > 0 AND DueDate < GETDATE()` → `overdue` (Quá hạn).

## Dashboard Period Calculation

All values accumulated from full history up to end of year (or current date if year = current year).

```
opening_receivable  = SUM(DebitAmount - CreditAmount) WHERE RefDate < Jan 1 of year
incurred            = SUM(DebitAmount)  WHERE RefDate BETWEEN Jan 1 and Dec 31 (or today)
collected           = SUM(CreditAmount) WHERE RefDate BETWEEN Jan 1 and Dec 31 (or today)
closing             = opening + incurred - collected
```

Consistency check: `closing_receivable` from dashboard must equal `total_receivable` from summary (when year filter matches).

## Schedule Events

Source: `AccountObjectLedger` rows where `DueDate IS NOT NULL AND remaining > 0`.

Calendar KPI for a month:
- `expected_inflow` = SUM(remaining) WHERE DueDate in month AND AccountNumber LIKE '131%'.
- `expected_outflow` = SUM(remaining) WHERE DueDate in month AND AccountNumber LIKE '331%'.
- `overdue_count` = COUNT of vouchers WHERE DueDate < TODAY AND remaining > 0.

## Validation Targets

Match against HCW reference values (Tháng 5, Năm 2026 filter):

| Metric | Expected |
|---|---:|
| Tổng phải thu | 77.669.145.565 |
| Tổng phải trả | 0 |
| Công nợ ròng | 77.669.145.565 |
| Đầu kỳ - Phải thu | 36.628.701.720 |
| Phát sinh - Phải thu | 41.040.443.845 |
| Đã thu - Trong kỳ | 0 |
| Cuối kỳ - Phải thu | 77.669.145.565 |
| IAP Apple - MATECH closing | 29.848.584.575 |
| IAP Apple - TVCAST closing | 15.971.181.192 |
