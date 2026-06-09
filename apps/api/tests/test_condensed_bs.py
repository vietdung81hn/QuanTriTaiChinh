from __future__ import annotations

from datetime import datetime, timezone
from decimal import Decimal

from app.financial_statements import condensed_bs as condensed_mod
from app.financial_statements.schemas import (
    FinancialStatementCode,
    FinancialStatementReport,
    FinancialStatementRow,
    FinancialStatementSource,
)


def _b01a(rows: list[tuple[str, Decimal]]) -> FinancialStatementReport:
    code = FinancialStatementCode.B01A_DNN
    return FinancialStatementReport(
        report_code=code,
        title="t",
        subtitle="s",
        columns=[],
        rows=[
            FinancialStatementRow(
                key=f"{code.value}-{c}", kind="detail", level=0, label="", code=c,
                values={"ending_amount": v},
            )
            for c, v in rows
        ],
        source=FinancialStatementSource(procedure="p", generated_at=datetime.now(timezone.utc)),
    )


def test_compute_period_codes_derived_and_proportions():
    b01a = _b01a(
        [
            ("100", Decimal("700")),
            ("110", Decimal("70")),
            ("130", Decimal("630")),
            ("200", Decimal("300")),
            ("270", Decimal("1000")),
            ("300", Decimal("650")),
            ("310", Decimal("650")),
            ("311", Decimal("400")),
            ("320", Decimal("100")),  # -> "Nợ định kỳ" = 650 - 400 - 100 = 150
            ("400", Decimal("350")),
            ("410", Decimal("350")),
            ("411", Decimal("500")),
            ("412", Decimal("0")),
            ("415", Decimal("0")),  # -> "Lợi nhuận giữ lại" = 350 - 500 - 0 - 0 = -150
            ("440", Decimal("1000")),
        ]
    )

    r = condensed_mod.compute_period(b01a)

    # Code lines pull straight from the map.
    assert r["110"]["amount"] == Decimal("70")
    assert r["311"]["amount"] == Decimal("400")
    # Derived buckets.
    assert r["31x"]["amount"] == Decimal("150")  # 650 - 400 - 100
    assert r["41x"]["amount"] == Decimal("-150")  # 350 - 500 - 0 - 0
    # Asset proportions use Total Assets (270); source proportions use Total Resources (440).
    assert r["130"]["pct"] == Decimal("630") / Decimal("1000")
    assert r["310"]["pct"] == Decimal("650") / Decimal("1000")
    assert r["410"]["pct"] == Decimal("350") / Decimal("1000")
    # Section totals are 100% of their own denominator.
    assert r["270"]["pct"] == Decimal("1")
    assert r["440"]["pct"] == Decimal("1")


def test_compute_period_rebuilds_totals_from_components():
    # Source omits grand-total rows 270/440 (as the real tenant data does); they must
    # be rebuilt from components so proportions still compute.
    b01a = _b01a(
        [
            ("110", Decimal("70")),
            ("130", Decimal("630")),
            ("200", Decimal("300")),
            ("410", Decimal("350")),
        ]
    )
    r = condensed_mod.compute_period(b01a)
    assert r["100"]["amount"] == Decimal("700")  # 70 + 630
    assert r["270"]["amount"] == Decimal("1000")  # 700 + 200
    assert r["440"]["amount"] == Decimal("350")  # 0 liabilities + 350 equity
    assert r["130"]["pct"] == Decimal("630") / Decimal("1000")
    assert r["410"]["pct"] == Decimal("350") / Decimal("350")  # 100%


def test_compute_period_zero_denominator_returns_none():
    b01a = _b01a([])  # empty report -> Total Assets / Total Resources are 0
    r = condensed_mod.compute_period(b01a)
    assert r["110"]["amount"] == Decimal("0")
    assert r["110"]["pct"] is None
    assert r["410"]["pct"] is None
