"""Inspect ExpenseItem table columns + sample data."""
import pyodbc

CONN_STR = (
    "DRIVER={ODBC Driver 17 for SQL Server};"
    "SERVER=MRT_DZUNG\\SQLEXPRESS;"
    "DATABASE=MATECH MOBILE;"
    "Trusted_Connection=yes;"
)

conn = pyodbc.connect(CONN_STR, readonly=True)
cur = conn.cursor()

print("=== ExpenseItem columns ===")
cur.execute(
    "SELECT COLUMN_NAME, DATA_TYPE, IS_NULLABLE "
    "FROM INFORMATION_SCHEMA.COLUMNS "
    "WHERE TABLE_NAME = 'ExpenseItem' "
    "ORDER BY ORDINAL_POSITION"
)
for r in cur.fetchall():
    print(f"  {r[0]:40s} {r[1]:20s} NULL={r[2]}")

print("\n=== Row count ===")
cur.execute("SELECT COUNT(*) FROM ExpenseItem")
print(f"  total = {cur.fetchone()[0]}")

print("\n=== Sample rows (top 5) ===")
cur.execute("SELECT TOP 5 * FROM ExpenseItem")
cols = [d[0] for d in cur.description]
print("  Columns:", cols)
for row in cur.fetchall():
    print(" ", dict(zip(cols, row)))

print("\n=== GeneralLedger.ExpenseItemID populated rows? ===")
cur.execute("SELECT COUNT(*) FROM GeneralLedger WHERE ExpenseItemID IS NOT NULL")
print(f"  GL rows with ExpenseItemID = {cur.fetchone()[0]}")

print("\n=== Distinct ExpenseItemID in GL (top 10) ===")
cur.execute(
    "SELECT TOP 10 ExpenseItemID, COUNT(*) AS cnt "
    "FROM GeneralLedger WHERE ExpenseItemID IS NOT NULL "
    "GROUP BY ExpenseItemID ORDER BY cnt DESC"
)
for r in cur.fetchall():
    print(f"  {r[0]}  cnt={r[1]}")

conn.close()
