"""Sao chép cấu hình grid Dự báo dòng tiền (forecast_plan_rows) giữa hai tenant.

Phạm vi: CHỈ cấu trúc grid (forecast_plan_rows) — KHÔNG copy số liệu KH/TT
(forecast_plan_amounts). Tenant đích bị thay thế toàn bộ: xóa cấu hình forecast
hiện có rồi copy mới (CASCADE tự xóa amounts của đích).

Cách dùng:
    python -m app.devtools.copy_forecast_config \
        --from-tenant "MATECH MOBILE" \
        --to-tenant "Công ty MATECH MOBILE" [--dry-run]

--from-tenant / --to-tenant nhận UUID hoặc tên tenant (khớp chính xác, không phân biệt hoa thường).
"""
from __future__ import annotations

import argparse
import sys
from collections import Counter
from uuid import UUID, uuid4

from sqlalchemy import func, select

from app.db.context import set_app_context
from app.db.session import create_session
from app.forecast.models import ForecastPlanRow
from app.tenants.models import Tenant

# Các cột cấu hình copy verbatim (excluded_row_ids xử lý riêng vì cần remap).
_COPY_COLUMNS = (
    "sort_order",
    "row_type",
    "list_item_id",
    "list_item_name",
    "label",
    "use_range",
    "flow_type",
    "formula",
)


def _resolve_tenant(db, value: str) -> Tenant:
    """Tìm tenant theo UUID hoặc theo tên (khớp chính xác, bỏ qua hoa thường)."""
    try:
        tid = UUID(value)
    except ValueError:
        tid = None

    if tid is not None:
        tenant = db.scalar(select(Tenant).where(Tenant.id == str(tid)))
        if tenant is not None:
            return tenant

    matches = list(
        db.scalars(select(Tenant).where(func.lower(Tenant.name) == value.lower()))
    )
    if not matches:
        raise SystemExit(f"Không tìm thấy tenant: {value!r}")
    if len(matches) > 1:
        ids = ", ".join(str(t.id) for t in matches)
        raise SystemExit(
            f"Nhiều tenant cùng tên {value!r} ({ids}). Hãy truyền UUID cụ thể."
        )
    return matches[0]


def copy_forecast_config(from_tenant: str, to_tenant: str, dry_run: bool = False) -> None:
    with create_session() as db:
        source = _resolve_tenant(db, from_tenant)
        target = _resolve_tenant(db, to_tenant)
        if source.id == target.id:
            raise SystemExit("Tenant nguồn và đích trùng nhau — không có gì để làm.")

        source_id = UUID(str(source.id))
        target_id = UUID(str(target.id))

        # --- Đọc cấu hình của nguồn, materialize ra dict thuần ---
        set_app_context(db, tenant_id=source_id)
        src_rows = list(
            db.scalars(
                select(ForecastPlanRow)
                .where(ForecastPlanRow.tenant_id == str(source_id))
                .order_by(ForecastPlanRow.sort_order)
            )
        )
        snapshots = [
            {
                "old_id": UUID(str(r.id)),
                "excluded_row_ids": [UUID(str(x)) for x in (r.excluded_row_ids or [])],
                **{col: getattr(r, col) for col in _COPY_COLUMNS},
            }
            for r in src_rows
        ]

        if not snapshots:
            raise SystemExit(
                f"Tenant nguồn {source.name!r} không có dòng forecast nào để copy."
            )

        # --- Sinh id mới + map old->new ---
        old_to_new: dict[UUID, UUID] = {s["old_id"]: uuid4() for s in snapshots}

        # --- Dựng các dòng mới cho đích (remap excluded_row_ids) ---
        new_rows = [
            ForecastPlanRow(
                id=old_to_new[s["old_id"]],
                tenant_id=target_id,
                excluded_row_ids=[
                    old_to_new[x] for x in s["excluded_row_ids"] if x in old_to_new
                ],
                **{col: s[col] for col in _COPY_COLUMNS},
            )
            for s in snapshots
        ]

        # --- Thay thế toàn bộ cấu hình của đích ---
        set_app_context(db, tenant_id=target_id)
        existing_target = list(
            db.scalars(
                select(ForecastPlanRow).where(ForecastPlanRow.tenant_id == str(target_id))
            )
        )
        deleted_count = len(existing_target)
        for row in existing_target:
            db.delete(row)
        db.flush()

        db.add_all(new_rows)
        db.flush()

        by_type = Counter(s["row_type"] for s in snapshots)
        type_summary = ", ".join(f"{t}={n}" for t, n in sorted(by_type.items()))

        print(f"Nguồn : {source.name!r} ({source_id}) — {len(snapshots)} dòng [{type_summary}]")
        print(f"Đích  : {target.name!r} ({target_id}) — xóa {deleted_count} dòng cũ, tạo {len(new_rows)} dòng mới")

        if dry_run:
            db.rollback()
            print("DRY-RUN: đã rollback, không ghi gì vào DB.")
        else:
            db.commit()
            print("Đã commit. Hoàn tất.")


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Copy cấu hình grid Dự báo dòng tiền (forecast_plan_rows) giữa hai tenant."
    )
    parser.add_argument("--from-tenant", required=True, help="UUID hoặc tên tenant nguồn")
    parser.add_argument("--to-tenant", required=True, help="UUID hoặc tên tenant đích")
    parser.add_argument("--dry-run", action="store_true", help="Chỉ in tóm tắt, không ghi DB")
    args = parser.parse_args()
    # Console Windows mặc định cp1252 không in được tiếng Việt → ép UTF-8.
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    copy_forecast_config(args.from_tenant, args.to_tenant, dry_run=args.dry_run)


if __name__ == "__main__":
    main()
