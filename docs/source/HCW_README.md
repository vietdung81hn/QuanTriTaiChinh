# Khao sat page HCW de clone

URL goc: `https://hcw.com.vn/p/BF_gCvYT184XhkJ3JQnuNoo`

Ngay khao sat: 2026-05-13

## Ket luan nhanh

Page `hcw.com.vn/p/BF_gCvYT184XhkJ3JQnuNoo` la mot React/Vite shell cua HCW, hien thi full-screen iframe Google Apps Script. Noi dung dashboard thuc te nam trong iframe:

`https://script.google.com/macros/s/AKfycbz5btC6w0mTHV_MH5nRowHmoOlVAjQhakB8CTFOC9pPP7aQ42GiaTvht0wLFvhhni2r/exec`

API page cong khai tra ve:

```json
{
  "id": 71,
  "slug": "BF_gCvYT184XhkJ3JQnuNoo",
  "title": "BF_gCvYT184XhkJ3JQnuNoo",
  "iframeUrl": "https://script.google.com/macros/s/AKfycbz5btC6w0mTHV_MH5nRowHmoOlVAjQhakB8CTFOC9pPP7aQ42GiaTvht0wLFvhhni2r/exec",
  "content": "",
  "titleFont": "Inter, sans-serif",
  "titleColor": "#111827",
  "createdAt": "2026-04-17T04:01:00.284Z",
  "updatedAt": "2026-04-17T04:01:14.813Z"
}
```

## File tham chieu da luu

- `tab-bang-giao-dich.png`: trang Bang Giao Dich.
- `tab-dashboard-phan-tich.png`: trang Dashboard Phan Tich.
- `tab-so-du-quy-2.png`: trang So Du Quy Hien Tai.
- `resurvey-2026-05-13-bang-giao-dich-loaded.png`: anh khao sat lai tab Bang Giao Dich sau khi data load xong.
- `resurvey-2026-05-13-dashboard-phan-tich-loaded.png`: anh khao sat lai tab Dashboard Phan Tich sau khi data load xong.
- `resurvey-2026-05-13-so-du-quy-loaded.png`: anh khao sat lai tab So Du Quy Hien Tai sau khi data load xong.
- `resurvey-2026-05-13-bang-giao-dich.png`, `resurvey-2026-05-13-dashboard-phan-tich.png`: anh ghi nhan trang thai dang load.
- `resurvey-2026-05-13-loaded-meta.json`: metadata dot khao sat lai.
- `debt-2026-05-13-bang.png`: module Cong No, tab Bang.
- `debt-2026-05-13-dashboard.png`: module Cong No, tab Dashboard.
- `debt-2026-05-13-lich-cong-no.png`: module Cong No, tab Lich Cong No.
- `debt-2026-05-13-meta.json`: metadata dot khao sat module Cong No.
- `forecast-2026-05-13-ke-hoach.png`: module Du bao dong tien, tab Ke Hoach.
- `forecast-2026-05-13-ke-hoach-lower.png`, `forecast-2026-05-13-ke-hoach-bottom.png`: cac vung cuon trong bang Ke Hoach.
- `forecast-2026-05-13-dashboard.png`: module Du bao dong tien, tab Dashboard.
- `forecast-2026-05-13-dashboard-lower.png`, `forecast-2026-05-13-dashboard-bottom.png`: cac vung cuon trong Dashboard.
- `forecast-2026-05-13-meta.json`: metadata dot khao sat module Du bao dong tien.
- `financial-2026-05-13-du-bao-pl.png`: module Phan tich tai chinh, tab Du bao P&L.
- `financial-2026-05-13-du-bao-pl-lower.png`: vung duoi tab Du bao P&L.
- `financial-2026-05-13-dashboard-pl.png`: module Phan tich tai chinh, tab Dashboard P&L.
- `financial-2026-05-13-dashboard-pl-lower.png`: vung duoi tab Dashboard P&L.
- `financial-2026-05-13-diem-hoa-von.png`: module Phan tich tai chinh, tab Diem Hoa Von.
- `financial-2026-05-13-gia-dinh-tai-chinh.png`, `financial-2026-05-13-gia-dinh-tai-chinh-lower.png`: tab Gia dinh Tai chinh.
- `financial-2026-05-13-meta.json`: metadata dot khao sat module Phan tich tai chinh.
- `01-visible.png`, `02-fullpage.png`: trang dashboard luc dau khao sat.
- `scroll-00-top.png`, `scroll-01.png`, `scroll-02.png`: cac vung khi cuon dashboard.
- `page-api.json`: metadata page tu API HCW.
- `outer-index.css`, `outer-index.js`: asset shell ngoai cua HCW.
- `extracted-elements.json`: cac element cua shell ngoai; noi dung chinh la iframe.

