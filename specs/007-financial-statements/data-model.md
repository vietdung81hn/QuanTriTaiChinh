# Data Model: Financial Statements

This feature does not introduce PostgreSQL tables in the first implementation slice. It defines transient API models for report catalog and report grid rendering.

## 1. Report Code Enum

```ts
type FinancialStatementCode =
  | "B01a-DNN"
  | "B02-DNN"
  | "B03-DNN"
  | "F01-DNN";
```

## 2. Catalog Item

```json
{
  "code": "B01a-DNN",
  "title": "Bao cao tinh hinh tai chinh",
  "available": true,
  "source_report_type": "B01a-DNN",
  "source_name": "Bao cao tinh hinh tai chinh"
}
```

Fields:

| Field | Type | Notes |
| --- | --- | --- |
| `code` | enum | One of four approved report codes |
| `title` | string | Frontend display title |
| `available` | boolean | Whether source DB has the report |
| `source_report_type` | string/null | Raw source report type/code |
| `source_name` | string/null | Raw source display name |

## 3. Report Request

```json
{
  "tenant_id": "uuid",
  "report_code": "B03-DNN",
  "year": 2026,
  "from_date": "2026-01-01",
  "to_date": "2026-12-31",
  "branch_id": null,
  "book_type": "finance",
  "currency": "VND"
}
```

Validation:

- `report_code` must be one of the four approved values.
- `year` is required.
- `from_date` and `to_date` must be in the selected fiscal year unless source procedure requires otherwise.
- `book_type` is optional until procedure discovery confirms support.

## 4. Report Response

```json
{
  "report_code": "B02-DNN",
  "title": "Bao cao ket qua hoat dong kinh doanh",
  "subtitle": "Nam 2026",
  "method_note": null,
  "columns": [],
  "rows": [],
  "summary": null,
  "source": {
    "procedure": "Proc_GL_CreateFRReportDetail",
    "generated_at": "2026-06-02T00:00:00Z"
  }
}
```

## 5. Column Model

```json
{
  "key": "current_year",
  "label": "Nam nay",
  "type": "amount",
  "width": 160,
  "align": "right",
  "group": null
}
```

Column types:

- `text`
- `amount`
- `number`
- `percent`

Column group examples for `F01-DNN`:

- `Dau ky`
- `Phat sinh`
- `Cuoi ky`

## 6. Row Model

```json
{
  "key": "b02-10",
  "kind": "detail",
  "level": 0,
  "label": "Doanh thu thuan ve ban hang va cung cap dich vu",
  "code": "10",
  "note": null,
  "account_number": null,
  "values": {
    "current_year": 97855142686,
    "previous_year": 0
  },
  "raw": {}
}
```

Row kinds:

- `section`
- `detail`
- `subtotal`
- `total`

Rules:

- `key` must be stable within a report run.
- `level` controls indentation.
- `values` keys must match amount/number/percent columns.
- `raw` may contain source-only fields for debugging in backend tests, but should not expose secrets or SQL text.

## 7. Report Presets

### `B01a-DNN`

```json
{
  "code": "B01a-DNN",
  "columns": [
    "label",
    "code",
    "note",
    "ending_amount",
    "beginning_amount"
  ]
}
```

### `B02-DNN`

```json
{
  "code": "B02-DNN",
  "columns": [
    "label",
    "code",
    "note",
    "current_year",
    "previous_year"
  ]
}
```

### `B03-DNN`

```json
{
  "code": "B03-DNN",
  "method_note": "Theo phuong phap truc tiep",
  "columns": [
    "label",
    "code",
    "note",
    "current_year",
    "previous_year"
  ]
}
```

### `F01-DNN`

```json
{
  "code": "F01-DNN",
  "columns": [
    "account_number",
    "account_name",
    "opening_debit",
    "opening_credit",
    "arising_debit",
    "arising_credit",
    "closing_debit",
    "closing_credit"
  ]
}
```

## 8. Error Model

```json
{
  "error": {
    "category": "datasource_timeout",
    "message": "Khong the tai bao cao tu SQL Server. Vui long thu lai.",
    "report_code": "B03-DNN"
  }
}
```

Categories:

- `report_not_found`
- `datasource_unavailable`
- `datasource_timeout`
- `procedure_not_supported`
- `permission_denied`
- `unknown_error`

Messages must not include connection strings, SQL Server passwords, tokens, or raw SQL text.
