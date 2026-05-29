"""Seed demo data cho tenant MATECH MOBILE (hoặc bất kỳ tenant được chỉ định).

Tạo dữ liệu mẫu cho 3 module: Marketing Analytics, Forecast (Dự báo dòng tiền), Financial Analysis.
Dữ liệu actual lấy real-time từ SQL Server, script này chỉ seed plan + scenarios + campaigns + checkpoints
+ forecast plan rows + financial plan rows.

Usage:
    python -m app.devtools.seed_demo_matech --tenant-name "MATECH MOBILE" --year 2026
    python -m app.devtools.seed_demo_matech --tenant-name "MATECH MOBILE" --year 2026 --reset
"""
from __future__ import annotations

import argparse
import hashlib
import sys
from datetime import date, datetime, timezone
from decimal import Decimal
from pathlib import Path
from uuid import uuid4

import openpyxl
from sqlalchemy import text

from app.datasources.repository import DatasourceRepository
from app.datasources.sqlserver import SqlServerConnectionConfig, build_connection_string
from app.db.session import create_session
from app.security.secrets import StoredSecret, get_secret_provider


# ── Config ────────────────────────────────────────────────────────────────────

XLSX_PATH = Path("F:/DuAn/QuanTriTaiChinh/Marketting.xlsx")

# Cột 2026 trong sheet "Old App" — index 40..51 = T1..T12
COL_2026_START = 40
COL_2026_END = 52  # exclusive

# Excel section row ranges (1-indexed như openpyxl)
REVENUE_ROWS = (3, 60)
COST_ROWS = (61, 119)

# Apple Fee / Tax / Cost Operate defaults (from sheet headers)
APPLE_FEE_PCT_IAP = Decimal("0.02")    # 2% (only for IAP apps)
TAX_PCT = Decimal("0.07")              # 7%
COST_OPERATE_RATIO = Decimal("0.08")   # 8% of revenue_plan

# Default plan cho 5 apps không có trong Excel (ALS2, APPCODE, CD, FK, FM)
DEFAULT_REVENUE_PLAN_MONTHLY = Decimal("5000000")   # 5tr VND/tháng
DEFAULT_SPEND_PLAN_MONTHLY = Decimal("500000")      # 500k VND/tháng

# Tháng hiện tại (2026-05-28) — months 1..CURRENT_MONTH đã có actual
CURRENT_MONTH = 5

# Seasonal multipliers để seed actual = plan × factor (demo data)
# 2026: T1 chậm (sau Tết), tăng dần Q2
ACTUAL_FACTORS_2026 = {
    1: Decimal("0.88"), 2: Decimal("0.94"), 3: Decimal("1.01"),
    4: Decimal("1.06"), 5: Decimal("1.09"),
}
# 2025: năm trước, pattern tương tự nhưng nhẹ hơn
ACTUAL_FACTORS_2025 = {
    1: Decimal("0.84"), 2: Decimal("0.91"), 3: Decimal("0.96"),
    4: Decimal("0.99"), 5: Decimal("1.01"), 6: Decimal("1.02"),
    7: Decimal("1.04"), 8: Decimal("1.00"), 9: Decimal("0.97"),
    10: Decimal("0.99"), 11: Decimal("1.05"), 12: Decimal("1.10"),
}
# Scale 2025 plan so với 2026 (năm trước doanh thu thấp hơn ~18%)
PRIOR_YEAR_SCALE = Decimal("0.82")

# Hard-coded ListItem mapping từ SQL Server MATECH MOBILE (query qua mssql 2026-05-27).
# Khi tenant khác/customer khác: function fetch_list_items_map() sẽ override map này
# bằng dữ liệu real-time. Hard-code chỉ làm fallback khi không kết nối được.
LIST_ITEMS_FALLBACK = {
    "101":  ("37B7BA51-F092-4391-B054-8316915A8C5C", "Lương"),
    "104":  ("07F647A6-2741-4690-8BAA-44065BD3A42F", "Bảo hiểm xã hội"),
    "601":  ("93198485-B0D0-4395-9A58-E33359027611", "Thuê VP"),
    "605":  ("00690C5F-8A85-4845-BB29-8805A99E211B", "Dịch vụ online, website (Phí Pingpong)"),
    "612":  ("60358767-C093-403D-A013-1658A767CFC5", "Chi phí khác cho hoạt động kinh doanh"),
    "613":  ("F0A015F1-23FE-41B4-8498-948DA22F935B", "Thu khác từ hoạt động kinh doanh"),
    "614":  ("5D4C4C95-76A2-4AA6-843C-CB17A294633C", "ADS"),
    "5113": ("92FF9CB6-E816-44E6-BCA9-9DE6AB948098", "Thu tiền IAP"),
    "5118": ("286390CC-0A3B-485A-B1F2-E3D3988D68B5", "Thu từ IAA"),
}


def _as_decimal(v) -> Decimal:
    """Safe conversion: None/text/non-numeric → 0."""
    if v is None:
        return Decimal("0")
    if isinstance(v, (int, float, Decimal)):
        try:
            return Decimal(str(v))
        except Exception:
            return Decimal("0")
    # Strings: try numeric parse
    if isinstance(v, str):
        s = v.strip().replace(",", "")
        if not s:
            return Decimal("0")
        try:
            return Decimal(s)
        except Exception:
            return Decimal("0")
    return Decimal("0")