## Khao sat lai ngay 2026-05-13

Dot khao sat lai bang Chrome xac nhan them cac trang thai can clone:

- Trang ban dau co the hien `Data Loading` o vung content va toast goc phai duoi `Dang tai du lieu...`.
- Sidebar render truoc va giu nguyen trong luc iframe/App Script tai du lieu.
- Sau khi load xong, tab mac dinh la `Bang Giao Dich`.
- `Bang Giao Dich` voi bo loc hien tai hien empty state: KPI thu/chi/thuan deu bang 0 va bang hien `Chua co giao dich nao`.
- `Dashboard Phan Tich` hien KPI tong thu `85.279.298.407`, tong chi `84.580.227.586`, dong tien thuan `+699.070.821`.
- `So Du Quy Hien Tai` hien tong so du `3.257.026.644` va bang/pie chart co cau so du.
- Module `Cong No` la module rieng tren sidebar, co 3 tab con: `Bang`, `Dashboard`, `Lich Cong No`.
- `Cong No / Bang` hien KPI tong phai thu `77.669.145.565 d`, tong phai tra `0 d`, cong no rong `77.669.145.565 d`; bang dang empty state `Chua co cong no nao`.
- `Cong No / Dashboard` hien bo KPI dau ky, phat sinh, da thu/tra trong ky, cuoi ky va bang du no theo khach hang.
- `Cong No / Lich Cong No` hien lich thang/tuan de theo doi phai thu/phai tra du kien; trang khao sat thang 5/2026 khong co su kien, cac KPI du kien deu bang 0.
- Module `Du bao dong tien` la module rieng tren sidebar, co 2 tab con: `Ke Hoach`, `Dashboard`.
- `Du bao dong tien / Ke Hoach` la bang 12 thang, co nhom `Du bao dong thu`, `Du bao dong chi`, `Dong tien thuan du kien`, cot tong nam va so sanh thuc te nho trong tung o.
- `Du bao dong tien / Dashboard` hien KPI nam 2026: du bao thu `24.200.000.000 d`, ke hoach chi `117.806.000.000 d`, dong tien thuan `-93.606.000.000 d`.
- Module `Phan tich tai chinh` la module rieng tren sidebar, co 4 tab: `Du bao P&L`, `Dashboard P&L`, `Diem Hoa Von`, `Gia dinh Tai chinh`.
- `Dashboard P&L` hien KPI luy ke nam: doanh thu `60.700.000.000 d`, COGS `30.400.000.000 d`, loi nhuan gop `30.300.000.000 d`, OPEX `6.494.000.000 d`, loi nhuan truoc thue `24.846.000.000 d`, loi nhuan rong `19.876.800.000 d`.
- `Diem Hoa Von` hien trang thai `Da vuot diem hoa von`, doanh thu thuc dat `51.400.000.000 d`, muc hoa von `10.929.657.395 d`, bien an toan `82.0%`.
- `Gia dinh Tai chinh` la financial scenario simulator voi KPI/slider cho doanh thu, COGS, OPEX, loi nhuan, bien loi nhuan, diem hoa von va thang hoa von.

Yeu cau khi clone:

- Co loading state rieng cho vung report, khong lam bien mat sidebar.
- Co toast/progress khi query report dang chay.
- Co empty state cho bang giao dich khi filter khong co ket qua.
- Giu duoc tab state, filter state va refresh data theo tung tab.

## Kien truc can clone

- Shell ngoai: React/Vite, route `/p/:slug`, lay page data tu `https://hcw.com.vn/api/pages/{slug}`.
- Neu page co `iframeUrl`: render iframe `width: 100%`, `height: 100vh`, `border: none`, `display: block`.
- Dashboard noi bo: ung dung quan tri tai chinh dang single-page app, co sidebar co dinh ben trai va content area ben phai.
- Font: Inter/sans-serif.
- Bieu do nen dung Chart.js/Recharts de clone nhanh: bar chart, combo bar-line chart, doughnut/pie chart.

