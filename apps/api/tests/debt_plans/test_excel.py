"""Tests for the Excel parser."""

from __future__ import annotations

import io
from datetime import date
from decimal import Decimal

import openpyxl

from app.debt_plans.excel import parse_excel


def _build_xlsx(rows: list[list]) -> bytes:
    wb = openpyxl.Workbook()
    ws = wb.active
    headers = [
        "Loại", "Mã đối tượng", "Tên đối tượng", "Mã hạng mục",
        "Nội dung", "Mã tham chiếu", "Tiền tệ", "Số tiền nguyên tệ",
        "Tỷ giá", "Ngày phát sinh", "Ngày đến hạn", "Ghi chú",
    ]
    ws.append(headers)
    for r in rows:
        ws.append(r)
    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def test_parse_valid_row() -> None:
    content = _build_xlsx([
        ["Phải thu", "KH001", "Khách A", None, "Doanh thu", "INV-1", "VND",
         1000000, 1, date(2026, 5, 1), date(2026, 5, 31), "ghi chú"],
    ])
    rows, errors = parse_excel(content)
    assert len(rows) == 1
    assert errors == []
    row = rows[0]
    assert row["plan_type"] == "receivable"
    assert row["amount_original"] == Decimal("1000000")
    assert row["due_date"] == date(2026, 5, 31)


def test_parse_collects_errors() -> None:
    content = _build_xlsx([
        ["Loại sai", "KH001", "", None, "ND", None, "VND", 100, 1, date(2026, 5, 1), date(2026, 5, 31), None],
        ["Phải trả", "", "", None, "ND", None, "VND", 100, 1, date(2026, 5, 1), date(2026, 5, 31), None],
        ["Phải trả", "NCC001", "", None, "", None, "VND", 100, 1, date(2026, 5, 1), date(2026, 5, 31), None],
        ["Phải trả", "NCC001", "", None, "ND", None, "VND", 0, 1, date(2026, 5, 1), date(2026, 5, 31), None],
        ["Phải trả", "NCC001", "", None, "ND", None, "VND", 100, 1, date(2026, 5, 31), date(2026, 5, 1), None],
    ])
    rows, errors = parse_excel(content)
    assert rows == []
    assert len(errors) == 5
