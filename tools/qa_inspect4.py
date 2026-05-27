"""Check DisplayOnBook, IsPosted fields and sum without filter."""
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

# Check DisplayOnBook values
print("=== CA: DisplayOnBook distribution ===")
cur.execute("SELECT DisplayOnBook, COUNT(*) as cnt FROM View_CAReceiptPayment GROUP BY DisplayOnBook")
for r in cur.fetchall():
    print(f"  DisplayOnBook={r[0]!r}  cnt={r[1]}")

print("\n=== BA: DisplayOnBook distribution ===")
cur.execute("SELECT DisplayOnBook, COUNT(*) as cnt FROM View_BADepositWithDraw GROUP BY DisplayOnBook")
for r in cur.fetchall():
    print(f"  DisplayOnBook={r[0]!r}  cnt={r[1]}")

# Check IsPostedFinance / IsPostedManagement
print("\n=== CA IsPosted distribution ===")
cur.execute("""
SELECT IsPostedFinance, IsPostedManagement, COUNT(*) as cnt
FROM View_CAReceiptPayment
GROUP BY IsPostedFinance, IsPostedManagement
""")
for r in cur.fetchall():
    print(f"  IsPostedFinance={r[0]!r}  IsPostedManagement={r[1]!r}  cnt={r[2]}")

print("\n=== BA IsPosted distribution ===")
cur.execute("""
SELECT IsPostedFinance, IsPostedManagement, COUNT(*) as cnt
FROM View_BADepositWithDraw
GROUP BY IsPostedFinance, IsPostedManagement
""")
for r in cur.fetchall():
    print(f"  IsPostedFinance={r[0]!r}  IsPostedManagement={r[1]!r}  cnt={r[2]}")

# Sum without any filter
print("\n=== CA: Total by CAType (no filter) year=2026 ===")
cur.execute("""
SELECT CAType, COUNT(*) as cnt, SUM(TotalAmount) as total
FROM View_CAReceiptPayment WHERE YEAR(RefDate)=2026
GROUP BY CAType ORDER BY CAType
""")
for r in cur.fetchall():
    print(f"  CAType={r[0]!r}  cnt={r[1]}  total={r[2]}")

print("\n=== BA: Total by BAType (no filter) year=2026 ===")
cur.execute("""
SELECT BAType, COUNT(*) as cnt, SUM(TotalAmount) as total
FROM View_BADepositWithDraw WHERE YEAR(RefDate)=2026
GROUP BY BAType ORDER BY BAType
""")
for r in cur.fetchall():
    print(f"  BAType={r[0]!r}  cnt={r[1]}  total={r[2]}")

# Grand total without DisplayOnBook filter
print("\n=== Grand total (no DisplayOnBook filter) year=2026 ===")
cur.execute("""
SELECT
  SUM(CASE WHEN CAType=1 THEN TotalAmount ELSE 0 END) as ca_type1,
  SUM(CASE WHEN CAType=0 THEN TotalAmount ELSE 0 END) as ca_type0
FROM View_CAReceiptPayment WHERE YEAR(RefDate)=2026
""")
r = cur.fetchone()
print(f"  CA: type1={r[0]}  type0={r[1]}")

cur.execute("""
SELECT
  SUM(CASE WHEN BAType=1 THEN TotalAmount ELSE 0 END) as ba_type1,
  SUM(CASE WHEN BAType=0 THEN TotalAmount ELSE 0 END) as ba_type0
FROM View_BADepositWithDraw WHERE YEAR(RefDate)=2026
""")
r = cur.fetchone()
print(f"  BA: type1={r[0]}  type0={r[1]}")

# Check combined total to match reference 85,279,298,407
cur.execute("""
SELECT
  SUM(CASE WHEN type_ind=1 THEN amt ELSE 0 END) as inflow,
  SUM(CASE WHEN type_ind=0 THEN amt ELSE 0 END) as outflow
FROM (
  SELECT CAType as type_ind, TotalAmount as amt FROM View_CAReceiptPayment WHERE YEAR(RefDate)=2026
  UNION ALL
  SELECT BAType as type_ind, TotalAmount as amt FROM View_BADepositWithDraw WHERE YEAR(RefDate)=2026
) x
""")
r = cur.fetchone()
inflow = int(r[0] or 0)
outflow = int(r[1] or 0)
net = inflow - outflow
print(f"\n=== Combined (type=1 as inflow, type=0 as outflow) ===")
print(f"  inflow={inflow:,}  outflow={outflow:,}  net={net:,}")
print(f"  Reference: inflow=85,279,298,407  outflow=84,580,227,586  net=699,070,821")

conn.close()