def _wobble(code: str, year: int, month: int, range_pct: int = 8) -> Decimal:
    """Deterministic ±range_pct% variation based on app+month hash. Same seed → same result."""
    h = int(hashlib.md5(f"{code}{year}{month}".encode()).hexdigest()[:4], 16)
    offset = h % (range_pct * 2 + 1) - range_pct  # -range .. +range
    return Decimal(str(offset)) / Decimal("100")


def seed_actual_data(
    db, tenant_id: str, year: int,
    revenue_excel: dict[str, list[Decimal]],
    spend_excel: dict[str, list[Decimal]],
) -> None:
    """Seed revenue_actual/spend_actual cho demo:
    - year-1 (2025): INSERT 21 × 12 rows với plan ≈ 82% of 2026, actual ≈ plan × seasonal
    - year T1..CURRENT_MONTH (2026): UPDATE existing rows với actual ≈ plan × seasonal
    Đây là dữ liệu demo để ForecastTab và BCG matrix có ý nghĩa.
    """
    prior_year = year - 1
    apps_rows = db.execute(text("""
        SELECT id::text, code, category FROM app_portfolio
        WHERE tenant_id::text = :tid ORDER BY code
    """), {"tid": tenant_id}).all()
    print(f"  Actual data: {len(apps_rows)} apps × (12 months {prior_year} + {CURRENT_MONTH} months {year})")

    # 2025 historical rows
    inserted_prior = 0
    for app_id, code, category in apps_rows:
        is_iap = category == "iap_pure"
        rev_2026 = revenue_excel.get(code, [DEFAULT_REVENUE_PLAN_MONTHLY] * 12)
        spend_2026 = spend_excel.get(code, [DEFAULT_SPEND_PLAN_MONTHLY] * 12)

        for m in range(1, 13):
            rev_plan_26 = Decimal(rev_2026[m - 1])
            spend_plan_26 = Decimal(spend_2026[m - 1])

            rev_plan = (rev_plan_26 * PRIOR_YEAR_SCALE).quantize(Decimal("0.01"))
            spend_plan = (spend_plan_26 * PRIOR_YEAR_SCALE).quantize(Decimal("0.01"))

            seasonal = ACTUAL_FACTORS_2025[m]
            wobble_r = _wobble(code, prior_year, m, 7)
            wobble_s = _wobble(code, prior_year, m + 100, 9)

            rev_actual = (rev_plan * (seasonal + wobble_r)).quantize(Decimal("0.01"))
            spend_actual = (spend_plan * (seasonal + wobble_s)).quantize(Decimal("0.01"))
            # Never negative
            rev_actual = max(rev_actual, Decimal("0"))
            spend_actual = max(spend_actual, Decimal("0"))

            cost_operate = (rev_actual * COST_OPERATE_RATIO).quantize(Decimal("0.01"))
            apple_fee = APPLE_FEE_PCT_IAP if is_iap else Decimal("0")

            db.execute(text("""
                INSERT INTO app_monthly_performance (
                    id, app_id, year, month,
                    revenue_plan, spend_plan, revenue_actual, spend_actual,
                    apple_fee_pct, tax_pct, cost_operate,
                    created_at, updated_at
                ) VALUES (
                    :id, :app_id, :y, :m,
                    :rp, :sp, :ra, :sa,
                    :afp, :txp, :co,
                    now(), now()
                )
                ON CONFLICT DO NOTHING
            """), {
                "id": str(uuid4()), "app_id": app_id, "y": prior_year, "m": m,
                "rp": rev_plan, "sp": spend_plan, "ra": rev_actual, "sa": spend_actual,
                "afp": apple_fee, "txp": TAX_PCT, "co": cost_operate,
            })
            inserted_prior += 1

    print(f"    inserted {inserted_prior} prior-year ({prior_year}) performance rows")

    # 2026 T1..CURRENT_MONTH: UPDATE revenue_actual + spend_actual
    updated_cur = 0
    for app_id, code, category in apps_rows:
        rev_2026 = revenue_excel.get(code, [DEFAULT_REVENUE_PLAN_MONTHLY] * 12)
        spend_2026 = spend_excel.get(code, [DEFAULT_SPEND_PLAN_MONTHLY] * 12)

        for m in range(1, CURRENT_MONTH + 1):
            rev_plan = Decimal(rev_2026[m - 1])
            spend_plan = Decimal(spend_2026[m - 1])

            seasonal = ACTUAL_FACTORS_2026[m]
            wobble_r = _wobble(code, year, m, 7)
            wobble_s = _wobble(code, year, m + 100, 9)

            rev_actual = (rev_plan * (seasonal + wobble_r)).quantize(Decimal("0.01"))
            spend_actual = (spend_plan * (seasonal + wobble_s)).quantize(Decimal("0.01"))
            rev_actual = max(rev_actual, Decimal("0"))
            spend_actual = max(spend_actual, Decimal("0"))
            cost_operate = (rev_actual * COST_OPERATE_RATIO).quantize(Decimal("0.01"))

            db.execute(text("""
                UPDATE app_monthly_performance
                SET revenue_actual = :ra, spend_actual = :sa, cost_operate = :co, updated_at = now()
                WHERE app_id = :aid AND year = :y AND month = :m
            """), {
                "ra": rev_actual, "sa": spend_actual, "co": cost_operate,
                "aid": app_id, "y": year, "m": m,
            })
            updated_cur += 1

    print(f"    updated {updated_cur} current-year ({year}) T1-T{CURRENT_MONTH} actual values")


