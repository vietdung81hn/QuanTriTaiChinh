"""
Import Marketting.xlsx into PostgreSQL app_portfolio + app_monthly_performance.

Usage:
    python tools/import_marketing_excel.py Marketting.xlsx --tenant-id <uuid>
    python tools/import_marketing_excel.py Marketting.xlsx --tenant-id <uuid> --dry-run

Reads sheet T5 (latest operational sheet). Falls back to first operational-looking
sheet if T5 is not found.

Column mapping (T5 sheet):
  Col B  = App code (e.g. "CPK", "AUTH")
  Col C  = Category string (e.g. "1. IAP Thuần")
  Col E  = Jan 2023 revenue  (first monthly column)
  Col AZ = Dec 2026 revenue  (last monthly column, index 51)

Revenue rows are identified by having a code in col B and a numeric category in col C.
Summary/header rows (totals, blank code) are skipped.
"""
from __future__ import annotations

import argparse
import os
import sys

# Force UTF-8 output on Windows consoles
if sys.stdout.encoding and sys.stdout.encoding.lower() != "utf-8":
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if sys.stderr.encoding and sys.stderr.encoding.lower() != "utf-8":
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")
from decimal import Decimal, InvalidOperation
from uuid import UUID, uuid4

# --- Column constants (0-based index) ---
COL_CODE = 1        # B
COL_CATEGORY = 2    # C
COL_REV_START = 4   # E = Jan 2023
# 48 months: Jan 2023 (col E=4) → Dec 2026 (col AZ = 4+47 = 51)
NUM_MONTHS = 48
MONTH_START_YEAR = 2023
MONTH_START_MONTH = 1

CATEGORY_MAP: dict[str, str] = {
    "1. iap thuần": "iap_pure",
    "1. iap thuan": "iap_pure",
    "2. hybrid": "hybrid",
    "3. old": "old",
    "4. new": "new",
    "5. bỏ": "discontinued",
    "5. bo": "discontinued",
}

MODEL_MAP: dict[str, str] = {
    "iap_pure": "iap",
    "hybrid": "hybrid",
    "old": "iap",
    "new": "iap",
    "discontinued": "iap",
}

SCENARIO_SHEET_MAP: dict[str, tuple[str, str]] = {
    "Ver 1 - An toàn": ("safe", "An toàn Q2 2026"),
    "Ver 2 - Grow nhẹ": ("light_growth", "Tăng trưởng nhẹ 2026"),
    "Ver 3 - Grow Mạnh": ("aggressive", "Tăng trưởng mạnh 2026"),
}


def _parse_decimal(val) -> Decimal | None:
    if val is None:
        return None
    try:
        d = Decimal(str(val))
        return d if d >= 0 else Decimal("0")
    except InvalidOperation:
        return None


def _year_month_for_col(col_offset: int) -> tuple[int, int]:
    total_months = MONTH_START_MONTH - 1 + col_offset
    year = MONTH_START_YEAR + total_months // 12
    month = total_months % 12 + 1
    return year, month


def _normalize_category(raw: str) -> str | None:
    key = raw.strip().lower()
    return CATEGORY_MAP.get(key)


