"""Inspect lookup tables for categories and fund accounts."""
import pyodbc

CONN_STR = (
    "DRIVER={ODBC Driver 17 for SQL Server};"
    "SERVER=MRT_DZUNG\\SQLEXPRESS;"
    "DATABASE=MATECH MOBILE;"
    "Trusted_Connection=yes;"
)

conn = pyodbc.connect(CONN_STR, readonly=True)
cur = conn.cursor()

# Find tables with ReasonType
print("=== Tables containing 'ReasonType' ===")
cur.execute("""
SELECT t.name AS tbl, c.name AS col
FROM sys.tables t JOIN sys.columns c ON t.object_id=c.object_id
WHERE c.name LIKE '%ReasonType%'
ORDER BY t.name, c.name
""")
for r in cur.fetchall():
    print(f"  {r[0]}.{r[1]}")

# Find tables with BankAccount
print("\n=== Tables containing 'BankAccount' ===")
cur.execute("""
SELECT t.name AS tbl, c.name AS col
FROM sys.tables t JOIN sys.columns c ON t.object_id=c.object_id
WHERE c.name LIKE '%BankAccount%'
ORDER BY t.name, c.name
""")
for r in cur.fetchall():
    print(f"  {r[0]}.{r[1]}")

# Check CAReasonType table
print("\n=== CAReasonType sample ===")
try:
    cur.execute("SELECT TOP 5 * FROM CAReasonType")
    cols = [d[0] for d in cur.description]
    print("  Columns:", cols)
    for row in cur.fetchall():
        print(" ", dict(zip(cols, row)))
except Exception as e:
    print(f"  Not found: {e}")

# Check CAType / ReasonType views
print("\n=== Views containing 'ReasonType' ===")
cur.execute("""
SELECT v.name AS vw, c.name AS col
FROM sys.views v JOIN sys.columns c ON v.object_id=c.object_id
WHERE c.name LIKE '%ReasonType%'
ORDER BY v.name, c.name
""")
for r in cur.fetchall():
    print(f"  {r[0]}.{r[1]}")

# Check BankAccount table
print("\n=== BankAccount / ca_bank tables ===")
cur.execute("""
SELECT name FROM sys.tables WHERE name LIKE '%Bank%' OR name LIKE '%bank%'
ORDER BY name
""")
for r in cur.fetchall():
    print(f"  {r[0]}")

# Try to get fund names
print("\n=== Sample BankAccountID values in View_BADepositWithDraw ===")
cur.execute("""
SELECT DISTINCT BankAccountID, BankName, COUNT(*) as cnt
FROM View_BADepositWithDraw WHERE DisplayOnBook=1
GROUP BY BankAccountID, BankName
ORDER BY cnt DESC
""")
for r in cur.fetchall():
    print(f"  ID={r[0]}  BankName={r[1]}  cnt={r[2]}")

# CA ReasonType name
print("\n=== Distinct ReasonTypeID + name join attempt ===")
cur.execute("""
SELECT TOP 5 ReasonTypeID, JournalMemo FROM View_CAReceiptPayment
WHERE DisplayOnBook=1 AND CAType='inflow'
ORDER BY TotalAmount DESC
""")
for r in cur.fetchall():
    print(f"  ReasonTypeID={r[0]}  JournalMemo={r[1]}")

conn.close()