def parse_excel_plans(xlsx_path: Path) -> tuple[dict[str, list[Decimal]], dict[str, list[Decimal]]]:
    """Parse Marketting.xlsx → (revenue_by_app, spend_by_app) cho 2026.

    Mỗi value là list 12 Decimal (T1..T12). Code đã uppercase.
    """
    print(f"Parsing {xlsx_path}...")
    wb = openpyxl.load_workbook(str(xlsx_path), data_only=True)
    ws = wb["Old App"]

    revenue: dict[str, list[Decimal]] = {}
    spend: dict[str, list[Decimal]] = {}

    for ri in range(REVENUE_ROWS[0], REVENUE_ROWS[1] + 1):
        row = next(ws.iter_rows(min_row=ri, max_row=ri, values_only=True))
        code = row[1]
        if not code or not isinstance(code, str):
            continue
        code = code.strip().upper()
        if not code or code.startswith("#"):
            continue
        values = [_as_decimal(row[c]) for c in range(COL_2026_START, COL_2026_END)]
        if sum(values) > 0:
            revenue[code] = values

    for ri in range(COST_ROWS[0], COST_ROWS[1] + 1):
        row = next(ws.iter_rows(min_row=ri, max_row=ri, values_only=True))
        code = row[1]
        if not code or not isinstance(code, str):
            continue
        code = code.strip().upper()
        if not code or code.startswith("#"):
            continue
        values = [_as_decimal(row[c]) for c in range(COL_2026_START, COL_2026_END)]
        if sum(values) > 0:
            spend[code] = values

    print(f"  Excel: {len(revenue)} apps có revenue_plan, {len(spend)} apps có spend_plan")
    return revenue, spend


def open_sql_server_connection(db, tenant_id: str):
    """Open pyodbc connection tới SQL Server kế toán của tenant. Caller phải close."""
    import pyodbc
    repo = DatasourceRepository(db)
    active = [ds for ds in repo.list_for_tenant(tenant_id) if ds.is_active]
    if not active:
        return None
    ds = active[0]
    password = ""
    if not ds.use_windows_auth:
        password = get_secret_provider().reveal(
            StoredSecret(secret_ref=ds.secret_ref, encrypted_payload=ds.encrypted_payload)
        )
    config = SqlServerConnectionConfig(
        server_host=ds.server_host,
        port=ds.port,
        instance_name=ds.instance_name,
        database_name=ds.database_name,
        username=ds.username,
        password=password,
        use_windows_auth=ds.use_windows_auth,
        encrypt_connection=ds.encrypt_connection,
        trust_server_certificate=ds.trust_server_certificate,
    )
    try:
        return pyodbc.connect(build_connection_string(config), timeout=10)
    except Exception as exc:
        print(f"  ⚠ SQL Server connect failed: {str(exc)[:200]}")
        return None


def fetch_list_items_map(conn) -> dict[str, tuple[str, str]]:
    """Query ListItem từ SQL Server. Return {code: (id_uuid_str, name)}."""
    if conn is None:
        return {}
    cur = conn.cursor()
    cur.execute(
        "SELECT CAST(ListItemID AS NVARCHAR(50)) AS id, "
        "       ISNULL(ListItemCode, '') AS code, "
        "       ISNULL(ListItemName, '') AS name "
        "FROM ListItem"
    )
    return {str(row[1]).strip(): (str(row[0]), str(row[2])) for row in cur.fetchall() if row[1]}


def get_tenant_id(db, tenant_name: str) -> str:
    row = db.execute(
        text("SELECT id::text FROM tenants WHERE name = :n"), {"n": tenant_name}
    ).first()
    if not row:
        raise SystemExit(f"Tenant '{tenant_name}' not found")
    return row[0]


def reset_demo_data(db, tenant_id: str, year: int) -> None:
    """Delete data ở các bảng demo của tenant + year. Không động đến app_portfolio."""
    print(f"  RESET: xoá demo data của tenant {tenant_id} year {year}...")
    # Performance (current year + prior year historical)
    db.execute(text("""
        DELETE FROM app_monthly_performance
        WHERE app_id IN (SELECT id FROM app_portfolio WHERE tenant_id::text = :tid)
          AND year IN (:y, :y_prev)
    """), {"tid": tenant_id, "y": year, "y_prev": year - 1})
    # Scenarios + lines (cascade)
    db.execute(text("DELETE FROM marketing_scenarios WHERE tenant_id::text = :tid"), {"tid": tenant_id})
    # Campaigns
    db.execute(text("DELETE FROM marketing_campaigns WHERE tenant_id::text = :tid"), {"tid": tenant_id})
    # Checkpoints
    db.execute(text("""
        DELETE FROM app_kpi_checkpoints
        WHERE app_id IN (SELECT id FROM app_portfolio WHERE tenant_id::text = :tid)
          AND year = :y
    """), {"tid": tenant_id, "y": year})
    # Forecast
    db.execute(text("""
        DELETE FROM forecast_plan_amounts
        WHERE row_id IN (SELECT id FROM forecast_plan_rows WHERE tenant_id::text = :tid)
          AND year = :y
    """), {"tid": tenant_id, "y": year})
    db.execute(text("DELETE FROM forecast_plan_rows WHERE tenant_id::text = :tid"), {"tid": tenant_id})
    # Financial
    db.execute(text("""
        DELETE FROM financial_plans WHERE tenant_id::text = :tid AND year = :y
    """), {"tid": tenant_id, "y": year})


