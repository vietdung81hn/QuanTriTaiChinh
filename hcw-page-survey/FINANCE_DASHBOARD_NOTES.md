# Ghi chep tai chinh ve dashboard Quan Tri Dong Tien

Trang khao sat: `https://hcw.com.vn/p/BF_gCvYT184XhkJ3JQnuNoo`

Ngay ghi chep: 2026-05-13

## 1. Muc dich dashboard

Dashboard nay la man hinh quan tri dong tien cua doanh nghiep. Trong goc nhin tai chinh, no phuc vu 3 nhu cau chinh:

1. Ghi nhan giao dich thu/chi phat sinh.
2. Phan tich dong tien theo ngay, thang, quy, danh muc, khach hang va nha cung cap.
3. Theo doi so du hien tai cua tung quy/tai khoan tien.

He thong chia thanh 3 tab nghiep vu:

- `Bang Giao Dich`: so cai/nhat ky giao dich dong tien.
- `Dashboard Phan Tich`: bao cao phan tich dong thu, dong chi va dong tien thuan.
- `So Du Quy Hien Tai`: bao cao ton quy/tai khoan hien tai va co cau so du.

Ngoai dashboard dong tien, dot khao sat Chrome ngay 2026-05-13 bo sung module `Cong No` trong cung sidebar HCW. Module nay phuc vu theo doi phai thu, phai tra, cong no rong va lich thu/tra du kien.

Dot khao sat tiep cung ngay bo sung module `Du bao dong tien`, dung de lap ke hoach thu/chi theo 12 thang va so sanh ke hoach voi thuc te.

Dot khao sat tiep cung ngay bo sung module `Phan tich tai chinh`, gom du bao P&L, dashboard P&L, diem hoa von va financial scenario simulator.

## 2. Bo loc va cach tac dong den so lieu

Dashboard co mot hang bo loc chung de dieu khien cac bang bieu:

- O tim kiem giao dich: loc theo tu khoa trong mo ta, doi tuong, chung tu hoac noi dung giao dich.
- Loai giao dich: tat ca, thu, chi.
- Danh muc: loc theo hang muc thu/chi, vi du `Thu tien IAP - 5113`.
- Quy: loc theo quy/tai khoan tien.
- Nam: vi du `2026`.
- Thang: tat ca thang hoac mot thang cu the, vi du `Thang 5`.
- Khoang ngay: tu ngay den ngay.
- Nhom: loc theo nhom/bo phan/nhom nghiep vu.
- Nguoi tao: loc theo user nhap lieu.

Ve mat tai chinh, bo loc nay quyet dinh tap giao dich duoc dua vao tinh KPI, bieu do va bang phan tich. Khi thay doi bo loc, cac chi tieu phai duoc tinh lai tren cung mot tap du lieu da loc.

Dot khao sat lai ngay 2026-05-13 bo sung yeu cau ve trang thai du lieu:

- Khi dashboard dang lay du lieu, man hinh hien `Data Loading` va toast `Dang tai du lieu...`.
- Trong luc load, sidebar van hien de nguoi dung biet dang o dung module.
- Khi filter khong co ket qua, bang giao dich khong bien mat; he thong hien KPI bang 0 va empty state.
- Khi chuyen tab, du lieu cua tab moi duoc tai lai/refresh theo bo loc hien tai.

Voi webapp SaaS, moi report can co 4 trang thai ro rang:

```text
loading -> success co du lieu -> success khong co du lieu -> error/khong ket noi duoc datasource
```

## 3. KPI tong quan dong tien

Dashboard hien 3 the KPI:

### Tong dong thu

Tong gia tri cac giao dich co ban chat thu tien trong ky da loc.

Cong thuc:

```text
Tong dong thu = SUM(So tien cua cac giao dich loai Thu)
```

Y nghia quan tri:

- Do luong luong tien vao.
- Cho biet kha nang tao tien tu khach hang, hop dong, hang muc thu.
- Khi loc theo danh muc/khach hang/quy, chi tieu nay cho biet dong thu den tu dau.

### Tong dong chi

Tong gia tri cac giao dich co ban chat chi tien trong ky da loc.

Cong thuc:

```text
Tong dong chi = SUM(So tien cua cac giao dich loai Chi)
```

Y nghia quan tri:

- Do luong tien ra.
- Ho tro kiem soat chi phi, thanh toan nha cung cap, cong no va chi phi van hanh.
- Khi loc theo nha cung cap/danh muc/quy, chi tieu nay cho biet dong chi dang tap trung o dau.

### Dong tien thuan

Chenhlech giua dong thu va dong chi.

Cong thuc:

```text
Dong tien thuan = Tong dong thu - Tong dong chi
```

Y nghia quan tri:

- Neu duong: ky dang tao tien rong.
- Neu am: ky dang hut tien, can xem lai dong chi hoac thu hoi cong no.
- Neu gan 0: dong tien vao/ra gan can bang, can danh gia them ve so du quy va lich thu/chi sap toi.

Vi du trong dashboard:

- Trang phan tich voi bo loc mac dinh: `Tong dong thu 85.279.298.407`, `Tong dong chi 84.580.227.586`, `Dong tien thuan +699.070.821`.
- Khi loc danh muc `Thu tien IAP - 5113`: `Tong dong thu 71.877.283.560`, `Tong dong chi 0`, `Dong tien thuan +71.877.283.560`.

Dot khao sat lai bang Chrome xac nhan bo so mac dinh tren dashboard phan tich:

| Chi tieu | Gia tri |
|---|---:|
| Tong dong thu | 85.279.298.407 |
| Tong dong chi | 84.580.227.586 |
| Dong tien thuan | +699.070.821 |

## 4. Tab Bang Giao Dich

Day la bang nhat ky giao dich, dung de nhap, tra cuu va kiem soat tung dong thu/chi.

### Cac cot du lieu

- Checkbox: chon nhieu giao dich de thao tac hang loat.
- Ngay gio: thoi diem phat sinh giao dich.
- Nguoi tao: user ghi nhan giao dich.
- Loai: thu hoac chi.
- Nhom: nhom nghiep vu/bo phan.
- Danh muc: hang muc thu/chi.
- Quy: quy/tai khoan tien bi anh huong.
- Khach hang: doi tuong tao dong thu.
- Nha cung cap: doi tuong tao dong chi.
- Hop dong: lien ket giao dich voi hop dong.
- Hoa don: lien ket giao dich voi hoa don/chung tu.
- So tien: gia tri giao dich.
- Mo ta: noi dung phat sinh.
- Ghi chu quan trong: thong tin can luu y khi doi soat.

### Nut thao tac

- `Lam moi`: tai lai du lieu.
- `Them giao dich`: them mot giao dich thu/chi.
- O so `5`: co kha nang la so dong mac dinh khi them hang loat hoac so dong hien thi.
- `Them hang loat`: nhap nhieu giao dich cung luc.
- `Chuyen quy`: tao giao dich dieu chuyen tien giua cac quy/tai khoan.
- `Khoa thang`: dong ky du lieu de tranh sua giao dich sau khi chot so.
- Icon dong ho: co kha nang mo lich su, thiet lap ky, hoac trang thai thoi gian.

### Cach hoat dong tai chinh

Moi giao dich trong bang lam thay doi dong tien va co the lam thay doi so du quy:

```text
Giao dich Thu  -> Tang Tong dong thu, tang so du quy nhan tien
Giao dich Chi  -> Tang Tong dong chi, giam so du quy chi tien
Chuyen quy     -> Giam quy nguon, tang quy dich, khong nen tinh la doanh thu/chi phi thuan neu chi la dieu chuyen noi bo
```

Trong trang dang khao sat, tab Bang Giao Dich co empty state:

```text
Chua co giao dich nao
Bam "Them giao dich" de ghi nhan giao dich dau tien
```

Dieu nay cho thay bo loc hien tai co the khong tra ve giao dich nao, hoac man hinh bang dang o thang/bo loc khac voi dashboard phan tich.

Yeu cau khi trien khai tu SQL Server:

- API transactions phai tra ve `total = 0` va danh sach rong khi khong co giao dich.
- Frontend van phai hien header cot, KPI = 0 va thong bao rong.
- Empty state khong duoc coi la loi ket noi.

## 5. Tab Dashboard Phan Tich

Day la phan bao cao quan tri dong tien, tap trung vao xu huong, co cau va top doi tuong.

### Bieu do Tong Dong Thu & Tong Dong Chi Theo Ngay

Dang bieu do: cot theo ngay, hai chuoi du lieu.

