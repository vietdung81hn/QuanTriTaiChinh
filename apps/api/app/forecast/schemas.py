from __future__ import annotations

from decimal import Decimal
from typing import Annotated, Literal

from pydantic import BaseModel, Field, model_validator


class ListItemInfo(BaseModel):
    list_item_id: str
    list_item_code: str
    list_item_name: str


class ForecastDataRowOut(BaseModel):
    id: str
    sort_order: int
    row_type: Literal["data"]
    list_item_id: str
    list_item_name: str
    amounts: dict[int, Decimal]   # period_key (YYYYMM) → planned (cached value)
    actuals: dict[int, Decimal]   # period_key (YYYYMM) → actual
    formulas: dict[int, str] = {}  # period_key → Excel formula "=…" for KH cells
    flow_type: str | None = None


class ForecastSumRowOut(BaseModel):
    id: str
    sort_order: int
    row_type: Literal["sum"]
    label: str
    use_range: bool
    excluded_row_ids: list[str]
    flow_type: str | None = None


class ForecastFormulaRowOut(BaseModel):
    id: str
    sort_order: int
    row_type: Literal["formula"]
    label: str
    formula: str
    flow_type: str | None = None


class ForecastCustomRowOut(BaseModel):
    id: str
    sort_order: int
    row_type: Literal["custom"]
    label: str
    amounts: dict[int, Decimal] = {}
    formulas: dict[int, str] = {}
    actuals: dict[int, Decimal] = {}          # period_key → manual TT value
    actual_formulas: dict[int, str] = {}      # period_key → Excel formula for TT cell
    flow_type: str | None = None


ForecastRowOut = Annotated[
    ForecastDataRowOut | ForecastSumRowOut | ForecastFormulaRowOut | ForecastCustomRowOut,
    Field(discriminator="row_type"),
]


class ForecastPlanOut(BaseModel):
    start_year: int
    start_month: int
    end_year: int
    end_month: int
    rows: list[ForecastRowOut]


# ---- Save payload ----

class ForecastDataRowIn(BaseModel):
    id: str | None = None
    row_type: Literal["data"]
    sort_order: int
    list_item_id: str
    list_item_name: str
    amounts: dict[int, Decimal]   # period_key (YYYYMM) → planned_amount (cached value)
    formulas: dict[int, str] = {}  # period_key → Excel formula "=…" for KH cells
    flow_type: str | None = None


class ForecastSumRowIn(BaseModel):
    id: str | None = None
    row_type: Literal["sum"]
    sort_order: int
    label: str
    use_range: bool = True
    excluded_row_ids: list[str] = []
    flow_type: str | None = None


class ForecastFormulaRowIn(BaseModel):
    id: str | None = None
    row_type: Literal["formula"]
    sort_order: int
    label: str
    formula: str = ""
    flow_type: str | None = None


class ForecastCustomRowIn(BaseModel):
    id: str | None = None
    row_type: Literal["custom"]
    sort_order: int
    label: str
    amounts: dict[int, Decimal] = {}
    formulas: dict[int, str] = {}
    actuals: dict[int, Decimal] = {}          # period_key → manual TT value
    actual_formulas: dict[int, str] = {}      # period_key → Excel formula for TT cell
    flow_type: str | None = None


ForecastRowIn = Annotated[
    ForecastDataRowIn | ForecastSumRowIn | ForecastFormulaRowIn | ForecastCustomRowIn,
    Field(discriminator="row_type"),
]


class ForecastPlanSaveRequest(BaseModel):
    start_year: int
    start_month: int
    end_year: int
    end_month: int
    rows: list[ForecastRowIn]

    @model_validator(mode="after")
    def check_range(self) -> "ForecastPlanSaveRequest":
        if (self.start_year, self.start_month) > (self.end_year, self.end_month):
            raise ValueError("start_year/month must be <= end_year/month")
        return self
