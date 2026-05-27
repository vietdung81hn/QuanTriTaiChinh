# Hướng Dẫn Lên Kế Hoạch — Feature 001: Cashflow Dashboard MVP

Tài liệu này hướng dẫn agent từng bước thực hiện để điền đầy đủ 5 spec files cho Feature 001. Feature 002 (Debt Reports) đã được hoàn thành theo đúng quy trình này và có thể dùng làm ví dụ tham chiếu.

---

## Bối cảnh dự án

Đây là dự án SaaS đa tenant cho báo cáo kế toán. Backend FastAPI đọc dữ liệu từ SQL Server của từng khách hàng (read-only) và trả về qua API. Frontend là React + Vite + TypeScript. Metadata SaaS lưu trong PostgreSQL.

**Quan trọng**:
- Không ghi dữ liệu vào SQL Server khách hàng.
- Mọi query phải đi qua backend; frontend không bao giờ kết nối trực tiếp SQL Server.
- Tất cả endpoint đều cần kiểm tra permission và tenant context.

---

## Trạng thái hiện tại

| File | Trạng thái |
|---|---|
| `specs/001-cashflow-dashboard-mvp/spec.md` | Stub — có cấu trúc nhưng thiếu chi tiết |
| `specs/001-cashflow-dashboard-mvp/plan.md` | Stub — chỉ có danh sách dataset tên |
| `specs/001-cashflow-dashboard-mvp/data-model.md` | Stub — chỉ có tên model |
| `specs/001-cashflow-dashboard-mvp/research.md` | Stub — chỉ có câu hỏi chưa trả lời |
| `specs/001-cashflow-dashboard-mvp/tasks.md` | Rỗng — "Tasks will be generated after review" |
| `specs/001-cashflow-dashboard-mvp/quickstart.md` | Rỗng |

**Mục tiêu**: Điền đầy đủ cả 6 files, đúng mức độ chi tiết như `specs/002-debt-reports/` làm ví dụ.

---

## Bước 1 — Đọc tài liệu nền tảng (theo thứ tự này)

Đọc các file sau **trước khi** phân tích screenshots hoặc viết bất cứ điều gì:

### 1a. Cấu trúc và quy tắc dự án
```
CLAUDE.md                           # Quy tắc chung, bảo mật, auth, RBAC
docs/source/PRD.md                  # Yêu cầu sản phẩm — Section 8, 9, 10.1–10.4
```

### 1b. Spec stubs hiện có (để biết xuất phát điểm)
```
specs/001-cashflow-dashboard-mvp/spec.md
specs/001-cashflow-dashboard-mvp/plan.md
specs/001-cashflow-dashboard-mvp/research.md
specs/001-cashflow-dashboard-mvp/data-model.md
```

### 1c. Feature 002 đã hoàn thành (làm ví dụ tham chiếu về format và độ chi tiết)
```
specs/002-debt-reports/spec.md
specs/002-debt-reports/plan.md
specs/002-debt-reports/data-model.md
specs/002-debt-reports/research.md
specs/002-debt-reports/tasks.md
specs/002-debt-reports/quickstart.md
```

### 1d. Ghi chú phân tích từ khảo sát HCW
```
hcw-page-survey/FINANCE_DASHBOARD_NOTES.md
```
Đọc kỹ Section 2 (bộ lọc), Section 3 (KPI), Section 4 (Tab Bảng Giao Dịch), Section 5 (Tab Dashboard), Section 6 (Tab Số Dư Quỹ).

### 1e. Database survey — nguồn dữ liệu
```
database/03-ca-cash.md              # View_CAReceiptPayment, CAReceipt, CAPayment
database/04-ba-bank.md              # View_BADepositWithDraw, BADeposit, BAWithDraw, BankAccount
database/01-gl-general-ledger.md    # GeneralLedger, OpeningAccountEntry
database/02-mdm-master-data.md      # AccountObject (khách hàng/NCC), Account
```