- Cot xanh: tong dong thu.
- Cot do/hong: tong dong chi.
- Truc X: cac ngay trong ky.
- Truc Y: gia tri tien, hien theo don vi ty dong, vi du `2.0B`, `18.0B`.

Y nghia:

- Nhan dien ngay nao co dong tien vao/ra lon.
- Phat hien bat thuong, vi du mot ngay chi tien dot bien.
- Ho tro dieu phoi lich thanh toan va lich thu tien.

Cach tinh:

```text
Dong thu ngay N = SUM(So tien giao dich Thu co ngay = N)
Dong chi ngay N = SUM(So tien giao dich Chi co ngay = N)
```

### Bieu do Dong Thu, Dong Chi & Dong Tien Thuan Theo Thang

Dang bieu do: ket hop cot va duong.

- Cot xanh: dong thu theo thang.
- Cot do: dong chi theo thang.
- Duong xanh duong: dong tien thuan theo thang.
- Truc X: cac thang/quy, vi du `T1`, `T2`, `T3`, `T4`.

Y nghia:

- So sanh kha nang tao tien theo thang.
- Theo doi thang nao am/duong ve dong tien.
- Ho tro lap ke hoach quy va du bao thanh khoan.

Cach tinh:

```text
Dong thu thang M = SUM(Thu trong thang M)
Dong chi thang M = SUM(Chi trong thang M)
Dong tien thuan thang M = Dong thu thang M - Dong chi thang M
```

### Bieu do Co Cau Dong Thu

Dang bieu do: doughnut/pie chart.

Y nghia:

- Cho biet dong thu den tu cac danh muc nao.
- Trong anh khao sat, co hang muc `Thu tien IAP - 5113` va cac phan nho khac.
- Neu mot danh muc chiem ty trong qua lon, doanh nghiep phu thuoc vao mot nguon thu, can danh gia rui ro tap trung.

Cach tinh:

```text
Ty trong danh muc thu A = Tong thu danh muc A / Tong dong thu
```

### Bieu do Co Cau Dong Chi

Dang bieu do: doughnut/pie chart hoac empty state.

Trang co loc `Thu tien IAP - 5113` hien:

```text
Khong co du lieu chi
```

Y nghia:

- Neu khong co du lieu chi, co the do bo loc dang chi chon danh muc thu.
- Neu co du lieu, bieu do nay dung de xem chi phi/tien ra tap trung vao nhom nao.

Cach tinh:

```text
Ty trong danh muc chi A = Tong chi danh muc A / Tong dong chi
```

### Top 10 Khach Hang (Dong Thu Lon Nhat)

Dang bieu do: horizontal bar chart.

Trong anh khao sat co cac khach hang/hang muc:

- `IAP Apple - MATECH`
- `IAP Apple - TVCAST`
- `IAP Apple - 5SKAY`
- `IAP Apple - FITNESS`
- `IAP Apple - KANGJIN`
- `IAP Apple - DIGICORP`
- `IAP Apple - CleverAI`
- `IAP Apple - VU VAN HUY`
- `IAP Apple - VU VAN PHONG`
- `IAP Apple - HAU NGUYEN`

Y nghia:

- Xac dinh khach hang/nguon thu quan trong nhat.
- Ho tro uu tien cham soc, doi soat cong no, lap ke hoach duy tri doanh thu.
- Neu top 1 chiem ty trong lon, can theo doi rui ro phu thuoc.

Cach tinh:

```text
Tong thu theo khach hang = SUM(So tien Thu nhom theo Khach hang)
Sap xep giam dan, lay 10 dong dau
```

### Top 10 Nha Cung Cap (Dong Chi Lon Nhat)

Dang bieu do: horizontal bar chart hoac empty state.

Trang khao sat voi bo loc thu hien:

```text
Khong co du lieu
```

Y nghia:

- Khi co du lieu chi, bang nay cho biet nha cung cap nao tao dong tien ra lon nhat.
- Dung de kiem soat chi phi, lap lich thanh toan, dam phan dieu khoan cong no.

Cach tinh:

```text
Tong chi theo nha cung cap = SUM(So tien Chi nhom theo Nha cung cap)
Sap xep giam dan, lay 10 dong dau
```

### Bang Phan Tich Dong Tien Theo Hang Muc

Day la bang pivot theo hang muc va thoi gian.

Cot trong anh khao sat:

