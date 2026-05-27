"""Check GeneralLedger 111/112 split and fix fund balance."""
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

# Check BankAccountID null/not-null for each account number group
print("=== GeneralLedger: AccountNumber + BankAccountID IS NULL breakdown ===")
cur.execute("""
SELECT
  LEFT(AccountNumber, 4) as acct4,
  CASE WHEN BankAccountID IS NULL THEN 'NULL' ELSE 'has_id' END as bid_state,
  COUNT(*) as cnt,
  SUM(DebitAmount) as deb,
  SUM(CreditAmount) as cred,
  SUM(DebitAmount - CreditAmount) as bal
FROM GeneralLedger
WHERE AccountNumber LIKE '111%' OR AccountNumber LIKE '112%'
GROUP BY LEFT(AccountNumber, 4),
         CASE WHEN BankAccountID IS NULL THEN 'NULL' ELSE 'has_id' END
ORDER BY acct4, bid_state
""")
for r in cur.fetchall():
    deb  = int(r[3] or 0)
    cred = int(r[4] or 0)
    bal  = int(r[5] or 0)
    print(f"  acct={r[0]}  bankid={r[1]}  cnt={r[2]}  deb={deb:,}  cred={cred:,}  bal={bal:,}")

# Better fund balance query - separate 111 (cash) from 112 (bank)
print("\n=== Correct fund balances (111=cash, 112=bank) ===")
cur.execute("""
SELECT
  CASE
    WHEN gl.AccountNumber LIKE '111%' THEN N'Tien mat'
    WHEN ba.BankAccountNumber IS NOT NULL THEN ba.BankAccountNumber
    ELSE N'Tien gui khac'
  END AS fund_name,
  CASE WHEN gl.AccountNumber LIKE '111%' THEN NULL ELSE gl.BankAccountID END AS bank_id,
  SUM(gl.DebitAmount - gl.CreditAmount) AS balance
FROM GeneralLedger gl
LEFT JOIN BankAccount ba ON ba.BankAccountID = gl.BankAccountID
WHERE (gl.AccountNumber LIKE '111%' OR gl.AccountNumber LIKE '112%')
GROUP BY
  CASE WHEN gl.AccountNumber LIKE '111%' THEN N'Tien mat'
       WHEN ba.BankAccountNumber IS NOT NULL THEN ba.BankAccountNumber
       ELSE N'Tien gui khac' END,
  CASE WHEN gl.AccountNumber LIKE '111%' THEN NULL ELSE gl.BankAccountID END
HAVING SUM(gl.DebitAmount - gl.CreditAmount) <> 0
ORDER BY balance DESC
""")
rows = cur.fetchall()
total = 0
for r in rows:
    bal = int(r[2] or 0)
    total += bal
    bid = repr(str(r[1]))[:40] if r[1] else 'NULL'
    print(f"  name={r[0]!r}  id={bid}  balance={bal:,}")
print(f"\n  TOTAL BALANCE = {total:,}")
print(f"  Reference spec: 3,257,026,644")

# Check TotalAmount vs TotalAmountOC in BA view
print("\n=== BA view: sample rows with currency info ===")
cur.execute("""
SELECT TOP 10 RefDate, BAType, CurrencyID, ExchangeRate, TotalAmountOC, TotalAmount, BankName
FROM View_BADepositWithDraw
ORDER BY RefDate DESC
""")
cols = ['RefDate','BAType','CurrencyID','ExchangeRate','TotalAmountOC','TotalAmount','BankName']
for r in cur.fetchall():
    print(f"  {r[0].date()} BAType={r[1]} cur={r[2]!r} rate={r[3]} OC={int(r[4] or 0):,} VND={int(r[5] or 0):,} bank={r[6]!r}")

# What are current cashflow totals (no DisplayOnBook filter)?
print("\n=== Current cashflow totals (no DisplayOnBook filter, year=2026) ===")
cur.execute("""
SELECT
  SUM(CASE WHEN type_ind=0 THEN TotalAmount ELSE 0 END) as inflow,
  SUM(CASE WHEN type_ind=1 THEN TotalAmount ELSE 0 END) as outflow
FROM (
  SELECT CAType as type_ind, TotalAmount FROM View_CAReceiptPayment WHERE YEAR(RefDate)=2026
  UNION ALL
  SELECT BAType as type_ind, TotalAmount FROM View_BADepositWithDraw WHERE YEAR(RefDate)=2026
) x
""")
r = cur.fetchone()
inflow = int(r[0] or 0); outflow = int(r[1] or 0)
print(f"  inflow={inflow:,}  outflow={outflow:,}  net={inflow-outflow:,}")
print(f"  Spec reference: 85,279,298,407 / 84,580,227,586 / 699,070,821")

# Check TotalAmountOC instead
print("\n=== Using TotalAmountOC instead of TotalAmount ===")
cur.execute("""
SELECT
  SUM(CASE WHEN type_ind=0 THEN TotalAmountOC ELSE 0 END) as inflow,
  SUM(CASE WHEN type_ind=1 THEN TotalAmountOC ELSE 0 END) as outflow
FROM (
  SELECT CAType as type_ind, TotalAmountOC FROM View_CAReceiptPayment WHERE YEAR(RefDate)=2026
  UNION ALL
  SELECT BAType as type_ind, TotalAmountOC FROM View_BADepositWithDraw WHERE YEAR(RefDate)=2026
) x
""")
r = cur.fetchone()
inflow = int(r[0] or 0); outflow = int(r[1] or 0)
print(f"  inflow={inflow:,}  outflow={outflow:,}  net={inflow-outflow:,}")

conn.close()