---

## Bước 2 — Đọc và phân tích screenshots HCW

Ba screenshots chính cho Feature 001:

```
hcw-page-survey/resurvey-2026-05-13-bang-giao-dich-loaded.png
hcw-page-survey/resurvey-2026-05-13-dashboard-phan-tich-loaded.png
hcw-page-survey/resurvey-2026-05-13-so-du-quy-loaded.png
```

Đây là phiên bản "loaded" — dữ liệu đã load xong, đây là state đầy đủ nhất.

Còn có thể đọc thêm để xem các state khác:
```
hcw-page-survey/resurvey-2026-05-13-bang-giao-dich.png   # loading state
hcw-page-survey/resurvey-2026-05-13-dashboard-phan-tich.png
hcw-page-survey/resurvey-2026-05-13-so-du-quy.png
```

**Khi phân tích mỗi screenshot, ghi chép lại**:
- Tên và thứ tự đúng của filter bar fields
- Tên cột chính xác của bảng (tab Bảng Giao Dịch)
- Tên KPI chính xác và giá trị mẫu
- Tên các biểu đồ (tab Dashboard Phân Tích)
- Layout và cấu trúc (tab Số Dư Quỹ)
- Các button/action có trên giao diện (bỏ các button write cho SaaS read-only)

**Tham chiếu số liệu mẫu đã biết** (từ PRD và FINANCE_DASHBOARD_NOTES.md):

| Chỉ tiêu | Giá trị mẫu |
|---|---:|
| Tổng dòng thu | 85.279.298.407 đ |
| Tổng dòng chi | 84.580.227.586 đ |
| Dòng tiền thuần | +699.070.821 đ |
| Tổng số dư cuối kỳ (quỹ) | 3.257.026.644 đ |

---

## Bước 3 — Xác định quyết định cần chốt với người dùng

Trước khi viết spec, có một số quyết định chưa được chốt. **Hỏi người dùng** về các điểm sau:

### Câu hỏi 1 — Công thức số dư quỹ
Có hai cách tính số dư quỹ/tài khoản:

**Cách A**: Dùng `OpeningAccountEntry` (số dư đầu năm) + tích lũy từng tháng.
Ưu điểm: nhanh hơn; nhược điểm: phụ thuộc việc khách hàng đã nhập đúng số dư đầu năm chưa.

**Cách B**: Tích lũy từ toàn bộ lịch sử transactions.
Ưu điểm: chính xác hơn, không phụ thuộc `OpeningAccountEntry`; nhược điểm: query chạy lâu hơn nếu dữ liệu lớn.

*(Feature 002 đã chọn Cách B — tích lũy toàn lịch sử. Có thể nhất quán theo cách đó.)*

### Câu hỏi 2 — Giao dịch chuyển quỹ nội bộ
Chuyển tiền giữa các quỹ (ví dụ: tiền mặt → ngân hàng) có tính vào tổng dòng thu và dòng chi không?

**Cách A**: Tính — đơn giản hơn, nhưng "dòng tiền thuần" sẽ bị phình to.
**Cách B**: Loại trừ — đúng về mặt kế toán quản trị, nhưng cần identify được chứng từ chuyển quỹ.

*(Xem `View_BADepositWithDraw` — có cột `BAType` để phân biệt. BAInternalTransfer trong database/04-ba-bank.md là bảng riêng.)*

### Câu hỏi 3 — Chart library
Recharts hay ECharts?

**Recharts**: Nhẹ hơn, React-native, đủ dùng cho bar/line/pie.
**ECharts**: Mạnh hơn, nhiều chart type hơn, bundle lớn hơn.

*(Quyết định này ảnh hưởng đến tất cả feature chart sau — 002, 003, 004. Nên chốt sớm.)*

### Câu hỏi 4 — Filter `DisplayOnBook`
SQL Server có cột `DisplayOnBook` trên nhiều bảng (CAReceipt, BADeposit...). Có filter `DisplayOnBook = 1` không?