- `#`
- `Loai / Ten hang muc`
- `T1-2026`
- `T2-2026`
- `T3-2026`
- `T4-2026`
- `Grand Total`

Dong trong anh khao sat:

- Nhom `DONG THU`
- Dong con `Thu tien IAP - 5113`
- Dong tong `DONG TIEN THUAN`

So lieu ghi nhan:

| Hang muc | T1-2026 | T2-2026 | T3-2026 | T4-2026 | Grand Total |
|---|---:|---:|---:|---:|---:|
| Thu tien IAP - 5113 | 15.769.632.060 đ | 17.312.278.880 đ | 21.611.622.400 đ | 17.183.750.220 đ | 71.877.283.560 đ |
| Dong tien thuan | +15.769.632.060 đ | +17.312.278.880 đ | +21.611.622.400 đ | +17.183.750.220 đ | +71.877.283.560 đ |

Y nghia:

- Bang nay cho biet tung hang muc dong gop bao nhieu vao dong tien theo tung thang/quy.
- Dong `Grand Total` dung de doi chieu voi KPI tong quan.
- Dong `DONG TIEN THUAN` phai bang tong dong thu tru tong dong chi theo tung cot.

## 6. Tab So Du Quy Hien Tai

Day la bao cao thanh khoan hien tai, tra loi cau hoi: doanh nghiep dang co bao nhieu tien va tien nam o dau.

### KPI Tong so du cuoi ky

Gia tri hien thi:

```text
Tong so du cuoi ky = 3.257.026.644 đ
```

Y nghia:

- Tong tien kha dung tai thoi diem bao cao.
- Day la chi tieu quan trong de danh gia kha nang thanh toan ngan han.

Cong thuc:

```text
Tong so du cuoi ky = SUM(So du cuoi ky cua tat ca quy/tai khoan)
```

### Bang Chi Tiet So Du

Bang chi tiet cac quy/tai khoan tien:

Dot khao sat lai xac nhan tong so du cuoi ky van la `3.257.026.644` va bang chi tiet so du la nguon chinh de clone tab `So Du Quy Hien Tai`.

| # | Ten quy | So du cuoi ky |
|---:|---|---:|
| 1 | TIET KIEM | 2.000.000.000 đ |
| 2 | Tien mat | 958.553.509 đ |
| 3 | PAYONEER | 121.426.760 đ |
| 4 | PPMATECH | 87.356.178 đ |
| 5 | LUUANHHONG | 72.022.895 đ |
| 6 | PPCLEAVERAI | 14.128.660 đ |
| 7 | LYHATHANG | 3.523.822 đ |
| 8 | PPDOANVANDIEU | 12.740 đ |
| 9 | AIRWALLEX | 2.080 đ |
| 10 | MRTHIEU | 0 đ |

Moi dong co thanh progress nho, the hien ty trong so du cua quy so voi tong so du.

Cong thuc ty trong:

```text
Ty trong so du quy A = So du quy A / Tong so du cuoi ky
```

Nhan xet tai chinh:

- `TIET KIEM` chiem ty trong lon nhat, khoang 61,4% tong so du.
- `Tien mat` chiem khoang 29,4%.
- Hai quy lon nhat chiem khoang 90,8% tong tien, cho thay co cau thanh khoan tap trung cao.
- Cac vi/tai khoan con lai co so du nho, can xac dinh muc dich van hanh hoac don gian hoa neu khong can thiet.

### Bieu do Co Cau So Du Cac Quy

Dang bieu do: pie chart.

Legend gom cac quy:

- TIET KIEM
- Tien mat
- PAYONEER
- PPMATECH
- LUUANHHONG
- PPCLEAVERAI
- LYHATHANG
- PPDOANVANDIEU
- AIRWALLEX

Y nghia:

- The hien nhanh tien dang tap trung o quy nao.
- Ho tro quyet dinh dieu chuyen quy, giu thanh khoan, hoac toi uu tien nhan roi.

### Lich Su So Tien Giao Dich Vao / Ra

Card nay nam ben duoi, dung de theo doi lich su bien dong vao/ra cua cac quy.

Y nghia:

- Phan tich xu huong tang/giam so du.
- Doi chieu voi bang giao dich.
- Phat hien ngay co bien dong bat thuong.

## 7. Logic nghiep vu nen co khi clone

