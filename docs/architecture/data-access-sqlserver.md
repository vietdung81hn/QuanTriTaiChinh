# SQL Server Data Access

Initial cashflow sources:

- `View_CAReceiptPayment`
- `View_BADepositWithDraw`

Initial fund balance sources:

- `OpeningAccountEntry`
- `GeneralLedger`
- `BankAccount`

Rules:

- Use read-only credentials.
- Use parameterized queries.
- Use query timeout.
- Paginate detail tables.
- Keep date filters bounded.
- Do not log full connection strings.
