"""Inspect CAType/BAType values and lookup tables."""
import pyodbc
import sys
import io

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

CONN_STR = (
    "DRIVER={ODBC Driver 17 for SQL Server};"
    "SERVER=MRT_DZUNG\\SQLEXPRESS;"
    "DATABASE=MATECH MOBILE;"
    "Trusted_Connection=yes;"
)

conn = pyodbc.connect(CONN_STR, readonly=True)
cur = conn.cursor()

# CAType distinct values - check raw data first
print("=== View_CAReceiptPayment sample row ===")
cur.execute("SELECT TOP 3 RefDate, CAType, TotalAmount, ReasonTypeID, CreatedBy FROM View_CAReceiptPayment WHERE DisplayOnBook=1 AND YEAR(RefDate)=2026")
cols = [d[0] for d in cur.description]
for r in cur.fetchall():
    print("  " + str(dict(zip(cols, r))))

print("\n=== View_BADepositWithDraw sample row ===")
cur.execute("SELECT TOP 3 RefDate, BAType, TotalAmount, BankAccountID, BankName, ReasonTypeID, CreatedBy FROM View_BADepositWithDraw WHERE DisplayOnBook=1 AND YEAR(RefDate)=2026")
cols = [d[0] for d in cur.description]
for r in cur.fetchall():
    print("  " + str(dict(zip(cols, r))))

# Check CABAReasonType
print("\n=== CABAReasonType top 10 ===")
cur.execute("SELECT TOP 10 ReasonTypeID, RefType, ReasonTypeName FROM CABAReasonType")
for r in cur.fetchall():
    print(f"  {r[0]!r}  RefType={r[1]!r}  Name={r[2]!r}")

# Check BankAccount table columns
print("\n=== BankAccount table columns ===")
cur.execute("SELECT TOP 1 * FROM BankAccount")
cols = [d[0] for d in cur.description]
print("  Columns:", cols)
r = cur.fetchone()
if r:
    print("  Sample:", {k: repr(v) for k, v in zip(cols, r)})

# Check BankAccount with names
print("\n=== BankAccount records ===")
cur.execute("SELECT BankAccountID, BankAccountNumber, BankName FROM BankAccount ORDER BY BankName")
try:
    cols = [d[0] for d in cur.description]
except:
    pass
for r in cur.fetchall():
    print(f"  ID={r[0]!r}  Num={r[1]!r}  Bank={r[2]!r}")

# Sum by CA type values
print("\n=== CA TotalAmount totals for 2026 ===")
cur.execute("""
SELECT CAType, COUNT(*) as cnt, SUM(TotalAmount) as total
FROM View_CAReceiptPayment WHERE DisplayOnBook=1 AND YEAR(RefDate)=2026
GROUP BY CAType ORDER BY CAType
""")
for r in cur.fetchall():
    print(f"  CAType={r[0]!r}  cnt={r[1]}  total={r[2]}")

print("\n=== BA TotalAmount totals for 2026 ===")
cur.execute("""
SELECT BAType, COUNT(*) as cnt, SUM(TotalAmount) as total
FROM View_BADepositWithDraw WHERE DisplayOnBook=1 AND YEAR(RefDate)=2026
GROUP BY BAType ORDER BY BAType
""")
for r in cur.fetchall():
    print(f"  BAType={r[0]!r}  cnt={r[1]}  total={r[2]}")

conn.close()