# ── Marketing seed ────────────────────────────────────────────────────────────

def seed_marketing_performance(
    db, tenant_id: str, year: int,
    revenue_excel: dict[str, list[Decimal]],
    spend_excel: dict[str, list[Decimal]],
) -> dict[str, str]:
    """Insert 21 × 12 = 252 rows vào app_monthly_performance. Return {code: app_id}."""
    apps_rows = db.execute(text("""
        SELECT id::text, code, category FROM app_portfolio
        WHERE tenant_id::text = :tid ORDER BY code
    """), {"tid": tenant_id}).all()
    app_map = {row[1]: row[0] for row in apps_rows}
    app_cat = {row[1]: row[2] for row in apps_rows}
    print(f"  Marketing: {len(apps_rows)} apps trong DB. Insert performance rows...")

    inserted = 0
    for app_id, code, category in apps_rows:
        is_iap = category in ("iap_pure",)
        # Lấy plan từ Excel nếu có; fallback cho 5 app không match
        rev_list = revenue_excel.get(code, [DEFAULT_REVENUE_PLAN_MONTHLY] * 12)
        spend_list = spend_excel.get(code, [DEFAULT_SPEND_PLAN_MONTHLY] * 12)

        for m in range(1, 13):
            rev_plan = Decimal(rev_list[m - 1]).quantize(Decimal("0.01"))
            spend_plan = Decimal(spend_list[m - 1]).quantize(Decimal("0.01"))
            cost_operate = (rev_plan * COST_OPERATE_RATIO).quantize(Decimal("0.01"))
            apple_fee = APPLE_FEE_PCT_IAP if is_iap else Decimal("0")
            db.execute(text("""
                INSERT INTO app_monthly_performance (
                    id, app_id, year, month,
                    revenue_plan, spend_plan, revenue_actual, spend_actual,
                    apple_fee_pct, tax_pct, cost_operate,
                    created_at, updated_at
                ) VALUES (
                    :id, :app_id, :y, :m,
                    :rp, :sp, 0, 0,
                    :afp, :txp, :co,
                    now(), now()
                )
                ON CONFLICT DO NOTHING
            """), {
                "id": str(uuid4()), "app_id": app_id, "y": year, "m": m,
                "rp": rev_plan, "sp": spend_plan,
                "afp": apple_fee, "txp": TAX_PCT, "co": cost_operate,
            })
            inserted += 1
    print(f"    inserted {inserted} performance rows")
    return app_map


def seed_marketing_scenarios(db, tenant_id: str, year: int, app_map: dict[str, str], actor_user_id: str) -> None:
    """Tạo 4 scenarios: Baseline v1, An toàn, Tăng nhẹ (active), Tăng mạnh."""
    print("  Marketing: scenarios...")
    period_start = date(year, 1, 1)
    period_end = date(year, 12, 31)

    # Lấy revenue/spend plan đã seed
    plan_rows = db.execute(text("""
        SELECT app_id::text, month, revenue_plan, spend_plan
        FROM app_monthly_performance
        WHERE app_id IN (SELECT id FROM app_portfolio WHERE tenant_id::text = :tid)
          AND year = :y
    """), {"tid": tenant_id, "y": year}).all()
    # {(app_id, month): (rev, spend)}
    plan_dict = {(r[0], r[1]): (Decimal(r[2]), Decimal(r[3])) for r in plan_rows}

    scenarios_spec = [
        ("Baseline 2026 v1", "custom", True, False, Decimal("1.00")),
        ("Q1 2026 — An toàn", "safe", False, False, Decimal("0.90")),
        ("Q1 2026 — Tăng nhẹ", "light_growth", False, True, Decimal("1.10")),
        ("Q1 2026 — Tăng mạnh", "aggressive", False, False, Decimal("1.25")),
    ]
    for name, type_, is_baseline, is_active, factor in scenarios_spec:
        sc_id = str(uuid4())
        db.execute(text("""
            INSERT INTO marketing_scenarios (
                id, tenant_id, name, type, version, period_start, period_end,
                is_active, is_baseline, baseline_for_year, baseline_locked_at, baseline_locked_by_user_id,
                created_at
            ) VALUES (
                :id, :tid, :n, :tp, 1, :ps, :pe,
                :ia, :ib, :bfy, :bla, :blu,
                now()
            )
        """), {
            "id": sc_id, "tid": tenant_id, "n": name, "tp": type_,
            "ps": period_start, "pe": period_end,
            "ia": is_active, "ib": is_baseline,
            "bfy": year if is_baseline else None,
            "bla": datetime.now(timezone.utc) if is_baseline else None,
            "blu": actor_user_id if is_baseline else None,
        })

        # Insert scenario_lines = plan × factor
        for (app_id, month), (rev, spend) in plan_dict.items():
            db.execute(text("""
                INSERT INTO scenario_lines (
                    id, scenario_id, app_id, year, month,
                    revenue_projected, spend_projected, growth_factor
                ) VALUES (:id, :sid, :aid, :y, :m, :r, :s, :gf)
            """), {
                "id": str(uuid4()), "sid": sc_id, "aid": app_id,
                "y": year, "m": month,
                "r": (rev * factor).quantize(Decimal("0.01")),
                "s": (spend * factor).quantize(Decimal("0.01")),
                "gf": factor,
            })
    print(f"    inserted 4 scenarios + {len(plan_dict) * 4} lines")


