import {
  BookOpen,
  CalendarDays,
  ClipboardList,
  Filter,
  LayoutDashboard,
  ListChecks,
  TrendingDown,
  TrendingUp,
} from "lucide-react";

const IMG = "/guides/debt";

type StepProps = { no: number; title: string; children: React.ReactNode };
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

type FigureProps = { src: string; alt: string; caption: string };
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
  { id: "overview",   label: "1. Giới thiệu chung" },
  { id: "filter",     label: "2. Thanh lọc dữ liệu" },
  { id: "bang",       label: "3. Tab Bảng" },
  { id: "dashboard",  label: "4. Tab Dashboard" },
  { id: "lich",       label: "5. Tab Lịch Công Nợ" },
  { id: "ke-hoach",   label: "6. Tab Kế Hoạch" },
  { id: "faq",        label: "7. Câu hỏi thường gặp" },
  { id: "glossary",   label: "8. Bảng thuật ngữ" },
];

export function DebtGuide() {
  return (
    <article className="guide-article">
      <header className="guide-article-header">
        <div className="guide-article-eyebrow">HƯỚNG DẪN SỬ DỤNG</div>
        <h1 className="guide-article-title">Công Nợ</h1>
        <p className="guide-article-lead">
          Module Công Nợ tổng hợp toàn bộ công nợ phải thu và phải trả của doanh nghiệp từ hệ
          thống kế toán. Bốn tab làm việc theo luồng từ tra cứu chi tiết → phân tích tổng quan →
          theo dõi lịch đến hạn → lập và quản lý kế hoạch thu/trả. Hướng dẫn này giải thích từng
          tab theo đúng thứ tự đó.
        </p>
      </header>

      <nav className="guide-toc">
        <div className="guide-toc-label">Nội dung</div>
        <ul>
          {TOC.map((t) => (
            <li key={t.id}><a href={`#${t.id}`}>{t.label}</a></li>
          ))}
        </ul>
      </nav>

      {/* 1. Giới thiệu */}
      <Section
        id="overview"
        icon={<ClipboardList size={18} />}
        title="Giới thiệu chung"
        subtitle="Module dùng để làm gì và ai nên sử dụng"
      >
        <p>
          Module được thiết kế cho Kế toán công nợ, Kế toán trưởng và Ban giám đốc để trả lời 4
          câu hỏi cốt lõi:
        </p>
        <ul className="guide-bullet-list">
          <li><strong>Ai đang nợ chúng ta bao nhiêu?</strong> — bảng chi tiết từng hợp đồng, trạng thái Đang nợ / Đã TT / Quá hạn.</li>
          <li><strong>Sức khoẻ công nợ tổng thể như thế nào?</strong> — 8 KPI vòng đời (đầu kỳ → phát sinh → đã thu/trả → cuối kỳ) và cơ cấu Top 10.</li>
          <li><strong>Khi nào đến hạn thanh toán?</strong> — lịch tháng/tuần hiển thị các khoản cần thu/trả theo ngày.</li>
          <li><strong>Đã lên kế hoạch thu/trả chưa?</strong> — tab Kế Hoạch để tạo, theo dõi và import kế hoạch công nợ.</li>
        </ul>

        <Figure
          src={`${IMG}/overview-tabs.png`}
          alt="Giao diện tổng quan module Công Nợ"
          caption="Hình 1. Giao diện Công Nợ — 4 tab ở trên cùng (Bảng, Dashboard, Lịch Công Nợ, Kế hoạch), thanh lọc và 3 thẻ KPI tóm tắt."
        />

        <div className="guide-callout guide-callout--info">
          <strong>Dữ liệu nguồn:</strong> các tab <em>Bảng</em>, <em>Dashboard</em> và{" "}
          <em>Lịch</em> đọc trực tiếp từ hệ thống kế toán (SQL Server). Tab <em>Kế Hoạch</em> lưu
          dữ liệu riêng trong hệ thống QTTC — bạn có thể tạo và sửa mà không ảnh hưởng đến kế
          toán gốc.
        </div>
      </Section>

      {/* 2. Filter */}
      <Section
        id="filter"
        icon={<Filter size={18} />}
        title="Thanh lọc dữ liệu"
        subtitle="Áp bộ lọc để thu hẹp phạm vi trước khi phân tích"
      >
        <p>
          Thanh lọc dùng chung cho tab <em>Bảng</em>, <em>Dashboard</em> và <em>Lịch Công Nợ</em>{" "}
          (ẩn ở tab <em>Kế Hoạch</em> vì tab này có filter riêng). Thay đổi bộ lọc ở bất kỳ tab
          nào sẽ giữ nguyên khi bạn chuyển sang tab khác.
        </p>

        <Figure
          src={`${IMG}/filter-bar.png`}
          alt="Thanh lọc Công Nợ"
          caption="Hình 2. Thanh lọc — từ trái sang phải: tìm kiếm, loại công nợ, trạng thái, năm, tháng, từ ngày, đến ngày."
        />

        <Step no={1} title="Lọc theo loại công nợ">
          Dropdown <em>Tất cả loại</em> để chọn:
          <ul className="guide-bullet-list">
            <li><strong>Phải thu</strong> — chỉ hiển thị công nợ khách hàng nợ doanh nghiệp.</li>
            <li><strong>Phải trả</strong> — chỉ hiển thị công nợ doanh nghiệp nợ nhà cung cấp.</li>
            <li><strong>Tất cả loại</strong> — mặc định, hiển thị cả hai.</li>
          </ul>
        </Step>

        <Step no={2} title="Lọc theo trạng thái">
          Dropdown <em>Tất cả trạng thái</em>:
          <ul className="guide-bullet-list">
            <li><strong>Đang nợ</strong> — các khoản chưa thanh toán hết (còn số dư dương).</li>
            <li><strong>Đã thanh toán</strong> — các khoản đã thanh toán toàn bộ.</li>
          </ul>
          Lưu ý: trạng thái <em>Quá hạn</em> hiển thị trực tiếp trong bảng nhưng chưa có tùy chọn
          lọc riêng — dùng kết hợp với lọc tháng để tìm các khoản đến hạn trong tháng cụ thể.
        </Step>

        <Step no={3} title="Lọc theo kỳ — năm và tháng">
          Mặc định là năm hiện tại và tháng hiện tại. Chọn tháng cụ thể để thu hẹp các khoản phát
          sinh trong tháng đó. Khi chọn khoảng ngày tùy chỉnh, dropdown Tháng tự xóa (và ngược lại).
        </Step>

        <Step no={4} title="Xóa bộ lọc">
          Nút <strong>× Xóa lọc</strong> (màu đỏ) xuất hiện khi có bộ lọc đang hoạt động. Click
          để đặt lại toàn bộ về mặc định.
        </Step>
      </Section>

      {/* 3. Tab Bảng */}
      <Section
        id="bang"
        icon={<ListChecks size={18} />}
        title="Tab Bảng"
        subtitle="Tra cứu từng khoản công nợ theo hợp đồng"
      >
        <p>
          Tab mặc định khi vào module. Hiển thị danh sách từng khoản công nợ theo bộ lọc đang áp
          dụng, có phân trang 50 dòng/trang.
        </p>

        <Step no={1} title="Đọc 3 thẻ KPI tóm tắt">
          Ngay trên bảng là 3 thẻ KPI tính trên toàn bộ bộ lọc hiện tại:
          <ul className="guide-bullet-list">
            <li><strong>Tổng phải thu</strong> — tổng dư nợ còn lại của tất cả khách hàng (xanh lá).</li>
            <li><strong>Tổng phải trả</strong> — tổng dư nợ còn lại của tất cả nhà cung cấp (đỏ).</li>
            <li><strong>Công nợ ròng</strong> — Phải thu trừ Phải trả; dương = doanh nghiệp đang được nợ nhiều hơn.</li>
          </ul>
        </Step>

        <Figure
          src={`${IMG}/bang-summary-kpi.png`}
          alt="3 thẻ KPI tóm tắt tab Bảng"
          caption="Hình 3. Ba thẻ KPI tab Bảng — Tổng phải thu, Tổng phải trả và Công nợ ròng tính theo bộ lọc hiện tại."
        />

        <Step no={2} title="Đọc các cột bảng công nợ">
          Bảng có 14 cột chính:
          <ul className="guide-bullet-list">
            <li><strong>Ngày tạo</strong> — ngày phát sinh công nợ trong kế toán.</li>
            <li><strong>Loại</strong> — badge <em className="text-green-700">Phải thu</em> (xanh) hoặc <em className="text-red-600">Phải trả</em> (đỏ).</li>
            <li><strong>Trạng thái</strong> — <em>Đang nợ</em> (vàng), <em>Đã TT</em> (xanh), <em>Quá hạn</em> (đỏ đậm).</li>
            <li><strong>Hợp đồng / Số CT</strong> — mã hợp đồng và số chứng từ kế toán.</li>
            <li><strong>Khách hàng / NCC</strong> — tên đối tác.</li>
            <li><strong>Giá trị</strong> — tổng giá trị hợp đồng/chứng từ.</li>
            <li><strong>Đã thanh toán</strong> — số tiền đã thu/trả.</li>
            <li><strong>Còn lại</strong> — số tiền chưa thu/trả (= Giá trị − Đã thanh toán).</li>
            <li><strong>Hạn thanh toán</strong> — ngày đến hạn; tô đỏ nếu đã quá hạn.</li>
          </ul>
        </Step>

        <Figure
          src={`${IMG}/bang-table.png`}
          alt="Bảng chi tiết công nợ đầy đủ"
          caption="Hình 4. Tab Bảng — 3 thẻ KPI tóm tắt phía trên và bảng chi tiết từng khoản công nợ với đầy đủ cột trạng thái, giá trị và hạn thanh toán."
        />

        <div className="guide-callout guide-callout--warning">
          <strong>Quá hạn:</strong> cột <em>Hạn thanh toán</em> hiển thị màu đỏ khi ngày đến hạn
          đã qua và khoản nợ vẫn còn số dư. Kết hợp lọc <em>Trạng thái = Đang nợ</em> và ngày đến
          hạn để nhanh chóng tổng hợp danh sách cần xử lý.
        </div>
      </Section>

      {/* 4. Dashboard */}
      <Section
        id="dashboard"
        icon={<LayoutDashboard size={18} />}
        title="Tab Dashboard"
        subtitle="Phân tích tổng quan vòng đời công nợ và cơ cấu đối tác"
      >
        <p>
          Dashboard cung cấp bức tranh toàn cảnh công nợ theo năm đang lọc. Gồm 5 khối: banner kỳ,
          8 KPI vòng đời, hero banner vị thế ròng, biểu đồ cơ cấu và bảng chi tiết theo đối tác.
        </p>

        <Figure
          src={`${IMG}/dashboard-overview.png`}
          alt="Tổng quan tab Dashboard Công Nợ"
          caption="Hình 5. Tab Dashboard — banner kỳ phân tích, 8 KPI vòng đời (2 hàng), hero banner vị thế ròng và biểu đồ cơ cấu Top 10."
        />

        <h3 className="guide-h3">4.1. 8 KPI vòng đời công nợ</h3>

        <Step no={1} title="Đọc hàng KPI Phải Thu (nền xanh dương)">
          Hàng trên theo dõi vòng đời công nợ phải thu trong năm:
          <ul className="guide-bullet-list">
            <li><strong>Đầu Kỳ · Phải Thu</strong> — dư nợ chuyển từ năm trước sang.</li>
            <li><strong>Phát Sinh · Phải Thu</strong> — hợp đồng/chứng từ mới phát sinh trong năm.</li>
            <li><strong>Đã Thu · Trong Kỳ</strong> — tổng đã thu được trong năm.</li>
            <li><strong>Cuối Kỳ · Phải Thu</strong> — dư nợ còn lại cuối năm (nền xanh đậm, = Đầu kỳ + Phát sinh − Đã thu).</li>
          </ul>
        </Step>

        <Step no={2} title="Đọc hàng KPI Phải Trả (nền cam–đỏ)">
          Hàng dưới theo dõi vòng đời công nợ phải trả theo cấu trúc tương tự:
          <ul className="guide-bullet-list">
            <li><strong>Đầu Kỳ · Phải Trả</strong> — dư nợ phải trả chuyển từ năm trước sang.</li>
            <li><strong>Phát Sinh · Phải Trả</strong> — hóa đơn/chứng từ mới phát sinh trong năm.</li>
            <li><strong>Đã Trả · Trong Kỳ</strong> — tổng đã thanh toán cho nhà cung cấp trong năm.</li>
            <li><strong>Cuối Kỳ · Phải Trả</strong> — dư nợ còn lại cuối năm (nền cam–đỏ).</li>
          </ul>
        </Step>

        <Figure
          src={`${IMG}/dashboard-kpi8.png`}
          alt="8 KPI vòng đời công nợ"
          caption="Hình 6. Hai hàng KPI vòng đời — hàng trên (Phải Thu): đầu kỳ → phát sinh → đã thu → cuối kỳ (nền xanh); hàng dưới (Phải Trả): đầu kỳ → phát sinh → đã trả → cuối kỳ (nền cam–đỏ)."
        />

        <h3 className="guide-h3">4.2. Hero banner vị thế công nợ ròng</h3>

        <Step no={1} title="Đọc hero banner">
          Dải banner tím/gradient hiển thị <strong>Công Nợ Ròng Cuối Kỳ</strong> (= Cuối kỳ Phải
          Thu − Cuối kỳ Phải Trả). Bên phải hiển thị chi tiết từng dòng: Phải thu cuối kỳ và Phải
          trả cuối kỳ.
          <ul className="guide-bullet-list">
            <li>Giá trị <strong>dương</strong> = doanh nghiệp đang được nợ nhiều hơn nợ đi (lành mạnh).</li>
            <li>Giá trị <strong>âm</strong> = doanh nghiệp đang nợ ra nhiều hơn thu vào (cần chú ý dòng tiền).</li>
          </ul>
        </Step>

        <Figure
          src={`${IMG}/dashboard-hero.png`}
          alt="Hero banner vị thế công nợ ròng"
          caption="Hình 7. Hero banner Công Nợ Ròng — hiển thị vị thế tổng (trái) và chi tiết Phải thu / Phải trả cuối kỳ (phải)."
        />

        <h3 className="guide-h3">4.3. Biểu đồ cơ cấu Top 10</h3>

        <Step no={1} title="Cơ cấu dư nợ Phải Thu Top 10">
          Biểu đồ Donut bên trái hiển thị 10 khách hàng có dư nợ cuối kỳ lớn nhất. Kích thước mỗi
          phần tỉ lệ với % dư nợ trong tổng Phải Thu. Hover để xem tên khách hàng và số tiền.
        </Step>

        <Step no={2} title="Cơ cấu dư nợ Phải Trả Top 10">
          Biểu đồ Donut bên phải hiển thị 10 nhà cung cấp có dư nợ cuối kỳ lớn nhất trong tổng
          Phải Trả.
        </Step>

        <Figure
          src={`${IMG}/dashboard-structure.png`}
          alt="Biểu đồ cơ cấu Top 10 dư nợ Phải Thu và Phải Trả"
          caption="Hình 8. Hai biểu đồ Donut cơ cấu — Phải Thu Top 10 (trái) và Phải Trả Top 10 (phải) — mỗi phần tương ứng 1 đối tác."
        />

        <h3 className="guide-h3">4.4. Bảng chi tiết theo đối tác</h3>

        <Step no={1} title="Bảng Công Nợ Phải Thu theo Khách Hàng">
          Bảng liệt kê từng khách hàng với các cột: Đầu kỳ, Phát sinh trong kỳ, Đã thu, Dư cuối
          kỳ. Cột <em>Dư cuối kỳ</em> tô nền xanh khi dương, đỏ khi âm (thanh toán thừa).
        </Step>

        <Figure
          src={`${IMG}/dashboard-by-customer.png`}
          alt="Bảng chi tiết công nợ phải thu theo khách hàng"
          caption="Hình 9. Bảng Phải Thu theo Khách Hàng — đầu kỳ, phát sinh, đã thu và dư cuối kỳ từng đối tác."
        />

        <Step no={2} title="Bảng Công Nợ Phải Trả theo Nhà Cung Cấp">
          Cấu trúc tương tự bảng Phải Thu — thay Đã thu bằng Đã trả. Dùng để đối chiếu từng nhà
          cung cấp còn bao nhiêu chưa thanh toán.
        </Step>

        <Figure
          src={`${IMG}/dashboard-by-supplier.png`}
          alt="Bảng chi tiết công nợ phải trả theo nhà cung cấp"
          caption="Hình 10. Bảng Phải Trả theo Nhà Cung Cấp — đầu kỳ, phát sinh, đã trả và dư cuối kỳ từng nhà cung cấp."
        />
      </Section>

      {/* 5. Lịch Công Nợ */}
      <Section
        id="lich"
        icon={<CalendarDays size={18} />}
        title="Tab Lịch Công Nợ"
        subtitle="Xem lịch đến hạn thu/trả theo tháng hoặc tuần"
      >
        <p>
          Tab Lịch trực quan hoá ngày đến hạn của từng khoản công nợ trên lịch — giúp chủ động
          theo dõi các ngày cần thu tiền hoặc thanh toán nhà cung cấp.
        </p>

        <h3 className="guide-h3">5.1. 4 thẻ KPI lịch tháng</h3>

        <Step no={1} title="Đọc 4 thẻ KPI Schedule">
          <ul className="guide-bullet-list">
            <li><strong>Dự kiến Thu (tháng)</strong> — tổng các khoản phải thu đến hạn trong tháng đang xem.</li>
            <li><strong>Dự kiến Chi (tháng)</strong> — tổng các khoản phải trả đến hạn trong tháng đang xem.</li>
            <li><strong>Dòng tiền thuần dự kiến</strong> — Dự kiến Thu trừ Dự kiến Chi; dương = tháng này thu nhiều hơn trả.</li>
            <li><strong>Quá hạn chưa thu / trả</strong> — số lượng khoản đã quá hạn mà chưa thanh toán (đơn vị: khoản, không phải tiền).</li>
          </ul>
        </Step>

        <Figure
          src={`${IMG}/schedule-kpi.png`}
          alt="4 thẻ KPI lịch công nợ tháng"
          caption="Hình 11. Bốn thẻ KPI tab Lịch — Dự kiến Thu, Dự kiến Chi, Dòng tiền thuần dự kiến và số khoản Quá hạn chưa xử lý."
        />

        <h3 className="guide-h3">5.2. View Tháng</h3>

        <Step no={1} title="Điều hướng tháng">
          Dùng nút <strong>‹</strong> / <strong>›</strong> để chuyển tháng trước/sau. Nút{" "}
          <strong>Hôm nay</strong> quay về tháng hiện tại. Nhãn giữa hiển thị <em>"Tháng M, YYYY"</em>.
        </Step>

        <Step no={2} title="Đọc lịch tháng">
          Mỗi ô ngày hiển thị các chip công nợ đến hạn trong ngày đó. Chip màu xanh = Phải thu,
          chip màu đỏ = Phải trả. Hover vào chip để xem tên đối tác và số tiền.
        </Step>

        <Step no={3} title="Lọc nhanh theo loại">
          Các nút <em>Tất cả</em> / <em>Phải thu</em> / <em>Phải trả</em> ở góc phải cho phép ẩn/hiện
          loại công nợ trên lịch mà không cần thay đổi bộ lọc chính.
        </Step>

        <Figure
          src={`${IMG}/schedule-month.png`}
          alt="Lịch công nợ view tháng"
          caption="Hình 12. View Tháng — lịch hiển thị chip công nợ đến hạn từng ngày, có thể lọc nhanh Tất cả / Phải thu / Phải trả ở góc phải."
        />

        <h3 className="guide-h3">5.3. View Tuần</h3>

        <Step no={1} title="Chuyển sang view Tuần">
          Click nút <strong>Tuần</strong> (segmented control góc trên trái). Lịch thu hẹp xuống 7
          ngày của tuần hiện tại. Dùng <strong>‹</strong> / <strong>›</strong> để chuyển tuần
          trước/sau.
        </Step>

        <Step no={2} title="Đọc view tuần">
          Mỗi cột là 1 ngày trong tuần (CN → T7). Chip công nợ hiển thị đầy đủ tên đối tác và số
          tiền hơn so với view tháng — phù hợp để lên kịch bản thu/trả chi tiết cho tuần tới.
        </Step>

        <Figure
          src={`${IMG}/schedule-week.png`}
          alt="Lịch công nợ view tuần"
          caption="Hình 13. View Tuần — 7 cột ngày, chip công nợ hiển thị chi tiết hơn view tháng, phù hợp lên kịch bản thu/trả trong tuần."
        />
      </Section>

      {/* 6. Kế Hoạch */}
      <Section
        id="ke-hoach"
        icon={<TrendingUp size={18} />}
        title="Tab Kế Hoạch"
        subtitle="Lập, theo dõi và import kế hoạch công nợ phải thu / phải trả"
      >
        <p>
          Tab Kế Hoạch là nơi bạn tự lập và quản lý kế hoạch thu/trả — <strong>độc lập</strong>{" "}
          với dữ liệu kế toán. Dữ liệu ở đây được lưu trong hệ thống QTTC, cho phép chỉnh sửa tự
          do mà không ảnh hưởng sổ sách.
        </p>

        <Figure
          src={`${IMG}/plan-overview.png`}
          alt="Tổng quan tab Kế Hoạch Công Nợ"
          caption="Hình 14. Tab Kế Hoạch — header với 3 nút hành động, filter bar riêng, 4 thẻ KPI và bảng kế hoạch."
        />

        <h3 className="guide-h3">6.1. Thêm kế hoạch thủ công</h3>

        <Step no={1} title="Mở form thêm mới">
          Nút <strong>+ Thêm kế hoạch</strong> (xanh, góc phải header) mở dialog nhập liệu.
        </Step>

        <Step no={2} title="Điền thông tin kế hoạch">
          Form có các trường:
          <ul className="guide-bullet-list">
            <li><strong>Loại</strong> — Phải thu hoặc Phải trả.</li>
            <li><strong>Đối tượng</strong> — tên hoặc mã đối tác (khách hàng / nhà cung cấp).</li>
            <li><strong>Hạng mục</strong> — danh mục chi phí/thu nhập.</li>
            <li><strong>Nội dung</strong> — mô tả kế hoạch.</li>
            <li><strong>Số tiền (VND)</strong> — giá trị kế hoạch.</li>
            <li><strong>Tiền tệ</strong> — VND hoặc ngoại tệ (tỷ giá quy đổi về VND).</li>
            <li><strong>Ngày phát sinh</strong> — ngày dự kiến bắt đầu.</li>
            <li><strong>Ngày đến hạn</strong> — deadline thu/trả.</li>
          </ul>
        </Step>

        <Figure
          src={`${IMG}/plan-form-dialog.png`}
          alt="Form dialog thêm/sửa kế hoạch công nợ"
          caption="Hình 15. Form dialog Thêm / Sửa kế hoạch — điền đầy đủ loại, đối tượng, số tiền và ngày đến hạn để hệ thống tự tính trạng thái."
        />

        <h3 className="guide-h3">6.2. Theo dõi qua 4 thẻ KPI</h3>

        <Step no={1} title="Đọc 4 thẻ KPI kế hoạch">
          Ngay dưới filter là 4 thẻ tóm tắt toàn bộ kế hoạch hiện có:
          <ul className="guide-bullet-list">
            <li><strong>Tổng kế hoạch thu</strong> — tổng giá trị các kế hoạch Phải thu.</li>
            <li><strong>Tổng kế hoạch trả</strong> — tổng giá trị các kế hoạch Phải trả.</li>
            <li><strong>Đã thực hiện</strong> — tổng đã thu/trả thực tế được ghi nhận.</li>
            <li><strong>Còn lại</strong> — tổng chưa thực hiện trong toàn bộ kế hoạch.</li>
          </ul>
        </Step>

        <Figure
          src={`${IMG}/plan-kpi.png`}
          alt="4 thẻ KPI tóm tắt kế hoạch công nợ"
          caption="Hình 16. Bốn thẻ KPI Kế Hoạch — tổng kế hoạch thu/trả, đã thực hiện và còn lại."
        />

        <h3 className="guide-h3">6.3. Bảng kế hoạch và trạng thái</h3>

        <Step no={1} title="Đọc bảng kế hoạch">
          Bảng gồm các cột: STT, Loại, Đối tượng, Hạng mục, Nội dung, Số tiền (VND), Tiền tệ,
          Ngày phát sinh, Ngày đến hạn, Đã thanh toán, Còn lại (VND), Trạng thái.
          <p style={{ marginTop: 8 }}>Bốn trạng thái tự động tính:</p>
          <ul className="guide-bullet-list">
            <li><strong>Chưa thanh toán</strong> (vàng) — chưa thu/trả đồng nào.</li>
            <li><strong>Thanh toán 1 phần</strong> (vàng) — đã thu/trả một phần nhưng chưa đủ.</li>
            <li><strong>Đã thanh toán</strong> (xanh) — đã thu/trả đủ 100%.</li>
            <li><strong>Quá hạn</strong> (đỏ) — quá ngày đến hạn mà chưa thanh toán đủ.</li>
          </ul>
        </Step>

        <Figure
          src={`${IMG}/plan-table.png`}
          alt="Bảng kế hoạch công nợ với trạng thái"
          caption="Hình 17. Bảng Kế Hoạch — các cột đủ đầy, cột Trạng thái tự tính từ số tiền đã thanh toán và ngày đến hạn."
        />

        <h3 className="guide-h3">6.4. Các hành động hàng loạt</h3>

        <Step no={1} title="Tạo lập lại (Duplicate)">
          Tích chọn 1 hoặc nhiều dòng → nút <strong>↻ Tạo lập lại</strong> sẽ bật sáng. Click để
          nhân bản các kế hoạch được chọn (tiện dụng cho các khoản thu/trả định kỳ mỗi tháng).
        </Step>

        <Step no={2} title="Import từ Excel">
          Nút <strong>📥 Import Excel</strong> mở dialog upload file. File cần đúng cấu trúc cột:
          plan_type, account_object_code, expense_item_code, description, amount, currency,
          issue_date, due_date. Sau khi upload, hệ thống hiển thị preview trước khi xác nhận.
        </Step>

        <Step no={3} title="Sửa và xóa từng dòng">
          Cột <em>Thao tác</em> cuối mỗi dòng có 2 nút: nút bút chì (✎) để sửa và nút thùng rác
          (🗑) để xóa. Xóa yêu cầu xác nhận và không thể hoàn tác.
        </Step>

        <div className="guide-callout guide-callout--info">
          <strong>Phân trang linh hoạt:</strong> footer bảng cho phép chọn số dòng/trang (10 / 20
          / 50 / 100). Khi có nhiều kế hoạch, tăng lên 100 dòng/trang để xem nhanh toàn bộ danh
          sách trước khi lọc.
        </div>
      </Section>

      {/* 7. FAQ */}
      <Section
        id="faq"
        icon={<ListChecks size={18} />}
        title="Câu hỏi thường gặp"
        subtitle="Những vướng mắc hay gặp khi mới sử dụng module"
      >
        <dl className="guide-faq">
          <dt>Bảng công nợ trống dù đã chọn năm và tháng?</dt>
          <dd>
            Kiểm tra kết nối datasource tại <em>Cấu Hình → Nguồn dữ liệu</em>. Nếu kết nối hoạt
            động nhưng bảng vẫn trống, rất có thể không có hợp đồng/chứng từ nào phát sinh trong
            kỳ đó — thử chọn <em>Tất cả tháng</em> để xem toàn bộ năm.
          </dd>

          <dt>Dashboard hiển thị số liệu theo năm hay theo tháng?</dt>
          <dd>
            Dashboard luôn tính theo <strong>năm</strong> đang chọn trong bộ lọc, bất kể bạn có
            chọn tháng cụ thể hay không. Banner kỳ phân tích ở đầu tab hiển thị rõ "Kỳ phân tích:
            Năm XXXX". Để xem theo tháng, dùng tab Bảng với bộ lọc tháng.
          </dd>

          <dt>Tại sao lịch tháng trống dù bảng có dữ liệu?</dt>
          <dd>
            Lịch Công Nợ hiển thị theo <strong>ngày đến hạn</strong> (<em>due_date</em>), không
            phải ngày phát sinh. Nếu hợp đồng không có ngày đến hạn hoặc ngày đến hạn nằm ở tháng
            khác với tháng đang xem, chip sẽ không xuất hiện trên lịch.
          </dd>

          <dt>Số "Quá hạn chưa thu / trả" trên lịch tính thế nào?</dt>
          <dd>
            Đếm số lượng <strong>khoản công nợ</strong> (không phải số tiền) có ngày đến hạn trước
            hôm nay và vẫn còn dư nợ dương. Đây là đơn vị đếm, không phải đồng tiền.
          </dd>

          <dt>Dữ liệu ở tab Kế Hoạch có kết nối với kế toán không?</dt>
          <dd>
            Không. Tab Kế Hoạch lưu dữ liệu hoàn toàn trong hệ thống QTTC — bạn tự nhập, sửa và
            xóa mà không ảnh hưởng đến sổ sách kế toán gốc. Đây là công cụ lập kế hoạch, không
            phải ghi nhận nghiệp vụ.
          </dd>

          <dt>Cột "Sau ĐC" trong bảng công nợ nghĩa là gì?</dt>
          <dd>
            "Sau ĐC" là giá trị <strong>sau điều chỉnh</strong> — số tiền sau khi áp dụng các bút
            toán điều chỉnh như chiết khấu, bù trừ công nợ. Hiện tại cột này hiển thị "—" nếu hệ
            thống kế toán không cung cấp giá trị điều chỉnh riêng.
          </dd>

          <dt>Có thể lọc theo đối tác cụ thể không?</dt>
          <dd>
            Dùng ô <em>Tìm kiếm</em> trong thanh lọc và gõ tên khách hàng hoặc nhà cung cấp. Kết
            quả sẽ lọc theo tên đối tác trên toàn bộ bảng.
          </dd>
        </dl>
      </Section>

      {/* 8. Glossary */}
      <Section
        id="glossary"
        icon={<BookOpen size={18} />}
        title="Bảng thuật ngữ"
        subtitle="Tra cứu nhanh các khái niệm và viết tắt trong module"
      >
        <h3 className="guide-h3">Loại công nợ</h3>
        <dl className="guide-glossary">
          <dt>Phải Thu (Receivable)</dt>
          <dd>Khoản tiền khách hàng nợ doanh nghiệp — phát sinh khi bán hàng/dịch vụ nhưng chưa thu tiền.</dd>

          <dt>Phải Trả (Payable)</dt>
          <dd>Khoản tiền doanh nghiệp nợ nhà cung cấp — phát sinh khi mua hàng/dịch vụ nhưng chưa trả tiền.</dd>

          <dt>Công Nợ Ròng (Net Debt Position)</dt>
          <dd>Phải Thu Cuối Kỳ trừ Phải Trả Cuối Kỳ. Dương = được nợ nhiều hơn nợ đi (vị thế tốt); Âm = nợ đi nhiều hơn được nợ.</dd>
        </dl>

        <h3 className="guide-h3">Trạng thái công nợ</h3>
        <dl className="guide-glossary">
          <dt>Đang nợ (Outstanding)</dt>
          <dd>Khoản còn dư nợ dương, chưa thanh toán hết, chưa quá hạn.</dd>

          <dt>Đã TT / Đã thanh toán (Paid)</dt>
          <dd>Khoản đã thu/trả đủ 100%, số dư còn lại = 0.</dd>

          <dt>Quá hạn (Overdue)</dt>
          <dd>Khoản còn dư nợ dương và ngày đến hạn (due_date) đã qua ngày hôm nay.</dd>
        </dl>

        <h3 className="guide-h3">Vòng đời công nợ (KPI Dashboard)</h3>
        <dl className="guide-glossary">
          <dt>Đầu Kỳ (Opening Balance)</dt>
          <dd>Dư nợ chuyển từ năm trước sang năm đang xem — bằng Cuối kỳ của năm trước.</dd>

          <dt>Phát Sinh (Incurred)</dt>
          <dd>Tổng giá trị hợp đồng/chứng từ công nợ mới phát sinh trong năm.</dd>

          <dt>Đã Thu / Đã Trả (Collected / Paid)</dt>
          <dd>Tổng tiền thực sự đã nhận vào hoặc đã thanh toán ra trong năm.</dd>

          <dt>Cuối Kỳ (Closing Balance)</dt>
          <dd>Dư nợ còn lại cuối năm = Đầu kỳ + Phát sinh − Đã thu (hoặc − Đã trả). Đây là con số thực sự còn đang "treo".</dd>
        </dl>

        <h3 className="guide-h3">Kế hoạch công nợ</h3>
        <dl className="guide-glossary">
          <dt>Trạng thái kế hoạch</dt>
          <dd>Tự động tính từ số đã thanh toán và ngày đến hạn: <em>Chưa TT</em> (0%), <em>TT 1 phần</em> (1–99%), <em>Đã TT</em> (100%), <em>Quá hạn</em> (quá ngày và &lt; 100%).</dd>

          <dt>Tạo lập lại (Duplicate)</dt>
          <dd>Nhân bản kế hoạch được chọn thành bản sao mới. Hữu ích cho các khoản công nợ định kỳ (tiền thuê, lương, hóa đơn hàng tháng).</dd>

          <dt>Ngày phát sinh (Issue Date)</dt>
          <dd>Ngày dự kiến khoản công nợ bắt đầu hiệu lực hoặc bắt đầu tính.</dd>

          <dt>Ngày đến hạn (Due Date)</dt>
          <dd>Deadline thanh toán. Hệ thống tự chuyển trạng thái sang <em>Quá hạn</em> khi qua ngày này mà chưa thanh toán đủ.</dd>
        </dl>

        <h3 className="guide-h3">Lịch Công Nợ</h3>
        <dl className="guide-glossary">
          <dt>Chip công nợ</dt>
          <dd>Ô nhỏ hiển thị trên lịch tại ngày đến hạn của khoản công nợ. Xanh = Phải thu, Đỏ = Phải trả.</dd>

          <dt>Dự kiến Thu / Chi (tháng)</dt>
          <dd>Tổng các khoản Phải thu / Phải trả có ngày đến hạn nằm trong tháng đang xem trên lịch.</dd>

          <dt>Dòng tiền thuần dự kiến</dt>
          <dd>Dự kiến Thu trừ Dự kiến Chi trong tháng đang xem — dự báo tác động lên dòng tiền của tháng đó.</dd>
        </dl>

        <h3 className="guide-h3">Cột bảng Công Nợ</h3>
        <dl className="guide-glossary">
          <dt>Số CT (Số Chứng Từ)</dt>
          <dd>Mã số chứng từ kế toán liên kết với khoản công nợ — dùng để tra cứu trong phần mềm kế toán gốc.</dd>

          <dt>Sau ĐC (Sau Điều Chỉnh)</dt>
          <dd>Giá trị sau khi áp các bút toán điều chỉnh (chiết khấu, bù trừ công nợ). Hiển thị "—" nếu không có điều chỉnh.</dd>

          <dt>Còn lại</dt>
          <dd>Giá trị (hoặc Sau ĐC) trừ Đã thanh toán — số tiền thực tế chưa thu/trả.</dd>
        </dl>
      </Section>

      <footer className="guide-article-footer">
        Cập nhật cuối: 2026-05-30 · Phiên bản module Công Nợ: 1.0
      </footer>
    </article>
  );
}
