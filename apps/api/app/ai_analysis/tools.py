from __future__ import annotations

from dataclasses import dataclass
from datetime import date
from typing import Any, Callable

from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.ai_analysis.providers.base import ToolSpec
from app.cashflow import datasets as cf
from app.cashflow.schemas import CashflowFilter
from app.core.errors import AppError
from app.debt import datasets as dd
from app.debt.schemas import DebtFilter
from app.financial import compute
from app.financial.models import FinancialPlan, FinancialPlanRow

# Item-level tools are capped so a single tool call can never dump an unbounded
# number of rows into the LLM context.
MAX_ITEM_ROWS = 50


def _dump(obj: Any) -> Any:
    """Serialize dataset results into JSON-safe primitives (Decimal→float, date→ISO)."""
    if isinstance(obj, BaseModel):
        return obj.model_dump(mode="json")
    if isinstance(obj, list):
        return [_dump(x) for x in obj]
    return obj


def _today_year() -> int:
    return date.today().year


# ── Executors ────────────────────────────────────────────────────────────────
# Signature: executor(conn, db, tid, args) -> dict. Most only need `conn`.

def _cashflow_summary(conn, db, tid, args):  # noqa: ANN001
    return _dump(cf.get_cashflow_summary(conn, CashflowFilter(**args)))


def _cashflow_by_month(conn, db, tid, args):  # noqa: ANN001
    return {"months": _dump(cf.get_cashflow_by_month(conn, CashflowFilter(**args)))}


def _cashflow_category_pivot(conn, db, tid, args):  # noqa: ANN001
    return _dump(cf.get_category_pivot(conn, CashflowFilter(**args)))


def _fund_balances(conn, db, tid, args):  # noqa: ANN001
    raw = args.get("as_of_date")
    as_of = date.fromisoformat(raw) if raw else date.today()
    return _dump(cf.get_fund_balances(conn, as_of))


def _debt_summary(conn, db, tid, args):  # noqa: ANN001
    return _dump(dd.get_debt_summary(conn, DebtFilter(**args)))


def _debt_dashboard(conn, db, tid, args):  # noqa: ANN001
    return _dump(dd.get_debt_dashboard(conn, args["year"], args.get("month")))


def _debt_by_customer(conn, db, tid, args):  # noqa: ANN001
    return {"customers": _dump(dd.get_debt_by_customer(conn, args["year"], args.get("month")))}


def _debt_by_supplier(conn, db, tid, args):  # noqa: ANN001
    return {"suppliers": _dump(dd.get_debt_by_supplier(conn, args["year"], args.get("month")))}


def _debt_items(conn, db, tid, args):  # noqa: ANN001
    payload = dict(args)
    payload["page_size"] = min(int(payload.get("page_size", MAX_ITEM_ROWS)), MAX_ITEM_ROWS)
    payload.setdefault("page", 1)
    return _dump(dd.get_debt_items(conn, DebtFilter(**payload), {}))


def _financial_config_audit(conn, db, tid, args):  # noqa: ANN001
    """Read the P&L data-row account mappings for a year + their real GL debit/credit
    (broken down by corresponding account) so the AI can rà soát side/sign config."""
    year = int(args.get("year") or _today_year())
    plan = db.scalar(select(FinancialPlan).where(FinancialPlan.year == year))
    if plan is None:
        return {"year": year, "found": False}

    rows = db.scalars(
        select(FinancialPlanRow)
        .where(FinancialPlanRow.plan_id == plan.id)
        .order_by(FinancialPlanRow.sort_order)
    ).all()

    data_rows = []
    for r in rows:
        if r.row_type != "data" or not r.account_config:
            continue
        data_rows.append(
            {
                "name": r.name,
                "flow_type": r.flow_type,
                "cost_type": r.cost_type,
                "accounts": [compute.audit_account(conn, item, year) for item in r.account_config],
            }
        )

    formulas = [
        {"name": r.name, "formula": r.formula}
        for r in rows
        if r.row_type == "formula" and r.formula
    ]

    return {"year": year, "found": True, "rows": data_rows, "formulas": formulas}


def _financial_statement(conn, db, tid, args):  # noqa: ANN001
    """Read a financial statement (B01a/B02/B03/F01) for a period as compact rows."""
    from app.financial_statements import service as fs_service
    from app.financial_statements.schemas import FinancialStatementCode, FinancialStatementFilters

    code = FinancialStatementCode(args["report_code"])
    year = int(args.get("year") or _today_year())
    from_date = args.get("from_date")
    to_date = args.get("to_date")
    filters = FinancialStatementFilters(
        year=year,
        from_date=date.fromisoformat(from_date) if from_date else None,
        to_date=date.fromisoformat(to_date) if to_date else None,
    )
    report = fs_service.run_report(conn, code, filters)
    rows = []
    for r in report.rows:
        vals = {k: float(v) for k, v in r.values.items() if v is not None}
        if not r.code and not any(vals.values()):
            continue  # drop empty section/spacer rows to bound token use
        rows.append({"code": r.code, "label": r.label, "values": vals})
    return {"report_code": code.value, "year": year, "title": report.title, "rows": rows}