def seed_marketing_campaigns(db, tenant_id: str, app_map: dict[str, str]) -> None:
    """8 campaigns ở 5 trạng thái khác nhau."""
    print("  Marketing: campaigns...")
    campaigns = [
        # (name, app_code, start, end, status, budget, spend, revenue_target, objective)
        ("AUTH Q2 Push Notification", "AUTH", date(2026, 4, 1), date(2026, 6, 30), "active",
         Decimal("80000000"), Decimal("32000000"), Decimal("180000000"), "growth"),
        ("FMPCLAP Spring Boost", "FMPCLAP", date(2026, 5, 1), date(2026, 7, 31), "active",
         Decimal("60000000"), Decimal("18000000"), Decimal("130000000"), "growth"),
        ("ABS Q3 Launch", "ABS", date(2026, 7, 1), date(2026, 9, 30), "planned",
         Decimal("100000000"), Decimal("0"), Decimal("250000000"), "launch"),
        ("VCA Q4 Retention", "VCA", date(2026, 10, 1), date(2026, 12, 31), "planned",
         Decimal("40000000"), Decimal("0"), Decimal("85000000"), "retention"),
        ("ATN Reactivation", "ATN", date(2026, 3, 1), date(2026, 5, 31), "paused",
         Decimal("30000000"), Decimal("28000000"), Decimal("50000000"), "recovery"),
        ("AUTH Q1 Launch", "AUTH", date(2026, 1, 1), date(2026, 3, 31), "completed",
         Decimal("70000000"), Decimal("68500000"), Decimal("160000000"), "growth"),
        ("DTPAL New Year Push", "DTPAL", date(2026, 1, 15), date(2026, 2, 28), "completed",
         Decimal("25000000"), Decimal("24300000"), Decimal("50000000"), "growth"),
        ("GHOST Final Push", "GHOST", date(2026, 2, 1), date(2026, 3, 15), "cancelled",
         Decimal("15000000"), Decimal("7500000"), Decimal("30000000"), "recovery"),
    ]
    inserted = 0
    for name, code, start, end, status, budget, spend, target, obj in campaigns:
        app_id = app_map.get(code)
        if not app_id:
            print(f"    skip campaign '{name}' — app {code} not found")
            continue
        db.execute(text("""
            INSERT INTO marketing_campaigns (
                id, tenant_id, app_id, name, start_date, end_date,
                budget_plan, spend_actual, revenue_target,
                objective, status, notes, created_at, updated_at
            ) VALUES (
                :id, :tid, :aid, :n, :sd, :ed,
                :bp, :sa, :rt, :obj, :st, NULL, now(), now()
            )
        """), {
            "id": str(uuid4()), "tid": tenant_id, "aid": app_id, "n": name,
            "sd": start, "ed": end, "bp": budget, "sa": spend, "rt": target,
            "obj": obj, "st": status,
        })
        inserted += 1
    print(f"    inserted {inserted} campaigns")


def seed_marketing_checkpoints(db, tenant_id: str, year: int, app_map: dict[str, str]) -> None:
    """6 checkpoints cho 3 app top × 2 tháng (T4, T5)."""
    print("  Marketing: KPI checkpoints...")
    top_apps = ["AUTH", "FMPCLAP", "ADRW"]
    months = [4, 5]
    inserted = 0
    for code in top_apps:
        app_id = app_map.get(code)
        if not app_id:
            continue
        # Lấy plan để tính plan_per_day
        for m in months:
            plan_row = db.execute(text("""
                SELECT revenue_plan FROM app_monthly_performance
                WHERE app_id = :aid AND year = :y AND month = :m
            """), {"aid": app_id, "y": year, "m": m}).first()
            if not plan_row:
                continue
            rev_plan = Decimal(plan_row[0])
            cutoff_day = 15
            plan_per_day = (rev_plan / 30).quantize(Decimal("0.01"))
            # actual_value tại ngày 15 = (rev_plan / 2) × 0.95 (giả lập đang đạt 95%)
            actual_value = (rev_plan / 2 * Decimal("0.95")).quantize(Decimal("0.01"))
            achievement = (actual_value / (plan_per_day * cutoff_day) * 100).quantize(Decimal("0.01"))
            db.execute(text("""
                INSERT INTO app_kpi_checkpoints (
                    id, app_id, year, month, cutoff_day,
                    actual_value, plan_per_day, achievement_pct, note,
                    created_at, updated_at
                ) VALUES (
                    :id, :aid, :y, :m, :cd, :av, :ppd, :ap, :nt, now(), now()
                )
            """), {
                "id": str(uuid4()), "aid": app_id, "y": year, "m": m, "cd": cutoff_day,
                "av": actual_value, "ppd": plan_per_day, "ap": achievement,
                "nt": f"Checkpoint giữa tháng T{m}/{year}",
            })
            inserted += 1
    print(f"    inserted {inserted} checkpoints")