## Layout tong the

- Nen trang: xam rat nhat `#f1f5f9` / `#eef3f8`.
- Sidebar trai: rong khoang 280px o desktop, mau navy dam `#0f172a`, fixed height 100vh.
- Content phai: margin/padding khoang 24px, cac panel/card trang `#ffffff`, radius 8-10px, border `#e2e8f0`, shadow nhe.
- Header cua module la mot card ngang lon o dau content, chua 3 tab: `Bang Giao Dich`, `Dashboard Phan Tich`, `So Du Quy Hien Tai`.
- Active tab: nen mint nhat `#ecfdf5`, chu/icon teal `#008a7a` gan `#0d9488`.

## Sidebar

Thuong hieu:

- Logo icon nho ben trai, text `HCW` mau trang, nut hamburger o phia phai.

Nhom `KINH DOANH`:

- Khach Hang
- Nha Cung Cap
- Quan Tri Dong Tien, active, co vach mau tim/xanh o canh trai
- Cong No
- Du bao dong tien
- Phan tich tai chinh

Nhom `QUAN TRI`:

- Quan Ly Phong Ban
- Nhan Su
- Quan Ly Quyen
- Cau Hinh
- Ban Quyen va Ho Tro

Chan sidebar:

- Avatar tron chu `Q`, ten `Quan tri he thong`, dong phu `Sua ho so`.
- Nut `Dang xuat` full width, nen navy sang hon, border `#334155`.

## Tab Bang Giao Dich

Header module:

- Tieu de: `Quan Tri Dong Tien`
- Mo ta: `Ghi nhan moi giao dich thu/chi cua doanh nghiep`

Thanh thao tac tren cung:

- Nut `Lam moi`
- Nut xanh `+ Them giao dich`
- O input nho gia tri `5`
- Nut teal `Them hang loat`
- Nut tim `Chuyen quy`
- Nut cam `Khoa thang`
- Nut icon dong ho

Hang filter:

- Search placeholder `Tim kiem giao dich...`
- Select `Tat ca loai`
- Select `Tat ca danh muc`
- Select `Tat ca quy`
- Select nam `2026`
- Select thang, vi du `Thang 5`
- Hai date input `dd/mm/yyyy`
- Select `Tat ca nhom`
- Select `Tat ca nguoi tao`
- 3 nut doi kieu xem o cuoi hang

KPI cards:

- `Tong dong thu`: 0 trong trang bang giao dich mac dinh.
- `Tong dong chi`: 0.
- `Dong tien thuan`: +0.

Bang giao dich:

- Header cot: checkbox, `Ngay gio`, `Nguoi tao`, `Loai`, `Nhom`, `Danh muc`, `Quy`, `Khach hang`, `Nha cung cap`, `Hop dong`, `Hoa don`, `So tien`, `Mo ta`, `Ghi chu quan trong`.
- Empty state giua bang: icon document, text `Chua co giao dich nao`, phu de `Bam "Them giao dich" de ghi nhan giao dich dau tien`.
- Co nut mui ten xam o canh phai de mo/thu panel.
- Dot khao sat lai xac nhan empty state nay la mot trang thai can clone trong webapp SaaS: KPI bang 0, header bang van giu nguyen, vung noi dung hien thong bao rong o giua.

## Tab Dashboard Phan Tich

Header va filter tuong tu Bang Giao Dich nhung khong co cum nut thao tac them/sua.

KPI cards:

- `Tong dong thu`: mau xanh.
- `Tong dong chi`: mau do.
- `Dong tien thuan`: mau xanh duong.
- Trang luc dau khao sat voi filter `Thu tien IAP - 5113`: thu `71.877.283.560`, chi `0`, thuan `+71.877.283.560`.
- Trang dashboard mac dinh sau reload: thu `85.279.298.407`, chi `84.580.227.586`, thuan `+699.070.821`.
- Dot khao sat lai ngay 2026-05-13 xac nhan bo so mac dinh tren van con dung.

Bieu do:

- Card lon full width: `Tong Dong Thu & Tong Dong Chi Theo Ngay`, bar green va red, grid ngang xam nhat, legend o tren.
- Hang tiep theo: card lon trai `Dong Thu, Dong Chi & Dong Tien Thuan Theo Thang`, combo bar va line; card phai `Co Cau Dong Thu`, doughnut chart xanh.
- Card phai ben duoi: `Co Cau Dong Chi`, khi khong co du lieu hien `Khong co du lieu chi`.
- Hang top: `Top 10 Khach Hang (Dong Thu Lon Nhat)` la horizontal bar chart xanh.
- `Top 10 Nha Cung Cap (Dong Chi Lon Nhat)` co empty state `Khong co du lieu`.
- Bang `Bang Phan Tich Dong Tien Theo Hang Muc`: cot `T1-2026`, `T2-2026`, `T3-2026`, `T4-2026`, `Grand Total`; dong nhom `DONG THU`, dong con `Thu tien IAP - 5113`, dong tong `DONG TIEN THUAN`.

Mau chart:

- Thu: green/teal `#10b981`.
- Chi: red/rose `#ef4444`.
- Thuan: blue `#3b82f6`.
- Doughnut nhieu mau: blue, orange, green, red, purple.

## Tab So Du Quy Hien Tai

Hero card:

- Gradient xanh tu `#059669` den `#10b981`.
- Icon tui tien ben trai.
- Nhan `TONG SO DU CUOI KY`.
- Gia tri lon: `3.257.026.644 đ`.
- Chu lon ben phai: `So du quy hien tai`.

Noi dung:

- Card trai `Chi Tiet So Du`: bang danh sach quy, co thanh progress mini ben phai moi dong.
- Card phai `Co Cau So Du Cac Quy`: pie chart lon, legend ben phai.
- Ben duoi co card `Lich Su So Tien Giao Dich Vao / Ra`.
- Dot khao sat lai xac nhan hero card van hien tong so du `3.257.026.644`; bang chi tiet so du va pie chart la phan noi dung can uu tien clone.

Bang so du:

- `TIET KIEM`: `2.000.000.000 đ`
- `Tien mat`: `958.553.509 đ`
- `PAYONEER`: `121.426.760 đ`
- `PPMATECH`: `87.356.178 đ`
- `LUUANHHONG`: `72.022.895 đ`
- `PPCLEAVERAI`: `14.128.660 đ`
- `LYHATHANG`: `3.523.822 đ`
- `PPDOANVANDIEU`: `12.740 đ`
- `AIRWALLEX`: `2.080 đ`
- `MRTHIEU`: `0 đ`

## Style token nen dung khi clone

```css
:root {
  --bg: #f1f5f9;
  --surface: #ffffff;
  --sidebar: #0f172a;
  --sidebar-active: #1e293b;
  --border: #e2e8f0;
  --text: #0f172a;
  --muted: #64748b;
  --green: #10b981;
  --teal: #0d9488;
  --blue: #3b82f6;
  --red: #ef4444;
  --purple: #6366f1;
  --orange: #f59e0b;
}
```

## Goi y clone nhanh

- Dung layout fixed sidebar + main scroll area.
- Dung component chung: `Sidebar`, `TopTabs`, `FilterBar`, `KpiCard`, `ChartCard`, `DataTable`, `EmptyState`.
- Dung icon library Font Awesome hoac Lucide; icon mau rieng tung menu.
- Dung chart library, khong ve chart bang CSS thu cong.
- Neu can clone hanh vi: tab state o client, filter state o client, mock data theo cac so lieu da ghi.
- Neu clone chi can giong page dang mo: uu tien `Dashboard Phan Tich` voi cac card, filter, KPI va chart nhu `tab-dashboard-phan-tich.png`.
- Implement 4 trang thai UI cho moi report: `loading`, `success co du lieu`, `success rong`, `error`.

## Module Cong No

Dot khao sat Chrome ngay 2026-05-13 ghi nhan module `Cong No` trong cung ung dung HCW. Module nay co active item rieng tren sidebar va dung accent mau vang/cam cho icon/tab.

### Tab Bang

Header module:

- Tieu de: `Cong No`.
- Tab con: `Bang`, `Dashboard`, `Lich Cong No`.
- Thanh thao tac ben phai: `+ Them cong no`, nut `Them` kem dropdown so dong, `Lam moi`, icon bang, `Khoa thang`, icon dong ho.

Filter:

- Search placeholder `Tim kiem...`.
- Select `Tat ca loai`.
- Select trang thai `Dang no / Tat ca`.
- Select `Tat ca KH`.
- Select `Tat ca NCC`.
- Select `Nguoi tao`.
- Select nam `2026`.
- Select thang `Thang 5`.
- Hai date input `dd/mm/yyyy`.

KPI:

- `Tong phai thu`: `77.669.145.565 d`.
- `Tong phai tra`: `0 d`.
- `Cong no rong`: `77.669.145.565 d`.

Bang:

- Cot: checkbox, `Ngay tao`, `Nguoi tao`, `Loai`, `Trang thai`, `Hop dong`, `Hoa don`, `Khach hang / Nha cung cap`, `Gia tri`, `Sau DC`, `Da thanh toan`, `Con lai`, `Han thanh toan`, `Mo ta`, `Ghi chu`, `Note`, `Hanh dong`.
- Empty state giua bang: icon chung tu tien, text `Chua co cong no nao`.
- Co nut mui ten xam o canh phai de mo/thu panel.

### Tab Dashboard

Bo loc tuong tu tab Bang nhung thang co option `Tat ca thang` va co nut xoa filter mau do.

Banner ky phan tich:

- `Ky phan tich: Nam 2026`.
- Ghi chu ben phai: `So lieu tinh theo ngay phat sinh hop dong`.

KPI phai thu:

- `Dau ky - Phai thu`: `36.628.701.720 d`.
- `Phat sinh - Phai thu`: `41.040.443.845 d`.
- `Da thu - Trong ky`: `0 d`.
- `Cuoi ky - Phai thu`: `77.669.145.565 d`.

KPI phai tra:

- `Dau ky - Phai tra`: `0 d`.
- `Phat sinh - Phai tra`: `0 d`.
- `Da tra - Trong ky`: `0 d`.
- `Cuoi ky - Phai tra`: `0 d`.

Hero tong:

- Gradient tim/xanh, `Cong no rong cuoi ky`: `77.669.145.565 d`.
- Ben phai hien doi chieu: `Phai thu cuoi ky: 77.669.145.565 d`, `Phai tra cuoi ky: 0 d`.

Bang dashboard:

- Tieu de `Du No Phai Thu Theo Khach Hang`, badge `Nam 2026`.
- Cot: `Khach hang`, `Du no dau ky`, `Phat sinh trong ky`, `Sau dieu chinh`, `Da thu trong ky`, `Du no cuoi ky`, `Qua han (hien tai)`, `Ty le qua han / du no cuoi ky`, `Ty trong`.
- Cac dong noi bat trong anh: `IAP Apple - MATECH`, `IAP Apple - TVCAST`, `IAP Apple - 5SKAY`, `IAP Apple - FITNESS`, `IAP Apple - KANGJIN`.

### Tab Lich Cong No

Header lich:

- Tieu de `Lich cong no`.
- Segmented controls: `Thang`, `Tuan`; filter `Tat ca`, `Phai thu`, `Phai tra`.
- Dieu huong thang co nut trai/phai, label `Thang 5, 2026`, nut `Hom nay`.

KPI:

- `Du kien Thu (thang)`: `0 d`.
- `Du kien Chi (thang)`: `0 d`.
- `Dong tien thuan du kien`: `0 d`.
- `Qua han chua thu/tra`: `0`.

Noi dung:

- Calendar grid theo tuan, cot `CN`, `T2`, `T3`, `T4`, `T5`, `T6`, `T7`.
- Ngay hien tai duoc highlight nhe.
- Trang khao sat khong co event cong no trong lich.

### Goi y clone module Cong No

- Tach report `debt` rieng voi 3 view: table, dashboard, schedule.
- MVP SaaS nen uu tien read-only: khong clone cac nut them/sua/khoa thang thanh thao tac that, chi hien neu can giong UI hoac an trong MVP.
- Can co empty state rieng cho bang cong no, khac voi empty state giao dich dong tien.
- Dashboard Cong No can doi chieu duoc cong thuc: `Cong no rong = Phai thu cuoi ky - Phai tra cuoi ky`.
- Lich Cong No co the dung cung dataset voi cong no nhung group theo `due_date`/`payment_date`.

