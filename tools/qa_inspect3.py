"""Check available data in views."""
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

print("=== View_CAReceiptPayment row count and year range ===")
cur.execute("SELECT COUNT(*), MIN(RefDate), MAX(RefDate) FROM View_CAReceiptPayment")
r = cur.fetchone()
print(f"  Total rows={r[0]}, MinDate={r[1]}, MaxDate={r[2]}")

cur.execute("SELECT COUNT(*), MIN(RefDate), MAX(RefDate) FROM View_CAReceiptPayment WHERE DisplayOnBook=1")
r = cur.fetchone()
print(f"  DisplayOnBook=1: rows={r[0]}, MinDate={r[1]}, MaxDate={r[2]}")

print("\n=== Rows by year (CA) ===")
cur.execute("""
SELECT YEAR(RefDate) as yr, COUNT(*) as cnt, SUM(TotalAmount) as total
FROM View_CAReceiptPayment WHERE DisplayOnBook=1
GROUP BY YEAR(RefDate) ORDER BY yr DESC
""")
for r in cur.fetchall():
    print(f"  Year={r[0]}  cnt={r[1]}  total={r[2]}")

print("\n=== View_BADepositWithDraw row count ===")
cur.execute("SELECT COUNT(*), MIN(RefDate), MAX(RefDate) FROM View_BADepositWithDraw")
r = cur.fetchone()
print(f"  Total rows={r[0]}, MinDate={r[1]}, MaxDate={r[2]}")

cur.execute("SELECT COUNT(*), MIN(RefDate), MAX(RefDate) FROM View_BADepositWithDraw WHERE DisplayOnBook=1")
r = cur.fetchone()
print(f"  DisplayOnBook=1: rows={r[0]}, MinDate={r[1]}, MaxDate={r[2]}")

print("\n=== Rows by year (BA) ===")
cur.execute("""
SELECT YEAR(RefDate) as yr, COUNT(*) as cnt, SUM(TotalAmount) as total
FROM View_BADepositWithDraw WHERE DisplayOnBook=1
GROUP BY YEAR(RefDate) ORDER BY yr DESC
""")
for r in cur.fetchall():
    print(f"  Year={r[0]}  cnt={r[1]}  total={r[2]}")

# What are CAType values?
print("\n=== CAType distinct (all data) ===")
cur.execute("SELECT DISTINCT CAType FROM View_CAReceiptPayment")
for r in cur.fetchall():
    print(f"  CAType={r[0]!r} type={type(r[0]).__name__}")

print("\n=== BAType distinct (all data) ===")
cur.execute("SELECT DISTINCT BAType FROM View_BADepositWithDraw")
for r in cur.fetchall():
    print(f"  BAType={r[0]!r} type={type(r[0]).__name__}")

# Sample row without filter
print("\n=== CA sample row (no filter) ===")
cur.execute("SELECT TOP 1 RefDate, CAType, TotalAmount, ReasonTypeID, DisplayOnBook FROM View_CAReceiptPayment ORDER BY RefDate DESC")
cols = [d[0] for d in cur.description]
r = cur.fetchone()
if r:
    for k, v in zip(cols, r):
        print(f"  {k} = {v!r}")

conn.close()
