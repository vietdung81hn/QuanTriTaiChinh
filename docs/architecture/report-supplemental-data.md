# Report Supplemental Data

Tài liệu này hướng dẫn cách sử dụng cơ chế lưu dữ liệu bổ sung do người dùng nhập thủ công cho các báo cáo, khi dữ liệu đó không có trong SQL Server nguồn.

---

## Bối cảnh

SQL Server của khách hàng là **read-only**. Một số báo cáo cần cho phép người dùng ghi thêm dữ liệu ngoài những gì SQL Server cung cấp — ví dụ: ghi nhận số tiền đã thu được trong tháng vào báo cáo công nợ, hoặc bổ sung ghi chú điều chỉnh.

Dữ liệu bổ sung này được lưu trong PostgreSQL (metadata store) thông qua bảng `report_supplemental_data`.

---

## Cấu trúc bảng

```sql
report_supplemental_data
├── id           uuid PK
├── tenant_id    uuid NOT NULL  -- RLS theo tenant
├── report_key   text NOT NULL  -- khớp với report_templates.key
├── scope        text NOT NULL  -- 'period' | 'row'
├── period       text NOT NULL  -- '2024', '2024-01', hoặc '' nếu không dùng
├── row_key      text NOT NULL  -- định danh dòng, hoặc '' nếu scope='period'
├── data         jsonb NOT NULL -- payload linh hoạt
├── created_by   uuid NOT NULL
├── updated_by   uuid
├── created_at   timestamptz
└── updated_at   timestamptz

UNIQUE (tenant_id, report_key, scope, period, row_key)
```

**RLS:** Bảng này có Row Level Security, lọc theo `app.tenant_id`. Một tenant không thể đọc/ghi dữ liệu của tenant khác.

---

## Hai loại scope

| scope      | Dùng khi nào | Ví dụ row_key |
|------------|---|---|
| `period`   | Dữ liệu gắn với cả kỳ báo cáo, không phân theo dòng | `""` (empty) |
| `row`      | Dữ liệu gắn với một dòng cụ thể trong bảng | `"CUST001\|2024-01"` |

`row_key` là chuỗi composite tùy ý do backend tạo ra. Frontend không cần biết format nội bộ — chỉ cần gửi đúng giá trị mà backend trả về khi render dữ liệu.

---

## API Endpoints

Tất cả 3 endpoint đều yêu cầu user đã đăng nhập và có quyền xem báo cáo (`required_permission` trên report template).

### Lấy danh sách

```
GET /api/reports/{report_key}/supplemental?period=2024-01
```

Trả về `list[SupplementalDataRead]` cho tenant hiện tại. Tham số `period` là tùy chọn — bỏ qua để lấy tất cả kỳ.

### Tạo hoặc cập nhật (upsert)

```
PUT /api/reports/{report_key}/supplemental
X-CSRF-Token: <token>

{
  "scope": "row",
  "period": "2024-01",
  "row_key": "CUST001|2024-01",
  "data": {
    "manual_collected": 5000000,
    "collection_month": "2024-01"
  }
}
```

- Nếu chưa có bản ghi khớp unique key → tạo mới.
- Nếu đã có → cập nhật `data` và `updated_by`.
- Trả về `SupplementalDataRead`.

### Xóa

```
DELETE /api/reports/supplemental/{entry_id}
X-CSRF-Token: <token>
```

`entry_id` là `id` UUID của bản ghi, lấy từ kết quả GET hoặc PUT.

---

## Khai báo trường bổ sung trong Report Template

Mỗi report template (trong `packages/contracts/report-definitions/`) khai báo các trường bổ sung trong `definition.supplemental_fields`. Mảng này định nghĩa:

- **key** — tên trường trong payload `data`
- **label** — nhãn hiển thị cho người dùng
- **scope** — `'period'` hoặc `'row'`
- **affects_calculation** — `true` nếu trường này ảnh hưởng đến số liệu tính toán; `false` nếu chỉ hiển thị thêm
- **field_type** — kiểu dữ liệu: `'currency'` | `'number'` | `'text'` | `'month'` | `'date'`

**Ví dụ cho báo cáo công nợ:**

