"""Check GeneralLedger, OrganizationUnit, BankAccount columns and fix verification."""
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

# GeneralLedger columns
print("=== GeneralLedger columns ===")
cur.execute("SELECT TOP 1 * FROM GeneralLedger")
cols = [d[0] for d in cur.description]
print("  Columns:", cols)
r = cur.fetchone()
if r:
    for k, v in zip(cols, r):
        if v is not None:
            print(f"  {k} = {v!r}")

# GeneralLedger: count + account number distribution
print("\n=== GeneralLedger: 111%/112% accounts ===")
cur.execute("""
SELECT AccountNumber, COUNT(*) as cnt, SUM(DebitAmount) as deb, SUM(CreditAmount) as cred
FROM GeneralLedger
WHERE AccountNumber LIKE '111%' OR AccountNumber LIKE '112%'
GROUP BY AccountNumber
ORDER BY AccountNumber
""")
for r in cur.fetchall():
    print(f"  Acct={r[0]}  cnt={r[1]}  debit={r[2]!r}  credit={r[3]!r}")

# OrganizationUnit columns
print("\n=== OrganizationUnit columns ===")
cur.execute("SELECT TOP 3 * FROM OrganizationUnit")
cols = [d[0] for d in cur.description]
print("  Columns:", cols)
for r in cur.fetchall():
    print("  " + str({k: v for k, v in zip(cols, r) if v is not None}))

# BankAccount full column check
print("\n=== BankAccount columns & data ===")
cur.execute("SELECT * FROM BankAccount ORDER BY BankAccountNumber")
cols = [d[0] for d in cur.description]
print("  Columns:", cols)
for r in cur.fetchall():
    print("  " + str({k: repr(v) for k, v in zip(cols, r) if v is not None}))

# Check if BankAccountName exists
print("\n=== Does BankAccountName exist? ===")
cur.execute("""
SELECT column_name FROM information_schema.columns
WHERE table_name='BankAccount' ORDER BY ordinal_position
""")
for r in cur.fetchall():
    print(f"  {r[0]}")

# Check CA view OrganizationUnitName column
print("\n=== View_CAReceiptPayment: OrganizationUnitName samples ===")
cur.execute("SELECT TOP 5 OrganizationUnitName, BranchID FROM View_CAReceiptPayment ORDER BY RefDate DESC")
for r in cur.fetchall():
    print(f"  OrgUnit={r[0]!r}  BranchID={r[1]!r}")

# Check BA view for OrganizationUnitName
print("\n=== View_BADepositWithDraw columns (full) ===")
cur.execute("SELECT TOP 1 * FROM View_BADepositWithDraw")
cols = [d[0] for d in cur.description]
print("  All:", cols)

# Fund balance via GeneralLedger
print("\n=== Fund balances via GeneralLedger (as of today) ===")
cur.execute("""
SELECT
  CASE WHEN gl.BankAccountID IS NOT NULL THEN ba.BankAccountNumber ELSE N'Tien mat' END AS fund_name,
  gl.BankAccountID,
  SUM(gl.DebitAmount - gl.CreditAmount) AS balance
FROM GeneralLedger gl
LEFT JOIN BankAccount ba ON ba.BankAccountID = gl.BankAccountID
WHERE (gl.AccountNumber LIKE '111%' OR gl.AccountNumber LIKE '112%')
GROUP BY gl.BankAccountID, ba.BankAccountNumber
ORDER BY balance DESC
""")
for r in cur.fetchall():
    bid = repr(str(r[1]))[:40] if r[1] else 'NULL'
    print(f"  fund={r[0]!r}  id={bid}  balance={int(r[2] or 0):,}")

conn.close()
