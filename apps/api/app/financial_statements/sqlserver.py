from __future__ import annotations

from collections import Counter
from datetime import date, datetime, timezone
from decimal import Decimal
from typing import Any
from uuid import UUID

from app.core.errors import AppError
from app.financial_statements.schemas import (
    FinancialStatementCatalog,
    FinancialStatementCatalogItem,
    FinancialStatementCode,
    FinancialStatementColumn,
    FinancialStatementFilters,
    FinancialStatementReport,
    FinancialStatementRow,
    FinancialStatementSource,
)


_TITLES: dict[FinancialStatementCode, str] = {
    FinancialStatementCode.B01A_DNN: "Bao cao tinh hinh tai chinh",
    FinancialStatementCode.B02_DNN: "Bao cao ket qua hoat dong kinh doanh",
    FinancialStatementCode.B03_DNN: "Bao cao luu chuyen tien te",
    FinancialStatementCode.F01_DNN: "Bang can doi tai khoan",
}

_REPORT_TYPES: dict[FinancialStatementCode, str] = {
    FinancialStatementCode.B01A_DNN: "1",
    FinancialStatementCode.B02_DNN: "2",
    FinancialStatementCode.B03_DNN: "3",
    FinancialStatementCode.F01_DNN: "4",
}


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _rows_from_cursor(cursor: Any) -> list[dict[str, Any]]:
    columns = [col[0] for col in cursor.description or []]
    return [dict(zip(columns, row)) for row in cursor.fetchall()]


def _execute_rows(conn: Any, sql: str, params: tuple[Any, ...]) -> list[dict[str, Any]]:
    cursor = conn.cursor()
    try:
        cursor.execute(sql, params)
        if not cursor.description:
            return []
        return _rows_from_cursor(cursor)
    except AppError:
        raise
    except Exception as exc:
        code = _classify_sql_error(exc)
        raise AppError("SQL Server report query failed", status_code=502, code=code) from None
    finally:
        cursor.close()


def _classify_sql_error(exc: Exception) -> str:
    raw = str(exc).lower()
    if "timeout" in raw:
        return "datasource_timeout"
    if "execute permission was denied" in raw or "permission" in raw:
        return "permission_denied"
    if "could not find stored procedure" in raw or "invalid object name" in raw:
        return "procedure_not_supported"
    return "datasource_connection_failed"


def _to_datetime(value: date) -> datetime:
    return datetime(value.year, value.month, value.day)


def _uuid_or_none(value: UUID | None) -> str | None:
    return str(value) if value is not None else None


def _as_decimal(value: Any) -> Decimal:
    if value is None:
        return Decimal("0")
    if isinstance(value, Decimal):
        return value
    return Decimal(str(value))


def _as_bool(value: Any) -> bool:
    return bool(value) if value is not None else False


def _text(value: Any) -> str | None:
    if value is None:
        return None
    return str(value)