```json
{
  "datasets": [...],
  "filters": [...],
  "visuals": [...],
  "layout": [...],
  "supplemental_fields": [
    {
      "key": "manual_collected",
      "label": "Số tiền thu thủ công",
      "scope": "row",
      "affects_calculation": true,
      "field_type": "currency"
    },
    {
      "key": "collection_note",
      "label": "Ghi chú",
      "scope": "row",
      "affects_calculation": false,
      "field_type": "text"
    }
  ]
}
```

Frontend đọc `supplemental_fields` để render form nhập liệu và biết trường nào cần tô màu khác (trường ảnh hưởng tính toán vs. chỉ ghi chú).

---

## Tích hợp trong Dataset Handler

Khi build dataset handler cho một báo cáo cụ thể, handler cần merge dữ liệu từ SQL Server với supplemental data từ PostgreSQL.

**Pattern chuẩn:**

```python
# apps/api/app/modules/<module>/datasets.py

from sqlalchemy import select
from app.reports.models import ReportSupplementalData

def get_debt_rows(db: Session, tenant_id: UUID, period: str) -> list[dict]:
    # 1. Lấy dữ liệu gốc từ SQL Server
    rows = _query_sql_server(tenant_id, period)

    # 2. Lấy supplemental data từ PostgreSQL
    supplemental = list(db.scalars(
        select(ReportSupplementalData).where(
            ReportSupplementalData.tenant_id == tenant_id,
            ReportSupplementalData.report_key == "debt_report",
            ReportSupplementalData.scope == "row",
            ReportSupplementalData.period == period,
        )
    ))
    supp_map = {s.row_key: s.data for s in supplemental}

    # 3. Merge từng dòng
    for row in rows:
        key = f"{row['account_object_id']}|{period}"
        extra = supp_map.get(key, {})

        # affects_calculation=true → cộng vào số liệu tính toán
        row["collected"] += extra.get("manual_collected", 0)
        row["remaining"] = row["amount"] - row["collected"]

        # affects_calculation=false → thêm cột phụ, không đổi số liệu gốc
        row["collection_note"] = extra.get("collection_note", "")
        row["_row_key"] = key  # trả về để frontend dùng cho DELETE/PUT

    return rows
```

**Quy tắc:**
- Trường có `affects_calculation: true` → cộng/trừ trực tiếp vào số liệu trước khi trả response.
- Trường có `affects_calculation: false` → chỉ đính kèm như cột bổ sung, không thay đổi số liệu gốc.
- Luôn trả về `_row_key` trong mỗi dòng để frontend biết giá trị nào cần truyền vào `row_key` khi gọi PUT.

---

## Xây dựng báo cáo mới có supplemental data — checklist

1. **Thêm `supplemental_fields`** vào file JSON trong `packages/contracts/report-definitions/`.
2. **Trong dataset handler:** query `ReportSupplementalData`, build `supp_map` theo `row_key`, merge theo `affects_calculation`.
3. **Trả về `_row_key`** trong mỗi dòng response để frontend có thể gọi PUT đúng.
4. **Frontend:** đọc `definition.supplemental_fields` từ `GET /reports/{id}` để render form nhập liệu inline hoặc modal. Gọi `PUT /reports/{report_key}/supplemental` khi user lưu.
5. **Không cần migration mới** — bảng `report_supplemental_data` đã phục vụ mọi báo cáo.

---

## Files liên quan

| File | Vai trò |
|---|---|
| [apps/api/alembic/versions/0009_report_supplemental_data.py](../../apps/api/alembic/versions/0009_report_supplemental_data.py) | Migration tạo bảng + RLS |
| [apps/api/app/reports/models.py](../../apps/api/app/reports/models.py) | ORM model `ReportSupplementalData` |
| [apps/api/app/reports/schemas.py](../../apps/api/app/reports/schemas.py) | `SupplementalDataUpsert`, `SupplementalDataRead` |
| [apps/api/app/reports/service.py](../../apps/api/app/reports/service.py) | `ReportSupplementalDataService` |
| [apps/api/app/reports/routes.py](../../apps/api/app/reports/routes.py) | GET / PUT / DELETE endpoints |
| [apps/api/app/audit/hooks.py](../../apps/api/app/audit/hooks.py) | `supplemental_data_created/updated/deleted` |
