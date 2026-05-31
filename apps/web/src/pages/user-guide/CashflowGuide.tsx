import {
  BarChart2,
  BookOpen,
  Filter,
  LayoutDashboard,
  ListChecks,
  TrendingUp,
  Wallet,
} from "lucide-react";

const IMG = "/guides/cashflow";

type StepProps = {
  no: number;
  title: string;
  children: React.ReactNode;
};

function Step({ no, title, children }: StepProps) {
  return (
    <div className="guide-step">
      <div className="guide-step-no">{no}</div>
      <div className="guide-step-body">
        <div className="guide-step-title">{title}</div>
        <div className="guide-step-content">{children}</div>
      </div>
    </div>
  );
}

type FigureProps = {
  src: string;
  alt: string;
  caption: string;
};

function Figure({ src, alt, caption }: FigureProps) {
  return (
    <figure className="guide-figure">
      <img src={src} alt={alt} loading="lazy" />
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

type SectionProps = {
  id: string;
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  children: React.ReactNode;
};

function Section({ id, icon, title, subtitle, children }: SectionProps) {
  return (
    <section id={id} className="guide-section">
      <header className="guide-section-header">
        <div className="guide-section-icon">{icon}</div>
        <div>
          <h2 className="guide-section-title">{title}</h2>
          <p className="guide-section-subtitle">{subtitle}</p>
        </div>
      </header>
      <div className="guide-section-body">{children}</div>
    </section>
  );
}

const TOC = [
  { id: "overview",      label: "1. Giới thiệu chung" },
  { id: "filter",        label: "2. Thanh lọc dữ liệu" },
  { id: "transactions",  label: "3. Bảng Giao Dịch" },
  { id: "dashboard",     label: "4. Dashboard Phân Tích" },
  { id: "funds",         label: "5. Số Dư Quỹ Hiện Tại" },
  { id: "faq",           label: "6. Câu hỏi thường gặp" },
  { id: "glossary",      label: "7. Bảng thuật ngữ" },
];

export function CashflowGuide() {
  return (
    <article className="guide-article">
      <header className="guide-article-header">
        <div className="guide-article-eyebrow">HƯỚNG DẪN SỬ DỤNG</div>
        <h1 className="guide-article-title">Quản Trị Dòng Tiền</h1>
        <p className="guide-article-lead">
          Module Quản Trị Dòng Tiền tổng hợp toàn bộ giao dịch tài chính của doanh nghiệp từ hệ
          thống kế toán, giúp bạn theo dõi thu–chi theo danh mục, phân tích xu hướng dòng tiền theo
          tháng và kiểm soát số dư các quỹ. Hướng dẫn này đi qua 3 tab theo đúng thứ tự bạn sẽ làm
          việc trong thực tế.
        </p>
      </header>

      <nav className="guide-toc">
        <div className="guide-toc-label">Nội dung</div>
        <ul>
          {TOC.map((t) => (
            <li key={t.id}>
              <a href={`#${t.id}`}>{t.label}</a>
            </li>
          ))}
        </ul>
      </nav>

      {/* 1. Giới thiệu */}
      <Section
        id="overview"
        icon={<TrendingUp size={18} />}
        title="Giới thiệu chung"
        subtitle="Module dùng để làm gì và ai nên sử dụng"
      >
        <p>
          Module được thiết kế cho Kế toán trưởng, Ban giám đốc tài chính và quản lý quỹ để trả lời
          4 câu hỏi cốt lõi:
        </p>
        <ul className="guide-bullet-list">
          <li><strong>Tiền vào–ra từ đâu?</strong> — xem toàn bộ giao dịch thu–chi, lọc theo danh mục, quỹ, thời gian.</li>
          <li><strong>Tháng này dòng tiền thế nào?</strong> — biểu đồ thu–chi theo ngày và theo tháng, 3 KPI tổng hợp.</li>
          <li><strong>Khách hàng/nhà cung cấp nào đóng góp nhiều nhất?</strong> — Top 10 theo dòng thu và dòng chi.</li>
          <li><strong>Các quỹ đang còn bao nhiêu?</strong> — số dư tiền mặt, từng tài khoản ngân hàng và lịch sử biến động.</li>
        </ul>

        <Figure
          src={`${IMG}/overview-tabs.png`}
          alt="Giao diện tổng quan Quản Trị Dòng Tiền"
          caption="Hình 1. Giao diện module với 3 tab ở trên cùng — Bảng Giao Dịch, Dashboard Phân Tích, Số Dư Quỹ Hiện Tại — cùng thanh lọc và các thẻ KPI tổng hợp."
        />

        <div className="guide-callout guide-callout--info">
          <strong>Dữ liệu nguồn:</strong> module đọc trực tiếp từ hệ thống kế toán (SQL Server) qua
          kết nối datasource đã cấu hình. Nếu bảng trống, liên hệ quản trị viên kiểm tra kết nối
          tại <em>Cấu Hình → Nguồn dữ liệu</em>.
        </div>
      </Section>

      {/* 2. Filter bar */}
      <Section
        id="filter"
        icon={<Filter size={18} />}
        title="Thanh lọc dữ liệu"
        subtitle="Áp bộ lọc để thu hẹp dữ liệu trước khi phân tích"
      >
        <p>
          Thanh lọc nằm ngay dưới header, hiển thị ở tab <em>Bảng Giao Dịch</em> và{" "}
          <em>Dashboard Phân Tích</em> (ẩn ở tab Số Dư Quỹ). Bộ lọc áp dụng đồng thời cho cả hai
          tab này — khi bạn lọc tháng rồi chuyển sang Dashboard, Dashboard cũng hiển thị dữ liệu
          của tháng đó.
        </p>

        <Figure
          src={`${IMG}/filter-bar.png`}
          alt="Thanh lọc dữ liệu Quản Trị Dòng Tiền"
          caption="Hình 2. Thanh lọc đầy đủ — từ trái sang phải: tìm kiếm, loại giao dịch, danh mục, quỹ, năm, tháng, từ ngày, đến ngày, nhóm, người tạo."
        />

        <Step no={1} title="Tìm kiếm văn bản">
          Ô <em>Tìm kiếm giao dịch…</em> lọc theo tên đối tác, mô tả hoặc mã giao dịch. Nhập từ
          khoá và bảng cập nhật ngay lập tức.
        </Step>

        <Step no={2} title="Lọc theo loại giao dịch">
          Dropdown <em>Tất cả loại</em> cho phép chọn:
          <ul className="guide-bullet-list">
            <li><strong>Thu</strong> — chỉ hiển thị giao dịch dòng vào (inflow).</li>
            <li><strong>Chi</strong> — chỉ hiển thị giao dịch dòng ra (outflow).</li>
            <li><strong>Tất cả loại</strong> — mặc định, hiển thị cả hai.</li>
          </ul>
        </Step>

        <Step no={3} title="Lọc theo danh mục">
          Dropdown <em>Tất cả danh mục</em> liệt kê các nhóm danh mục thu/chi đã cấu hình trong kế
          toán (ví dụ: Bán hàng, Mua hàng, Tiền gửi ngân hàng…). Chọn 1 danh mục để chỉ xem các
          giao dịch thuộc nhóm đó.
        </Step>

        <Step no={4} title="Lọc theo quỹ">
          Dropdown <em>Tất cả quỹ</em> lọc giao dịch theo quỹ tiền mặt hoặc tài khoản ngân hàng cụ
          thể.
        </Step>

        <Step no={5} title="Lọc theo kỳ — năm và tháng">
          Dropdown <em>Năm</em> mặc định là năm hiện tại, hỗ trợ lùi 5 năm. Dropdown <em>Tháng</em>{" "}
          để thu hẹp xuống 1 tháng cụ thể. Khi chọn tháng, biểu đồ theo ngày (Daily Chart) trong
          Dashboard sẽ tự động hiện ra.
        </Step>

        <Step no={6} title="Lọc theo khoảng ngày tùy chỉnh">
          Hai ô ngày <em>Từ ngày</em> và <em>Đến ngày</em> cho phép đặt khoảng thời gian bất kỳ.
          Khi dùng khoảng ngày tùy chỉnh, dropdown Tháng sẽ tự xóa (và ngược lại) vì hai cách lọc
          này loại trừ nhau.
        </Step>

        <Step no={7} title="Lọc theo nhóm và người tạo">
          Ô <em>Tất cả nhóm</em> và <em>Tất cả người tạo</em> để lọc theo mã nhóm kế toán hoặc tên
          người nhập liệu (nếu hệ thống kế toán ghi nhận).
        </Step>

        <Step no={8} title="Xóa bộ lọc">
          Khi có bộ lọc đang hoạt động, nút <strong>× Xóa lọc</strong> màu đỏ xuất hiện ở cuối
          thanh. Click để đặt lại tất cả về mặc định (năm hiện tại, tất cả loại, không giới hạn
          thời gian).
        </Step>
      </Section>

      {/* 3. Bảng Giao Dịch */}
      <Section
        id="transactions"
        icon={<ListChecks size={18} />}
        title="Bảng Giao Dịch"
        subtitle="Tra cứu và đọc chi tiết từng giao dịch thu–chi"
      >
        <p>
          Tab mặc định khi vào module. Hiển thị danh sách giao dịch theo bộ lọc đang áp dụng, có
          phân trang. Mỗi dòng là 1 giao dịch với đầy đủ thông tin nguồn từ kế toán.
        </p>

        <Step no={1} title="Đọc 3 thẻ KPI tóm tắt">
          Ngay trên bảng là 3 thẻ tổng hợp kỳ đang lọc:
          <ul className="guide-bullet-list">
            <li><strong>Tổng Dòng Thu</strong> — tổng tiền vào (màu xanh lá, icon mũi tên xuống vào quỹ).</li>
            <li><strong>Tổng Dòng Chi</strong> — tổng tiền ra (màu đỏ, icon mũi tên lên khỏi quỹ).</li>
            <li><strong>Dòng Tiền Thuần</strong> — Thu trừ Chi; dương = thặng dư (xanh), âm = thâm hụt (đỏ).</li>
          </ul>
        </Step>

        <Figure
          src={`${IMG}/transactions-table.png`}
          alt="Bảng giao dịch với 3 thẻ KPI tóm tắt"
          caption="Hình 3. Tab Bảng Giao Dịch — 3 thẻ KPI tổng hợp (Tổng Thu 116 tỷ, Tổng Chi 97 tỷ, Dòng Tiền Thuần +18 tỷ) phía trên; bảng giao dịch phân nhóm theo ngày phía dưới."
        />

        <Step no={2} title="Đọc các cột trong bảng">
          Bảng giao dịch gồm các cột chính:
          <ul className="guide-bullet-list">
            <li><strong>Ngày Giờ</strong> — ngày và giờ phát sinh giao dịch trong kế toán.</li>
            <li><strong>Người Tạo</strong> — tên nhân viên nhập liệu giao dịch.</li>
            <li><strong>Loại</strong> — badge màu xanh lá (<em>Thu</em>) hoặc hồng đỏ (<em>Chi</em>).</li>
            <li><strong>Danh Mục</strong> — nhóm danh mục thu/chi (Thu khác, Chi khác, Lương…).</li>
            <li><strong>Quỹ</strong> — tài khoản tiền mặt hoặc ngân hàng phát sinh giao dịch.</li>
            <li><strong>Khách Hàng / Nhà Cung Cấp</strong> — đối tác của giao dịch.</li>
          </ul>
        </Step>

        <Step no={3} title="Nhóm giao dịch theo ngày">
          Bảng tự động nhóm các dòng theo ngày phát sinh (dòng tiêu đề màu xanh, hiển thị <em>"2026-05"</em> hoặc ngày cụ thể). Giúp dễ nhận ra ngày nào có nhiều giao dịch nhất.
        </Step>

        <Step no={4} title="Phân trang">
          Mặc định hiển thị 50 dòng/trang. Dùng các nút phân trang ở cuối bảng để chuyển trang.
          Tổng số giao dịch và trang hiện tại được hiển thị bên cạnh.
        </Step>

        <div className="guide-callout guide-callout--info">
          <strong>Mẹo:</strong> Kết hợp bộ lọc <em>Loại = Chi</em> + <em>Danh mục = [nhóm cụ thể]</em>{" "}
          + <em>Tháng</em> để nhanh chóng kiểm tra toàn bộ chi phí của 1 danh mục trong 1 tháng.
        </div>
      </Section>

      {/* 4. Dashboard */}
      <Section
        id="dashboard"
        icon={<LayoutDashboard size={18} />}
        title="Dashboard Phân Tích"
        subtitle="Bức tranh tổng thể dòng tiền theo thời gian và cơ cấu"
      >
        <p>
          Tab này tổng hợp dữ liệu đã lọc thành 5 khối biểu đồ và bảng pivot. Áp bộ lọc (đặc biệt
          là chọn năm/tháng) trước khi chuyển sang tab này để Dashboard phản ánh đúng kỳ cần phân tích.
        </p>

        <h3 className="guide-h3">4.1. Thẻ KPI tổng hợp</h3>

        <Step no={1} title="Đọc 3 thẻ KPI">
          Hàng thẻ đầu tiên cho biết kết quả tổng kỳ đang xem:
          <ul className="guide-bullet-list">
            <li><strong>Tổng Dòng Thu</strong> — tổng tiền vào trong kỳ (màu xanh lá).</li>
            <li><strong>Tổng Dòng Chi</strong> — tổng tiền ra trong kỳ (màu đỏ).</li>
            <li><strong>Dòng Tiền Thuần</strong> — Thu trừ Chi; dương = thặng dư, âm = thâm hụt.</li>
          </ul>
        </Step>

        <Figure
          src={`${IMG}/dashboard-kpi.png`}
          alt="3 thẻ KPI tổng hợp Dashboard"
          caption="Hình 4. Ba thẻ KPI đầu Dashboard — Tổng Dòng Thu 116 tỷ, Tổng Dòng Chi 97 tỷ, Dòng Tiền Thuần +18 tỷ đồng."
        />

        <h3 className="guide-h3">4.2. Biểu đồ theo ngày (chỉ khi lọc tháng hoặc khoảng ngày)</h3>

        <Step no={1} title="Kích hoạt biểu đồ theo ngày">
          Biểu đồ Daily chỉ xuất hiện khi bạn đã chọn <strong>tháng cụ thể</strong> hoặc đặt{" "}
          <strong>khoảng ngày tùy chỉnh</strong> trong thanh lọc. Khi chỉ lọc theo năm, biểu đồ
          này ẩn và nhường chỗ cho biểu đồ Monthly.
        </Step>

        <Step no={2} title="Đọc biểu đồ theo ngày">
          Biểu đồ ComposedChart hiển thị cột <strong>Thu</strong> (xanh lá) và cột{" "}
          <strong>Chi</strong> (đỏ) theo từng ngày trong tháng. Dễ dàng nhận ra ngày nào tiền vào
          hay ra nhiều nhất trong tháng.
        </Step>

        <Figure
          src={`${IMG}/dashboard-daily.png`}
          alt="Biểu đồ dòng tiền theo ngày trong tháng 5"
          caption="Hình 5. Biểu đồ Daily — thu/chi theo từng ngày trong tháng (chỉ hiện khi đã lọc theo tháng cụ thể hoặc khoảng ngày)."
        />

        <h3 className="guide-h3">4.3. Biểu đồ theo tháng và cơ cấu danh mục</h3>

        <Step no={1} title="Biểu đồ Thu–Chi theo tháng">
          Khi lọc theo năm (không chọn tháng cụ thể), biểu đồ Monthly hiển thị cột Thu (xanh) và
          Chi (đỏ) theo 12 tháng, kèm đường Thuần (xanh dương). Dễ nhận ra tháng nào dòng tiền
          mạnh hoặc yếu trong năm.
        </Step>

        <Step no={2} title="Biểu đồ Cơ Cấu Dòng Thu và Dòng Chi">
          Hai biểu đồ Donut bên phải hiển thị tỉ trọng từng danh mục trong tổng dòng Thu và tổng
          dòng Chi của kỳ đang xem. Hover vào từng phần để thấy tên danh mục và % đóng góp.
        </Step>

        <Figure
          src={`${IMG}/dashboard-monthly.png`}
          alt="Biểu đồ Thu–Chi theo tháng kết hợp biểu đồ cơ cấu Donut"
          caption="Hình 6. Biểu đồ Monthly (trái) — cột Thu/Chi theo 12 tháng và đường Thuần; Cơ Cấu Dòng Thu (phải trên) và Cơ Cấu Dòng Chi (phải dưới) dạng Donut."
        />

        <h3 className="guide-h3">4.4. Top 10 đối tác</h3>

        <Step no={1} title="Top 10 Khách Hàng — Dòng Thu Lớn Nhất">
          Biểu đồ ngang bên trái liệt kê 10 khách hàng đem lại dòng tiền vào lớn nhất trong kỳ,
          xếp theo thứ tự giảm dần. Hữu ích để biết nguồn thu nào chiếm tỉ trọng cao nhất.
        </Step>

        <Step no={2} title="Top 10 Nhà Cung Cấp — Dòng Chi Lớn Nhất">
          Biểu đồ ngang bên phải liệt kê 10 nhà cung cấp tiêu tốn dòng tiền ra nhiều nhất trong kỳ.
          Dùng để kiểm soát chi phí tập trung và phát hiện khoản chi bất thường.
        </Step>

        <Figure
          src={`${IMG}/dashboard-top10.png`}
          alt="Biểu đồ Top 10 Khách Hàng và Nhà Cung Cấp"
          caption="Hình 7. Top 10 Khách Hàng (dòng thu) và Top 10 Nhà Cung Cấp (dòng chi) — thanh ngang sắp xếp theo giá trị giảm dần."
        />

        <h3 className="guide-h3">4.5. Bảng Pivot theo danh mục</h3>

        <Step no={1} title="Đọc bảng Pivot">
          Bảng Pivot ở cuối tab tổng hợp thu–chi theo từng danh mục × từng tháng (hoặc từng ngày
          nếu đang lọc tháng). Mỗi ô hiển thị tổng tiền; cột cuối là tổng lũy kế của danh mục đó
          trong toàn kỳ. Dùng bảng này khi cần so sánh chi phí giữa các danh mục qua các tháng.
        </Step>

        <Figure
          src={`${IMG}/dashboard-pivot.png`}
          alt="Bảng Pivot thu–chi theo danh mục và tháng"
          caption="Hình 8. Bảng Pivot — danh mục thu/chi (hàng) × tháng (cột). Dùng để so sánh chi tiêu theo từng nhóm danh mục qua nhiều tháng."
        />
      </Section>

      {/* 5. Số Dư Quỹ */}
      <Section
        id="funds"
        icon={<Wallet size={18} />}
        title="Số Dư Quỹ Hiện Tại"
        subtitle="Kiểm tra số dư tiền mặt và tài khoản ngân hàng"
      >
        <p>
          Tab này không phụ thuộc bộ lọc thời gian — luôn hiển thị số dư{" "}
          <strong>tính đến thời điểm hiện tại</strong> dựa trên tất cả giao dịch đã ghi nhận trong
          kế toán.
        </p>

        <Step no={1} title="Thẻ Tổng Số Dư">
          Hero card lớn (nền xanh đậm) ở đầu tab hiển thị tổng số dư toàn bộ quỹ (tiền mặt + tất
          cả tài khoản ngân hàng). Màu trắng = bình thường, màu đỏ = âm (hiếm, chỉ xảy ra khi có
          giao dịch bù trừ chưa hạch toán đủ).
        </Step>

        <Figure
          src={`${IMG}/funds-hero.png`}
          alt="Thẻ Tổng Số Dư Quỹ"
          caption="Hình 9. Hero card Tổng Số Dư Quỹ — hiển thị tổng tiền hiện có trong tất cả quỹ tính đến hiện tại (24,8 tỷ đồng)."
        />

        <Step no={2} title="Bảng và biểu đồ Pie từng quỹ">
          Bảng bên trái liệt kê từng quỹ với số dư cuối kỳ và thanh tiến độ tỉ trọng. Biểu đồ Pie
          bên phải trực quan hoá cơ cấu quỹ. Hover vào từng phần của Pie để xem tên quỹ và số tiền
          cụ thể.
        </Step>

        <Figure
          src={`${IMG}/funds-table-pie.png`}
          alt="Bảng số dư từng quỹ và biểu đồ Pie cơ cấu quỹ"
          caption="Hình 10. Bảng Chi Tiết Số Dư từng quỹ (trái) — 9 quỹ với thanh tiến độ tỉ trọng; Biểu đồ Pie Cơ Cấu (phải) — PingpongMATECH và Tiết kiệm chiếm phần lớn."
        />

        <Step no={3} title="Biểu đồ lịch sử số dư quỹ">
          Dropdown <em>Chọn quỹ</em> phía dưới bảng cho phép chọn <em>Tất cả quỹ</em>, Tiền mặt,
          hoặc từng tài khoản riêng lẻ. Biểu đồ Line Chart ngay bên dưới hiển thị lịch sử số dư
          theo tháng trong năm hiện tại — giúp thấy xu hướng tăng/giảm số dư qua các tháng.
        </Step>

        <Figure
          src={`${IMG}/funds-history.png`}
          alt="Biểu đồ lịch sử số dư quỹ theo tháng"
          caption="Hình 11. Biểu đồ Lịch Sử Số Dư — đường Line theo 12 tháng trong năm, cho thấy xu hướng tích luỹ hoặc tiêu hao quỹ theo thời gian."
        />

        <div className="guide-callout guide-callout--warning">
          <strong>Lưu ý:</strong> số dư hiển thị phản ánh dữ liệu từ hệ thống kế toán tại thời
          điểm đọc. Nếu kế toán chưa hạch toán hết giao dịch trong ngày, số dư có thể chưa cập
          nhật đến giờ thực.
        </div>
      </Section>

      {/* 6. FAQ */}
      <Section
        id="faq"
        icon={<ListChecks size={18} />}
        title="Câu hỏi thường gặp"
        subtitle="Những vướng mắc hay gặp khi mới sử dụng module"
      >
        <dl className="guide-faq">
          <dt>Bảng giao dịch trống dù đã chọn năm và tháng?</dt>
          <dd>
            Kiểm tra 2 việc: (1) kết nối datasource SQL Server tại <em>Cấu Hình → Nguồn dữ liệu</em>{" "}
            đang hoạt động; (2) hệ thống kế toán có phát sinh giao dịch trong kỳ đó không. Nếu kết
            nối tốt nhưng vẫn trống, liên hệ kế toán xác nhận dữ liệu gốc.
          </dd>

          <dt>Biểu đồ theo ngày (Daily Chart) không hiện trong Dashboard?</dt>
          <dd>
            Biểu đồ này chỉ xuất hiện khi bạn đã chọn tháng cụ thể hoặc đặt khoảng ngày tùy chỉnh
            trong thanh lọc. Khi chỉ lọc theo năm (không chọn tháng), biểu đồ ẩn và chỉ hiện biểu
            đồ Monthly.
          </dd>

          <dt>Dòng tiền ròng âm có nghĩa là gì?</dt>
          <dd>
            Trong kỳ đang xem, tổng chi ra lớn hơn tổng thu vào. Không nhất thiết là vấn đề — có
            thể là tháng doanh nghiệp đầu tư lớn hoặc thanh toán nhà cung cấp trước. Cần xem trong
            bối cảnh toàn năm và số dư quỹ tại tab Số Dư Quỹ.
          </dd>

          <dt>Tại sao số dư ở tab Số Dư Quỹ khác với số liệu kế toán?</dt>
          <dd>
            Module đọc dữ liệu từ SQL Server theo thời gian thực nhưng phụ thuộc vào tiến độ hạch
            toán. Nếu kế toán đang nhập liệu dở dang, sẽ có độ trễ. Số dư chính thức vẫn là số liệu
            trên phần mềm kế toán gốc.
          </dd>

          <dt>Có thể xuất bảng giao dịch ra Excel không?</dt>
          <dd>
            Tính năng xuất Excel chưa khả dụng trong phiên bản hiện tại (nút nằm ở thanh action
            phía trên đang bị vô hiệu hoá). Tạm thời có thể dùng tính năng in của trình duyệt hoặc
            lấy trực tiếp từ phần mềm kế toán.
          </dd>

          <dt>Các nút "Thêm giao dịch", "Thêm hàng loạt", "Chuyển quỹ", "Khóa tháng" không dùng được?</dt>
          <dd>
            Đây là các tính năng ghi dữ liệu ngược lại kế toán — hiện đang trong lộ trình phát
            triển và chưa khả dụng. Module hiện tại chỉ đọc dữ liệu từ kế toán, chưa ghi lại.
          </dd>

          <dt>Top 10 khách hàng và nhà cung cấp không hiện đủ 10?</dt>
          <dd>
            Danh sách Top 10 phụ thuộc vào số lượng đối tác thực sự có giao dịch trong kỳ đang lọc.
            Nếu kỳ này chỉ có 5 nhà cung cấp, bảng chỉ hiển thị 5 dòng — đây là hành vi đúng.
          </dd>
        </dl>
      </Section>

      {/* 7. Glossary */}
      <Section
        id="glossary"
        icon={<BookOpen size={18} />}
        title="Bảng thuật ngữ"
        subtitle="Tra cứu nhanh các khái niệm và viết tắt trong module"
      >
        <h3 className="guide-h3">Dòng tiền</h3>
        <dl className="guide-glossary">
          <dt>Dòng Thu (Inflow)</dt>
          <dd>Tiền thực tế chảy vào quỹ của doanh nghiệp: thu tiền bán hàng, thu hồi công nợ, vay ngân hàng…</dd>

          <dt>Dòng Chi (Outflow)</dt>
          <dd>Tiền thực tế chảy ra khỏi quỹ: thanh toán nhà cung cấp, trả lương, trả vay, nộp thuế…</dd>

          <dt>Dòng Tiền Thuần (Net Cashflow)</dt>
          <dd>Tổng Thu trừ Tổng Chi trong một kỳ. Dương = dòng tiền vào nhiều hơn ra (thặng dư); Âm = chi nhiều hơn thu (thâm hụt).</dd>

          <dt>Số Dư Quỹ</dt>
          <dd>Tổng tiền hiện có trong tất cả quỹ (tiền mặt + tài khoản ngân hàng) tính đến thời điểm truy vấn.</dd>

          <dt>Quỹ Tiền Mặt</dt>
          <dd>Tiền vật lý cầm tay, không qua tài khoản ngân hàng, ghi nhận qua sổ quỹ trong kế toán.</dd>
        </dl>

        <h3 className="guide-h3">Bộ lọc &amp; tra cứu</h3>
        <dl className="guide-glossary">
          <dt>Danh Mục (Category)</dt>
          <dd>Nhóm phân loại giao dịch trong kế toán: Bán hàng, Mua hàng, Chi phí vận hành, Tiền gửi ngân hàng… Cấu trúc danh mục phụ thuộc vào hệ thống kế toán của từng doanh nghiệp.</dd>

          <dt>Nhóm (Group)</dt>
          <dd>Mã nhóm tài khoản hoặc nhóm phân loại phụ trong hệ thống kế toán, thường là mã số như "1111", "131"…</dd>

          <dt>Khoảng Ngày Tùy Chỉnh (Date Range)</dt>
          <dd>Bộ lọc Từ ngày–Đến ngày, dùng khi cần xem dữ liệu không theo ranh giới tháng nguyên (VD: 15/01 – 14/02).</dd>
        </dl>

        <h3 className="guide-h3">Biểu đồ</h3>
        <dl className="guide-glossary">
          <dt>Daily Chart (Biểu đồ theo ngày)</dt>
          <dd>Biểu đồ cột thu–chi theo từng ngày trong tháng. Chỉ hiện khi lọc theo tháng hoặc khoảng ngày.</dd>

          <dt>Monthly Chart (Biểu đồ theo tháng)</dt>
          <dd>Biểu đồ thu–chi theo 12 tháng trong năm kèm đường dòng tiền thuần. Hiện khi lọc theo năm mà không chọn tháng cụ thể.</dd>

          <dt>Structure Chart (Biểu đồ cơ cấu)</dt>
          <dd>Biểu đồ Donut phân tách tỉ trọng từng danh mục trong tổng dòng Thu hoặc tổng dòng Chi.</dd>

          <dt>Pivot Table (Bảng tổng hợp chéo)</dt>
          <dd>Bảng ma trận danh mục × thời gian, mỗi ô là tổng số tiền. Giúp so sánh chi phí giữa các danh mục qua nhiều tháng trong 1 màn hình.</dd>

          <dt>Fund History Chart (Biểu đồ lịch sử quỹ)</dt>
          <dd>Biểu đồ đường thể hiện số dư cuối tháng của 1 quỹ hoặc tổng quỹ qua 12 tháng trong năm hiện tại.</dd>
        </dl>

        <h3 className="guide-h3">Đối tác</h3>
        <dl className="guide-glossary">
          <dt>Khách Hàng (Customer)</dt>
          <dd>Đối tác đem lại dòng thu cho doanh nghiệp: bên mua hàng, bên trả tiền dịch vụ…</dd>

          <dt>Nhà Cung Cấp (Supplier)</dt>
          <dd>Đối tác mà doanh nghiệp phải chi tiền: bên bán hàng, bên cung ứng dịch vụ…</dd>

          <dt>Top 10</dt>
          <dd>Danh sách 10 đối tác có tổng giá trị giao dịch cao nhất trong kỳ đang lọc. Số lượng thực tế có thể ít hơn 10 nếu kỳ đó không đủ đối tác.</dd>
        </dl>
      </Section>

      <footer className="guide-article-footer">
        Cập nhật cuối: 2026-05-30 · Phiên bản module Quản Trị Dòng Tiền: 1.0
      </footer>
    </article>
  );
}