def _financial_ratios(conn, db, tid, args):  # noqa: ANN001
    """Compute the 30 financial ratios for a period (annual or m01..m12)."""
    from app.financial_statements import ratios as fs_ratios
    from app.financial_statements import service as fs_service
    from app.financial_statements.schemas import FinancialStatementCode, FinancialStatementFilters

    year = int(args.get("year") or _today_year())
    period = str(args.get("period") or "annual")
    try:
        from_date, to_date, days = fs_ratios.period_range(year, period)
    except ValueError:
        raise AppError("Kỳ không hợp lệ", status_code=400, code="ai_tool_invalid_period") from None
    common = dict(year=year, from_date=from_date, to_date=to_date)
    b01a = fs_service.run_report(conn, FinancialStatementCode.B01A_DNN, FinancialStatementFilters(**common))
    b02 = fs_service.run_report(conn, FinancialStatementCode.B02_DNN, FinancialStatementFilters(**common))
    values = fs_ratios.compute_period(b01a, b02, days, {})
    labels = {d["id"]: d for d in fs_ratios.RATIO_DEFS}
    out = [
        {
            "id": rid,
            "label": labels.get(rid, {}).get("label", rid),
            "unit": labels.get(rid, {}).get("unit", ""),
            "value": float(v) if v is not None else None,
        }
        for rid, v in values.items()
    ]
    return {"year": year, "period": period, "ratios": out}


@dataclass(frozen=True)
class ToolDef:
    spec: ToolSpec
    executor: Callable[..., dict]


# ── Reusable JSON-schema fragments ───────────────────────────────────────────
_YEAR = {"type": "integer", "description": "Năm (ví dụ 2026)."}
_MONTH = {"type": "integer", "minimum": 1, "maximum": 12, "description": "Tháng 1-12. Bỏ trống để lấy cả năm."}
_DEBT_TYPE = {
    "type": "string",
    "enum": ["receivable", "payable", "all"],
    "description": "receivable = phải thu, payable = phải trả.",
}


def _obj(properties: dict[str, Any], required: list[str] | None = None) -> dict[str, Any]:
    return {"type": "object", "properties": properties, "required": required or []}


