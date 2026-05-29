"""Excel import for debt plans.

Expected columns (header row 1):
  A: Loại        (Phải thu | Phải trả | receivable | payable)
  B: Mã đối tượng  (AccountObjectCode — sẽ tự tra ID nếu cung cấp ID thì dùng ID)
  C: Tên đối tượng (snapshot — optional)
  D: Mã hạng mục   (ExpenseItemCode — optional)
  E: Nội dung
  F: Mã tham chiếu
  G: Tiền tệ       (default VND)
  H: Số tiền nguyên tệ
  I: Tỷ giá        (default 1)
  J: Ngày phát sinh (YYYY-MM-DD hoặc DD/MM/YYYY)
  K: Ngày đến hạn
  L: Ghi chú
"""

from __future__ import annotations

import io
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from typing import Any

from app.core.errors import AppError


def _to_str(v: Any) -> str:
    if v is None:
        return ""
    return str(v).strip()


def _to_decimal(v: Any) -> Decimal:
    if v in (None, ""):
        return Decimal("0")
    try:
        return Decimal(str(v).replace(",", ""))
    except InvalidOperation:
        return Decimal("0")


def _to_date(v: Any) -> date | None:
    if v in (None, ""):
        return None
    if isinstance(v, datetime):
        return v.date()
    if isinstance(v, date):
        return v
    s = str(v).strip()
    for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%d-%m-%Y", "%m/%d/%Y"):
        try:
            return datetime.strptime(s, fmt).date()
        except ValueError:
            continue
    return None


def _normalize_plan_type(v: str) -> str | None:
    s = (v or "").strip().lower()
    if s in ("receivable", "phải thu", "phai thu", "thu"):
        return "receivable"
    if s in ("payable", "phải trả", "phai tra", "trả", "tra"):
        return "payable"
    return None


def parse_excel(content: bytes) -> tuple[list[dict], list[dict]]:
    """Return (rows, errors) where rows is the list of validated dicts ready to feed
    into DebtPlanCreate."""
    try:
        import openpyxl
        wb = openpyxl.load_workbook(io.BytesIO(content), data_only=True)
        ws = wb.active
    except Exception:
        raise AppError("File không hợp lệ hoặc không đúng định dạng xlsx", status_code=400, code="invalid_file")

    all_rows = list(ws.iter_rows(values_only=True))
    if not all_rows:
        return [], []

    rows: list[dict] = []
    errors: list[dict] = []
    for idx, raw in enumerate(all_rows[1:], start=2):
        cells = list(raw) + [None] * 12
        if not any(_to_str(c) for c in cells[:8]):
            continue  # blank row

        plan_type = _normalize_plan_type(_to_str(cells[0]))
        if not plan_type:
            errors.append({"row": idx, "message": f"Loại '{cells[0]}' không hợp lệ (cần Phải thu/Phải trả)"})
            continue
        account_object_code = _to_str(cells[1])
        if not account_object_code:
            errors.append({"row": idx, "message": "Thiếu mã đối tượng"})
            continue
        description = _to_str(cells[4])
        if not description:
            errors.append({"row": idx, "message": "Thiếu nội dung"})
            continue
        amount_original = _to_decimal(cells[7])
        if amount_original <= 0:
            errors.append({"row": idx, "message": "Số tiền phải > 0"})
            continue
        issue_date = _to_date(cells[9])
        due_date = _to_date(cells[10])
        if not issue_date or not due_date:
            errors.append({"row": idx, "message": "Ngày phát sinh/đến hạn không hợp lệ"})
            continue
        if due_date < issue_date:
            errors.append({"row": idx, "message": "Ngày đến hạn không thể trước ngày phát sinh"})
            continue

        exchange_rate = _to_decimal(cells[8]) or Decimal("1")
        if exchange_rate <= 0:
            exchange_rate = Decimal("1")

        rows.append({
            "plan_type": plan_type,
            "account_object_code": account_object_code,
            "account_object_name": _to_str(cells[2]) or None,
            "expense_item_code": _to_str(cells[3]) or None,
            "description": description,
            "ref_code": _to_str(cells[5]) or None,
            "currency": (_to_str(cells[6]) or "VND").upper(),
            "amount_original": amount_original,
            "exchange_rate": exchange_rate,
            "issue_date": issue_date,
            "due_date": due_date,
            "note": _to_str(cells[11]) or None,
        })

    return rows, errors