def load_workbook_data(path: str) -> tuple[list[dict], list[dict], list[dict]]:
    """
    Returns (apps, monthly_rows, scenarios).
    apps: [{code, name, category, monetization_model}]
    monthly_rows: [{code, year, month, revenue}]
    scenarios: [{type, name, lines: [{code, year, month, revenue}]}]
    """
    try:
        import openpyxl
    except ImportError:
        print("ERROR: openpyxl not installed. Run: pip install openpyxl")
        sys.exit(1)

    wb = openpyxl.load_workbook(path, data_only=True)
    sheet_names = wb.sheetnames

    # Prefer T5, then T4
    op_sheet = None
    for candidate in ("T5", "T4", "T3", "T2", "T1"):
        if candidate in sheet_names:
            op_sheet = wb[candidate]
            print(f"Using operational sheet: {candidate}")
            break
    if op_sheet is None:
        print("ERROR: Could not find operational sheet (T5/T4/T3...)")
        sys.exit(1)

    apps: list[dict] = []
    monthly_rows: list[dict] = []

    seen_codes: set[str] = set()
    for row in op_sheet.iter_rows(values_only=True):
        if len(row) < COL_REV_START + 1:
            continue
        code_val = row[COL_CODE]
        cat_val = row[COL_CATEGORY]
        if not code_val or not cat_val:
            continue
        code = str(code_val).strip()
        if not code or code.lower() in ("app", "tên", "code", ""):
            continue
        if code.startswith("#"):
            continue
        category = _normalize_category(str(cat_val))
        if not category:
            continue
        if code in seen_codes:
            continue
        seen_codes.add(code)

        apps.append({
            "code": code,
            "name": code,  # name defaults to code; can be enriched later
            "category": category,
            "monetization_model": MODEL_MAP.get(category, "iap"),
        })

        for col_offset in range(NUM_MONTHS):
            col_idx = COL_REV_START + col_offset
            if col_idx >= len(row):
                break
            rev = _parse_decimal(row[col_idx])
            if rev is None:
                rev = Decimal("0")
            year, month = _year_month_for_col(col_offset)
            monthly_rows.append({
                "code": code,
                "year": year,
                "month": month,
                "revenue_actual": rev,
            })

    print(f"Parsed {len(apps)} apps, {len(monthly_rows)} monthly records from operational sheet")

    # Parse scenario sheets
    scenarios: list[dict] = []
    for sheet_name, (sc_type, sc_display_name) in SCENARIO_SHEET_MAP.items():
        if sheet_name not in sheet_names:
            print(f"  Scenario sheet '{sheet_name}' not found, skipping")
            continue
        ws = wb[sheet_name]
        lines: list[dict] = []
        sc_seen: set[str] = set()
        for row in ws.iter_rows(values_only=True):
            if len(row) < COL_REV_START + 1:
                continue
            code_val = row[COL_CODE]
            cat_val = row[COL_CATEGORY]
            if not code_val or not cat_val:
                continue
            code = str(code_val).strip()
            if code.startswith("#"):
                continue
            cat = _normalize_category(str(cat_val))
            if not cat or not code or code in sc_seen:
                continue
            sc_seen.add(code)
            for col_offset in range(NUM_MONTHS):
                col_idx = COL_REV_START + col_offset
                if col_idx >= len(row):
                    break
                rev = _parse_decimal(row[col_idx])
                if rev is None:
                    rev = Decimal("0")
                year, month = _year_month_for_col(col_offset)
                factor = 0.90 if sc_type == "safe" else (1.10 if sc_type == "light_growth" else 1.25)
                lines.append({
                    "code": code,
                    "year": year,
                    "month": month,
                    "revenue_projected": rev,
                    "growth_factor": Decimal(str(factor)),
                })
        scenarios.append({
            "type": sc_type,
            "name": sc_display_name,
            "lines": lines,
        })
        print(f"  Scenario '{sheet_name}': {len(sc_seen)} apps, {len(lines)} lines")

    return apps, monthly_rows, scenarios