# ── Forecast seed ─────────────────────────────────────────────────────────────

def seed_forecast(db, tenant_id: str, year: int, list_items: dict[str, tuple[str, str]]) -> None:
    """12 rows × 12 month amounts cho forecast 2026.
    list_items map: {code: (id_uuid_str, name)} từ SQL Server ListItem.
    """
    print("  Forecast: plan rows + amounts...")

    # Lấy tổng revenue/spend plan từ marketing để dùng làm forecast amounts
    monthly_totals = db.execute(text("""
        SELECT month,
               SUM(CASE WHEN p.category = 'iap_pure' THEN amp.revenue_plan ELSE 0 END) AS rev_iap,
               SUM(CASE WHEN p.category IN ('hybrid', 'old', 'new') THEN amp.revenue_plan ELSE 0 END) AS rev_hybrid,
               SUM(amp.spend_plan) AS total_spend,
               SUM(amp.revenue_plan) AS total_rev
        FROM app_monthly_performance amp
        JOIN app_portfolio p ON p.id = amp.app_id
        WHERE p.tenant_id::text = :tid AND amp.year = :y
        GROUP BY month
        ORDER BY month
    """), {"tid": tenant_id, "y": year}).all()

    monthly = {r[0]: r for r in monthly_totals}

    # row_type: 'data' (có amounts theo tháng + list_item_id để fetch TT) | 'sum'
    # listitem_code = mã ListItem trên SQL Server (None = sum/header)
    rows_spec = [
        # (sort, type, label, flow_type, formula_key, listitem_code)
        (1, "data", "Doanh thu IAP Pure",         "thu", "rev_iap",    "5113"),  # Thu tiền IAP
        (2, "data", "Doanh thu Hybrid (IAA Ads)", "thu", "rev_hybrid", "5118"),  # Thu từ IAA
        (3, "data", "Doanh thu khác",             "thu", "rev_other",  "613"),   # Thu khác từ HĐKD
        (4, "sum",  "TỔNG THU",                   "thu", None,         None),
        (5, "data", "Chi marketing (ADS)",        "chi", "spend",      "614"),   # ADS
        (6, "data", "Chi vận hành",               "chi", "op_cost",    "612"),   # Chi phí khác KD
        (7, "data", "Lương",                      "chi", "salary",     "101"),   # Lương
        (8, "data", "Bảo hiểm xã hội",            "chi", "bhxh",       "104"),   # BHXH
        (9, "data", "Hosting + Server",           "chi", "hosting",    "605"),   # Dịch vụ online
        (10, "data", "Thuê văn phòng",            "chi", "office",     "601"),   # Thuê VP
        (11, "sum",  "TỔNG CHI",                  "chi", None,         None),
    ]

    matched = 0
    unmatched = []
    for sort, rtype, label, flow, formula_key, listitem_code in rows_spec:
        row_id = str(uuid4())
        # Resolve list_item từ SQL Server map
        list_item_id = None
        list_item_name = None
        if listitem_code and listitem_code in list_items:
            list_item_id, list_item_name = list_items[listitem_code]
            matched += 1
        elif listitem_code:
            unmatched.append(f"{listitem_code} ({label})")

        db.execute(text("""
            INSERT INTO forecast_plan_rows (
                id, tenant_id, sort_order, row_type, list_item_id, list_item_name,
                label, use_range, excluded_row_ids, flow_type,
                created_at, updated_at
            ) VALUES (
                :id, :tid, :so, :rt, :lid, :lname, :lb, true, '{}'::uuid[], :ft, now(), now()
            )
        """), {
            "id": row_id, "tid": tenant_id, "so": sort, "rt": rtype, "lb": label, "ft": flow,
            "lid": list_item_id, "lname": list_item_name,
        })

        if rtype != "data":
            continue

        # Tính amount cho 12 tháng theo formula_key
        for m in range(1, 13):
            data = monthly.get(m)
            if not data:
                continue
            _, rev_iap, rev_hybrid, total_spend, total_rev = data
            rev_iap = Decimal(rev_iap or 0)
            rev_hybrid = Decimal(rev_hybrid or 0)
            total_spend = Decimal(total_spend or 0)
            total_rev = Decimal(total_rev or 0)

            if formula_key == "rev_iap":
                amount = rev_iap
            elif formula_key == "rev_hybrid":
                amount = rev_hybrid
            elif formula_key == "rev_other":
                amount = (total_rev * Decimal("0.05")).quantize(Decimal("0.01"))
            elif formula_key == "spend":
                amount = total_spend
            elif formula_key == "op_cost":
                amount = (total_rev * COST_OPERATE_RATIO).quantize(Decimal("0.01"))
            elif formula_key == "salary":
                amount = Decimal("150000000")  # 150tr/tháng (Lương cơ bản)
            elif formula_key == "bhxh":
                amount = Decimal("35000000")   # 35tr/tháng (BHXH ≈ 23% lương)
            elif formula_key == "hosting":
                amount = Decimal("25000000")   # 25tr/tháng (Hosting + Server)
            elif formula_key == "office":
                amount = Decimal("20000000")   # 20tr/tháng (Thuê VP)
            else:
                continue

            db.execute(text("""
                INSERT INTO forecast_plan_amounts (id, row_id, year, month, planned_amount)
                VALUES (:id, :rid, :y, :m, :a)
            """), {"id": str(uuid4()), "rid": row_id, "y": year, "m": m, "a": amount})

    print(f"    inserted {len(rows_spec)} forecast rows; matched ListItem codes: {matched}")
    if unmatched:
        print(f"    ⚠ Unmatched ListItem codes: {unmatched}")


