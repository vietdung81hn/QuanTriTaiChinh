"""Sao chép số liệu cột KH (planned) grid Dự báo dòng tiền giữa hai tenant.

Phạm vi: CHỈ cột KH — copy planned_amount + formula (công thức ô KH) của
forecast_plan_amounts. KHÔNG copy TT (actual_amount, actual_formula).

Yêu cầu: cấu trúc dòng (forecast_plan_rows) phải đã được copy trước (chạy
copy_forecast_config). Map dòng nguồn→đích theo sort_order (song ánh), vì lần
copy cấu hình sinh UUID mới và không lưu map.

Tenant đích bị thay thế số liệu: xóa amounts hiện có của các dòng đích rồi chèn KH mới.

Cách dùng:
    python -m app.devtools.copy_forecast_amounts \
        --from-tenant "MATECH MOBILE" \
        --to-tenant "Công ty MATECH MOBILE" [--dry-run]
"""
from __future__ import annotations

import argparse
import sys
from uuid import UUID

from sqlalchemy import delete, select

from app.db.context import set_app_context
from app.db.session import create_session
from app.devtools.copy_forecast_config import _resolve_tenant
from app.forecast.models import ForecastPlanAmount, ForecastPlanRow


def _sort_order_map(db, tenant_id: UUID) -> dict[int, str]:
    set_app_context(db, tenant_id=tenant_id)
    rows = db.scalars(
        select(ForecastPlanRow).where(ForecastPlanRow.tenant_id == str(tenant_id))
    )
    out: dict[int, str] = {}
    for r in rows:
        if r.sort_order in out:
            raise SystemExit(
                f"sort_order trùng ({r.sort_order}) ở tenant {tenant_id} — không thể map an toàn."
            )
        out[r.sort_order] = str(r.id)
    return out


def copy_forecast_amounts(from_tenant: str, to_tenant: str, dry_run: bool = False) -> None:
    with create_session() as db:
        source = _resolve_tenant(db, from_tenant)
        target = _resolve_tenant(db, to_tenant)
        if source.id == target.id:
            raise SystemExit("Tenant nguồn và đích trùng nhau — không có gì để làm.")

        source_id = UUID(str(source.id))
        target_id = UUID(str(target.id))

        # --- Map sort_order -> row_id cho cả hai tenant ---
        src_by_so = _sort_order_map(db, source_id)
        tgt_by_so = _sort_order_map(db, target_id)
        if set(src_by_so) != set(tgt_by_so):
            raise SystemExit(
                "Tập sort_order của nguồn và đích không khớp — hãy chạy "
                "copy_forecast_config trước để đồng bộ cấu trúc dòng."
            )

        # --- Đọc amounts nguồn, materialize chỉ trường KH (kèm sort_order của dòng) ---
        set_app_context(db, tenant_id=source_id)
        so_of_src_row = {rid: so for so, rid in src_by_so.items()}
        src_amounts = db.scalars(
            select(ForecastPlanAmount).where(
                ForecastPlanAmount.row_id.in_(list(src_by_so.values()))
            )
        )
        snapshots = [
            {
                "sort_order": so_of_src_row[str(a.row_id)],
                "year": a.year,
                "month": a.month,
                "planned_amount": a.planned_amount,
                "formula": a.formula,
            }
            for a in src_amounts
        ]
        with_formula = sum(1 for s in snapshots if s["formula"])

        if not snapshots:
            raise SystemExit(f"Tenant nguồn {source.name!r} không có số liệu KH để copy.")

        # --- Thay thế số liệu của đích (replace, idempotent) ---
        set_app_context(db, tenant_id=target_id)
        tgt_row_ids = list(tgt_by_so.values())
        deleted = db.execute(
            delete(ForecastPlanAmount).where(ForecastPlanAmount.row_id.in_(tgt_row_ids))
        ).rowcount

        for s in snapshots:
            db.add(
                ForecastPlanAmount(
                    row_id=tgt_by_so[s["sort_order"]],
                    year=s["year"],
                    month=s["month"],
                    planned_amount=s["planned_amount"],
                    formula=s["formula"],
                    actual_amount=None,
                    actual_formula=None,
                )
            )
        db.flush()

        print(f"Nguồn : {source.name!r} ({source_id}) — {len(snapshots)} ô KH ({with_formula} có công thức)")
        print(f"Đích  : {target.name!r} ({target_id}) — xóa {deleted} ô cũ, tạo {len(snapshots)} ô KH mới")

        if dry_run:
            db.rollback()
            print("DRY-RUN: đã rollback, không ghi gì vào DB.")
        else:
            db.commit()
            print("Đã commit. Hoàn tất.")


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Copy số liệu cột KH (forecast_plan_amounts) grid Dự báo dòng tiền giữa hai tenant."
    )
    parser.add_argument("--from-tenant", required=True, help="UUID hoặc tên tenant nguồn")
    parser.add_argument("--to-tenant", required=True, help="UUID hoặc tên tenant đích")
    parser.add_argument("--dry-run", action="store_true", help="Chỉ in tóm tắt, không ghi DB")
    args = parser.parse_args()
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    copy_forecast_amounts(args.from_tenant, args.to_tenant, dry_run=args.dry_run)


if __name__ == "__main__":
    main()
