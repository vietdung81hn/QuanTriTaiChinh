import {
  BarChart2,
  BookOpen,
  Calculator,
  Filter,
  LayoutDashboard,
  ListOrdered,
  Sigma,
  Table2,
  TrendingUp,
} from "lucide-react";

const IMG = "/guides/forecast";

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
  { id: "overview",     label: "1. Giới thiệu chung" },
  { id: "filter",       label: "2. Thanh lọc & bộ lọc" },
  { id: "plan-tab",     label: "3. Tab Kế Hoạch" },
  { id: "data-rows",    label: "4. Dòng dữ liệu" },
  { id: "sum-rows",     label: "5. Dòng tổng (SUM)" },
  { id: "formula-rows", label: "6. Dòng công thức" },
  { id: "dashboard",    label: "7. Tab Theo Dõi Thực Hiện" },
  { id: "faq",          label: "8. Câu hỏi thường gặp" },
  { id: "glossary",     label: "9. Bảng thuật ngữ" },
];

export function ForecastGuide() {
  return (
    <article className="guide-article">
      <nav className="guide-toc">
        <div className="guide-toc-title">Nội dung</div>
        <ol className="guide-toc-list">
          {TOC.map((t) => (
            <li key={t.id}>
              <a href={`#${t.id}`}>{t.label}</a>
            </li>
          ))}
        </ol>
      </nav>

      {/* ── 1. Overview ── */}
      <Section
        id="overview"
        icon={<TrendingUp size={18} />}
        title="Giới thiệu chung"
        subtitle="Module Dự Báo Dòng Tiền — lập kế hoạch và theo dõi thực hiện dòng tiền theo tháng"
      >
        <p>
          Module <strong>Dự Báo Dòng Tiền</strong> cho phép bạn lập kế hoạch thu chi theo từng tháng
          và so sánh với số liệu thực tế phát sinh. Module gồm hai tab chính:
        </p>
        <ul className="guide-bullet-list">
          <li>
            <strong>Kế Hoạch</strong> — bảng nhập liệu dự báo theo tháng, hỗ trợ dòng dữ liệu,
            dòng tổng (SUM) và dòng công thức tùy chỉnh.
          </li>
          <li>
            <strong>Theo Dõi Thực Hiện</strong> — dashboard so sánh kế hoạch với thực tế qua KPI
            cards, biểu đồ theo tháng, tỷ trọng danh mục và tỷ lệ hoàn thành.
          </li>
        </ul>
        <Figure
          src={`${IMG}/plan-header.png`}
          alt="Tab Kế Hoạch và Theo Dõi Thực Hiện"
          caption="Hình 1 — Hai tab chính của module: Kế Hoạch và Theo Dõi Thực Hiện"
        />
        <div className="guide-callout guide-callout--info">
          <strong>Lưu ý:</strong> Số liệu thực tế (cột TT) được hệ thống tự động lấy từ dữ liệu
          giao dịch kế toán — bạn không cần nhập thủ công.
        </div>
      </Section>

      {/* ── 2. Filter ── */}
      <Section
        id="filter"
        icon={<Filter size={18} />}
        title="Thanh lọc & bộ lọc"
        subtitle="Chọn khoảng thời gian cho từng tab"
      >
        <p>Mỗi tab có bộ lọc thời gian riêng phù hợp với mục đích sử dụng:</p>

        <Step no={1} title="Bộ lọc tab Kế Hoạch — Từ / Đến">
          <p>
            Chọn tháng và năm bắt đầu (<strong>Từ:</strong>) và kết thúc (<strong>Đến:</strong>).
            Bảng kế hoạch hiển thị các cột tương ứng với từng tháng trong khoảng đó.
          </p>
          <ul className="guide-bullet-list">
            <li>Phạm vi tối đa khuyến nghị: 12 tháng (1 năm) để bảng không bị quá rộng.</li>
            <li>Thay đổi khoảng thời gian sẽ tải lại dữ liệu kế hoạch đã lưu tương ứng.</li>
          </ul>
        </Step>

        <Step no={2} title="Bộ lọc tab Theo Dõi Thực Hiện — Năm / Lũy kế đến">
          <p>
            Chọn <strong>Năm</strong> cần xem và tùy chọn <strong>Lũy kế đến</strong> tháng cụ thể
            (hoặc "Tất cả các tháng" để xem cả năm).
          </p>
          <ul className="guide-bullet-list">
            <li>
              KPI cards hiển thị tổng lũy kế từ đầu năm đến tháng được chọn.
            </li>
            <li>
              Biểu đồ 12 tháng luôn hiển thị toàn bộ năm bất kể tháng lũy kế.
            </li>
          </ul>
        </Step>
      </Section>

      {/* ── 3. Plan Tab ── */}
      <Section
        id="plan-tab"
        icon={<Table2 size={18} />}
        title="Tab Kế Hoạch"
        subtitle="Nhập và quản lý kế hoạch dòng tiền theo tháng"
      >
        <p>
          Tab <strong>Kế Hoạch</strong> là nơi bạn xây dựng bảng dự báo dòng tiền. Bảng bao gồm
          các hàng dữ liệu, hàng tổng và hàng công thức; mỗi cột tháng gồm 4 chỉ tiêu:
          <strong> KH</strong> (Kế hoạch), <strong>TT</strong> (Thực tế),
          <strong> CL</strong> (Chênh lệch), <strong>%</strong> (Phần trăm thực hiện).
        </p>
        <Figure
          src={`${IMG}/overview-tabs.png`}
          alt="Bảng kế hoạch dòng tiền tổng quan"
          caption="Hình 2 — Bảng kế hoạch với đầy đủ dòng dữ liệu, dòng tổng và các cột KH/TT/CL/%"
        />

        <p>Thanh công cụ phía trên bảng cung cấp các thao tác chính:</p>
        <Figure
          src={`${IMG}/plan-toolbar.png`}
          alt="Thanh công cụ tab Kế Hoạch"
          caption="Hình 3 — Thanh công cụ: Thêm dòng, Thêm dòng SUM, Làm mới, Lưu kế hoạch, Xóa dữ liệu"
        />
        <ul className="guide-bullet-list">
          <li>
            <strong>+ Thêm dòng</strong> — thêm một dòng dữ liệu mới (chọn mã thống kê từ danh sách).
          </li>
          <li>
            <strong>+ Thêm dòng SUM ▾</strong> — mở menu chọn loại dòng tổng:
            <em> Σ Tổng tự động</em> hoặc <em>ƒ Công thức</em>.
          </li>
          <li>
            <strong>Làm mới</strong> — tải lại dữ liệu từ server (không mất thay đổi chưa lưu nếu đã lưu).
          </li>
          <li>
            <strong>Lưu kế hoạch</strong> — lưu toàn bộ thay đổi vào cơ sở dữ liệu.
          </li>
          <li>
            <strong>Xóa dữ liệu</strong> — xóa toàn bộ kế hoạch trong khoảng thời gian đang xem
            (yêu cầu xác nhận).
          </li>
        </ul>
        <div className="guide-callout guide-callout--warning">
          <strong>Quan trọng:</strong> Nhớ bấm <strong>Lưu kế hoạch</strong> sau mỗi lần chỉnh sửa.
          Dữ liệu chưa lưu sẽ mất nếu bạn rời khỏi trang hoặc làm mới trình duyệt.
        </div>
      </Section>

      {/* ── 4. Data Rows ── */}
      <Section
        id="data-rows"
        icon={<ListOrdered size={18} />}
        title="Dòng dữ liệu"
        subtitle="Nhập giá trị kế hoạch cho từng khoản thu/chi"
      >
        <p>
          <strong>Dòng dữ liệu</strong> là đơn vị cơ bản của bảng kế hoạch. Mỗi dòng tương ứng
          với một khoản mục (mã thống kê) trong hệ thống tài khoản.
        </p>
        <Figure
          src={`${IMG}/plan-rows-detail.png`}
          alt="Dòng dữ liệu trong bảng kế hoạch"
          caption="Hình 4 — Các dòng dữ liệu với mã thống kê và giá trị KH/TT/CL/% theo từng tháng"
        />

        <Step no={1} title="Thêm dòng dữ liệu">
          <p>Bấm <strong>+ Thêm dòng</strong> trên thanh công cụ. Một dòng mới xuất hiện ở cuối bảng.</p>
        </Step>

        <Step no={2} title="Chọn mã thống kê">
          <p>
            Bấm vào ô tên ở đầu dòng (hiển thị mũi tên ▾) để mở danh sách mã thống kê.
            Gõ để tìm kiếm theo tên hoặc mã.
          </p>
        </Step>

        <Step no={3} title="Nhập giá trị kế hoạch">
          <p>
            Bấm vào ô <strong>KH</strong> của tháng tương ứng và nhập số tiền (đơn vị: đồng).
            Có thể nhập số có dấu phẩy (ví dụ: 10,000,000). Cột TT, CL và % được tính
            tự động từ dữ liệu giao dịch thực tế.
          </p>
        </Step>

        <Step no={4} title="Sắp xếp và xóa dòng">
          <p>
            Kéo biểu tượng <strong>⠿</strong> (drag handle) ở đầu mỗi dòng để thay đổi thứ tự.
            Bấm <strong>✕</strong> ở cuối dòng để xóa dòng đó.
          </p>
        </Step>
      </Section>

      {/* ── 5. SUM Rows ── */}
      <Section
        id="sum-rows"
        icon={<Sigma size={18} />}
        title="Dòng tổng (SUM)"
        subtitle="Tự động tính tổng các dòng dữ liệu và phân loại Thu/Chi"
      >
        <p>
          <strong>Dòng tổng (SUM)</strong> tự động cộng tổng các dòng dữ liệu được chọn.
          Đây cũng là nơi bạn đánh dấu một nhóm là khoản <em>Thu</em> hoặc <em>Chi</em> để
          dashboard phân tích đúng chiều dòng tiền.
        </p>

        <Step no={1} title="Thêm dòng tổng">
          <p>
            Bấm <strong>+ Thêm dòng SUM ▾</strong>, chọn <strong>Σ Tổng tự động</strong>.
          </p>
          <Figure
            src={`${IMG}/plan-add-sum-dropdown.png`}
            alt="Menu thêm dòng SUM"
            caption="Hình 5 — Menu chọn loại dòng tổng: Tổng tự động hoặc Công thức"
          />
        </Step>

        <Step no={2} title="Đặt tên và phân loại Thu/Chi">
          <p>
            Dòng SUM hiển thị ô nhập tên (ví dụ: "CÁC KHOẢN THU VỀ") và hai nút phân loại:
          </p>
          <ul className="guide-bullet-list">
            <li>
              Bấm <strong>[Thu]</strong> để đánh dấu đây là tổng khoản thu (màu xanh lá trên dashboard).
            </li>
            <li>
              Bấm <strong>[Chi]</strong> để đánh dấu là tổng khoản chi (màu đỏ trên dashboard).
            </li>
          </ul>
          <div className="guide-callout guide-callout--warning">
            <strong>Bắt buộc:</strong> Phải có ít nhất một dòng SUM đánh dấu <strong>Thu</strong> và
            một dòng đánh dấu <strong>Chi</strong> thì dashboard mới hiển thị KPI và biểu đồ đúng.
          </div>
        </Step>

        <Step no={3} title="Cấu hình dòng nào được tính tổng">
          <p>
            Bấm nút <strong>⚙</strong> trên dòng SUM để mở popup cấu hình. Tích chọn/bỏ chọn
            các dòng dữ liệu muốn đưa vào tổng.
          </p>
          <Figure
            src={`${IMG}/plan-sum-config.png`}
            alt="Popup cấu hình dòng tổng SUM"
            caption="Hình 6 — Popup chọn các dòng dữ liệu được tính vào tổng SUM"
          />
          <p>
            Mặc định tất cả dòng đều được tính. Bỏ tích một dòng để loại nó ra khỏi phép tính tổng.
          </p>
        </Step>
      </Section>

      {/* ── 6. Formula Rows ── */}
      <Section
        id="formula-rows"
        icon={<Calculator size={18} />}
        title="Dòng công thức"
        subtitle="Tính toán tùy chỉnh từ các dòng khác bằng phép cộng, trừ, nhân, chia"
      >
        <p>
          <strong>Dòng công thức</strong> cho phép tính một chỉ tiêu phức tạp bằng cách
          tham chiếu đến các dòng khác trong bảng và áp dụng các phép toán tùy ý.
          Ví dụ: <em>Dòng tiền thuần = Tổng thu − Tổng chi</em>.
        </p>

        <Step no={1} title="Thêm dòng công thức">
          <p>
            Bấm <strong>+ Thêm dòng SUM ▾</strong>, chọn <strong>ƒ Công thức (+-×÷)</strong>.
          </p>
        </Step>

        <Step no={2} title="Thiết lập công thức">
          <p>
            Bấm biểu tượng <strong>✎</strong> trên dòng công thức để mở trình soạn thảo.
          </p>
          <Figure
            src={`${IMG}/plan-formula-editor.png`}
            alt="Trình soạn thảo công thức"
            caption="Hình 7 — Popup thiết lập công thức: đặt tên dòng và nhập biểu thức tham chiếu"
          />
          <ul className="guide-bullet-list">
            <li>
              <strong>Tên dòng</strong> — tên hiển thị trong bảng (ví dụ: "Dòng tiền thuần").
            </li>
            <li>
              <strong>Công thức</strong> — biểu thức dùng cú pháp{" "}
              <code>{"{Tên dòng}"}</code> để tham chiếu.
              Ví dụ: <code>{"{CÁC KHOẢN THU VỀ} - {TỔNG CHI}"}</code>.
            </li>
            <li>
              Bấm vào tên dòng trong danh sách "Chèn tham chiếu" để chèn tự động.
            </li>
            <li>
              Dùng các nút <strong>+  −  ×  ÷  (  )</strong> để thêm toán tử.
            </li>
          </ul>
        </Step>

        <Step no={3} title="Lưu và kiểm tra">
          <p>
            Bấm <strong>Lưu</strong> trong popup để áp dụng công thức. Giá trị tự động
            cập nhật theo từng tháng. Nếu công thức sai cú pháp, ô hiển thị 0.
          </p>
        </Step>
      </Section>

      {/* ── 7. Dashboard ── */}
      <Section
        id="dashboard"
        icon={<LayoutDashboard size={18} />}
        title="Tab Theo Dõi Thực Hiện"
        subtitle="Dashboard so sánh kế hoạch và thực tế qua KPI cards và biểu đồ"
      >
        <p>
          Tab <strong>Theo Dõi Thực Hiện</strong> tổng hợp dữ liệu kế hoạch và thực tế thành
          các chỉ số trực quan giúp bạn đánh giá mức độ thực hiện dự báo.
        </p>
        <Figure
          src={`${IMG}/dashboard-overview.png`}
          alt="Dashboard Theo Dõi Thực Hiện tổng quan"
          caption="Hình 8 — Tổng quan dashboard: KPI cards, biểu đồ thu chi 12 tháng và tỷ trọng danh mục"
        />

        <h3 className="guide-h3">KPI Cards — 3 chỉ số lũy kế</h3>
        <Figure
          src={`${IMG}/dashboard-kpi.png`}
          alt="Ba KPI cards thu chi thuần"
          caption="Hình 9 — Ba KPI cards: TT/Dự Báo Thu, TT/Kế Hoạch Chi và Dòng Tiền Thuần lũy kế"
        />
        <ul className="guide-bullet-list">
          <li>
            <strong>TT / Dự Báo Thu</strong> (xanh lá) — tổng thực thu so với tổng kế hoạch thu
            từ đầu năm đến tháng được chọn. Thanh tiến độ màu xanh, đạt 100% là hoàn thành kế hoạch.
          </li>
          <li>
            <strong>TT / Kế Hoạch Chi</strong> (đỏ) — tổng thực chi so với tổng kế hoạch chi.
            Đạt ≤100% nghĩa là chi tiêu nằm trong ngân sách — tốt.
          </li>
          <li>
            <strong>Dòng Tiền Thuần</strong> — hiệu giữa tổng thu và tổng chi thực tế.
            Màu xanh nếu dương (thu nhiều hơn chi), màu đỏ nếu âm.
          </li>
        </ul>

        <h3 className="guide-h3">Biểu đồ cột 12 tháng</h3>
        <Figure
          src={`${IMG}/dashboard-charts-chi.png`}
          alt="Biểu đồ dự báo Chi 12 tháng và tỷ trọng Chi"
          caption="Hình 10 — Dự báo Chi (12 Tháng): cột sáng = Kế hoạch, cột đậm = Thực tế; Tỷ trọng Chi theo danh mục"
        />
        <ul className="guide-bullet-list">
          <li>
            <strong>Dự báo Thu (12 Tháng)</strong> — biểu đồ cột xanh lá (KH = sáng, TT = đậm)
            theo từng tháng T1–T12.
          </li>
          <li>
            <strong>Dự báo Chi (12 Tháng)</strong> — biểu đồ cột đỏ, cùng cấu trúc.
          </li>
          <li>
            <strong>Tỷ trọng Thu / Chi</strong> — biểu đồ donut phân tách tỷ trọng từng danh mục.
            Chuyển đổi giữa xem theo Kế hoạch hoặc Thực tế bằng nút toggle góc trên phải.
          </li>
        </ul>

        <h3 className="guide-h3">Tỷ lệ hoàn thành</h3>
        <Figure
          src={`${IMG}/dashboard-completion.png`}
          alt="Biểu đồ tỷ lệ hoàn thành thu và chi"
          caption="Hình 11 — Tỷ lệ hoàn thành dự báo thu và tỷ lệ chi theo kế hoạch theo từng danh mục"
        />
        <ul className="guide-bullet-list">
          <li>
            <strong>Tỷ lệ hoàn thành dự báo thu</strong> — thanh ngang theo từng danh mục thu,
            sắp xếp giảm dần. Màu xanh ≥100%, cam ≥80%, đỏ &lt;80%.
          </li>
          <li>
            <strong>Tỷ lệ chi theo kế hoạch chi</strong> — tương tự cho khoản chi.
            Màu xanh nghĩa là chi nằm trong ngân sách.
          </li>
        </ul>

        <h3 className="guide-h3">Tổng Hợp Dòng Tiền (12 Tháng)</h3>
        <Figure
          src={`${IMG}/dashboard-combo.png`}
          alt="Biểu đồ tổng hợp dòng tiền 12 tháng"
          caption="Hình 12 — Biểu đồ combo tổng hợp: cột Thu/Chi KH và TT, đường thuần KH (nét đứt) và TT (nét liền)"
        />
        <p>
          Biểu đồ kết hợp cột và đường cho cái nhìn tổng thể nhất về dòng tiền cả năm. Ba chế độ xem:
        </p>
        <ul className="guide-bullet-list">
          <li>
            <strong>So sánh TT &amp; KH</strong> — hiển thị đồng thời cột kế hoạch lẫn thực tế
            cùng hai đường thuần.
          </li>
          <li>
            <strong>Chỉ Thực tế</strong> — tập trung vào số liệu đã phát sinh, bỏ cột kế hoạch.
          </li>
          <li>
            <strong>Chỉ Kế hoạch</strong> — xem thuần túy dự báo, không có số thực tế.
          </li>
        </ul>
        <div className="guide-callout guide-callout--info">
          <strong>Mẹo:</strong> Đường <em>Thuần TT</em> (nét liền xanh nhạt) thể hiện dòng tiền
          thuần tích lũy theo tháng — nếu đường đi xuống liên tục, doanh nghiệp đang chi nhiều
          hơn thu.
        </div>
      </Section>

      {/* ── 8. FAQ ── */}
      <Section
        id="faq"
        icon={<BarChart2 size={18} />}
        title="Câu hỏi thường gặp"
        subtitle="Giải đáp các vướng mắc phổ biến khi sử dụng module"
      >
        <dl className="guide-faq">
          <dt>Dashboard hiển thị "Chưa có dòng SUM nào được đánh dấu Thu/Chi" là gì?</dt>
          <dd>
            Dashboard cần ít nhất một dòng SUM đánh dấu <strong>Thu</strong> và một đánh dấu
            <strong> Chi</strong> để tính KPI. Vào tab Kế Hoạch, bấm nút <strong>[Thu]</strong>
            hoặc <strong>[Chi]</strong> trên dòng SUM tương ứng, rồi Lưu kế hoạch.
          </dd>

          <dt>Tại sao cột TT luôn bằng 0 dù có giao dịch trong kỳ?</dt>
          <dd>
            Hệ thống chỉ tổng hợp thực tế cho các dòng có <strong>mã thống kê</strong> (list item)
            được cấu hình sẵn. Kiểm tra lại xem mã thống kê của dòng đã được ánh xạ đúng với tài
            khoản trong SQL Server chưa (liên hệ quản trị viên nếu cần).
          </dd>

          <dt>Có thể lập kế hoạch cho nhiều năm cùng lúc không?</dt>
          <dd>
            Có — chọn khoảng "Từ" đến "Đến" trải dài nhiều năm. Tuy nhiên, bảng sẽ rất rộng nên
            khuyến nghị lập từng năm riêng biệt để dễ quản lý.
          </dd>

          <dt>Xóa dữ liệu sẽ xóa những gì?</dt>
          <dd>
            Chỉ xóa dữ liệu kế hoạch trong <em>khoảng thời gian đang chọn</em> (từ tháng X đến
            tháng Y). Dữ liệu ngoài khoảng đó và số liệu thực tế không bị ảnh hưởng.
          </dd>

          <dt>Công thức tham chiếu dòng theo tên — nếu đổi tên dòng thì sao?</dt>
          <dd>
            Công thức dùng tham chiếu dạng <code>{"{Tên dòng}"}</code>. Nếu đổi tên dòng SUM,
            cần cập nhật lại công thức thủ công bằng cách bấm ✎ và sửa biểu thức.
          </dd>

          <dt>Kế hoạch có áp dụng cho tất cả người dùng trong tenant không?</dt>
          <dd>
            Có — kế hoạch là dữ liệu chung của tenant. Mọi người dùng có quyền xem đều thấy
            cùng một bảng kế hoạch.
          </dd>
        </dl>
      </Section>

      {/* ── 9. Glossary ── */}
      <Section
        id="glossary"
        icon={<BookOpen size={18} />}
        title="Bảng thuật ngữ"
        subtitle="Giải thích các ký hiệu và thuật ngữ dùng trong module"
      >
        <dl className="guide-glossary">
          <dt>KH (Kế Hoạch)</dt>
          <dd>Giá trị dự báo do người dùng nhập. Cột màu nền trắng, có thể chỉnh sửa.</dd>

          <dt>TT (Thực Tế)</dt>
          <dd>
            Số tiền thực phát sinh lấy từ dữ liệu kế toán. Cột chỉ đọc, hệ thống tự cập nhật.
          </dd>

          <dt>CL (Chênh Lệch)</dt>
          <dd>
            TT − KH. Dương (xanh) nghĩa là thực tế vượt kế hoạch (tốt cho thu, cần xem xét với chi).
            Âm (đỏ) nghĩa là thực tế thấp hơn kế hoạch.
          </dd>

          <dt>% (Phần trăm thực hiện)</dt>
          <dd>TT / KH × 100%. Đo mức độ hoàn thành kế hoạch trong từng tháng.</dd>

          <dt>Dòng SUM</dt>
          <dd>
            Dòng tổng hợp tự động cộng các dòng dữ liệu được chọn. Hiển thị biểu tượng Σ.
          </dd>

          <dt>Dòng công thức (Formula Row)</dt>
          <dd>
            Dòng tính toán từ biểu thức tùy chỉnh tham chiếu các dòng khác. Hiển thị biểu tượng ƒ.
          </dd>

          <dt>Thu / Chi (Flow Type)</dt>
          <dd>
            Phân loại dòng tiền: Thu = tiền vào doanh nghiệp; Chi = tiền ra. Được gán trên dòng SUM
            để dashboard xác định chiều dòng tiền.
          </dd>

          <dt>Lũy kế đến</dt>
          <dd>
            Tổng cộng từ tháng 1 đến tháng được chọn trong năm. KPI hiển thị lũy kế theo bộ lọc này.
          </dd>

          <dt>Thuần KH / Thuần TT</dt>
          <dd>
            Dòng tiền thuần = Tổng thu − Tổng chi. Thuần KH theo kế hoạch, Thuần TT theo thực tế.
            Tích lũy theo tháng trong biểu đồ combo.
          </dd>
        </dl>
      </Section>
    </article>
  );
}