### Quan he giua giao dich va dashboard

```text
Bang giao dich -> Tong hop theo bo loc -> KPI + Bieu do + Bang pivot
```

Moi lan them/sua/xoa giao dich, he thong can:

1. Cap nhat bang giao dich.
2. Tinh lai tong thu, tong chi, dong tien thuan.
3. Tinh lai so du quy lien quan.
4. Cap nhat bieu do theo ngay, thang, danh muc, khach hang, nha cung cap.

### Quan he giua giao dich va so du quy

```text
Thu tien:
So du quy sau = So du quy truoc + So tien thu

Chi tien:
So du quy sau = So du quy truoc - So tien chi

Chuyen quy:
Quy nguon sau = Quy nguon truoc - So tien chuyen
Quy dich sau = Quy dich truoc + So tien chuyen
```

Giao dich chuyen quy khong nen lam thay doi dong tien thuan cua doanh nghiep neu chi la dieu chuyen noi bo.

### Khoa thang

Nut `Khoa thang` the hien co co che chot ky. Ve tai chinh, sau khi khoa thang:

- Khong cho sua/xoa giao dich trong ky da chot, hoac chi cho admin mo khoa.
- Bao cao cua ky da khoa duoc xem la so lieu chinh thuc.
- Cac giao dich moi nen ghi vao ky sau hoac tao but toan dieu chinh.

## 8. Cac diem can luu y khi clone

- Neu clone cho demo, co the dung mock data tu cac so lieu trong tai lieu nay.
- Neu clone cho van hanh that, can tach ro giao dich thu/chi va giao dich chuyen quy noi bo.
- KPI `Dong tien thuan` phai luon doi chieu duoc voi bang pivot va bieu do theo thang.
- Bang so du quy phai doi chieu duoc voi tong so du cuoi ky.
- Cac bo loc phai tac dong dong nhat len KPI, bieu do va bang.
- Can co empty state ro rang khi bo loc khong co du lieu.

## 9. Module Cong No

Module `Cong No` trong HCW gom 3 tab: `Bang`, `Dashboard`, `Lich Cong No`.

### 9.1 Tab Bang Cong No

Muc dich: tra cuu danh sach cong no phai thu/phai tra theo khach hang, nha cung cap, hop dong, hoa don, trang thai va han thanh toan.

KPI ghi nhan tu anh khao sat:

| Chi tieu | Gia tri |
|---|---:|
| Tong phai thu | 77.669.145.565 d |
| Tong phai tra | 0 d |
| Cong no rong | 77.669.145.565 d |

Bang co cac cot:

- Ngay tao
- Nguoi tao
- Loai
- Trang thai
- Hop dong
- Hoa don
- Khach hang / Nha cung cap
- Gia tri
- Sau DC
- Da thanh toan
- Con lai
- Han thanh toan
- Mo ta
- Ghi chu
- Note
- Hanh dong

Trang thai rong trong anh: `Chua co cong no nao`. Voi SaaS read-only, empty state nay khong phai loi; API nen tra danh sach rong va cac KPI van tinh theo tap filter hien tai.

Cong thuc quan tri de hien tab Bang:

```text
Tong phai thu = SUM(Con lai cua cac khoan phai thu)
Tong phai tra = SUM(Con lai cua cac khoan phai tra)
Cong no rong = Tong phai thu - Tong phai tra
```

### 9.2 Dashboard Cong No

Dashboard cong no tap trung vao bien dong dau ky, phat sinh trong ky, da thu/da tra va cuoi ky.

KPI phai thu:

| Chi tieu | Gia tri |
|---|---:|
| Dau ky - Phai thu | 36.628.701.720 d |
| Phat sinh - Phai thu | 41.040.443.845 d |
| Da thu - Trong ky | 0 d |
| Cuoi ky - Phai thu | 77.669.145.565 d |

KPI phai tra:

| Chi tieu | Gia tri |
|---|---:|
| Dau ky - Phai tra | 0 d |
| Phat sinh - Phai tra | 0 d |
| Da tra - Trong ky | 0 d |
| Cuoi ky - Phai tra | 0 d |

Hero cong no rong:

```text
Cong no rong cuoi ky = Phai thu cuoi ky - Phai tra cuoi ky
```

Gia tri trong anh: `77.669.145.565 d`.

Bang `Du No Phai Thu Theo Khach Hang` co cac cot:

