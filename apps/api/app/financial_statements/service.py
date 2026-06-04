from __future__ import annotations

from typing import Any

from app.financial_statements import sqlserver
from app.financial_statements.schemas import (
    FinancialStatementCatalog,
    FinancialStatementCode,
    FinancialStatementFilters,
    FinancialStatementReport,
)


def get_catalog(conn: Any) -> FinancialStatementCatalog:
    return sqlserver.get_catalog(conn)


def run_report(
    conn: Any, code: FinancialStatementCode, filters: FinancialStatementFilters
) -> FinancialStatementReport:
    return sqlserver.run_report(conn, code, filters)

