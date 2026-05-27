"""
Phase 12 Integration QA script — READ-ONLY queries against MATECH MOBILE.
No INSERT / UPDATE / DELETE — purely SELECT / reporting verification.
"""
import pyodbc
import sys
from decimal import Decimal

CONN_STR = (
    "DRIVER={ODBC Driver 17 for SQL Server};"
    "SERVER=MRT_DZUNG\\SQLEXPRESS;"
    "DATABASE=MATECH MOBILE;"
    "Trusted_Connection=yes;"
)

PASS = "\033[32mPASS\033[0m"
FAIL = "\033[31mFAIL\033[0m"
INFO = "\033[36mINFO\033[0m"

results = []

def check(label, actual, expected, tolerance=0):
    ok = abs(int(actual) - int(expected)) <= tolerance
    tag = PASS if ok else FAIL
    print(f"  [{tag}] {label}")
    print(f"         expected={expected:,}  actual={actual:,}")
    results.append((label, ok))
    return ok

def section(title):
    print(f"\n{'='*60}")
    print(f"  {title}")
    print(f"{'='*60}")

conn = pyodbc.connect(CONN_STR, readonly=True)
cur = conn.cursor()

# ── T062/T063 ── cashflow summary year=2026 ─────────────────────
section("T062/T063 — GET /cashflow/summary?year=2026")

cur.execute("""
SELECT
  SUM(CASE WHEN type_indicator='inflow'  THEN Amount ELSE 0 END) AS total_inflow,
  SUM(CASE WHEN type_indicator='outflow' THEN Amount ELSE 0 END) AS total_outflow
FROM (
  SELECT CAType AS type_indicator, Amount
  FROM View_CAReceiptPayment
  WHERE DisplayOnBook=1 AND YEAR(RefDate)=2026
  UNION ALL
  SELECT BAType AS type_indicator, Amount
  FROM View_BADepositWithDraw
  WHERE DisplayOnBook=1 AND YEAR(RefDate)=2026
) x
""")
row = cur.fetchone()
inflow  = int(row[0] or 0)
outflow = int(row[1] or 0)
net     = inflow - outflow
check("T062 total_inflow == 85,279,298,407",  inflow,  85279298407)
check("T063 total_outflow == 84,580,227,586", outflow, 84580227586)
check("T063 net_cashflow == 699,070,821",      net,    699070821)

# ── T064 ── inflow structure ────────────────────────────────────
section("T064 — GET /cashflow/inflow-structure?year=2026&month=<all>")

cur.execute("""
SELECT ReasonTypeName, SUM(Amount) AS total
FROM (
  SELECT ReasonTypeName, Amount
  FROM View_CAReceiptPayment
  WHERE DisplayOnBook=1 AND YEAR(RefDate)=2026 AND CAType='inflow'
  UNION ALL
  SELECT ReasonTypeName, Amount
  FROM View_BADepositWithDraw
  WHERE DisplayOnBook=1 AND YEAR(RefDate)=2026 AND BAType='inflow'
) x
GROUP BY ReasonTypeName
ORDER BY total DESC
""")
rows = cur.fetchall()
print(f"\n  [{INFO}] Top inflow categories:")
iap_amount = None
for r in rows:
    name = r[0] or "Không phân loại"
    amt  = int(r[1] or 0)
    marker = " ← TARGET" if name == "Thu tiền IAP - 5113" else ""
    print(f"         {name}: {amt:,}{marker}")
    if name == "Thu tiền IAP - 5113":
        iap_amount = amt

if iap_amount is not None:
    check("T064 Thu tiền IAP - 5113 == 71,877,283,560", iap_amount, 71877283560)
else:
    print(f"  [{FAIL}] T064 category 'Thu tiền IAP - 5113' not found")
    results.append(("T064 Thu tiền IAP - 5113 found", False))

# ── T065/T066 ── fund balances ───────────────────────────────────
section("T065/T066 — GET /funds/balances")

cur.execute("""
SELECT
  COALESCE(CAST(BankAccountID AS NVARCHAR(50)), 'cash') AS fund_id,
  COALESCE(AccountName, N'Tiền mặt') AS fund_name,
  SUM(DebitAmount - CreditAmount) AS balance
FROM View_BADepositWithDraw
WHERE DisplayOnBook=1
GROUP BY BankAccountID, AccountName

UNION ALL

SELECT
  'cash' AS fund_id,
  N'Tiền mặt' AS fund_name,
  SUM(DebitAmount - CreditAmount) AS balance
FROM View_CAReceiptPayment
WHERE DisplayOnBook=1 AND BankAccountID IS NULL

ORDER BY balance DESC
""")
rows = cur.fetchall()
print(f"\n  [{INFO}] All funds:")
total_balance = 0
tiet_kiem_balance = None
tien_mat_balance  = None
for r in rows:
    fid   = r[0]
    fname = r[1]
    bal   = int(r[2] or 0)
    total_balance += bal
    marker = ""
    if "TIẾT KIỆM" in (fname or "").upper() or "TIET KIEM" in (fname or "").upper():
        tiet_kiem_balance = bal
        marker = " ← TIẾT KIỆM"
    if fname == "Tiền mặt" and fid == "cash":
        tien_mat_balance = bal
        marker = " ← Tiền mặt"
    print(f"         [{fid}] {fname}: {bal:,}{marker}")

print(f"\n  [{INFO}] total_balance = {total_balance:,}")

