from datetime import datetime
from decimal import Decimal
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel


class ReportCreate(BaseModel):
    key: str
    name: str
    scope: Literal["global", "tenant"] = "tenant"
    required_permission: str = "report_builder.view"
    definition: dict[str, Any]


class ReportUpdate(BaseModel):
    name: str | None = None
    required_permission: str | None = None
    definition: dict[str, Any] | None = None


class ReportRead(BaseModel):
    id: UUID
    tenant_id: UUID | None
    key: str
    name: str
    scope: str
    required_permission: str
    version: int

    model_config = {"from_attributes": True}


class ReportDefinition(ReportRead):
    definition: dict[str, Any]


class ReportPermissionGrant(BaseModel):
    permission_key: str
    role_id: UUID | None = None
    user_id: UUID | None = None


class SupplementalDataUpsert(BaseModel):
    scope: Literal["period", "row"]
    period: str | None = None
    row_key: str | None = None
    data: dict[str, Any]


class SupplementalDataRead(BaseModel):
    id: UUID
    tenant_id: UUID
    report_key: str
    scope: str
    period: str
    row_key: str
    data: dict[str, Any]
    created_by: UUID
    updated_by: UUID | None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


# ---- Report builder: dataset handler specs ----


class ParamSpecOut(BaseModel):
    key: str
    label: str
    type: str
    required: bool
    enum_values: list[str]
    default: Any = None


class FilterDimensionOut(BaseModel):
    key: str
    label: str
    type: str
    like_allowed: bool


class MeasureSpecOut(BaseModel):
    key: str
    label: str


class HandlerSpecOut(BaseModel):
    key: str
    name: str
    required_permission: str
    source: str
    param_specs: list[ParamSpecOut]
    dimensions: list[FilterDimensionOut]
    aggregates: list[str]
    measures: list[MeasureSpecOut]


# ---- Report builder: plan_table run output ----


class GridRowOut(BaseModel):
    key: str
    kind: Literal["group", "bound", "manual", "formula"]
    label: str
    format: dict[str, Any] = {}
    cells: dict[int, Decimal] = {}
    # Per-cell Excel formulas for manual rows (period_key -> "=..."); evaluated on the frontend.
    cell_formulas: dict[int, str] = {}
    # Row-level formula for formula-kind rows; evaluated on the frontend.
    formula: str | None = None


class ReportRunOut(BaseModel):
    report_key: str
    start_year: int
    start_month: int
    end_year: int
    end_month: int
    rows: list[GridRowOut]


# ---- Report builder: editable grid cells (manual + formula) ----


class GridCellUpsert(BaseModel):
    row_key: str
    year: int
    month: int
    value: Decimal = Decimal("0")
    formula: str | None = None


class GridSaveRequest(BaseModel):
    start_year: int
    start_month: int
    end_year: int
    end_month: int
    cells: list[GridCellUpsert] = []


class GridCellOut(BaseModel):
    row_key: str
    year: int
    month: int
    value: Decimal
    formula: str | None = None

    model_config = {"from_attributes": True}
