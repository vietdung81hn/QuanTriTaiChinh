"""Inspect column names in the two cashflow views."""
import pyodbc

CONN_STR = (
    "DRIVER={ODBC Driver 17 for SQL Server};"
    "SERVER=MRT_DZUNG\\SQLEXPRESS;"
    "DATABASE=MATECH MOBILE;"
    "Trusted_Connection=yes;"
)

conn = pyodbc.connect(CONN_STR, readonly=True)
cur = conn.cursor()

for view in ("View_CAReceiptPayment", "View_BADepositWithDraw"):
    print(f"\n{'='*60}")
    print(f"  {view}")
    print(f"{'='*60}")
    cur.execute(f"SELECT TOP 1 * FROM {view} WHERE DisplayOnBook=1")
    cols = [d[0] for d in cur.description]
    for col in cols:
        print(f"  {col}")
    print()
    # Show one sample row
    row = cur.fetchone()
    if row:
        for col, val in zip(cols, row):
            print(f"  {col} = {repr(val)}")

conn.close()