# ── Financial seed ────────────────────────────────────────────────────────────

def seed_financial(db, tenant_id: str, year: int) -> None:
    """1 financial_plan + ~15 rows + 3 scenarios."""
    print("  Financial: plan + rows + scenarios...")

    plan_id = str(uuid4())
    db.execute(text("""
        INSERT INTO financial_plans (id, tenant_id, year, tax_rate, created_at, updated_at)
        VALUES (:id, :tid, :y, 20.00, now(), now())
        ON CONFLICT (tenant_id, year) DO NOTHING
    """), {"id": plan_id, "tid": tenant_id, "y": year})

    # Lấy plan_id thực sự (nếu ON CONFLICT thì plan đã có)
    plan_row = db.execute(text(
        "SELECT id::text FROM financial_plans WHERE tenant_id::text = :tid AND year = :y"
    ), {"tid": tenant_id, "y": year}).first()
    if not plan_row:
        print("    ⚠ Could not find financial_plan after insert")
        return
    plan_id = plan_row[0]

    # Lấy monthly totals từ marketing
    monthly_totals = db.execute(text("""
        SELECT month,
               SUM(CASE WHEN p.category = 'iap_pure' THEN amp.revenue_plan ELSE 0 END) AS rev_iap,
               SUM(CASE WHEN p.category IN ('hybrid', 'old', 'new') THEN amp.revenue_plan ELSE 0 END) AS rev_hybrid,
               SUM(amp.spend_plan) AS total_spend,
               SUM(amp.revenue_plan) AS total_rev
        FROM app_monthly_performance amp
        JOIN app_portfolio p ON p.id = amp.app_id
        WHERE p.tenant_id::text = :tid AND amp.year = :y
        GROUP BY month
        ORDER BY month
    """), {"tid": tenant_id, "y": year}).all()
    monthly = {r[0]: r for r in monthly_totals}

    def month_amounts(formula_key: str) -> dict[str, Decimal]:
        result = {}
        for m in range(1, 13):
            data = monthly.get(m)
            rev_iap = Decimal((data[1] if data else 0) or 0)
            rev_hybrid = Decimal((data[2] if data else 0) or 0)
            total_spend = Decimal((data[3] if data else 0) or 0)
            total_rev = Decimal((data[4] if data else 0) or 0)
            if formula_key == "rev_iap":
                val = rev_iap
            elif formula_key == "rev_hybrid":
                val = rev_hybrid
            elif formula_key == "rev_other":
                val = (total_rev * Decimal("0.05")).quantize(Decimal("0.01"))
            elif formula_key == "cogs_apple":
                val = (rev_iap * APPLE_FEE_PCT_IAP).quantize(Decimal("0.01"))
            elif formula_key == "cogs_mkt":
                val = total_spend
            elif formula_key == "opex_salary":
                val = Decimal("200000000")
            elif formula_key == "opex_hosting":
                val = Decimal("30000000")
            elif formula_key == "opex_other":
                val = (total_rev * COST_OPERATE_RATIO).quantize(Decimal("0.01"))
            else:
                val = Decimal("0")
            result[f"m{m:02d}"] = val
        return result

    rows_spec = [
        # (sort, type, name, flow_type, cost_type, formula, amounts_key)
        (1, "header", "DOANH THU", "thu", None, None, None),
        (2, "data", "Doanh thu IAP Pure", "thu", None, None, "rev_iap"),
        (3, "data", "Doanh thu Hybrid + Old + New", "thu", None, None, "rev_hybrid"),
        (4, "data", "Doanh thu dịch vụ khác", "thu", None, None, "rev_other"),
        (5, "header", "GIÁ VỐN", "chi", "variable", None, None),
        (6, "data", "Apple Fee 2%", "chi", "variable", None, "cogs_apple"),
        (7, "data", "Chi phí marketing", "chi", "variable", None, "cogs_mkt"),
        (8, "header", "CHI PHÍ HOẠT ĐỘNG", "chi", "fixed", None, None),
        (9, "data", "Lương + BHXH", "chi", "fixed", None, "opex_salary"),
        (10, "data", "Hosting + dịch vụ", "chi", "fixed", None, "opex_hosting"),
        (11, "data", "Chi phí khác (8% DT)", "chi", "variable", None, "opex_other"),
        (12, "header", "LỢI NHUẬN", None, None, None, None),
        (13, "formula", "Gross Profit", None, None, "revenue - cogs", None),
        (14, "formula", "EBITDA", None, None, "gross_profit - opex", None),
        (15, "formula", "Net Profit (sau thuế)", None, None, "ebitda × (1 - tax_rate)", None),
    ]

    for sort, rtype, name, flow, cost_type, formula, amounts_key in rows_spec:
        params = {
            "id": str(uuid4()), "pid": plan_id, "n": name, "rt": rtype, "so": sort,
            "f": formula, "ft": flow, "ct": cost_type,
        }
        # Set m01..m12 nếu là data row
        m_cols = {f"m{m:02d}": None for m in range(1, 13)}
        if amounts_key:
            m_cols.update({k: v for k, v in month_amounts(amounts_key).items()})
        params.update(m_cols)
        db.execute(text("""
            INSERT INTO financial_plan_rows (
                id, plan_id, name, row_type, sort_order, account_config, formula, row_format,
                flow_type, cost_type,
                m01, m02, m03, m04, m05, m06, m07, m08, m09, m10, m11, m12,
                created_at, updated_at
            ) VALUES (
                :id, :pid, :n, :rt, :so, NULL, :f, NULL,
                :ft, :ct,
                :m01, :m02, :m03, :m04, :m05, :m06, :m07, :m08, :m09, :m10, :m11, :m12,
                now(), now()
            )
        """), params)

    # 3 scenarios
    scenarios = [
        ("Cơ sở", "plan", None, None, None, None, None),
        ("Tốt", "plan", Decimal("10"), Decimal("-5"), Decimal("0"), None, None),
        ("Xấu", "plan", Decimal("-15"), Decimal("5"), Decimal("5"), None, None),
    ]
    for name, base_type, adj_rev, adj_cogs, adj_opex, adj_fi, adj_fe in scenarios:
        db.execute(text("""
            INSERT INTO financial_scenarios (
                id, plan_id, name, base_type,
                adj_revenue, adj_cogs, adj_opex, adj_fin_income, adj_fin_expense
            ) VALUES (
                :id, :pid, :n, :bt, :ar, :ac, :ao, :afi, :afe
            )
        """), {
            "id": str(uuid4()), "pid": plan_id, "n": name, "bt": base_type,
            "ar": adj_rev, "ac": adj_cogs, "ao": adj_opex, "afi": adj_fi, "afe": adj_fe,
        })

    print(f"    inserted financial_plan + {len(rows_spec)} rows + {len(scenarios)} scenarios")