def run_import(path: str, tenant_id: UUID, dry_run: bool) -> None:
    apps_data, monthly_data, scenarios_data = load_workbook_data(path)

    if dry_run:
        print(f"\n[DRY RUN] Would import:")
        print(f"  {len(apps_data)} apps → app_portfolio")
        print(f"  {len(monthly_data)} records → app_monthly_performance")
        for sc in scenarios_data:
            print(f"  Scenario '{sc['name']}': {len(sc['lines'])} lines → scenario_lines")
        print("\nDry run complete. No data written.")
        return

    # Real import — requires DB connection
    db_url = os.environ.get("DATABASE_URL")
    if not db_url:
        print("ERROR: DATABASE_URL environment variable not set")
        sys.exit(1)

    import psycopg
    conn = psycopg.connect(db_url)

    # Set tenant context (needed for RLS)
    with conn.cursor() as cur:
        cur.execute(f"SET app.tenant_id = '{tenant_id}'")

        # Upsert apps
        print("Importing apps...")
        app_id_map: dict[str, str] = {}
        for app in apps_data:
            new_id = str(uuid4())
            cur.execute(
                """
                INSERT INTO app_portfolio (id, tenant_id, code, name, category, monetization_model, status)
                VALUES (%s, %s, %s, %s, %s, %s, 'active')
                ON CONFLICT (tenant_id, code) DO UPDATE
                  SET category = EXCLUDED.category,
                      monetization_model = EXCLUDED.monetization_model,
                      updated_at = now()
                RETURNING id, code
                """,
                (new_id, str(tenant_id), app["code"], app["name"], app["category"], app["monetization_model"]),
            )
            row = cur.fetchone()
            if row:
                app_id_map[row[1]] = str(row[0])

        print(f"  {len(app_id_map)} apps upserted")

        # Upsert monthly performance
        print("Importing monthly performance...")
        inserted = 0
        for rec in monthly_data:
            app_id = app_id_map.get(rec["code"])
            if not app_id:
                continue
            new_id = str(uuid4())
            cur.execute(
                """
                INSERT INTO app_monthly_performance
                  (id, app_id, year, month, revenue_actual)
                VALUES (%s, %s, %s, %s, %s)
                ON CONFLICT (app_id, year, month) DO UPDATE
                  SET revenue_actual = EXCLUDED.revenue_actual,
                      updated_at = now()
                """,
                (new_id, app_id, rec["year"], rec["month"], rec["revenue_actual"]),
            )
            inserted += 1
        print(f"  {inserted} performance records upserted")

        # Import scenarios
        from datetime import date
        for sc_data in scenarios_data:
            sc_id = str(uuid4())
            cur.execute(
                """
                INSERT INTO marketing_scenarios (id, tenant_id, name, type, version, period_start, period_end, is_active)
                VALUES (%s, %s, %s, %s, 1, %s, %s, false)
                ON CONFLICT DO NOTHING
                """,
                (sc_id, str(tenant_id), sc_data["name"], sc_data["type"],
                 date(2026, 1, 1), date(2026, 12, 31)),
            )
            # Get actual ID
            cur.execute(
                "SELECT id FROM marketing_scenarios WHERE tenant_id = %s AND name = %s LIMIT 1",
                (str(tenant_id), sc_data["name"]),
            )
            row = cur.fetchone()
            actual_sc_id = str(row[0]) if row else sc_id

            sc_inserted = 0
            for line in sc_data["lines"]:
                app_id = app_id_map.get(line["code"])
                if not app_id:
                    continue
                cur.execute(
                    """
                    INSERT INTO scenario_lines
                      (id, scenario_id, app_id, year, month, revenue_projected, growth_factor)
                    VALUES (%s, %s, %s, %s, %s, %s, %s)
                    ON CONFLICT (scenario_id, app_id, year, month) DO UPDATE
                      SET revenue_projected = EXCLUDED.revenue_projected,
                          growth_factor = EXCLUDED.growth_factor
                    """,
                    (str(uuid4()), actual_sc_id, app_id, line["year"], line["month"],
                     line["revenue_projected"], line["growth_factor"]),
                )
                sc_inserted += 1
            print(f"  Scenario '{sc_data['name']}': {sc_inserted} lines imported")

    conn.commit()
    conn.close()
    print("\nImport complete!")


def main() -> None:
    parser = argparse.ArgumentParser(description="Import Marketting.xlsx into PostgreSQL")
    parser.add_argument("file", help="Path to Marketting.xlsx")
    parser.add_argument("--tenant-id", required=True, help="Tenant UUID")
    parser.add_argument("--dry-run", action="store_true", help="Preview without writing to DB")
    args = parser.parse_args()

    try:
        tid = UUID(args.tenant_id)
    except ValueError:
        print(f"ERROR: Invalid tenant ID: {args.tenant_id}")
        sys.exit(1)

    if not os.path.exists(args.file):
        print(f"ERROR: File not found: {args.file}")
        sys.exit(1)

    run_import(args.file, tid, args.dry_run)


if __name__ == "__main__":
    main()
