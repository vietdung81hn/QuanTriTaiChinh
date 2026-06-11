from __future__ import annotations

from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, model_validator


# ---- Row format config ----

class RowFormatConfig(BaseModel):
    bold: bool = False
    font_size: int | None = None
    text_align: Literal["left", "center", "right"] = "left"
    bg_color: str | None = None


# ---- Account config item (for data rows) ----

class AccountConfigItem(BaseModel):
    account_code: str
    side: Literal["debit", "credit", "net"]
    sign: Literal[1, -1] = 1
    expense_item_id: str | None = None
    expense_item_name: str | None = None
    include_children: bool = False
    exclude_corr: list[str] = []  # mã TK đối ứng cần loại trừ (vd ["911", "421"])


# ---- Plan ----

class FinancialPlanOut(BaseModel):
    id: str
    year: int
    tax_rate: Decimal


class FinancialPlanCreate(BaseModel):
    year: int
    tax_rate: Decimal = Decimal("20.00")


class FinancialPlanPatch(BaseModel):
    tax_rate: Decimal | None = None


# ---- Rows (output) ----

class FinancialRowBase(BaseModel):
    id: str
    sort_order: int
    name: str
    row_format: RowFormatConfig | None = None
    flow_type: Literal["thu", "chi"] | None = None


class FinancialHeaderRowOut(FinancialRowBase):
    row_type: Literal["header"]


class FinancialDataRowOut(FinancialRowBase):
    row_type: Literal["data"]
    account_config: list[AccountConfigItem]
    plan: dict[int, Decimal]
    actual: dict[int, Decimal]
    cost_type: str | None = None
    plan_formulas: dict[int, str] = {}


class FinancialFormulaRowOut(FinancialRowBase):
    row_type: Literal["formula"]
    formula: str
    plan: dict[int, Decimal]
    actual: dict[int, Decimal]


FinancialRowOut = FinancialHeaderRowOut | FinancialDataRowOut | FinancialFormulaRowOut


class FinancialPlanWithRowsOut(BaseModel):
    id: str
    year: int
    tax_rate: Decimal
    rows: list[FinancialRowOut]


# ---- Rows (input for save/create) ----

class FinancialHeaderRowIn(BaseModel):
    id: str | None = None
    row_type: Literal["header"]
    sort_order: int
    name: str
    row_format: RowFormatConfig | None = None
    flow_type: Literal["thu", "chi"] | None = None


class FinancialDataRowIn(BaseModel):
    id: str | None = None
    row_type: Literal["data"]
    sort_order: int
    name: str
    account_config: list[AccountConfigItem] = []
    plan: dict[int, Decimal] = {}
    plan_formulas: dict[int, str] = {}
    row_format: RowFormatConfig | None = None
    flow_type: Literal["thu", "chi"] | None = None
    cost_type: str | None = None


class FinancialFormulaRowIn(BaseModel):
    id: str | None = None
    row_type: Literal["formula"]
    sort_order: int
    name: str
    formula: str = ""
    row_format: RowFormatConfig | None = None
    flow_type: Literal["thu", "chi"] | None = None


FinancialRowIn = FinancialHeaderRowIn | FinancialDataRowIn | FinancialFormulaRowIn


class FinancialPlanSaveRequest(BaseModel):
    year: int
    tax_rate: Decimal = Decimal("20.00")
    rows: list[FinancialRowIn]


# ---- Plan range (khoảng tháng→tháng, có thể vắt qua nhiều năm) ----
# Các ô (plan/actual/plan_formulas) keyed theo period_key = year*100 + month (vd 202510).

class FinancialPlanRangeOut(BaseModel):
    from_year: int
    from_month: int
    to_year: int
    to_month: int
    tax_rate: Decimal
    rows: list[FinancialRowOut]


class FinancialPlanRangeSaveRequest(BaseModel):
    from_year: int
    from_month: int
    to_year: int
    to_month: int
    tax_rate: Decimal = Decimal("20.00")
    rows: list[FinancialRowIn]

    @model_validator(mode="after")
    def _check_range(self) -> "FinancialPlanRangeSaveRequest":
        if (self.from_year, self.from_month) > (self.to_year, self.to_month):
            raise ValueError("from_year/month must be <= to_year/month")
        return self


# ---- Reorder ----

class RowReorderItem(BaseModel):
    id: str
    sort_order: int


# ---- Scenario ----

class FinancialScenarioOut(BaseModel):
    id: str
    plan_id: str
    name: str
    base_type: str
    adj_revenue: Decimal | None = None
    adj_cogs: Decimal | None = None
    adj_opex: Decimal | None = None
    adj_fin_income: Decimal | None = None
    adj_fin_expense: Decimal | None = None


class FinancialScenarioCreate(BaseModel):
    name: str = "Kịch bản"
    base_type: Literal["plan", "actual"] = "plan"
    adj_revenue: Decimal | None = None
    adj_cogs: Decimal | None = None
    adj_opex: Decimal | None = None
    adj_fin_income: Decimal | None = None
    adj_fin_expense: Decimal | None = None


class FinancialScenarioPatch(BaseModel):
    name: str | None = None
    base_type: Literal["plan", "actual"] | None = None
    adj_revenue: Decimal | None = None
    adj_cogs: Decimal | None = None
    adj_opex: Decimal | None = None
    adj_fin_income: Decimal | None = None
    adj_fin_expense: Decimal | None = None


# ---- Account lookup ----

class AccountInfo(BaseModel):
    account_number: str
    account_name: str


class CorrespondingAccountInfo(BaseModel):
    corr_account: str
    debit: float
    credit: float


# ---- Expense item lookup ----

class ExpenseItemInfo(BaseModel):
    id: str
    code: str
    name: str
    parent_id: str | None = None


# ---- Dashboard ----

class FlowRowSummary(BaseModel):
    name: str
    plan: dict[int, Decimal]
    actual: dict[int, Decimal]
    plan_total: Decimal
    actual_total: Decimal
    achievement_pct: Decimal


class MonthlyFlowPoint(BaseModel):
    year: int
    month: int
    thu_plan: Decimal
    thu_actual: Decimal
    chi_plan: Decimal
    chi_actual: Decimal
    net_plan: Decimal
    net_actual: Decimal


class DashboardOut(BaseModel):
    plan_id: str
    thu_rows: list[FlowRowSummary]
    chi_rows: list[FlowRowSummary]
    total_thu_plan: Decimal
    total_thu_actual: Decimal
    total_chi_plan: Decimal
    total_chi_actual: Decimal
    net_plan: Decimal
    net_actual: Decimal
    monthly: list[MonthlyFlowPoint]


# ---- Break-even ----

class CostBreakdownItem(BaseModel):
    name: str
    amount: Decimal
    pct: Decimal


class BreakEvenMonthPoint(BaseModel):
    month: int
    revenue_plan: Decimal
    revenue_actual: Decimal
    cumulative_plan: Decimal
    cumulative_actual: Decimal
    bep: Decimal


class SensitivityRow(BaseModel):
    fc_adj_pct: int
    bep: Decimal


class BreakEvenOut(BaseModel):
    plan_id: str
    bep: Decimal
    mos_pct: Decimal | None
    actual_ytd: Decimal
    status: Literal["achieved", "not_achieved", "no_data"]
    fc_annual: Decimal
    vc_annual: Decimal
    vc_ratio: Decimal
    cumulative_monthly: list[BreakEvenMonthPoint]
    fc_breakdown: list[CostBreakdownItem]
    vc_breakdown: list[CostBreakdownItem]
    sensitivity: list[SensitivityRow]