**Cách A**: Filter — chỉ lấy chứng từ đã được duyệt/ghi sổ; chuẩn kế toán hơn.
**Cách B**: Không filter — lấy tất cả, đơn giản hơn cho MVP.

### Câu hỏi 5 — Phân biệt khách hàng / nhà cung cấp
`AccountObject.AccountObjectType` dùng để phân biệt. Cần xác nhận giá trị enum:
- AccountObjectType = ? → Khách hàng
- AccountObjectType = ? → Nhà cung cấp

*(Có thể xem trong database/02-mdm-master-data.md hoặc hỏi người dùng.)*

---

## Bước 4 — Mapping nguồn dữ liệu SQL Server

Sau khi đọc database survey, xác nhận mapping sau:

### Giao dịch dòng tiền (Tab Bảng Giao Dịch)

```
Nguồn 1: View_CAReceiptPayment
  - CAType = 0 → Thu tiền mặt
  - CAType = 1 → Chi tiền mặt
  - Các cột cần: RefDate, CreatedBy, ReasonTypeID, AccountObjectID,
                 AccountObjectName, TotalAmount, JournalMemo, BankAccountID

Nguồn 2: View_BADepositWithDraw
  - BAType = 0 → Thu ngân hàng (Deposit)
  - BAType = 1 → Chi ngân hàng (WithDraw)
  - Các cột cần: RefDate, CreatedBy, ReasonTypeID, AccountObjectID,
                 AccountObjectName, TotalAmount, JournalMemo, BankAccountID
```

UNION hai view để tạo danh sách giao dịch thống nhất.

### Danh mục (category)
```
Nguồn: CABAReasonType
  - ReasonTypeID JOIN → ReasonTypeName
  - Đây là tên danh mục hiển thị trong filter và bảng
```

### Số dư quỹ (Tab Số Dư Quỹ Hiện Tại)
```
Nguồn đề xuất:
  - Tiền mặt: SUM(DebitAmount - CreditAmount) FROM GeneralLedger
              WHERE AccountNumber LIKE '111%'
  - Ngân hàng: SUM(DebitAmount - CreditAmount) FROM GeneralLedger
               WHERE AccountNumber LIKE '112%', GROUP BY BankAccountID
  - Tên quỹ: BankAccount.BankAccountName (cho 112%)
           : 'Tiền mặt' (cho 111%, khi không có BankAccountID)
```

Xem `database/01-gl-general-ledger.md` và `database/04-ba-bank.md` để xác nhận cột.

---

## Bước 5 — Cấu trúc datasets cần implement

Từ `plan.md` stub hiện tại, cần chi tiết hóa 12 datasets sau:

| Dataset | Dùng ở đâu | Nguồn SQL Server |
|---|---|---|
| `cashflow.transactions` | Tab Bảng Giao Dịch — bảng chính | UNION View_CAReceiptPayment + View_BADepositWithDraw |
| `cashflow.summary` | 3 KPI cards (thu/chi/thuần) | Aggregate từ transactions |
| `cashflow.by_day` | Biểu đồ thu/chi theo ngày | GROUP BY CAST(RefDate AS DATE) |
| `cashflow.by_month` | Biểu đồ thu/chi/thuần theo tháng | GROUP BY YEAR/MONTH(RefDate) |
| `cashflow.inflow_structure` | Biểu đồ cơ cấu dòng thu (pie/donut) | GROUP BY ReasonTypeName WHERE CAType=0/BAType=0 |
| `cashflow.outflow_structure` | Biểu đồ cơ cấu dòng chi (pie/donut) | GROUP BY ReasonTypeName WHERE CAType=1/BAType=1 |
| `cashflow.top_customers` | Top 10 khách hàng (horizontal bar) | GROUP BY AccountObjectID, top 10 |
| `cashflow.top_suppliers` | Top 10 NCC (horizontal bar) | GROUP BY AccountObjectID, top 10 |
| `cashflow.category_pivot` | Bảng pivot danh mục × tháng | GROUP BY ReasonTypeName, MONTH(RefDate) |
| `funds.balances` | Tab Số Dư Quỹ — bảng chi tiết | GeneralLedger GROUP BY BankAccountID |
| `funds.balance_structure` | Pie chart cơ cấu số dư | Từ funds.balances, tính tỷ trọng |
| `funds.history` | Lịch sử giao dịch vào/ra quỹ | GeneralLedger + filter theo quỹ |