- Khach hang
- Du no dau ky
- Phat sinh trong ky
- Sau dieu chinh
- Da thu trong ky
- Du no cuoi ky
- Qua han (hien tai)
- Ty le qua han / du no cuoi ky
- Ty trong

Y nghia:

- Xac dinh khach hang dang chiem ty trong cong no lon.
- Theo doi du no cuoi ky va ty le qua han.
- Ho tro uu tien thu hoi tien va lap ke hoach dong tien.

### 9.3 Lich Cong No

Lich Cong No la lich thu/tra du kien theo thang hoac tuan.

KPI ghi nhan trong thang 5/2026:

| Chi tieu | Gia tri |
|---|---:|
| Du kien Thu (thang) | 0 d |
| Du kien Chi (thang) | 0 d |
| Dong tien thuan du kien | 0 d |
| Qua han chua thu/tra | 0 |

Hanh vi can clone:

- Segmented control `Thang` / `Tuan`.
- Filter nhanh `Tat ca`, `Phai thu`, `Phai tra`.
- Dieu huong thang va nut `Hom nay`.
- Calendar grid theo cot `CN` den `T7`.
- Event cong no trong tuong lai nen gan theo `Han thanh toan` hoac `PaymentDate`.

### 9.4 Mapping du lieu SQL Server de can xac minh

Tai lieu database hien co mo ta cac bang cong no:

- `DebtAgreement`: thoa thuan no/hop dong vay, cho vay.
- `DebtList`: danh sach no can thu/tra.
- `DebtListDetail`: chi tiet doi tuong no va ngay thanh toan du kien.
- `DebtListDetailVoucher`: chung tu lien quan den cong no.
- `DebtPeriod`: cau hinh tuoi no.

Tuy nhien du lieu mau truoc do ghi nhan `DebtAgreement` va mot so bang hop dong co the rong. Vi vay can xac minh them bang nao dang tao ra so lieu phai thu/phai tra tren page HCW:

- Cong no ban hang/mua hang co the nam o phan he SA/PU va duoc tinh bang function `Func_GetBalanceByAccountObject`.
- Phai thu/phai tra theo khach hang co the can tinh tu `GeneralLedger` theo tai khoan cong no, vi du nhom `131`, `331`, ket hop `AccountObject`.
- Lich cong no can ngay han thanh toan: uu tien `DebtListDetail.PaymentDate` neu co du lieu, fallback sang han thanh toan hop dong/hoa don neu module Debt rong.

## 10. Module Du Bao Dong Tien

Module `Du bao dong tien` trong HCW gom 2 tab: `Ke Hoach` va `Dashboard`.

### 10.1 Tab Ke Hoach

Tab `Ke Hoach` la bang ngan sach/ke hoach dong tien 12 thang.

Cau truc bang:

- Cot `Danh muc`.
- Cot `Thang 1` den `Thang 12`.
- Cot `Tong nam`.
- Moi o co the hien so ke hoach va dong so sanh thuc te `TT: ...`.
- Dong thu dung nen xanh, dong chi dung nen do/hong, dong tien thuan dung nen xanh duong.

Nhom dong thu:

- `Du bao dong thu`
- `Thu tu hoat dong kinh doanh`
- `Thu tu hoat dong tai chinh`
- `Luan chuyen tien`
- `Thu tu hoat dong dau tu`
- `Cong no`
- `Tong dong thu du kien`

So lieu ghi nhan:

| Hang muc | Tong nam |
|---|---:|
| Luan chuyen tien noi bo | 100.000.000 d |
| Thu cong no | 24.100.000.000 d |
| Tong dong thu du kien | 24.200.000.000 d |

Chi tiet `Thu cong no` theo thang:

| Thang | Gia tri |
|---:|---:|
| 1 | 600.000.000 d |
| 2 | 5.000.000.000 d |
| 3 | 2.500.000.000 d |
| 4 | 3.000.000.000 d |
| 5 | 3.000.000.000 d |
| 6 | 4.000.000.000 d |
| 7 | 6.000.000.000 d |

Nhom dong chi:

- `Du bao dong chi`
- `Chi phi co dinh`
- `Chi phi bien doi`

So lieu ghi nhan:

| Hang muc | Tong nam |
|---|---:|
| Chi phi co dinh | 756.000.000 d |
| Chi phi thue van phong | 210.000.000 d |
| Phan bo chi phi tra truoc, CCDC | 350.000.000 d |
| Lai vay | 140.000.000 d |
| Dien nuoc, ve sinh, dien thoai, mang | 56.000.000 d |
| Chi phi bien doi | 117.050.000.000 d |

### 10.2 Dashboard Du Bao Dong Tien

Dashboard so sanh ke hoach voi thuc te theo nam/thang.

KPI luy ke nam 2026:

| Chi tieu | Ke hoach | Thuc dat | Ty le |
|---|---:|---:|---:|
| TT / Du bao thu | 24.200.000.000 d | 85.3B | 352% |
| TT / Ke hoach chi | 117.806.000.000 d | 84.6B | 72% |
| Dong tien thuan | -93.606.000.000 d | +699.1M | -1% |

Bieu do:

- `Du bao Thu (12 Thang)`: so sanh ke hoach va thuc te theo thang.
- `Ty trong Thu`: donut chart co toggle `Thuc te` va `Ke hoach`.
- `Du bao Chi (12 Thang)`: so sanh ke hoach va thuc te theo thang.
- `Ty trong Chi`: donut chart co toggle `Thuc te` va `Ke hoach`.
- `Ty le hoan thanh du bao thu`: horizontal bars theo hang muc thu.
- `Ty le chi theo ke hoach chi`: horizontal chart theo hang muc chi.
- `Tong Hop Dong Tien (12 Thang)`: combo chart so sanh thu/chi ke hoach, thu/chi thuc te va dong tien thuan.

Y nghia quan tri:

- Cho biet ke hoach thu/chi ca nam co lech bao nhieu so voi thuc te.
- Tach nhung hang muc thu da dat 100% va hang muc chua dat, vi du `Thu cong no` moi `0.15%`.
- Kiem soat hang muc chi vuot ke hoach, vi du `Thuong doanh so` `280.60%`.
- Ho tro du bao thanh khoan: dong tien thuan ke hoach dang am `-93.606B` trong khi thuc te luy ke dang duong nhe `+699.1M`.

### 10.3 Mapping du lieu de trien khai SaaS

Khac voi bao cao dong tien read-only, ke hoach du bao la du lieu quan tri do SaaS tao/lap. Vi vay nen luu ke hoach trong PostgreSQL metadata theo tenant, khong ghi nguoc vao SQL Server khach hang.

Bang metadata de can nhac:

- `forecast_plans`: tenant, nam, version, status.
- `forecast_plan_lines`: hang muc, loai thu/chi, thang, so tien ke hoach.
- `forecast_category_mappings`: map hang muc ke hoach voi hang muc thuc te trong SQL Server.

Du lieu thuc te de so sanh co the dung lai dataset dong tien:

```text
Actual inflow/outflow by month = cashflow transactions grouped by month/category
Completion rate = Actual amount / Planned amount
Net planned cashflow = Planned inflow - Planned outflow
Net actual cashflow = Actual inflow - Actual outflow
```

## 11. Module Phan Tich Tai Chinh

Module `Phan tich tai chinh` trong HCW gom 4 tab: `Du bao P&L`, `Dashboard P&L`, `Diem Hoa Von`, `Gia dinh Tai chinh`.

### 11.1 Du Bao P&L

Day la bang ke hoach P&L theo 12 thang.

Cau truc:

- Cot `Danh muc`.
- Cot `Thang 1` den `Thang 12`.
- Cot `Tong nam`.
- Input thue tren header: `20%`.
- Cac nhom chinh: doanh thu, COGS, loi nhuan gop, bien loi nhuan gop, OPEX.

So lieu ghi nhan:

| Chi tieu | Ke hoach nam | Thuc te/doi chieu |
|---|---:|---:|
| Tong doanh thu | 60.700.000.000 d | TT: 51.4B, 85% |
| Tong COGS | 30.400.000.000 d | TT: 14.8B, 49% |
| Loi nhuan gop | 30.300.000.000 d | TT: 36.6B |
| Ty suat LN gop | 49.9% | TT: 71.1% |

Doanh thu IAP theo ke hoach:

| Thang | Gia tri |
|---:|---:|
| 1 | 5.000.000.000 d |
| 2 | 6.000.000.000 d |
| 3 | 7.000.000.000 d |
| 4 | 8.000.000.000 d |
| 5 | 8.000.000.000 d |
| 6 | 8.500.000.000 d |
| 7 | 9.000.000.000 d |
| 8 | 9.200.000.000 d |

### 11.2 Dashboard P&L

Dashboard P&L so sanh ke hoach voi thuc te theo luy ke thang.

KPI luy ke nam 2026:

| Chi tieu | Ke hoach | Thuc te | Ty le |
|---|---:|---:|---:|
| Doanh thu | 60.700.000.000 d | 51.400.000.000 d | 84.7% |
| Gia von (COGS) | 30.400.000.000 d | 14.838.000.000 d | 48.8% |
| Loi nhuan gop | 30.300.000.000 d | 36.562.000.000 d | 120.7% |
| Chi phi hoat dong | 6.494.000.000 d | 5.783.500.000 d | 89.1% |
| Loi nhuan truoc thue | 24.846.000.000 d | 31.817.500.000 d | 128.1% |
| Loi nhuan rong | 19.876.800.000 d | 25.454.000.000 d | 128.1% |

Bieu do:

- `So sanh Doanh thu & Loi nhuan Rong`: bar/line theo thang.
- `Chi so Hieu qua Loi nhuan (% Bien LN)`: bien loi nhuan gop/rong ke hoach va thuc te.
- `Co cau 1 Dong Doanh Thu Du Bao`: stacked 100% bar gom COGS, OPEX, thue/tai chinh, loi nhuan rong.
- `Co cau Ngan Sach Chi Phi Hoat Dong Ke Hoach`: donut chart. `Luong va phuc loi nhan vien` la ty trong lon nhat, khoang `61.6%`.

### 11.3 Diem Hoa Von

KPI:

| Chi tieu | Gia tri |
|---|---:|
| Doanh thu hoa von du kien | 10.929.657.395 d |
| Chi phi co dinh du kien | 5.140.000.000 d |
| Chi phi bien doi du kien | 32.154.000.000 d |
| DT thuc dat | 51.400.000.000 d |
| Chenh lech so voi hoa von | +40.470.342.605 d |
| Bien an toan (MOS) | 82.0% |

Bang luy ke cho thay Thang 1 va Thang 2 chua dat hoa von, tu Thang 3 doanh thu luy ke `13.5B` da vuot muc hoa von `10.9B`.

Cong thuc tham chieu:

```text
Diem hoa von doanh thu = Dinh phi / Bien loi nhuan dong gop
Bien an toan = (Doanh thu thuc dat - Doanh thu hoa von) / Doanh thu thuc dat
```

### 11.4 Gia Dinh Tai Chinh

Man hinh `Financial Scenario Simulator` dung de mo phong P&L va diem hoa von theo scenario.

KPI:

| Chi tieu | Gia tri |
|---|---:|
| Loi nhuan gop | 30.3B |
| Bien LN gop | 49.9% |
| Loi nhuan rong | 19.9B |
| Bien LN rong | 32.7% |
| Tong dinh phi (FC) | 5.1B |
| Tong bien phi (VC) | 32.2B |
| Diem hoa von (BEP) | 10.9B |
| Hoa von cham | 2.2 thang |

Bien dau vao co slider:

- Doanh thu
- Gia von hang ban (COGS)
- Chi phi hoat dong (OPEX)
- Thu nhap tai chinh
- Chi phi tai chinh

### 11.5 Mapping du lieu de trien khai SaaS

P&L va scenario can tach 2 nguon:

- Ke hoach/gia dinh/scenario: luu trong PostgreSQL theo tenant, nam, version.
- Thuc te: tinh tu SQL Server khach hang theo mapping tai khoan va doi tuong.

Mapping tai khoan can chot:

- Doanh thu: nhom tai khoan doanh thu, vi du `511`.
- COGS: nhom tai khoan gia von, vi du `632`.
- OPEX: nhom tai khoan chi phi ban hang/quan ly, vi du `641`, `642`.
- Thu nhap tai chinh: vi du `515`.
- Chi phi tai chinh: vi du `635`.
- Thue TNDN: vi du `821` hoac ty le thue metadata neu MVP chua lay tu but toan thue.

Dataset de xay:

- `financial.pl_plan`
- `financial.pl_actual`
- `financial.pl_summary`
- `financial.break_even`
- `financial.scenario`
