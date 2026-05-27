"""Deep analysis: find correct filters and mapping to match reference values."""
import pyodbc, sys, io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

CONN_STR = (
    "DRIVER={ODBC Driver 17 for SQL Server};"
    "SERVER=MRT_DZUNG\\SQLEXPRESS;"
    "DATABASE=MATECH MOBILE;"
    "Trusted_Connection=yes;"
)

conn = pyodbc.connect(CONN_STR, readonly=True)
cur = conn.cursor()

TARGET_INFLOW  = 85_279_298_407
TARGET_OUTFLOW = 84_580_227_586
TARGET_NET     = 699_070_821

# ── 1. All possible sums ─────────────────────────────────────────
print("=== 1. All combinations for year=2026 ===")
cur.execute("""
SELECT 'CA' as src, CAType as t, IsPostedFinance as pf, IsPostedManagement as pm,
       COUNT(*) as cnt, SUM(TotalAmount) as tot, SUM(TotalAmountOC) as totOC
FROM View_CAReceiptPayment WHERE YEAR(RefDate)=2026
GROUP BY CAType, IsPostedFinance, IsPostedManagement
ORDER BY CAType
""")
for r in cur.fetchall():
    print(f"  {r[0]} type={r[1]} posted_fin={r[2]} posted_mgmt={r[3]} cnt={r[4]} TotalAmount={r[5]} TotalAmountOC={r[6]}")

cur.execute("""
SELECT 'BA' as src, BAType as t, IsPostedFinance as pf, IsPostedManagement as pm,
       COUNT(*) as cnt, SUM(TotalAmount) as tot, SUM(TotalAmountOC) as totOC
FROM View_BADepositWithDraw WHERE YEAR(RefDate)=2026
GROUP BY BAType, IsPostedFinance, IsPostedManagement
ORDER BY BAType
""")
for r in cur.fetchall():
    print(f"  {r[0]} type={r[1]} posted_fin={r[2]} posted_mgmt={r[3]} cnt={r[4]} TotalAmount={r[5]} TotalAmountOC={r[6]}")

# ── 2. Check if BAType=1 CA+BA is inflow ─────────────────────────
print("\n=== 2. Try CAType=1 & BAType=1 as inflow, 0 as outflow ===")
cur.execute("""
SELECT
  SUM(CASE WHEN src='CA' AND t=1 THEN tot ELSE 0 END) as ca_inflow,
  SUM(CASE WHEN src='CA' AND t=0 THEN tot ELSE 0 END) as ca_outflow,
  SUM(CASE WHEN src='BA' AND t=1 THEN tot ELSE 0 END) as ba_inflow,
  SUM(CASE WHEN src='BA' AND t=0 THEN tot ELSE 0 END) as ba_outflow
FROM (
  SELECT 'CA' as src, CAType as t, SUM(TotalAmount) as tot
  FROM View_CAReceiptPayment WHERE YEAR(RefDate)=2026 GROUP BY CAType
  UNION ALL
  SELECT 'BA' as src, BAType as t, SUM(TotalAmount) as tot
  FROM View_BADepositWithDraw WHERE YEAR(RefDate)=2026 GROUP BY BAType
) x
""")
r = cur.fetchone()
ca_in, ca_out, ba_in, ba_out = [int(v or 0) for v in r]
tot_in  = ca_in + ba_in
tot_out = ca_out + ba_out
print(f"  CA inflow={ca_in:,}  CA outflow={ca_out:,}")
print(f"  BA inflow={ba_in:,}  BA outflow={ba_out:,}")
print(f"  TOTAL inflow={tot_in:,}  outflow={tot_out:,}  net={tot_in-tot_out:,}")
print(f"  Target: {TARGET_INFLOW:,} / {TARGET_OUTFLOW:,} / {TARGET_NET:,}")

# ── 3. Check BA BankAccountID null/not-null split ────────────────
print("\n=== 3. BA with BankAccountID NULL vs not-null ===")
cur.execute("""
SELECT
  CASE WHEN BankAccountID IS NULL THEN 'NULL' ELSE 'has_id' END as bid,
  BAType, COUNT(*) as cnt, SUM(TotalAmount) as tot
FROM View_BADepositWithDraw WHERE YEAR(RefDate)=2026
GROUP BY CASE WHEN BankAccountID IS NULL THEN 'NULL' ELSE 'has_id' END, BAType
ORDER BY bid, BAType
""")
for r in cur.fetchall():
    print(f"  BankAccountID={r[0]} BAType={r[1]} cnt={r[2]} tot={int(r[3] or 0):,}")

# ── 4. CA: check if NULL BankAccountID exists ────────────────────
print("\n=== 4. Check CA view for BankAccountID column ===")
cur.execute("SELECT TOP 1 * FROM View_CAReceiptPayment")
cols = [d[0] for d in cur.description]
print("  Columns with 'Bank':", [c for c in cols if 'Bank' in c or 'bank' in c])
print("  Columns with 'Account':", [c for c in cols if 'Account' in c])

# ── 5. Check if data outside 2026 exists for reference matching ──
print("\n=== 5. All years in data ===")
cur.execute("""
SELECT YEAR(RefDate) as yr, COUNT(*) as cnt, SUM(TotalAmount) as tot
FROM (
  SELECT RefDate, TotalAmount FROM View_CAReceiptPayment
  UNION ALL
  SELECT RefDate, TotalAmount FROM View_BADepositWithDraw
) x
GROUP BY YEAR(RefDate) ORDER BY yr
""")
for r in cur.fetchall():
    print(f"  Year={r[0]}  cnt={r[1]}  total={int(r[2] or 0):,}")

# ── 6. Check ReasonTypeName from CABAReasonType join ────────────
print("\n=== 6. Top inflow categories via CABAReasonType JOIN (CA side) ===")
cur.execute("""
SELECT r.ReasonTypeName, SUM(c.TotalAmount) as total
FROM View_CAReceiptPayment c
LEFT JOIN CABAReasonType r ON c.ReasonTypeID = r.ReasonTypeID
WHERE YEAR(c.RefDate)=2026 AND c.CAType=1
GROUP BY r.ReasonTypeName
ORDER BY total DESC
""")
for r in cur.fetchall():
    print(f"  Name={r[0]!r}  total={int(r[1] or 0):,}")

print("\n=== 7. All ReasonTypeNames (BA inflow, BAType=1) ===")
cur.execute("""
SELECT r.ReasonTypeName, SUM(b.TotalAmount) as total
FROM View_BADepositWithDraw b
LEFT JOIN CABAReasonType r ON b.ReasonTypeID = r.ReasonTypeID
WHERE YEAR(b.RefDate)=2026 AND b.BAType=1
GROUP BY r.ReasonTypeName
ORDER BY total DESC
""")
for r in cur.fetchall():
    print(f"  Name={r[0]!r}  total={int(r[1] or 0):,}")

conn.close()