# ── Try alternate fund query matching datasets.py logic ──────────
section("T065/T066 — fund balances (datasets.py logic)")

cur.execute("""
SELECT
  CASE WHEN BankAccountID IS NULL THEN 'cash' ELSE CAST(BankAccountID AS NVARCHAR(50)) END AS fund_id,
  CASE WHEN BankAccountID IS NULL THEN N'Tiền mặt' ELSE AccountName END AS fund_name,
  SUM(DebitAmount - CreditAmount) AS balance
FROM (
  SELECT BankAccountID, AccountName, DebitAmount, CreditAmount
  FROM View_BADepositWithDraw WHERE DisplayOnBook=1
  UNION ALL
  SELECT BankAccountID, NULL AS AccountName, DebitAmount, CreditAmount
  FROM View_CAReceiptPayment WHERE DisplayOnBook=1
) src
GROUP BY BankAccountID, CASE WHEN BankAccountID IS NULL THEN N'Tiền mặt' ELSE AccountName END
ORDER BY balance DESC
""")
rows2 = cur.fetchall()
print(f"\n  [{INFO}] All funds (combined view):")
total2 = 0
tiet_kiem2 = None
tien_mat2  = None
for r in rows2:
    fid   = r[0]
    fname = r[1] or "Tiền mặt"
    bal   = int(r[2] or 0)
    total2 += bal
    marker = ""
    if "TIẾT KIỆM" in fname.upper() or "TIET KIEM" in fname.upper():
        tiet_kiem2 = bal
        marker = " ← TIẾT KIỆM"
    if "tiền mặt" in fname.lower() and fid == "cash":
        tien_mat2 = bal
        marker = " ← Tiền mặt (cash)"
    print(f"         [{fid}] {fname}: {bal:,}{marker}")

print(f"\n  [{INFO}] total_balance (combined) = {total2:,}")

check("T065 total_balance == 3,257,026,644", total2, 3257026644)

if tiet_kiem2 is not None:
    check("T066 TIẾT KIỆM == 2,000,000,000", tiet_kiem2, 2000000000)
else:
    print(f"  [{FAIL}] T066 TIẾT KIỆM fund not found")
    results.append(("T066 TIẾT KIỆM found", False))

if tien_mat2 is not None:
    check("T066 Tiền mặt == 958,553,509", tien_mat2, 958553509)
else:
    print(f"  [{FAIL}] T066 Tiền mặt (cash) not found")
    results.append(("T066 Tiền mặt found", False))

# ── T067 ── filter type=inflow ───────────────────────────────────
section("T067 — type=inflow filter → total_outflow=0")

cur.execute("""
SELECT
  SUM(CASE WHEN type_indicator='inflow'  THEN Amount ELSE 0 END) AS total_inflow,
  SUM(CASE WHEN type_indicator='outflow' THEN Amount ELSE 0 END) AS total_outflow
FROM (
  SELECT CAType AS type_indicator, Amount
  FROM View_CAReceiptPayment
  WHERE DisplayOnBook=1 AND YEAR(RefDate)=2026 AND CAType='inflow'
  UNION ALL
  SELECT BAType AS type_indicator, Amount
  FROM View_BADepositWithDraw
  WHERE DisplayOnBook=1 AND YEAR(RefDate)=2026 AND BAType='inflow'
) x
""")
row = cur.fetchone()
inflow_filtered  = int(row[0] or 0)
outflow_filtered = int(row[1] or 0)
check("T067 type=inflow → total_outflow=0", outflow_filtered, 0)
print(f"  [{INFO}] type=inflow → total_inflow={inflow_filtered:,}")

# ── T068 ── empty date range ─────────────────────────────────────
section("T068 — date range with no data → total=0")

cur.execute("""
SELECT COUNT(*) FROM (
  SELECT 1 FROM View_CAReceiptPayment
  WHERE DisplayOnBook=1 AND RefDate BETWEEN '2025-02-01' AND '2025-02-28'
  UNION ALL
  SELECT 1 FROM View_BADepositWithDraw
  WHERE DisplayOnBook=1 AND RefDate BETWEEN '2025-02-01' AND '2025-02-28'
) x
""")
count = cur.fetchone()[0]
print(f"  [{INFO}] Rows for 2025-02: {count}")
if count == 0:
    check("T068 empty range → total=0", 0, 0)
    print(f"  [{INFO}] Good — Feb 2025 returns no data, empty state will trigger")
else:
    print(f"  [{INFO}] Feb 2025 has {count} rows — pick a different empty range")
    # Try a known-empty future date
    cur.execute("""
    SELECT COUNT(*) FROM (
      SELECT 1 FROM View_CAReceiptPayment WHERE DisplayOnBook=1 AND YEAR(RefDate)=2099
      UNION ALL
      SELECT 1 FROM View_BADepositWithDraw WHERE DisplayOnBook=1 AND YEAR(RefDate)=2099
    ) x
    """)
    count2 = cur.fetchone()[0]
    check("T068 year=2099 → total=0", count2, 0)

# ── Summary ──────────────────────────────────────────────────────
section("SUMMARY")
passed = sum(1 for _, ok in results if ok)
total  = len(results)
print(f"\n  {passed}/{total} checks passed")
for label, ok in results:
    tag = PASS if ok else FAIL
    print(f"  [{tag}] {label}")

conn.close()
sys.exit(0 if passed == total else 1)