---

## Bước 6 — API endpoints cần thiết

```
GET /cashflow/transactions
    ?type=all|inflow|outflow
    &category_id=
    &fund_id=
    &year=&month=
    &date_from=&date_to=
    &q=
    &group=
    &created_by=
    &page=&page_size=

GET /cashflow/summary
    (same filters as transactions)

GET /cashflow/by-day
    ?year=&month=

GET /cashflow/by-month
    ?year=

GET /cashflow/inflow-structure
    ?year=&month=

GET /cashflow/outflow-structure
    ?year=&month=

GET /cashflow/top-customers
    ?year=&month=&limit=10

GET /cashflow/top-suppliers
    ?year=&month=&limit=10

GET /cashflow/category-pivot
    ?year=

GET /funds/balances
    ?as_of_date=

GET /funds/balance-structure
    ?as_of_date=

GET /funds/history
    ?fund_id=&year=&month=
```

**Permission**: Dùng `cashflow.view` — permission này đã tồn tại trong foundation seed. Không cần thêm permission mới.

---

## Bước 7 — Components frontend cần thiết

### Routing và navigation
- Route `/cashflow` → module "Quản Trị Dòng Tiền"
- Sidebar entry đã có tham chiếu trong HCW (entry đầu tiên trong KINH DOANH section)

### Tab Bảng Giao Dịch
```
CashflowFilterBar.tsx    # Filter bar (9 fields từ HCW)
CashflowSummaryKpi.tsx   # 3 KPI cards
CashflowTable.tsx        # Bảng giao dịch với tất cả cột từ screenshot
```

### Tab Dashboard Phân Tích
```
CashflowDailyChart.tsx   # Biểu đồ thu/chi theo ngày (bar chart)
CashflowMonthlyChart.tsx # Biểu đồ thu/chi/thuần theo tháng (combo bar+line)
CashflowStructureChart.tsx # Cơ cấu thu/chi (donut/pie)
CashflowTopChart.tsx     # Top 10 KH/NCC (horizontal bar)
CashflowPivotTable.tsx   # Bảng pivot danh mục × tháng
```

### Tab Số Dư Quỹ Hiện Tại
```
FundBalanceHero.tsx      # Hero KPI "Tổng số dư cuối kỳ"
FundBalanceTable.tsx     # Bảng chi tiết theo quỹ (có progress bar tỷ trọng)
FundBalancePie.tsx       # Pie chart cơ cấu số dư
FundHistoryChart.tsx     # Lịch sử biến động (nếu dữ liệu đủ)
```

---

## Bước 8 — Quyết định mở cần ghi vào spec

Sau khi hỏi người dùng (Bước 3), ghi rõ quyết định đã chốt vào `spec.md`. Ví dụ format:

```markdown
## Decisions

- Fund balance: accumulated from full transaction history (no OpeningAccountEntry dependency).
- Internal fund transfers: excluded from net cashflow KPI.
- Chart library: Recharts.
- DisplayOnBook filter: WHERE DisplayOnBook = 1 (only posted transactions).
- AccountObjectType: 1 = Customer, 2 = Supplier (to be confirmed with test data).
```

---

## Bước 9 — Validation targets

Sau khi implement, các con số sau phải khớp với HCW:

| Metric | Giá trị kỳ vọng | Nguồn tham chiếu |
|---|---:|---|
| Tổng dòng thu (default filter) | 85.279.298.407 đ | FINANCE_DASHBOARD_NOTES.md Section 3 |
| Tổng dòng chi (default filter) | 84.580.227.586 đ | FINANCE_DASHBOARD_NOTES.md Section 3 |
| Dòng tiền thuần | +699.070.821 đ | FINANCE_DASHBOARD_NOTES.md Section 3 |
| Tổng số dư cuối kỳ | 3.257.026.644 đ | FINANCE_DASHBOARD_NOTES.md Section 6 |
| TIET KIEM balance | 2.000.000.000 đ | FINANCE_DASHBOARD_NOTES.md Section 6 |
| Tien mat balance | 958.553.509 đ | FINANCE_DASHBOARD_NOTES.md Section 6 |
| Thu danh mục "Thu tien IAP - 5113" | 71.877.283.560 đ | FINANCE_DASHBOARD_NOTES.md Section 5 |

---

## Bước 10 — Viết các file spec theo thứ tự

### Thứ tự viết

1. **`research.md`** — Ghi quyết định nguồn dữ liệu, SQL patterns, validation targets.
2. **`data-model.md`** — Ghi Pydantic schemas cho tất cả 12 result models.
3. **`spec.md`** — Ghi scope, requirements từng tab (dựa trên screenshot analysis), permission, out-of-scope.
4. **`plan.md`** — Ghi module structure backend, chi tiết từng dataset function, API endpoints, component tree frontend.
5. **`tasks.md`** — Ghi task list chia phase, format giống `specs/002-debt-reports/tasks.md`.
6. **`quickstart.md`** — Ghi manual QA checklist và reference values.

### Lưu ý về format

- Xem `specs/002-debt-reports/tasks.md` để nắm format task: `[ ] T001`, `[P]` cho parallel tasks.
- Tasks phải đủ granular — mỗi task = 1 file hoặc 1 function cụ thể.
- Mark `[x]` chỉ khi code đã verify, không phải khi mới viết xong.
- `tasks.md` phải có status "Awaiting approval" vì feature này chưa được approve.

---

## Bước 11 — Các điểm đặc thù của Feature 001 so với Feature 002

Khác với Feature 002 (Debt Reports), Feature 001 phức tạp hơn ở các điểm:

| Điểm khác biệt | Feature 002 | Feature 001 |
|---|---|---|
| Số datasets | 6 | 12 |
| Có charts | Không (chỉ bảng + calendar) | Có (6 loại chart khác nhau) |
| Nguồn dữ liệu | 1 bảng (`AccountObjectLedger`) | 2 Views (CA + BA) cần UNION |
| Pivot table | Không | Có (danh mục × tháng) |
| Fund balance tab | Không | Có (Tab Số Dư Quỹ) |
| Permission | `debt.view` (tạo mới) | `cashflow.view` (đã có) |
| Chart library | Không liên quan | Phải chọn Recharts hoặc ECharts |

---

## Kiểm tra chất lượng trước khi submit

Trước khi báo cáo kế hoạch đã hoàn thành, kiểm tra:

- [ ] Tất cả 6 files đã được điền (không còn stub/placeholder)
- [ ] `spec.md` có section "Decisions" ghi rõ 4–5 quyết định đã chốt
- [ ] `research.md` có SQL pattern cụ thể cho ít nhất `cashflow.transactions` và `funds.balances`
- [ ] `data-model.md` có đầy đủ Pydantic models cho 12 datasets (không chỉ tên model)
- [ ] `plan.md` có component tree frontend và API endpoint list đầy đủ
- [ ] `tasks.md` có > 50 tasks chia ít nhất 8 phase, format `[ ] T001 [P] Description`
- [ ] `quickstart.md` có validation table với 7+ reference values
- [ ] Không có task nào đánh dấu `[x]` (feature chưa được implement)
- [ ] `tasks.md` có status line "Awaiting approval"