## Module Du Bao Dong Tien

Dot khao sat Chrome ngay 2026-05-13 ghi nhan module `Du bao dong tien` trong cung sidebar HCW. Module nay dung accent teal/xanh, active item rieng tren sidebar.

### Tab Ke Hoach

Header:

- Tab con: `Ke Hoach`, `Dashboard`.
- Select nam: `Nam 2026`.
- Nut thao tac: `Can doi`, `Xoa du lieu`, `Lam Moi`, `Luu ke hoach`.

Bang ke hoach:

- Cot: `Danh muc`, `Thang 1` den `Thang 12`, `Tong nam`.
- Co cuon doc trong bang, header nam/thang giu tren dau.
- Trong tung o co the hien so ke hoach lon va dong `TT:` nho de so sanh voi thuc te.
- Mau nen xanh cho dong thu, do/hong cho dong chi, xanh duong cho dong tien thuan.

Nhom dong thu:

- `DU BAO DONG THU`.
- `Thu tu hoat dong kinh doanh`: `Thu tien IAP - 5113`, `Thu tien IAA - 5118`, `Thu khac tu hoat dong kinh doanh`.
- `Thu tu hoat dong tai chinh`: `Lai do danh gia CLTG`.
- `Luan chuyen tien`: `Luan chuyen tien noi bo`.
- `Thu tu hoat dong dau tu`: `Thu tien lai gui tiet kiem`, `Tien thu goc gui tiet kiem`.
- `Cong no`: `Thu cong no`.

So lieu noi bat:

- `Luan chuyen tien`: Thang 1 `100.000.000 d`, tong nam `100.000.000 d`.
- `Cong no / Thu cong no`: Thang 1 `600.000.000 d`, Thang 2 `5.000.000.000 d`, Thang 3 `2.500.000.000 d`, Thang 4 `3.000.000.000 d`, Thang 5 `3.000.000.000 d`, Thang 6 `4.000.000.000 d`, Thang 7 `6.000.000.000 d`, tong nam `24.100.000.000 d`.
- `TONG DONG THU DU KIEN`: tong nam `24.200.000.000 d`, dong `TT: 85.3B`, badge `352%`.

Nhom dong chi:

- `DU BAO DONG CHI`.
- `Chi phi co dinh`: tong nam `756.000.000 d`.
- Cac dong con thay duoc: `Chi phi thue van phong`, `Phan bo chi phi tra truoc, CCDC`, `Lai vay`, `Luong nhan vien, thuong le tet, thuong thang 13`, `Dien nuoc, ve sinh, dien thoai, mang`, `Bao hiem xa hoi`, `Cong doan`, `Phuc loi`, `Outsource`, `Chi phi hanh chinh...`, `Giao te, tiep khach`, `Tuyen dung, dao tao`.
- `Chi phi bien doi`: tong nam `117.050.000.000 d`.

### Tab Dashboard

Filter:

- Tab `Dashboard`.
- Select nam `Nam 2026`.
- Select thang `Tat ca cac thang`.

KPI luy ke nam:

- `TT / DU BAO THU`: `24.200.000.000 d`, thuc dat `85.3B`, ty le `352%`.
- `TT / KE HOACH CHI`: `117.806.000.000 d`, thuc dat `84.6B`, ty le `72%`.
- `DONG TIEN THUAN`: `-93.606.000.000 d`, thuc dat `+699.1M`, ty le `-1%`.

Bieu do:

- `Du bao Thu (12 Thang)`: bar chart so sanh `Ke hoach` va `Thuc te` theo T1-T12.
- `Ty trong Thu`: donut chart, co toggle `Thuc te` / `Ke hoach`, tong thu giua chart `85.3B`.
- `Du bao Chi (12 Thang)`: bar chart so sanh `Ke hoach` va `Thuc te` theo T1-T12.
- `Ty trong Chi`: donut chart, tong chi giua chart `84.6B`.
- `Ty le hoan thanh du bao thu`: horizontal bars theo hang muc, nhieu dong dat `100.00%`, `Thu cong no` chi `0.15%`, `Luan chuyen tien noi bo` `0.00%`.
- `Ty le chi theo ke hoach chi`: horizontal chart mau tim, co cac muc lon nhu `Thuong doanh so` `280.60%`, `Luong nhan vien...` `109.22%`, nhieu muc `100.00%`, `Lai vay` `34.13%`.
- `Tong Hop Dong Tien (12 Thang)`: combo chart co legend `Thu KH`, `Chi KH`, `Thu TT`, `Chi TT`, `Dong tien Thuan KH`, `Dong tien Thuan TT` va segmented controls `So sanh TT & KH`, `Chi Thuc te`, `Chi Ke hoach`.

