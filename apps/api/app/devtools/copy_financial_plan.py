"""Sao chép kế hoạch Dự báo P&L (Phân tích tài chính) giữa hai tenant.

Phạm vi: TOÀN BỘ kế hoạch — copy financial_plans + financial_plan_rows
(gồm số liệu KH theo tháng m01..m12 và plan_formulas) + financial_scenarios.
Tenant đích bị thay thế toàn bộ: xóa các financial_plans hiện có rồi copy mới
(CASCADE tự xóa rows + scenarios của đích).

Số liệu TT (actual) không nằm trong các bảng này — vẫn được lấy live từ SQL Server
của tenant đích qua account_config, nên không cần copy.

Cách dùng:
    python -m app.devtools.copy_financial_plan \
        --from-tenant "MATECH MOBILE" \
        --to-tenant "Công ty MATECH MOBILE" [--dry-run]

--from-tenant / --to-tenant nhận UUID hoặc tên tenant (khớp chính xác, không phân biệt hoa thường).
"""
from __future__ import annotations

import argparse
import copy
import sys
from uuid import UUID, uuid4

from sqlalchemy import select

from app.db.context import set_app_context
from app.db.session import create_session
from app.devtools.copy_forecast_config import _resolve_tenant
from app.financial.models import FinancialPlan, FinancialPlanRow, FinancialScenario

_MONTH_COLS = tuple(f"m{m:02d}" for m in range(1, 13))
# Cột copy verbatim cho từng dòng (id/plan_id/timestamps xử lý riêng).
_ROW_COLS = (
    "name",
    "row_type",
    "sort_order",
    "account_config",
    "formula",
    "row_format",
    "flow_type",
    "cost_type",
    *_MONTH_COLS,
    "plan_formulas",
)
# Cột JSONB cần deepcopy để không chia sẻ tham chiếu với object nguồn.
_JSONB_COLS = ("account_config", "row_format", "plan_formulas")
_SCENARIO_COLS = (
    "name",
    "base_type",
    "adj_revenue",
    "adj_cogs",
    "adj_opex",
    "adj_fin_income",
    "adj_fin_expense",
)


def _row_value(row: FinancialPlanRow, col: str):
    val = getattr(row, col)
    return copy.deepcopy(val) if col in _JSONB_COLS else val


def copy_financial_plan(from_tenant: str, to_tenant: str, dry_run: bool = False) -> None:
    with create_session() as db:
        source = _resolve_tenant(db, from_tenant)
        target = _resolve_tenant(db, to_tenant)
        if source.id == target.id:
            raise SystemExit("Tenant nguồn và đích trùng nhau — không có gì để làm.")

        source_id = UUID(str(source.id))
        target_id = UUID(str(target.id))

        # --- Đọc kế hoạch của nguồn, materialize ra dict thuần ---
        set_app_context(db, tenant_id=source_id)
        src_plans = list(
            db.scalars(
                select(FinancialPlan)
                .where(FinancialPlan.tenant_id == str(source_id))
                .order_by(FinancialPlan.year)
            )
        )
        if not src_plans:
            raise SystemExit(
                f"Tenant nguồn {source.name!r} không có kế hoạch P&L nào để copy."
            )

        plan_snapshots = []
        for p in src_plans:
            rows = list(
                db.scalars(
                    select(FinancialPlanRow)
                    .where(FinancialPlanRow.plan_id == str(p.id))
                    .order_by(FinancialPlanRow.sort_order)
                )
            )
            scenarios = list(
                db.scalars(
                    select(FinancialScenario).where(FinancialScenario.plan_id == str(p.id))
                )
            )
            plan_snapshots.append(
                {
                    "year": p.year,
                    "tax_rate": p.tax_rate,
                    "rows": [{col: _row_value(r, col) for col in _ROW_COLS} for r in rows],
                    "scenarios": [
                        {col: getattr(s, col) for col in _SCENARIO_COLS} for s in scenarios
                    ],
                }
            )

        # --- Thay thế toàn bộ kế hoạch của đích ---
        set_app_context(db, tenant_id=target_id)
        existing_target = list(
            db.scalars(
                select(FinancialPlan).where(FinancialPlan.tenant_id == str(target_id))
            )
        )
        deleted_plans = len(existing_target)
        for p in existing_target:
            db.delete(p)
        db.flush()

        total_rows = total_scenarios = 0
        for snap in plan_snapshots:
            new_plan_id = uuid4()
            db.add(
                FinancialPlan(
                    id=new_plan_id,
                    tenant_id=target_id,
                    year=snap["year"],
                    tax_rate=snap["tax_rate"],
                )
            )
            for row_data in snap["rows"]:
                db.add(FinancialPlanRow(id=uuid4(), plan_id=new_plan_id, **row_data))
                total_rows += 1
            for sc_data in snap["scenarios"]:
                db.add(FinancialScenario(id=uuid4(), plan_id=new_plan_id, **sc_data))
                total_scenarios += 1
        db.flush()

        years = ", ".join(str(s["year"]) for s in plan_snapshots)
        print(f"Nguồn : {source.name!r} ({source_id}) — {len(plan_snapshots)} plan [năm {years}], {total_rows} dòng, {total_scenarios} scenario")
        print(f"Đích  : {target.name!r} ({target_id}) — xóa {deleted_plans} plan cũ, tạo {len(plan_snapshots)} plan / {total_rows} dòng / {total_scenarios} scenario")

        if dry_run:
            db.rollback()
            print("DRY-RUN: đã rollback, không ghi gì vào DB.")
        else:
            db.commit()
            print("Đã commit. Hoàn tất.")


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Copy kế hoạch Dự báo P&L (financial_plans + rows + scenarios) giữa hai tenant."
    )
    parser.add_argument("--from-tenant", required=True, help="UUID hoặc tên tenant nguồn")
    parser.add_argument("--to-tenant", required=True, help="UUID hoặc tên tenant đích")
    parser.add_argument("--dry-run", action="store_true", help="Chỉ in tóm tắt, không ghi DB")
    args = parser.parse_args()
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    copy_financial_plan(args.from_tenant, args.to_tenant, dry_run=args.dry_run)


if __name__ == "__main__":
    main()