_TOOLS: dict[str, ToolDef] = {
    "cashflow_summary": ToolDef(
        ToolSpec(
            name="cashflow_summary",
            description="Tổng dòng tiền vào/ra/ròng trong kỳ. Dùng khi hỏi tổng thu, tổng chi, dòng tiền ròng.",
            parameters=_obj(
                {
                    "year": _YEAR,
                    "month": _MONTH,
                    "type": {"type": "string", "enum": ["all", "inflow", "outflow"]},
                }
            ),
        ),
        _cashflow_summary,
    ),
    "cashflow_by_month": ToolDef(
        ToolSpec(
            name="cashflow_by_month",
            description="Dòng tiền vào/ra/ròng theo từng tháng trong một năm. Dùng cho xu hướng theo tháng.",
            parameters=_obj({"year": _YEAR}, required=["year"]),
        ),
        _cashflow_by_month,
    ),
    "cashflow_category_pivot": ToolDef(
        ToolSpec(
            name="cashflow_category_pivot",
            description="Bảng dòng tiền theo nhóm/khoản mục x từng tháng trong năm. Dùng khi cần cơ cấu thu/chi theo khoản mục.",
            parameters=_obj({"year": _YEAR}, required=["year"]),
        ),
        _cashflow_category_pivot,
    ),
    "fund_balances": ToolDef(
        ToolSpec(
            name="fund_balances",
            description="Số dư các quỹ tiền (tiền mặt, ngân hàng) tại một ngày. Dùng khi hỏi số dư tiền hiện có.",
            parameters=_obj(
                {"as_of_date": {"type": "string", "description": "Ngày dạng YYYY-MM-DD. Mặc định hôm nay."}}
            ),
        ),
        _fund_balances,
    ),
    "debt_summary": ToolDef(
        ToolSpec(
            name="debt_summary",
            description="Tổng công nợ phải thu/phải trả hiện tại (toàn bộ tồn đọng). Dùng khi hỏi tổng công nợ.",
            parameters=_obj({"debt_type": _DEBT_TYPE}),
        ),
        _debt_summary,
    ),
    "debt_dashboard": ToolDef(
        ToolSpec(
            name="debt_dashboard",
            description="Công nợ đầu kỳ / phát sinh / thu-chi / cuối kỳ cho một kỳ. Dùng khi cần biến động công nợ trong kỳ.",
            parameters=_obj({"year": _YEAR, "month": _MONTH}, required=["year"]),
        ),
        _debt_dashboard,
    ),
    "debt_by_customer": ToolDef(
        ToolSpec(
            name="debt_by_customer",
            description="Công nợ phải thu chi tiết theo từng khách hàng (đầu kỳ, phát sinh, đã thu, cuối kỳ). Dùng khi hỏi khách nợ nhiều nhất.",
            parameters=_obj({"year": _YEAR, "month": _MONTH}, required=["year"]),
        ),
        _debt_by_customer,
    ),
    "debt_by_supplier": ToolDef(
        ToolSpec(
            name="debt_by_supplier",
            description="Công nợ phải trả chi tiết theo từng nhà cung cấp. Dùng khi hỏi nợ nhà cung cấp nào nhiều nhất.",
            parameters=_obj({"year": _YEAR, "month": _MONTH}, required=["year"]),
        ),
        _debt_by_supplier,
    ),
    "debt_items": ToolDef(
        ToolSpec(
            name="debt_items",
            description=(
                f"Danh sách chứng từ công nợ từng dòng (tối đa {MAX_ITEM_ROWS} dòng). "
                "Bắt buộc lọc theo kỳ và/hoặc từ khoá để giới hạn kết quả."
            ),
            parameters=_obj(
                {
                    "debt_type": _DEBT_TYPE,
                    "status": {"type": "string", "enum": ["outstanding", "paid", "all"]},
                    "year": _YEAR,
                    "month": _MONTH,
                    "q": {"type": "string", "description": "Từ khoá: tên đối tượng, số hợp đồng, số chứng từ."},
                }
            ),
        ),
        _debt_items,
    ),
    "financial_config_audit": ToolDef(
        ToolSpec(
            name="financial_config_audit",
            description=(
                "Đọc cấu hình các dòng chỉ tiêu P&L (tài khoản, chiều Nợ/Có/Thuần, dấu ±) của một năm "
                "kèm số Phát sinh Nợ/Có thực tế theo từng tài khoản đối ứng — dùng để rà soát/kiểm tra "
                "cấu hình chỉ tiêu xem chọn chiều và dấu đã đúng bản chất tài khoản chưa."
            ),
            parameters=_obj({"year": _YEAR}),
        ),
        _financial_config_audit,
    ),
    "financial_statement": ToolDef(
        ToolSpec(
            name="financial_statement",
            description=(
                "Đọc một báo cáo tài chính cho một kỳ: B01a-DNN (Tình hình tài chính/Cân đối kế toán), "
                "B02-DNN (Kết quả kinh doanh), B03-DNN (Lưu chuyển tiền tệ), F01-DNN (Cân đối tài khoản). "
                "Trả về các dòng kèm Mã số và giá trị. Dùng khi cần số của báo cáo tài chính theo kỳ."
            ),
            parameters=_obj(
                {
                    "report_code": {
                        "type": "string",
                        "enum": ["B01a-DNN", "B02-DNN", "B03-DNN", "F01-DNN"],
                    },
                    "year": _YEAR,
                    "from_date": {"type": "string", "description": "YYYY-MM-DD. Bỏ trống = đầu năm."},
                    "to_date": {"type": "string", "description": "YYYY-MM-DD. Bỏ trống = cuối năm."},
                },
                required=["report_code", "year"],
            ),
        ),
        _financial_statement,
    ),
    "financial_ratios": ToolDef(
        ToolSpec(
            name="financial_ratios",
            description=(
                "Tính 30 chỉ tiêu/tỷ số tài chính (thanh khoản, đòn bẩy, hiệu suất, sinh lời, giá thị trường) "
                "cho một kỳ. Dùng khi phân tích tỷ số hoặc cần so sánh tỷ số giữa các kỳ."
            ),
            parameters=_obj(
                {
                    "year": _YEAR,
                    "period": {
                        "type": "string",
                        "description": "annual = cả năm, hoặc m01..m12 cho từng tháng.",
                    },
                },
                required=["year"],
            ),
        ),
        _financial_ratios,
    ),
}


def get_tool_specs() -> list[ToolSpec]:
    return [t.spec for t in _TOOLS.values()]


def execute_tool(name: str, conn: Any, db: Session, tid: Any, args: dict[str, Any]) -> dict[str, Any]:
    tool = _TOOLS.get(name)
    if tool is None:
        raise AppError(f"Unknown tool: {name}", status_code=400, code="ai_tool_unknown")
    return tool.executor(conn, db, tid, args or {})