### Goi y clone module Du Bao Dong Tien

- Tach report `forecast` rieng voi 2 view: plan table va dashboard analytics.
- MVP SaaS read-only nen an hoac disable cac thao tac `Xoa du lieu`, `Luu ke hoach`, `Can doi` neu chua co chuc nang ghi metadata ke hoach.
- Du lieu ke hoach co the luu trong PostgreSQL metadata/tenant DB vi day la du lieu SaaS quan tri, khong can ghi vao SQL Server khach hang.
- Du lieu thuc te nen lay tu dataset dong tien da co: thu/chi thuc te theo thang, theo hang muc.
- Can map hang muc ke hoach voi hang muc thuc te de tinh ty le hoan thanh va so sanh KH/TT.

## Module Phan Tich Tai Chinh

Dot khao sat ngay 2026-05-13 ghi nhan module `Phan tich tai chinh` trong cung sidebar HCW. Module dung accent tim/xanh va co 4 tab con.

### Tab Du Bao P&L

Header:

- Tab con: `Du bao P&L`, `Dashboard P&L`, `Diem Hoa Von`, `Gia dinh Tai chinh`.
- Select nam `Nam 2026`.
- Input thue `20%`.
- Nut `Xoa`, `Lam Moi`, `Luu`.

Bang du bao:

- Cot: `Danh muc`, `Thang 1` den `Thang 12`, `Tong nam`.
- Moi o co so ke hoach va dong so sanh thuc te/muc thay doi nho ben duoi.
- Cac nhom chinh: `Doanh thu`, `Gia von hang ban (COGS)`, `Loi nhuan gop`, `% Ty suat LN gop`, `Chi phi hoat dong (OPEX)`.

So lieu noi bat:

- `Doanh thu IAP`: Thang 1 `5.000.000.000 d`, Thang 2 `6.000.000.000 d`, Thang 3 `7.000.000.000 d`, Thang 4 `8.000.000.000 d`, Thang 5 `8.000.000.000 d`, Thang 6 `8.500.000.000 d`, Thang 7 `9.000.000.000 d`, Thang 8 `9.200.000.000 d`, tong nam `60.700.000.000 d`.
- `Tong doanh thu`: `60.700.000.000 d`, thuc te `51.4B`, dat `85%`.
- `Tong gia von hang ban (COGS)`: `30.400.000.000 d`, thuc te `14.8B`, dat `49%`.
- `Loi nhuan gop`: `30.300.000.000 d`; ty suat LN gop ke hoach `49.9%`, thuc te `71.1%`.
- `Chi phi hoat dong (OPEX)` co cac dong nhu `Chi phi marketing`, `Chi phi van chuyen`, `Luong va phuc loi nhan vien`, `Thue van phong va Chi phi khac`.

### Tab Dashboard P&L

Filter:

- Select nam `Nam 2026`.
- Cum `Luy ke thang` tu `T1` den `T12`, dang chon tat ca 12 thang.

KPI:

- `Doanh thu`: `60.700.000.000 d`, thuc te `51.400.000.000 d`, `84.7%`.
- `Gia von (COGS)`: `30.400.000.000 d`, thuc te `14.838.000.000 d`, `48.8%`.
- `Loi nhuan gop`: `30.300.000.000 d`, thuc te `36.562.000.000 d`, `120.7%`.
- `Chi phi hoat dong`: `6.494.000.000 d`, thuc te `5.783.500.000 d`, `89.1%`.
- `Loi nhuan truoc thue`: `24.846.000.000 d`, thuc te `31.817.500.000 d`, `128.1%`.
- `Loi nhuan rong`: `19.876.800.000 d`, thuc te `25.454.000.000 d`, `128.1%`.