# ── Main ──────────────────────────────────────────────────────────────────────

def main() -> None:
    parser = argparse.ArgumentParser(description="Seed demo data cho 1 tenant.")
    parser.add_argument("--tenant-name", default="MATECH MOBILE")
    parser.add_argument("--year", type=int, default=2026)
    parser.add_argument("--reset", action="store_true", help="Xoá demo data cũ trước khi seed")
    args = parser.parse_args()

    if not XLSX_PATH.exists():
        print(f"❌ Không tìm thấy {XLSX_PATH}")
        sys.exit(1)

    revenue_excel, spend_excel = parse_excel_plans(XLSX_PATH)

    with create_session() as db:
        tenant_id = get_tenant_id(db, args.tenant_name)
        print(f"\nTenant '{args.tenant_name}' = {tenant_id}, year = {args.year}")

        # Set tenant context cho RLS
        db.execute(text(f"SET app.tenant_id = '{tenant_id}'"))

        # Lấy 1 internal admin user để dùng làm baseline_locked_by
        admin_row = db.execute(text(
            "SELECT id::text FROM users WHERE is_internal_admin = true ORDER BY created_at LIMIT 1"
        )).first()
        if not admin_row:
            print("⚠ Không có internal admin user — baseline sẽ không có locked_by")
            actor_user_id = None
        else:
            actor_user_id = admin_row[0]

        if args.reset:
            reset_demo_data(db, tenant_id, args.year)

        # Marketing
        app_map = seed_marketing_performance(db, tenant_id, args.year, revenue_excel, spend_excel)
        seed_actual_data(db, tenant_id, args.year, revenue_excel, spend_excel)
        seed_marketing_scenarios(db, tenant_id, args.year, app_map, actor_user_id)
        seed_marketing_campaigns(db, tenant_id, app_map)
        seed_marketing_checkpoints(db, tenant_id, args.year, app_map)

        # Fetch ListItems từ SQL Server; fallback sang hard-coded MATECH MOBILE map
        print("\nConnecting to SQL Server kế toán...")
        sqlsrv_conn = open_sql_server_connection(db, tenant_id)
        list_items = fetch_list_items_map(sqlsrv_conn) if sqlsrv_conn else {}
        if sqlsrv_conn:
            sqlsrv_conn.close()
            print(f"  ✓ Fetched {len(list_items)} ListItems từ SQL Server")
        else:
            list_items = LIST_ITEMS_FALLBACK
            print(f"  ℹ Dùng fallback map ({len(list_items)} ListItem MATECH MOBILE pre-seeded)")

        # Forecast
        seed_forecast(db, tenant_id, args.year, list_items)

        # Financial
        seed_financial(db, tenant_id, args.year)

        db.commit()
        print("\n✓ Done. Hãy refresh browser để xem dữ liệu.")


if __name__ == "__main__":
    main()