def _visible(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [row for row in rows if not _as_bool(row.get("Hidden"))]


def _row_kind(row: dict[str, Any], label: str, code: str | None) -> str:
    if _as_bool(row.get("IsBold")) and (not code or label.isupper() or label[:3].upper() in {"A. ", "B. ", "I. "}):
        return "section"
    if _as_bool(row.get("IsBold")):
        return "total"
    return "detail"


def _statement_level(label: str) -> int:
    stripped = label.strip()
    if not stripped:
        return 0
    if stripped[:2].upper() in {"A.", "B.", "C.", "D."}:
        return 0
    if stripped[:4].upper().startswith(("I.", "II.", "III.", "IV.", "V.")):
        return 0
    if stripped[0].isdigit():
        return 1
    if stripped.startswith("-"):
        return 2
    return 0


def _account_level(row: dict[str, Any]) -> int:
    grade = row.get("Grade")
    if grade is not None:
        try:
            return max(int(grade) - 1, 0)
        except (TypeError, ValueError):
            pass
    account_number = str(row.get("AccountNumber") or "")
    return max(len(account_number) - 3, 0)


def _statement_columns(code: FinancialStatementCode) -> list[FinancialStatementColumn]:
    if code == FinancialStatementCode.B01A_DNN:
        return [
            FinancialStatementColumn(key="label", label="Chi tieu", width=360),
            FinancialStatementColumn(key="code", label="Ma so", width=80),
            FinancialStatementColumn(key="note", label="Thuyet minh", width=110),
            FinancialStatementColumn(key="ending_amount", label="So cuoi nam", type="amount", width=170, align="right"),
            FinancialStatementColumn(key="beginning_amount", label="So dau nam", type="amount", width=170, align="right"),
        ]
    if code in {FinancialStatementCode.B02_DNN, FinancialStatementCode.B03_DNN}:
        return [
            FinancialStatementColumn(key="label", label="Chi tieu", width=360),
            FinancialStatementColumn(key="code", label="Ma so", width=80),
            FinancialStatementColumn(key="note", label="Thuyet minh", width=110),
            FinancialStatementColumn(key="current_year", label="Nam nay", type="amount", width=170, align="right"),
            FinancialStatementColumn(key="previous_year", label="Nam truoc", type="amount", width=170, align="right"),
        ]
    return [
        FinancialStatementColumn(key="account_number", label="So tai khoan", width=120),
        FinancialStatementColumn(key="label", label="Ten tai khoan", width=300),
        FinancialStatementColumn(key="opening_debit", label="No", type="amount", width=150, align="right", group="Dau ky"),
        FinancialStatementColumn(key="opening_credit", label="Co", type="amount", width=150, align="right", group="Dau ky"),
        FinancialStatementColumn(key="arising_debit", label="No", type="amount", width=150, align="right", group="Phat sinh"),
        FinancialStatementColumn(key="arising_credit", label="Co", type="amount", width=150, align="right", group="Phat sinh"),
        FinancialStatementColumn(key="closing_debit", label="No", type="amount", width=150, align="right", group="Cuoi ky"),
        FinancialStatementColumn(key="closing_credit", label="Co", type="amount", width=150, align="right", group="Cuoi ky"),
    ]


def _normalize_statement_rows(
    code: FinancialStatementCode, rows: list[dict[str, Any]]
) -> list[FinancialStatementRow]:
    target_report_type = _REPORT_TYPES[code]
    normalized: list[FinancialStatementRow] = []
    for index, row in enumerate(_visible(rows), start=1):
        if str(row.get("ReportType")) != target_report_type:
            continue
        label = str(row.get("ItemName") or "")
        item_code = _text(row.get("ItemCode"))
        if code == FinancialStatementCode.B01A_DNN:
            values = {
                "ending_amount": _as_decimal(row.get("Amount")),
                "beginning_amount": _as_decimal(row.get("PrevAmount")),
            }
        else:
            values = {
                "current_year": _as_decimal(row.get("Amount")),
                "previous_year": _as_decimal(row.get("PrevAmount")),
            }
        normalized.append(
            FinancialStatementRow(
                key=f"{code.value}-{row.get('ItemID') or index}",
                kind=_row_kind(row, label, item_code),  # type: ignore[arg-type]
                level=_statement_level(label),
                label=label,
                code=item_code,
                note=_text(row.get("Description")),
                values=values,
                source={
                    "report_type": _text(row.get("ReportType")),
                    "item_index": row.get("ItemIndex"),
                    "is_bold": _as_bool(row.get("IsBold")),
                    "is_italic": _as_bool(row.get("IsItalic")),
                },
            )
        )
    return normalized


def _normalize_f01_rows(rows: list[dict[str, Any]]) -> list[FinancialStatementRow]:
    normalized: list[FinancialStatementRow] = []
    for index, row in enumerate(rows, start=1):
        label = str(row.get("AccountName") or "")
        account_number = _text(row.get("AccountNumber"))
        is_parent = _as_bool(row.get("IsParent"))
        normalized.append(
            FinancialStatementRow(
                key=f"F01-DNN-{row.get('AccountID') or account_number or index}",
                kind="section" if is_parent else "detail",
                level=_account_level(row),
                label=label,
                account_number=account_number,
                values={
                    "opening_debit": _as_decimal(row.get("OpeningDebitAmount")),
                    "opening_credit": _as_decimal(row.get("OpeningCreditAmount")),
                    "arising_debit": _as_decimal(row.get("DebitAmount")),
                    "arising_credit": _as_decimal(row.get("CreditAmount")),
                    "closing_debit": _as_decimal(row.get("ClosingDebitAmount")),
                    "closing_credit": _as_decimal(row.get("ClosingCreditAmount")),
                },
                source={
                    "account_kind": row.get("AccountKind"),
                    "account_category_kind": row.get("AccountCategoryKind"),
                    "grade": row.get("Grade"),
                    "is_parent": is_parent,
                },
            )
        )
    return normalized


def _subtitle(filters: FinancialStatementFilters) -> str:
    start = filters.effective_from_date
    end = filters.effective_to_date
    if start == date(filters.year, 1, 1) and end == date(filters.year, 12, 31):
        return f"Nam {filters.year}"
    return f"Tu ngay {start.isoformat()} den ngay {end.isoformat()}"


def get_catalog(conn: Any) -> FinancialStatementCatalog:
    rows = _execute_rows(
        conn,
        "EXEC dbo.Proc_GL_SelectAll_FRReportList @BranchID = ?, @DisplayOnBook = ?",
        (None, 0),
    )
    counts: Counter[FinancialStatementCode] = Counter()
    for row in rows:
        counts[FinancialStatementCode.B01A_DNN] += 1
        if _as_bool(row.get("IsIncludedB02")):
            counts[FinancialStatementCode.B02_DNN] += 1
        if _as_bool(row.get("IsIncludedB03")):
            counts[FinancialStatementCode.B03_DNN] += 1
        if _as_bool(row.get("IsIncludedF01")):
            counts[FinancialStatementCode.F01_DNN] += 1

    # The source table stores saved report instances. Live generation still works when
    # no saved rows exist, so the four approved tabs remain available.
    return FinancialStatementCatalog(
        items=[
            FinancialStatementCatalogItem(
                code=code,
                title=_TITLES[code],
                available=True,
                source_report_type=_REPORT_TYPES[code],
                saved_report_count=counts[code],
            )
            for code in FinancialStatementCode
        ]
    )


def run_report(
    conn: Any, code: FinancialStatementCode, filters: FinancialStatementFilters
) -> FinancialStatementReport:
    if code == FinancialStatementCode.F01_DNN:
        rows = _execute_rows(
            conn,
            """
            EXEC dbo.Proc_GL_CreateFRF01ReportDetail
                @BranchID = ?,
                @IncludeDependentBranch = ?,
                @FromDate = ?,
                @ToDate = ?,
                @IsBalanceBothSide = ?,
                @Reftype = ?,
                @IsSimilarBranch = ?,
                @IsWorkingWithManagementBook = ?
            """,
            (
                _uuid_or_none(filters.branch_id),
                filters.include_dependent_branch,
                _to_datetime(filters.effective_from_date),
                _to_datetime(filters.effective_to_date),
                filters.is_balance_both_side,
                0,
                filters.is_similar_branch,
                filters.is_working_with_management_book,
            ),
        )
        normalized_rows = _normalize_f01_rows(rows)
        procedure = "Proc_GL_CreateFRF01ReportDetail"
        report_type = "4"
    else:
        # MISA RefType for the financial-result proc. B02-DNN needs 4050 so the proc
        # splits gross revenue (ma 01) and revenue deductions (ma 02) per TK 511
        # sub-account the way MISA's desktop report does. With RefType=0 the proc
        # collapses them (ma 01 = net revenue, ma 02 = 0) for companies that book
        # deductions on No 511 instead of TK 521. B03-DNN is unaffected (identical
        # output); B01a-DNN must stay 0 (4050 drops rows there).
        reftype = 4050 if code == FinancialStatementCode.B02_DNN else 0
        rows = _execute_rows(
            conn,
            """
            EXEC dbo.Proc_GL_CreateFRReportDetail
                @BranchID = ?,
                @IncludeDependentBranch = ?,
                @FromDate = ?,
                @ToDate = ?,
                @PrevFromDate = ?,
                @PrevToDate = ?,
                @IsIncludedB02 = ?,
                @ISIncludedB03 = ?,
                @IsIncludedB03Indirect = ?,
                @Reftype = ?,
                @IsSimilarBranch = ?,
                @IsWorkingWithManagementBook = ?,
                @IsSummaryCreatedFromBranch = ?,
                @IsB01bDNN = ?,
                @IsPrintByYear = ?,
                @FistDayOfFromdateFiscalYear = ?
            """,
            (
                _uuid_or_none(filters.branch_id),
                filters.include_dependent_branch,
                _to_datetime(filters.effective_from_date),
                _to_datetime(filters.effective_to_date),
                _to_datetime(filters.previous_from_date),
                _to_datetime(filters.previous_to_date),
                code == FinancialStatementCode.B02_DNN,
                code == FinancialStatementCode.B03_DNN,
                False,
                reftype,
                filters.is_similar_branch,
                filters.is_working_with_management_book,
                False,
                False,
                False,
                datetime(filters.year, 1, 1),
            ),
        )
        normalized_rows = _normalize_statement_rows(code, rows)
        procedure = "Proc_GL_CreateFRReportDetail"
        report_type = _REPORT_TYPES[code]

    return FinancialStatementReport(
        report_code=code,
        title=_TITLES[code],
        subtitle=_subtitle(filters),
        method_note="Theo phuong phap truc tiep" if code == FinancialStatementCode.B03_DNN else None,
        columns=_statement_columns(code),
        rows=normalized_rows,
        source=FinancialStatementSource(
            procedure=procedure,
            generated_at=_utcnow(),
            report_type=report_type,
        ),
    )