Bieu do:

- `So sanh Doanh thu & Loi nhuan Rong`: combo bar/line ke hoach va thuc te theo thang.
- `Chi so Hieu qua Loi nhuan (% Bien LN)`: line chart bien loi nhuan gop/rong ke hoach va thuc te.
- `Co cau 1 Dong Doanh Thu Du Bao`: stacked 100% bar, gom COGS, OPEX, thue & tai chinh, loi nhuan rong.
- `Co cau Ngan Sach Chi Phi Hoat Dong Ke Hoach`: donut chart, trong do `Luong va phuc loi nhan vien` chiem ty trong lon nhat.

### Tab Diem Hoa Von

KPI tren cung:

- `Doanh thu hoa von du kien`: `10.929.657.395 d`.
- `Chi phi co dinh du kien`: `5.140.000.000 d`.
- `Chi phi bien doi du kien`: `32.154.000.000 d`.

Trang thai:

- Banner `Da vuot diem hoa von`.
- `DT thuc dat`: `51.400.000.000 d`.
- `Muc hoa von`: `10.929.657.395 d`.
- `Chenh lech`: `+40.470.342.605 d`.
- `Bien an toan (MOS)`: `82.0%`, label `Tin hieu an toan`.

Noi dung:

- Bang `Tuong Quan Doanh Thu Luy Ke & Diem Hoa Von`: Thang 1 doanh so luy ke `4.0B` thap hon hoa von `10.9B`; Thang 3 dat `13.5B` va bat dau vuot hoa von; Thang 8 dat `51.4B`.
- Chart `Muc do tuong quan & diem giao cat`: cot doanh thu luy ke va line diem hoa von.

### Tab Gia Dinh Tai Chinh

Man hinh co tieu de `Financial Scenario Simulator` va mo ta cho phep dieu chinh bien so de mo phong P&L va diem hoa von.

Controls:

- Toggle base: `Base: Ke hoach`, `Base: Thuc dat`.
- Nut `Khoi phuc`.

KPI:

- `Loi nhuan gop`: `30.3B`.
- `Bien LN gop`: `49.9%`.
- `Loi nhuan rong`: `19.9B`.
- `Bien LN rong`: `32.7%`.
- `Tong dinh phi (FC)`: `5.1B`.
- `Tong bien phi (VC)`: `32.2B`.
- `Diem hoa von (BEP)`: `10.9B`.
- `Hoa von cham (thang)`: `2.2`.

Bieu do va input:

- `Mo hinh kha nang sinh loi (Profitability)`: so sanh base va scenario cho doanh thu, loi nhuan gop, loi nhuan rong.
- `Mo hinh chi phi & hoa von (Cost & BEP)`: so sanh dinh phi, hoa von, thoi diem hoa von.
- `Bang tinh chinh bien so dau vao`: slider cho `Doanh Thu`, `Gia Von Hang Ban (COGS)`, `Chi Phi Hoat Dong (OPEX)`, `Thu Nhap Tai Chinh`, `Chi Phi Tai Chinh`.

### Goi y clone module Phan Tich Tai Chinh

- Tach report `financial_analysis` rieng voi 4 view: P&L plan, P&L dashboard, break-even, scenario simulator.
- Cac so ke hoach/gia dinh nen luu trong PostgreSQL theo tenant; so thuc te lay read-only tu SQL Server.
- Cac nut `Luu`, `Xoa`, scenario sliders chi nen bat khi MVP chap nhan ghi metadata SaaS; khong ghi vao database ke toan khach hang.
- Can mapping tai khoan doanh thu, COGS, OPEX, thu nhap tai chinh, chi phi tai chinh, thue de len P&L.
- Scenario simulator co the chay frontend-only tren dataset da lay, nhung neu can luu scenario thi luu vao PostgreSQL.

## Gioi han khao sat

Noi dung dashboard nam trong iframe Google Apps Script khac nguon va khong lo DOM sach qua Chrome runtime. Vi vay tai lieu nay dua tren anh chup thuc te, metadata API page, asset shell ngoai va quan sat UI. Phan giao dien co the clone trung ve mat thi giac; logic noi bo va API Apps Script can duoc mo rieng neu muon clone chuc nang that.
