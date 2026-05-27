# Data Model: Debt Reports

These are API result shapes returned from SQL Server queries. They are not persisted in PostgreSQL.

---

## DebtItem

One row in Tab Bảng. Represents one voucher (invoice or debt origination) grouped by RefID.

```python
class DebtItem(BaseModel):
    ref_date: datetime                              # Ngày tạo
    created_by: str | None                         # Người tạo
    debt_type: Literal["receivable", "payable"]    # Loại
    status: Literal["outstanding", "paid", "overdue"]  # Trạng thái
    contract_code: str | None                      # Hợp đồng
    inv_no: str | None                             # Hóa đơn
    account_object_name: str | None                # Khách hàng / Nhà cung cấp
    amount: Decimal                                # Giá trị
    after_adjustment: None                         # Sau DC — always None in MVP
    paid_amount: Decimal                           # Đã thanh toán (from SQL Server)
    remaining: Decimal                             # Còn lại = amount − paid_amount (SQL only, not affected by manual_paid)
    due_date: datetime | None                      # Hạn thanh toán
    description: str | None                        # Mô tả
    note: str | None                               # Ghi chú / Note
    # Supplemental — user-entered via PUT /reports/debt_report/supplemental (scope="row")
    collection_month: str | None                   # Tháng thanh toán (YYYY-MM, e.g. "2026-02")
    manual_paid: Decimal | None                    # Số tiền thanh toán — display only, does NOT affect remaining
    row_key: str                                   # "{ref_id}|{account_object_id}" — for PUT /supplemental

class DebtItemPage(BaseModel):
    items: list[DebtItem]
    total: int
    page: int
    page_size: int
```

---

## DebtSummary

Powers the 3 KPI cards at the top of Tab Bảng.

```python
class DebtSummary(BaseModel):
    total_receivable: Decimal    # Tổng phải thu
    total_payable: Decimal       # Tổng phải trả
    net_debt: Decimal            # Công nợ ròng = phải thu - phải trả
```

---

## DebtDashboard

Powers the 8 KPI cards + hero banner in Tab Dashboard.

```python
class DebtDashboard(BaseModel):
    period_year: int

    # Phải thu (AccountNumber LIKE '131%')
    opening_receivable: Decimal     # Đầu kỳ - Phải thu
    incurred_receivable: Decimal    # Phát sinh - Phải thu
    collected: Decimal              # Đã thu - Trong kỳ
    closing_receivable: Decimal     # Cuối kỳ - Phải thu

    # Phải trả (AccountNumber LIKE '331%')
    opening_payable: Decimal        # Đầu kỳ - Phải trả
    incurred_payable: Decimal       # Phát sinh - Phải trả
    paid: Decimal                   # Đã trả - Trong kỳ
    closing_payable: Decimal        # Cuối kỳ - Phải trả

    # Hero banner
    net_debt_closing: Decimal       # Công nợ ròng cuối kỳ = closing_receivable - closing_payable
```

---

## DebtByCustomer

One row in the "Dư Nợ Phải Thu Theo Khách Hàng" table in Tab Dashboard.

```python
class DebtByCustomer(BaseModel):
    account_object_id: str
    account_object_name: str
    opening_balance: Decimal          # Dư nợ đầu kỳ
    incurred: Decimal                 # Phát sinh trong kỳ
    after_adjustment: None            # Sau điều chỉnh — always None in MVP
    collected: Decimal                # Đã thu trong kỳ
    closing_balance: Decimal          # Dư nợ cuối kỳ
    overdue: Decimal                  # Quá hạn (hiện tại)
    overdue_ratio: float              # Tỷ lệ quá hạn / dư nợ cuối kỳ (0.0–1.0)
    weight: float                     # Tỷ trọng (0.0–1.0)
```

---

## DebtScheduleKpi

Powers the 4 KPI cards at the top of Tab Lịch Công Nợ.

```python
class DebtScheduleKpi(BaseModel):
    expected_inflow: Decimal      # Dự kiến Thu (tháng/tuần)
    expected_outflow: Decimal     # Dự kiến Chi (tháng/tuần)
    net_expected: Decimal         # Dòng tiền thuần dự kiến
    overdue_count: int            # Quá hạn chưa thu/trả (số lượng, không phải tiền)
```

---

## DebtScheduleEvent

One event shown on the calendar grid.

```python
class DebtScheduleEvent(BaseModel):
    due_date: date
    account_object_name: str | None
    amount: Decimal
    debt_type: Literal["receivable", "payable"]
    ref_no: str | None
    is_overdue: bool
```

---

## Filter Parameters (shared across endpoints)

```python
class DebtFilter(BaseModel):
    debt_type: Literal["receivable", "payable", "all"] = "all"
    status: Literal["outstanding", "paid", "all"] = "all"
    account_object_id: str | None = None
    year: int | None = None
    month: int | None = None
    date_from: date | None = None
    date_to: date | None = None
    q: str | None = None            # keyword search
    page: int = 1
    page_size: int = 50
```
