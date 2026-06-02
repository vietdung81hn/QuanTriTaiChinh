from __future__ import annotations

from contextlib import nullcontext
from uuid import UUID

from sqlalchemy.orm import Session

from decimal import Decimal

from app.core.errors import AppError
from app.datasources.connection import get_sqlserver_conn
from app.reports.authorization import ReportAuthorizationService
from app.reports.grid_service import ReportGridService
from app.reports.handlers.params import PeriodRange
from app.reports.handlers.registry import HandlerSpec, get_handler, list_specs
from app.reports.repository import ReportRepository
from app.reports.schemas import (
    FilterDimensionOut,
    GridRowOut,
    HandlerSpecOut,
    MeasureSpecOut,
    ParamSpecOut,
    ReportRunOut,
)
from app.users.models import User


def serialize_handler(spec: HandlerSpec) -> HandlerSpecOut:
    return HandlerSpecOut(
        key=spec.key,
        name=spec.name,
        required_permission=spec.required_permission,
        source=spec.source,
        param_specs=[
            ParamSpecOut(
                key=p.key,
                label=p.label,
                type=p.type.value,
                required=p.required,
                enum_values=list(p.enum_values),
                default=p.default,
            )
            for p in spec.param_specs
        ],
        dimensions=[
            FilterDimensionOut(
                key=d.key, label=d.label, type=d.type.value, like_allowed=d.like_allowed
            )
            for d in spec.dimensions
        ],
        aggregates=[a.value for a in spec.aggregates],
        measures=[MeasureSpecOut(key=m.key, label=m.label) for m in spec.measures],
    )


def list_handler_specs() -> list[HandlerSpecOut]:
    return [serialize_handler(spec) for spec in list_specs()]


class ReportRunnerService:
    def __init__(self, db: Session) -> None:
        self.db = db

    def run(
        self, report_key: str, period_range: PeriodRange, actor: User, tid: UUID
    ) -> ReportRunOut:
        template = ReportRepository(self.db).get_by_key(report_key, tid)
        if template is None:
            raise AppError("Report not found", status_code=404, code="report_not_found")
        if not ReportAuthorizationService(self.db).can_view(actor, template):
            raise AppError("Forbidden", status_code=403, code="forbidden")

        definition = template.definition or {}
        if definition.get("report_type") != "plan_table":
            raise AppError(
                "Report is not a plan_table", status_code=400, code="report_type_unsupported"
            )
        rows = (definition.get("grid") or {}).get("rows") or []
        has_bound = any(r.get("kind") == "bound" for r in rows)
        saved = self._load_saved_cells(report_key, tid, period_range)

        conn_ctx = get_sqlserver_conn(self.db, tid) if has_bound else nullcontext(None)
        out_rows: list[GridRowOut] = []
        with conn_ctx as conn:
            for row in rows:
                out_rows.append(self._run_row(row, conn, period_range, saved))

        return ReportRunOut(
            report_key=report_key,
            start_year=period_range.start_year,
            start_month=period_range.start_month,
            end_year=period_range.end_year,
            end_month=period_range.end_month,
            rows=out_rows,
        )

    def _load_saved_cells(
        self, report_key: str, tid, period_range: PeriodRange
    ) -> dict[str, dict[int, tuple[Decimal, str | None]]]:
        out: dict[str, dict[int, tuple[Decimal, str | None]]] = {}
        for cell in ReportGridService(self.db).list_cells(report_key, tid, period_range):
            pk = cell.year * 100 + cell.month
            out.setdefault(cell.row_key, {})[pk] = (cell.value, cell.formula)
        return out

    def _run_row(
        self,
        row: dict,
        conn,
        period_range: PeriodRange,
        saved: dict[str, dict[int, tuple[Decimal, str | None]]],
    ) -> GridRowOut:
        kind = row["kind"]
        base = dict(
            key=row["key"],
            kind=kind,
            label=row.get("label", ""),
            format=row.get("format", {}) or {},
        )
        if kind == "bound":
            return GridRowOut(cells=self._run_bound(row, conn, period_range), **base)
        if kind == "manual":
            cells: dict[int, Decimal] = {}
            cell_formulas: dict[int, str] = {}
            for pk, (value, formula) in saved.get(row["key"], {}).items():
                cells[pk] = value
                if formula:
                    cell_formulas[pk] = formula
            return GridRowOut(cells=cells, cell_formulas=cell_formulas, **base)
        if kind == "formula":
            # Row-level formula is evaluated on the frontend via the shared engine.
            return GridRowOut(formula=row.get("formula"), **base)
        # group: no data.
        return GridRowOut(**base)

    def _run_bound(self, row: dict, conn, period_range: PeriodRange) -> dict[int, object]:
        binding = row.get("binding") or {}
        spec = get_handler(binding.get("handler_key"))
        if spec is None:
            raise AppError(
                f"Unknown handler_key: {binding.get('handler_key')!r}",
                status_code=400,
                code="report_handler_unknown",
            )
        if binding.get("mode") == "basic":
            params = binding.get("params") or {}
            return spec.fn(conn, params, period_range)
        if binding.get("mode") == "advanced":
            if spec.advanced_fn is None:
                raise AppError(
                    "Handler does not support advanced binding",
                    status_code=400,
                    code="report_binding_mode_unsupported",
                )
            return spec.advanced_fn(conn, spec, binding.get("conditions") or {}, period_range)
        else:
            raise AppError(
                "Unsupported binding mode",
                status_code=400,
                code="report_binding_mode_unsupported",
            )
