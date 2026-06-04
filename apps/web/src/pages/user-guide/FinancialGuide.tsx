import {
  BarChart2,
  BookOpen,
  Calculator,
  LayoutDashboard,
  LineChart,
  PlusCircle,
  Scale,
  Settings,
  SlidersHorizontal,
} from "lucide-react";

const IMG = "/guides/financial";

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
  { id: "overview", label: "1. Giới thiệu chung" },
  { id: "access", label: "2. Điều kiện sử dụng" },
  { id: "pl-forecast", label: "3. Tab Dự báo P&L" },
  { id: "row-setup", label: "4. Thiết lập dòng" },
  { id: "account-config", label: "5. Cấu hình chỉ tiêu theo tài khoản" },
  { id: "dashboard", label: "6. Dashboard P&L" },
  { id: "breakeven", label: "7. Điểm Hòa Vốn" },
  { id: "faq", label: "8. Câu hỏi thường gặp" },
  { id: "glossary", label: "9. Bảng thuật ngữ" },
];

export function FinancialGuide() {
  return (
    <article className="guide-article">
      <header className="guide-article-header">
        <div className="guide-article-eyebrow">HƯỚNG DẪN SỬ DỤNG</div>
        <h1 className="guide-article-title">Phân Tích Tài Chính</h1>
        <p className="guide-article-lead">
          Hướng dẫn lập kế hoạch P&amp;L, so sánh kế hoạch với thực tế và đọc báo cáo điểm hòa vốn.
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

      <Section
        id="overview"
        icon={<LineChart size={18} />}
        title="Giới thiệu chung"
        subtitle="Module Phân Tích Tài Chính — lập kế hoạch P&L và theo dõi hiệu quả kinh doanh"
      >
        <p>
          Module <strong>Phân Tích Tài Chính</strong> giúp bạn quản lý kế hoạch lãi lỗ theo tháng
          và theo dõi mức độ thực hiện từ dữ liệu kế toán thực tế. Phiên bản giao diện hiện tại gồm
          ba tab:
        </p>
        <ul className="guide-bullet-list">
          <li>
            <strong>Dự báo P&amp;L</strong> — bảng kế hoạch 12 tháng với cột KH, TT, CL và % cho
            từng chỉ tiêu.
          </li>
          <li>
            <strong>Dashboard P&amp;L</strong> — tổng hợp Tổng Thu, Tổng Chi, Lợi nhuận thuần,
            biểu đồ theo tháng và bảng nguồn thu/chi.
          </li>
          <li>
            <strong>Điểm Hòa Vốn</strong> — tính BEP, MOS, tỷ lệ biến phí và độ nhạy theo định phí.
          </li>
        </ul>
        <Figure
          src={`${IMG}/pl-forecast-overview.png`}
          alt="Tổng quan tab Dự báo P&L"
          caption="Hình 1 — Module Phân Tích Tài Chính với tab Dự báo P&L và bảng kế hoạch 12 tháng"
        />
      </Section>

      <Section
        id="access"
        icon={<Settings size={18} />}
        title="Điều kiện sử dụng"
        subtitle="Quyền truy cập, tenant và nguồn dữ liệu"
      >
        <p>Trước khi sử dụng module, cần kiểm tra ba điều kiện:</p>
        <Step no={1} title="Chọn đúng tenant">
          <p>
            Với tài khoản quản trị hệ thống, chọn tenant trong sidebar trước khi vào
            <strong> Phân tích tài chính</strong>. Dữ liệu kế hoạch và số thực tế luôn được giới hạn
            theo tenant đang chọn.
          </p>
        </Step>
        <Step no={2} title="Có quyền xem hoặc chỉnh sửa">
          <p>
            Người dùng cần quyền <strong>financial_analysis.view</strong> để xem module. Các thao tác
            nhập kế hoạch, lưu kế hoạch hoặc xóa kế hoạch cần quyền
            <strong> financial_analysis.edit</strong>.
          </p>
        </Step>
        <Step no={3} title="Hiểu nguồn dữ liệu KH và TT">
          <p>
            <strong>KH</strong> là kế hoạch lưu trong PostgreSQL của hệ thống SaaS.
            <strong> TT</strong> là số thực tế lấy từ dữ liệu kế toán SQL Server của tenant theo
            cấu hình tài khoản. Module chỉ đọc dữ liệu kế toán, không ghi ngược vào SQL Server.
          </p>
        </Step>
      </Section>

      <Section
        id="pl-forecast"
        icon={<Calculator size={18} />}
        title="Tab Dự báo P&L"
        subtitle="Nhập kế hoạch doanh thu, chi phí và lợi nhuận theo 12 tháng"
      >
        <p>
          Tab <strong>Dự báo P&amp;L</strong> là nơi lập kế hoạch tài chính năm. Mỗi tháng có bốn
          cột con:
        </p>
        <ul className="guide-bullet-list">
          <li>
            <strong>KH</strong> — số kế hoạch do người dùng nhập hoặc công thức tính ra.
          </li>
          <li>
            <strong>TT</strong> — số thực tế lấy từ dữ liệu kế toán theo cấu hình dòng.
          </li>
          <li>
            <strong>CL</strong> — chênh lệch giữa thực tế và kế hoạch.
          </li>
          <li>
            <strong>%</strong> — tỷ lệ chênh lệch hoặc mức độ thực hiện so với kế hoạch.
          </li>
        </ul>

        <h3 className="guide-h3">Các thao tác chính</h3>
        <Step no={1} title="Chọn năm kế hoạch">
          <p>
            Dùng dropdown <strong>Năm</strong> ở góc phải để chọn năm cần lập hoặc xem kế hoạch.
            Nếu năm chưa có dữ liệu, bảng sẽ trống và có thể bắt đầu bằng nút
            <strong> + Thêm hàng</strong>.
          </p>
        </Step>
        <Step no={2} title="Nhập thuế TNDN">
          <p>
            Ô <strong>Thuế TNDN</strong> nằm trên thanh công cụ của tab Dự báo P&amp;L. Tỷ lệ này
            được lưu cùng kế hoạch năm và dùng cho các dòng lợi nhuận/công thức nếu bảng được cấu
            hình theo mô hình P&amp;L đầy đủ.
          </p>
        </Step>
        <Step no={3} title="Chỉnh số kế hoạch">
          <p>
            Bấm vào ô <strong>KH</strong> của dòng dữ liệu và tháng cần chỉnh, nhập số tiền, sau đó
            Enter hoặc rời khỏi ô để áp dụng. Các cột <strong>TT</strong>, <strong>CL</strong> và
            <strong> %</strong> là cột tính toán/đọc dữ liệu, không nhập thủ công.
          </p>
        </Step>
        <Step no={4} title="Lưu kế hoạch">
          <p>
            Sau khi chỉnh sửa, bấm <strong>Lưu</strong>. Nút chỉ có ý nghĩa với dữ liệu kế hoạch
            trong hệ thống SaaS; dữ liệu thực tế trên SQL Server không bị thay đổi.
          </p>
        </Step>
        <div className="guide-callout guide-callout--warning">
          <strong>Quan trọng:</strong> <strong>Xóa kế hoạch</strong> xóa toàn bộ kế hoạch của năm
          đang chọn trong module Phân Tích Tài Chính. Hệ thống sẽ hỏi xác nhận trước khi xóa.
        </div>
      </Section>

      <Section
        id="row-setup"
        icon={<PlusCircle size={18} />}
        title="Thiết lập dòng"
        subtitle="Thêm dòng, phân loại Thu/Chi và cấu hình nguồn số thực tế"
      >
        <p>
          Bảng P&amp;L được xây từ nhiều dòng. Mỗi dòng có thể là tiêu đề nhóm, chỉ tiêu lấy từ tài
          khoản kế toán, hoặc dòng công thức.
        </p>
        <Figure
          src={`${IMG}/pl-add-menu.png`}
          alt="Menu thêm hàng trong Dự báo P&L"
          caption="Hình 2 — Menu + Thêm hàng với ba loại: Tiêu đề nhóm, Chỉ tiêu theo tài khoản và Công thức"
        />

        <Step no={1} title="Thêm tiêu đề nhóm">
          <p>
            Chọn <strong>Tiêu đề nhóm</strong> để tạo các khối như DOANH THU, GIÁ VỐN, CHI PHÍ
            HOẠT ĐỘNG hoặc LỢI NHUẬN. Dòng tiêu đề giúp bảng dễ đọc và có thể kéo thả để sắp xếp.
          </p>
        </Step>
        <Step no={2} title="Thêm chỉ tiêu theo tài khoản">
          <p>
            Chọn <strong>Chỉ tiêu (theo TK)</strong> để tạo dòng lấy số thực tế từ SQL Server.
            Dùng nút bánh răng trên dòng để cấu hình tài khoản, chiều Nợ/Có/Net, mã khoản mục chi
            phí và loại chi phí. Chi tiết cách chọn chiều và dấu xem mục{" "}
            <a href="#account-config">5. Cấu hình chỉ tiêu theo tài khoản</a>.
          </p>
        </Step>
        <Step no={3} title="Đánh dấu Thu hoặc Chi">
          <p>
            Với dòng dữ liệu hoặc công thức, dùng nút <strong>Thu</strong> hoặc <strong>Chi</strong>
            trên dòng để dashboard biết dòng đó thuộc nguồn thu hay nguồn chi. Nếu không đánh dấu,
            dòng có thể không xuất hiện trong Dashboard P&amp;L.
          </p>
        </Step>
        <Step no={4} title="Thêm dòng công thức">
          <p>
            Chọn <strong>Công thức (+-×÷)</strong> cho các chỉ tiêu tự tính như Gross Profit,
            EBITDA hoặc Net Profit. Dòng công thức lấy dữ liệu từ các dòng khác trong bảng và
            không cần ánh xạ tài khoản trực tiếp.
          </p>
        </Step>
        <div className="guide-callout guide-callout--info">
          <strong>Mẹo:</strong> Để báo cáo điểm hòa vốn chính xác, các dòng chi phí cần được phân
          loại loại chi phí trong cấu hình dòng: <strong>fixed</strong> cho định phí và
          <strong> variable</strong> cho biến phí.
        </div>
      </Section>

      <Section
        id="account-config"
        icon={<SlidersHorizontal size={18} />}
        title="Cấu hình chỉ tiêu theo tài khoản"
        subtitle="Chọn tài khoản, chiều phát sinh, dấu cộng/trừ và bộ lọc để lấy đúng số thực tế"
      >
        <p>
          Với dòng <strong>Chỉ tiêu (theo TK)</strong>, bấm nút bánh răng để mở panel{" "}
          <strong>Cấu hình hàng</strong>. Đây là nơi quyết định cột <strong>TT</strong> lấy số nào
          từ sổ cái kế toán. Cấu hình sai chiều hoặc sai dấu là nguyên nhân phổ biến nhất khiến số
          thực tế bị âm, bị thiếu hoặc lớn bất thường.
        </p>
        <Figure
          src={`${IMG}/pl-row-config.png`}
          alt="Panel Cấu hình hàng với tài khoản, chiều phát sinh và dấu"
          caption="Hình 3 — Panel Cấu hình hàng: gắn tài khoản, chọn chiều (Phát sinh Có / Nợ / Thuần), dấu Cộng/Trừ, + Con và lọc KMCP"
        />

        <h3 className="guide-h3">Các trường trong panel</h3>
        <ul className="guide-bullet-list">
          <li>
            <strong>Tên chỉ tiêu</strong> — nhãn hiển thị của dòng trên bảng P&amp;L.
          </li>
          <li>
            <strong>Định dạng hàng</strong> — in đậm, cỡ chữ, căn lề và màu nền để bảng dễ đọc.
          </li>
          <li>
            <strong>Loại chi phí (Điểm hòa vốn)</strong> — chọn <strong>Chi phí cố định</strong>{" "}
            hoặc <strong>Chi phí biến đổi</strong> để báo cáo Điểm Hòa Vốn tính đúng. Dòng doanh thu
            để <em>Không phân loại</em>.
          </li>
          <li>
            <strong>Tài khoản kế toán</strong> — gõ mã TK (vd: 511) hoặc tên để tìm rồi bấm{" "}
            <strong>+ Thêm</strong>. Một dòng có thể gắn nhiều tài khoản; hệ thống sẽ cộng dồn theo
            chiều và dấu của từng tài khoản.
          </li>
        </ul>

        <h3 className="guide-h3">Chiều lấy số (Phát sinh Có / Nợ / Thuần)</h3>
        <p>
          Mỗi tài khoản gắn vào dòng có một ô chọn chiều. Hệ thống cộng số phát sinh trong kỳ của
          tài khoản đó rồi lấy theo chiều đã chọn:
        </p>
        <dl className="guide-glossary">
          <dt>Phát sinh Có</dt>
          <dd>
            Tổng số phát sinh bên Có trong kỳ. Dùng cho <strong>tài khoản doanh thu</strong> (511,
            711…) vì doanh thu tăng được ghi bên Có.
          </dd>
          <dt>Phát sinh Nợ</dt>
          <dd>
            Tổng số phát sinh bên Nợ trong kỳ. Dùng cho <strong>tài khoản chi phí</strong> (632,
            641, 642, 635, 811…) và cho các <strong>khoản giảm trừ doanh thu</strong> (chiết khấu,
            hàng trả lại, refund — thường ghi Nợ tài khoản doanh thu).
          </dd>
          <dt>Thuần (Nợ−Có)</dt>
          <dd>
            Bằng Phát sinh Nợ trừ Phát sinh Có. Chỉ dùng cho tài khoản lưỡng tính hoặc công nợ khi
            cần số phát sinh ròng. <strong>Không dùng cho tài khoản doanh thu/chi phí</strong> (xem
            cảnh báo bên dưới).
          </dd>
        </dl>

        <h3 className="guide-h3">Dấu Cộng (+) / Trừ (−)</h3>
        <p>
          Ô dấu nhân kết quả của tài khoản với +1 hoặc −1 trước khi cộng vào dòng. Nguyên tắc đơn
          giản: <strong>để mỗi dòng là một số dương</strong> thể hiện đúng độ lớn của chỉ tiêu, rồi
          để <strong>dòng công thức</strong> (DT thuần, Lợi nhuận…) thực hiện việc cộng/trừ. Ví dụ
          công thức <code>{"{Doanh thu} − {Chiết khấu} − {REFUND}"}</code> đã trừ sẵn, nên các dòng
          Chiết khấu và REFUND chỉ cần để dấu <strong>Cộng (+)</strong> với chiều phù hợp, không để
          dấu trừ.
        </p>

        <h3 className="guide-h3">Cộng cả tài khoản con (+ Con)</h3>
        <p>
          Bật nút <strong>+ Con</strong> để gộp tất cả tài khoản con (khớp theo tiền tố mã, ví dụ
          642 sẽ gồm 6421, 6422…). Rất cần khi tài khoản tổng <strong>không phát sinh trực tiếp</strong>{" "}
          mà chỉ có ở các tài khoản cấp dưới. Khi tắt, hệ thống chỉ lấy đúng mã tài khoản đã nhập.
        </p>

        <h3 className="guide-h3">Lọc theo Khoản mục chi phí (KMCP)</h3>
        <p>
          Với các tài khoản chi phí dùng chung (như 642), chọn một <strong>KMCP</strong> để chỉ lấy
          phần phát sinh thuộc khoản mục đó. Nhờ vậy nhiều dòng chỉ tiêu có thể cùng dùng một tài
          khoản nhưng tách theo từng khoản mục (vd: "Thưởng doanh số", "Phí PP"). Để{" "}
          <em>Không lọc KMCP</em> nếu muốn lấy toàn bộ tài khoản.
        </p>

        <h3 className="guide-h3">Bảng tra cứu nhanh theo loại tài khoản</h3>
        <dl className="guide-glossary">
          <dt>Doanh thu (511, 711…)</dt>
          <dd>Chiều <strong>Phát sinh Có</strong>, dấu <strong>Cộng (+)</strong>.</dd>
          <dt>Giảm trừ doanh thu — chiết khấu, hàng trả lại, refund</dt>
          <dd>
            Chiều <strong>Phát sinh Nợ</strong>, dấu <strong>Cộng (+)</strong>; để dòng công thức
            DT thuần trừ đi.
          </dd>
          <dt>Giá vốn & chi phí (632, 641, 642, 635, 811…)</dt>
          <dd>
            Chiều <strong>Phát sinh Nợ</strong>, dấu <strong>Cộng (+)</strong>; bật{" "}
            <strong>+ Con</strong> nếu dùng tài khoản tổng, lọc <strong>KMCP</strong> nếu cần tách.
          </dd>
        </dl>

        <div className="guide-callout guide-callout--warning">
          <strong>Tránh chọn "Thuần (Nợ−Có)" cho tài khoản doanh thu/chi phí.</strong> Cuối kỳ các
          tài khoản này được kết chuyển sang 911, nên Phát sinh Nợ và Phát sinh Có đều rất lớn. Lấy
          hiệu Nợ−Có sẽ gồm cả bút toán kết chuyển và cho ra số âm/sai. Hãy chọn đúng{" "}
          <strong>chiều phát sinh thực</strong> của nghiệp vụ: doanh thu → Có, chi phí và giảm trừ →
          Nợ.
        </div>

        <div className="guide-callout guide-callout--info">
          <strong>Mẹo kiểm tra:</strong> nếu cột TT của một dòng bị âm hoặc lớn bất thường, hãy mở
          cấu hình và soát lại chiều/dấu trước tiên — đa số sai lệch đến từ việc chọn nhầm Có/Nợ
          hoặc dùng "Thuần".
        </div>
      </Section>

      <Section
        id="dashboard"
        icon={<LayoutDashboard size={18} />}
        title="Dashboard P&L"
        subtitle="Đọc nhanh hiệu quả kế hoạch qua KPI, biểu đồ và bảng nguồn thu/chi"
      >
        <p>
          Tab <strong>Dashboard P&amp;L</strong> tổng hợp dữ liệu từ tab Dự báo P&amp;L. Dashboard
          chỉ hiển thị đầy đủ khi các dòng đã được đánh dấu <strong>Thu</strong> hoặc
          <strong> Chi</strong>.
        </p>
        <Figure
          src={`${IMG}/pl-dashboard-overview.png`}
          alt="Dashboard P&L với KPI, biểu đồ và bảng nguồn thu chi"
          caption="Hình 4 — Dashboard P&L: KPI Tổng Thu, Tổng Chi, Lợi nhuận thuần, biểu đồ và bảng chi tiết"
        />

        <h3 className="guide-h3">Ba KPI đầu trang</h3>
        <ul className="guide-bullet-list">
          <li>
            <strong>Tổng Thu</strong> — tổng kế hoạch và thực tế của các dòng được đánh dấu Thu.
          </li>
          <li>
            <strong>Tổng Chi</strong> — tổng kế hoạch và thực tế của các dòng được đánh dấu Chi.
          </li>
          <li>
            <strong>Lợi nhuận thuần</strong> — chênh lệch giữa Tổng Thu và Tổng Chi.
          </li>
        </ul>

        <h3 className="guide-h3">Biểu đồ và bảng</h3>
        <ul className="guide-bullet-list">
          <li>
            <strong>Thu – Chi – Lợi nhuận theo tháng</strong> so sánh KH và TT theo từng tháng.
          </li>
          <li>
            <strong>% Đạt kế hoạch — Nguồn Thu</strong> cho biết từng dòng thu đạt bao nhiêu phần
            trăm kế hoạch năm.
          </li>
          <li>
            <strong>% Thực hiện kế hoạch — Nguồn Chi</strong> giúp phát hiện dòng chi vượt ngân
            sách.
          </li>
          <li>
            <strong>Bảng Nguồn Thu / Nguồn Chi</strong> liệt kê KH năm, TT năm và % đạt theo từng
            dòng.
          </li>
        </ul>
      </Section>

      <Section
        id="breakeven"
        icon={<Scale size={18} />}
        title="Điểm Hòa Vốn"
        subtitle="Theo dõi BEP, biên an toàn, cơ cấu định phí/biến phí và độ nhạy"
      >
        <p>
          Tab <strong>Điểm Hòa Vốn</strong> dùng kế hoạch P&amp;L để ước tính doanh thu cần đạt để
          bù đắp chi phí. Công thức cốt lõi là:
        </p>
        <div className="guide-callout guide-callout--info">
          <strong>BEP = Chi phí cố định / (1 − Tỷ lệ biến phí)</strong>
        </div>
        <Figure
          src={`${IMG}/breakeven-overview.png`}
          alt="Báo cáo Điểm Hòa Vốn"
          caption="Hình 5 — Điểm Hòa Vốn: trạng thái, BEP, MOS, VC Ratio, cơ cấu chi phí và độ nhạy FC"
        />

        <h3 className="guide-h3">Cách đọc báo cáo</h3>
        <ul className="guide-bullet-list">
          <li>
            <strong>Banner trạng thái</strong> cho biết doanh thu thực tế YTD đã vượt mốc hòa vốn
            hay chưa.
          </li>
          <li>
            <strong>Điểm hòa vốn (BEP)</strong> là doanh thu tối thiểu cần đạt để không lỗ theo cấu
            trúc chi phí hiện tại.
          </li>
          <li>
            <strong>Biên độ an toàn (MOS)</strong> đo khoảng cách giữa doanh thu thực tế và BEP.
            MOS càng cao thì vùng an toàn càng lớn.
          </li>
          <li>
            <strong>Tỷ lệ biến phí (VC Ratio)</strong> cho biết biến phí chiếm bao nhiêu phần trăm
            doanh thu kế hoạch.
          </li>
          <li>
            <strong>Phân tích độ nhạy FC</strong> cho thấy BEP thay đổi thế nào khi định phí tăng
            hoặc giảm từ -30% đến +30%.
          </li>
        </ul>

        <div className="guide-callout guide-callout--warning">
          <strong>Nếu tab báo thiếu dữ liệu:</strong> quay lại Dự báo P&amp;L, đánh dấu dòng doanh
          thu là <strong>Thu</strong>, đánh dấu các dòng chi phí là <strong>Chi</strong>, rồi cấu
          hình loại chi phí fixed/variable bằng nút bánh răng.
        </div>
      </Section>

      <Section
        id="faq"
        icon={<BarChart2 size={18} />}
        title="Câu hỏi thường gặp"
        subtitle="Các lỗi cấu hình và tình huống người dùng hay gặp"
      >
        <dl className="guide-faq">
          <dt>Vì sao Dashboard P&L báo chưa có dữ liệu?</dt>
          <dd>
            Dashboard chỉ tổng hợp các dòng đã được đánh dấu <strong>Thu</strong> hoặc
            <strong> Chi</strong>. Vào tab Dự báo P&amp;L, bật đúng nút Thu/Chi trên các dòng cần
            phân tích rồi bấm <strong>Lưu</strong>.
          </dd>

          <dt>Vì sao cột TT bằng 0 dù có kế hoạch?</dt>
          <dd>
            Cột TT không lấy từ ô kế hoạch. Nó phụ thuộc vào cấu hình tài khoản kế toán và dữ liệu
            thực tế trong SQL Server của tenant. Kiểm tra lại ánh xạ tài khoản ở nút bánh răng của
            từng dòng.
          </dd>

          <dt>Nên chọn Phát sinh Có, Phát sinh Nợ hay Thuần (Nợ−Có)?</dt>
          <dd>
            Theo bản chất tài khoản: doanh thu (511, 711…) chọn <strong>Phát sinh Có</strong>; chi
            phí và các khoản giảm trừ doanh thu (632, 641, 642, chiết khấu, refund…) chọn{" "}
            <strong>Phát sinh Nợ</strong>; đều để dấu <strong>Cộng (+)</strong>. Tránh dùng{" "}
            <strong>Thuần (Nợ−Có)</strong> cho tài khoản doanh thu/chi phí vì sẽ gộp cả bút toán kết
            chuyển cuối kỳ. Xem chi tiết tại mục{" "}
            <a href="#account-config">5. Cấu hình chỉ tiêu theo tài khoản</a>.
          </dd>

          <dt>Lưu kế hoạch có ghi vào dữ liệu kế toán không?</dt>
          <dd>
            Không. Kế hoạch P&amp;L được lưu trong PostgreSQL của hệ thống SaaS. Dữ liệu kế toán
            SQL Server của khách hàng chỉ được đọc để tính cột TT.
          </dd>

          <dt>Khi nào dùng dòng công thức?</dt>
          <dd>
            Dùng cho chỉ tiêu tính từ dòng khác như lợi nhuận gộp, EBITDA, lợi nhuận sau thuế hoặc
            một subtotal đặc thù. Nếu cần lấy số thực tế từ tài khoản kế toán, dùng dòng
            <strong> Chỉ tiêu (theo TK)</strong>.
          </dd>

          <dt>Tại sao Điểm Hòa Vốn không tính được?</dt>
          <dd>
            Báo cáo cần ít nhất một dòng doanh thu và các dòng chi phí có loại fixed/variable.
            Nếu thiếu doanh thu hoặc thiếu phân loại chi phí, BEP sẽ không đủ đầu vào để tính đúng.
          </dd>
        </dl>
      </Section>

      <Section
        id="glossary"
        icon={<BookOpen size={18} />}
        title="Bảng thuật ngữ"
        subtitle="Giải thích các ký hiệu và thuật ngữ tài chính trong module"
      >
        <dl className="guide-glossary">
          <dt>P&amp;L</dt>
          <dd>Profit and Loss — báo cáo lãi lỗ, gồm doanh thu, chi phí và lợi nhuận.</dd>

          <dt>KH</dt>
          <dd>Kế hoạch. Đây là số người dùng nhập hoặc công thức trong bảng kế hoạch tính ra.</dd>

          <dt>TT</dt>
          <dd>Thực tế. Đây là số đọc từ dữ liệu kế toán SQL Server theo cấu hình từng dòng.</dd>

          <dt>CL</dt>
          <dd>Chênh lệch giữa thực tế và kế hoạch.</dd>

          <dt>Thu / Chi</dt>
          <dd>Phân loại dòng dùng cho Dashboard P&amp;L để gom vào Tổng Thu hoặc Tổng Chi.</dd>

          <dt>Fixed cost / Định phí</dt>
          <dd>Chi phí cố định, không thay đổi trực tiếp theo doanh thu trong mô hình hòa vốn.</dd>

          <dt>Variable cost / Biến phí</dt>
          <dd>Chi phí biến đổi, tăng giảm theo doanh thu hoặc sản lượng.</dd>

          <dt>BEP</dt>
          <dd>Break-even point — doanh thu hòa vốn.</dd>

          <dt>MOS</dt>
          <dd>Margin of Safety — biên độ an toàn giữa doanh thu thực tế và điểm hòa vốn.</dd>

          <dt>VC Ratio</dt>
          <dd>Tỷ lệ biến phí trên doanh thu, dùng để tính điểm hòa vốn.</dd>
        </dl>
      </Section>
    </article>
  );
}
