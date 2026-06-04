import {
  BookOpen,
  ClipboardList,
  Database,
  Filter,
  FunctionSquare,
  LayoutGrid,
  ListChecks,
  PencilLine,
  PlayCircle,
  TrendingUp,
} from "lucide-react";

const IMG = "/guides/report-templates";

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
  { id: "overview",    label: "1. Giới thiệu chung" },
  { id: "list",        label: "2. Trang danh sách mẫu" },
  { id: "builder",     label: "3. Tạo và chỉnh sửa mẫu" },
  { id: "row-group",   label: "4.1 Dòng Nhóm" },
  { id: "row-bound",   label: "4.2 Dòng Lấy Dữ Liệu" },
  { id: "row-manual",  label: "4.3 Dòng Điền Tay" },
  { id: "row-formula", label: "4.4 Dòng Công Thức" },
  { id: "runner",      label: "5. Chạy báo cáo" },
  { id: "faq",         label: "6. Câu hỏi thường gặp" },
  { id: "glossary",    label: "7. Bảng thuật ngữ" },
];

export function ReportTemplatesGuide() {
  return (
    <article className="guide-article">
      <header className="guide-article-header">
        <div className="guide-article-eyebrow">HƯỚNG DẪN SỬ DỤNG</div>
        <h1 className="guide-article-title">Quản Lý Mẫu Báo Cáo</h1>
        <p className="guide-article-lead">
          Module Quản Lý Mẫu Báo Cáo cho phép bạn tự thiết kế các báo cáo dạng lưới theo kỳ
          (tháng) — kéo số liệu trực tiếp từ kế toán, điền tay giá trị kế hoạch, hoặc tính toán
          bằng công thức tham chiếu chéo giữa các dòng. Sau khi tạo mẫu, bạn chạy báo cáo để
          xem kết quả, chỉnh sửa ô điền tay và lưu lại. Hướng dẫn này đi theo đúng luồng làm
          việc: tạo mẫu → định nghĩa dòng → chạy và lưu kết quả.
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

      {/* ── 1. Giới thiệu ── */}
      <Section
        id="overview"
        icon={<TrendingUp size={18} />}
        title="Giới thiệu chung"
        subtitle="Module dùng để làm gì và ai nên sử dụng"
      >
        <p>
          Module được thiết kế cho Kế toán trưởng, Ban giám đốc tài chính và kế toán phân tích
          để trả lời 3 nhu cầu cốt lõi:
        </p>
        <ul className="guide-bullet-list">
          <li>
            <strong>Thiết kế báo cáo riêng theo yêu cầu doanh nghiệp</strong> — không bị giới hạn
            bởi mẫu cố định; tự định nghĩa cấu trúc dòng, nguồn dữ liệu và công thức tính toán.
          </li>
          <li>
            <strong>Kết hợp số liệu thực tế và kế hoạch trong cùng một bảng</strong> — dòng lấy dữ
            liệu kéo số thực từ kế toán; dòng điền tay ghi kế hoạch; dòng công thức tính chênh
            lệch hoặc tỉ lệ.
          </li>
          <li>
            <strong>Tái sử dụng mẫu nhiều lần</strong> — một mẫu tạo ra một lần, chạy với bất kỳ
            khoảng thời gian nào, không cần xây dựng lại.
          </li>
        </ul>

        <Figure
          src={`${IMG}/overview.png`}
          alt="Tổng quan module Quản lý mẫu báo cáo"
          caption="Hình 1. Module gồm hai trang chính: Danh sách mẫu (quản lý) và Báo Cáo Theo Mẫu (chạy và nhập liệu)."
        />

        <div className="guide-callout guide-callout--info">
          <strong>Hai trang chính:</strong> truy cập <em>Quản lý mẫu</em> (menu <em>Báo Cáo → Quản
          lý mẫu</em>) để tạo và sửa mẫu; truy cập <em>Báo Cáo Theo Mẫu</em> (menu <em>Báo
          Cáo → Chạy báo cáo</em>) để xem kết quả và nhập liệu.
        </div>
      </Section>

      {/* ── 2. Trang danh sách ── */}
      <Section
        id="list"
        icon={<ClipboardList size={18} />}
        title="Trang danh sách mẫu"
        subtitle="Xem toàn bộ mẫu đã tạo, tạo mới, sửa và xóa"
      >
        <p>
          Trang danh sách hiển thị tất cả mẫu báo cáo bạn có quyền xem dưới dạng bảng. Mỗi dòng là
          một mẫu với đầy đủ thông tin nhận dạng và thao tác nhanh.
        </p>

        <Figure
          src={`${IMG}/list-overview.png`}
          alt="Trang danh sách mẫu báo cáo"
          caption="Hình 2. Trang danh sách — bảng liệt kê mẫu với Tên, Key, Phạm vi, Quyền xem, Phiên bản và các nút Sửa/Xóa."
        />

        <Step no={1} title="Đọc thông tin trong bảng">
          Bảng có 6 cột:
          <ul className="guide-bullet-list">
            <li><strong>Tên mẫu</strong> — tên hiển thị dễ đọc (ví dụ: "Báo cáo doanh thu tháng").</li>
            <li>
              <strong>Key</strong> — mã định danh duy nhất dạng snake_case (ví dụ:{" "}
              <code>bao_cao_doanh_thu</code>). Key không thể sửa sau khi tạo.
            </li>
            <li>
              <strong>Phạm vi</strong> — <em>Toàn hệ thống</em> (mẫu global, áp dụng cho mọi
              tenant) hoặc <em>Tenant</em> (chỉ tenant hiện tại thấy và chạy được).
            </li>
            <li>
              <strong>Quyền xem</strong> — permission key bắt buộc có để chạy mẫu này (thường là{" "}
              <code>report_builder.view</code>).
            </li>
            <li><strong>Ver</strong> — số phiên bản, tự tăng mỗi lần cập nhật.</li>
            <li><strong>Thao tác</strong> — nút <em>Sửa</em> (mở builder) và <em>Xóa</em>.</li>
          </ul>
        </Step>

        <Step no={2} title="Tạo mẫu mới">
          Bấm nút <strong>+ Tạo mẫu mới</strong> ở góc trên bên phải. Trình duyệt chuyển sang
          trang Builder với form trống để bạn định nghĩa mẫu từ đầu.
        </Step>

        <Step no={3} title="Sửa mẫu hiện có">
          Bấm nút <strong>Sửa</strong> trên dòng mẫu cần chỉnh. Builder mở với toàn bộ cấu hình
          của mẫu đó được tải sẵn — bạn có thể thay đổi tên, quyền xem và cấu trúc dòng.
        </Step>

        <Step no={4} title="Xóa mẫu">
          Bấm nút <strong>Xóa</strong> (màu đỏ). Hộp thoại xác nhận xuất hiện — chỉ bấm{" "}
          <em>OK</em> khi chắc chắn vì hành động không thể hoàn tác. Dữ liệu ô đã lưu (điền tay)
          liên quan đến mẫu đó cũng bị xóa.
        </Step>

        <div className="guide-callout guide-callout--warning">
          <strong>Lưu ý quyền:</strong> Để tạo/sửa/xóa mẫu, tài khoản cần có quyền{" "}
          <code>report_builder.edit</code>. Để chỉ xem và chạy báo cáo, cần{" "}
          <code>report_builder.view</code>. Liên hệ quản trị viên nếu các nút bị ẩn hoặc
          trả về lỗi 403.
        </div>
      </Section>

      {/* ── 3. Builder ── */}
      <Section
        id="builder"
        icon={<LayoutGrid size={18} />}
        title="Tạo và chỉnh sửa mẫu"
        subtitle="Điền thông tin cơ bản và xây dựng danh sách dòng"
      >
        <p>
          Trang Builder chia thành hai khối: <strong>Thông tin cơ bản</strong> (metadata của mẫu)
          và <strong>Danh sách dòng</strong> (cấu trúc bảng lưới).
        </p>

        <Figure
          src={`${IMG}/builder-overview.png`}
          alt="Trang Builder tổng quan"
          caption="Hình 3. Trang Builder — khối Thông tin cơ bản phía trên và khối Danh sách dòng phía dưới với các nút thêm dòng."
        />

        <h3 className="guide-h3">3.1. Thông tin cơ bản</h3>

        <Figure
          src={`${IMG}/builder-metadata.png`}
          alt="Khối thông tin cơ bản"
          caption="Hình 4. Khối Thông tin cơ bản — Key, Tên mẫu, Phạm vi và Quyền xem."
        />

        <Step no={1} title="Key mẫu (chỉ điền khi tạo mới)">
          Nhập mã định danh duy nhất cho mẫu, dạng chữ thường và dấu gạch dưới (ví dụ:{" "}
          <code>bao_cao_doanh_thu</code>). Key không được trùng với mẫu đã có và{" "}
          <strong>không thể thay đổi sau khi lưu</strong>. Khi sửa mẫu hiện có, ô Key bị vô hiệu hoá.
        </Step>

        <Step no={2} title="Tên mẫu">
          Tên hiển thị dễ đọc, xuất hiện trong danh sách và dropdown chọn báo cáo ở trang Runner.
          Tên nên ngắn gọn và rõ ràng (ví dụ: "Báo cáo doanh thu tháng").
        </Step>

        <Step no={3} title="Phạm vi (chỉ đặt khi tạo mới)">
          <ul className="guide-bullet-list">
            <li>
              <strong>Tenant</strong> (mặc định) — chỉ tenant hiện tại thấy và chạy được mẫu này.
              Dùng cho báo cáo nội bộ riêng của doanh nghiệp.
            </li>
            <li>
              <strong>Toàn hệ thống (global)</strong> — mọi tenant đều thấy. Chỉ internal admin
              mới có thể tạo mẫu global. Dùng cho mẫu chuẩn được triển khai cho nhiều khách hàng.
            </li>
          </ul>
        </Step>

        <Step no={4} title="Quyền xem">
          Permission key mà người dùng phải có để chạy mẫu này. Mặc định là{" "}
          <code>report_builder.view</code>. Để giới hạn chỉ admin mới chạy được, nhập{" "}
          <code>admin.reports.manage</code>.
        </Step>

        <h3 className="guide-h3">3.2. Thêm dòng vào bảng</h3>

        <Figure
          src={`${IMG}/builder-add-row.png`}
          alt="Các nút thêm dòng"
          caption="Hình 5. Bốn nút thêm dòng trong khối Danh sách dòng — Nhóm, Lấy dữ liệu, Điền tay, Công thức."
        />

        <p>
          Mỗi dòng trong bảng lưới là một <strong>hàng dữ liệu</strong> với 4 loại để chọn. Bấm
          nút tương ứng ở góc phải khối <em>Danh sách dòng</em> để thêm:
        </p>
        <ul className="guide-bullet-list">
          <li>
            <strong>+ Nhóm</strong> — dòng tiêu đề phân đoạn (màu tím), không chứa số liệu.
          </li>
          <li>
            <strong>+ Lấy dữ liệu</strong> — dòng kéo số từ kế toán qua handler đã đăng ký (màu xanh dương).
          </li>
          <li>
            <strong>+ Điền tay</strong> — dòng nhập giá trị thủ công theo từng tháng (màu xanh lá).
          </li>
          <li>
            <strong>+ Công thức</strong> — dòng tính toán từ các dòng khác (màu vàng).
          </li>
        </ul>

        <Step no={5} title="Sắp xếp và xóa dòng">
          Mỗi dòng có hai nút mũi tên <strong>↑ ↓</strong> để di chuyển lên/xuống và nút{" "}
          <strong>thùng rác</strong> để xóa. Thứ tự dòng trong builder chính là thứ tự hiển thị
          trong bảng lưới khi chạy báo cáo.
        </Step>

        <Step no={6} title="Lưu mẫu">
          Bấm nút <strong>Tạo mẫu</strong> (khi tạo mới) hoặc <strong>Cập nhật</strong> (khi sửa)
          ở cuối trang. Nếu thiếu Key hoặc Tên, form sẽ báo lỗi và không gửi.
        </Step>
      </Section>

      {/* ── 4.1 Dòng Nhóm ── */}
      <Section
        id="row-group"
        icon={<Filter size={18} />}
        title="4.1 Dòng Nhóm"
        subtitle="Tiêu đề phân đoạn — chia bảng thành các khối có tên"
      >
        <p>
          Dòng <strong>Nhóm</strong> (badge tím <em>Nhóm</em>) là dòng header thuần tuý — không
          chứa số liệu, không tham gia tính toán. Dùng để tổ chức bảng lưới thành các khối rõ
          ràng (ví dụ: "I. CÁC KHOẢN THU", "II. CHI PHÍ HOẠT ĐỘNG").
        </p>

        <Figure
          src={`${IMG}/row-group.png`}
          alt="Dòng Nhóm trong Builder"
          caption="Hình 6. Dòng Nhóm — chỉ cần nhập Key và Nhãn hiển thị. Khi chạy báo cáo, dòng này xuất hiện là tiêu đề phân đoạn."
        />

        <Step no={1} title="Nhập Key dòng">
          Ô <em>Key</em> là mã định danh duy nhất trong mẫu (ví dụ: <code>group_thu</code>). Key
          dùng để tham chiếu trong công thức nếu cần sau này — nên đặt tên có ý nghĩa.
        </Step>

        <Step no={2} title="Nhập Nhãn hiển thị">
          Ô <em>Nhãn</em> là tên hiện ra trong bảng khi chạy báo cáo (ví dụ: "I. CÁC KHOẢN THU").
          Có thể dùng số La Mã, in hoa để phân biệt với dòng dữ liệu bên dưới.
        </Step>

        <div className="guide-callout guide-callout--info">
          <strong>Mẹo:</strong> Không bắt buộc phải có dòng Nhóm. Với mẫu nhỏ (&lt; 5 dòng), có
          thể bỏ qua để bảng gọn hơn.
        </div>
      </Section>

      {/* ── 4.2 Dòng Lấy Dữ Liệu ── */}
      <Section
        id="row-bound"
        icon={<Database size={18} />}
        title="4.2 Dòng Lấy Dữ Liệu"
        subtitle="Kéo số liệu tự động từ hệ thống kế toán theo điều kiện"
      >
        <p>
          Dòng <strong>Lấy dữ liệu</strong> (badge xanh dương <em>Lấy dữ liệu</em>) kết nối trực
          tiếp với SQL Server của kế toán thông qua một <em>handler</em> đã đăng ký. Mỗi lần chạy
          báo cáo, hệ thống tự động truy vấn và trả về số liệu tươi — bạn không cần nhập tay.
        </p>

        <Figure
          src={`${IMG}/row-bound-overview.png`}
          alt="Dòng Lấy dữ liệu trong Builder"
          caption="Hình 7. Dòng Lấy dữ liệu — chọn Nguồn dữ liệu, sau đó chọn Kiểu bind (Cơ bản hoặc Điều kiện nâng cao)."
        />

        <Step no={1} title="Chọn Nguồn dữ liệu (Handler)">
          Dropdown <em>Nguồn dữ liệu</em> liệt kê các handler đã được hệ thống đăng ký sẵn (ví
          dụ: "Sổ cái — phát sinh tài khoản"). Chọn handler phù hợp với loại số liệu cần lấy.
          Sau khi chọn, hệ thống hiển thị thêm phần cấu hình bên dưới.
        </Step>

        <Step no={2} title="Chọn Kiểu bind">
          <ul className="guide-bullet-list">
            <li>
              <strong>Cơ bản</strong> — điền các tham số có sẵn theo form (phù hợp cho 95% trường hợp).
            </li>
            <li>
              <strong>Điều kiện nâng cao</strong> — xây dựng cây điều kiện AND/OR linh hoạt hơn,
              dùng khi cần lọc phức tạp (ví dụ: tài khoản 511 HOẶC 515, với mã đối tượng bắt đầu bằng "KH").
            </li>
          </ul>
        </Step>

        <h3 className="guide-h3">Kiểu Cơ bản</h3>

        <Figure
          src={`${IMG}/row-bound-basic.png`}
          alt="Cấu hình dòng Lấy dữ liệu kiểu Cơ bản"
          caption="Hình 8. Kiểu Cơ bản — form tham số tương ứng với handler đã chọn. Điền mã tài khoản, chiều Nợ/Có, hệ số dấu và các tham số khác."
        />

        <Step no={1} title="Điền tham số">
          Mỗi handler có bộ tham số riêng. Ví dụ handler sổ cái thường có:
          <ul className="guide-bullet-list">
            <li><strong>Mẫu mã tài khoản</strong> — nhập tiền tố (ví dụ: <code>511</code> để lấy tất cả tài khoản bắt đầu bằng 511).</li>
            <li><strong>Chiều</strong> — chọn Nợ, Có hoặc Thuần (Nợ − Có).</li>
            <li><strong>Dấu</strong> — hệ số nhân (1 giữ nguyên, −1 đảo dấu — dùng khi chi phí cần hiển thị dương trong báo cáo).</li>
            <li><strong>Khoản mục chi phí</strong> — lọc thêm theo mã khoản mục nếu cần.</li>
          </ul>
        </Step>

        <h3 className="guide-h3">Kiểu Điều kiện nâng cao</h3>

        <Figure
          src={`${IMG}/row-bound-advanced.png`}
          alt="Cấu hình dòng Lấy dữ liệu kiểu Điều kiện nâng cao"
          caption="Hình 9. Kiểu Điều kiện nâng cao — chọn Tổng hợp (SUM/COUNT), Cột đo lường, Logic (AND/OR) và danh sách điều kiện."
        />

        <Step no={1} title="Chọn Tổng hợp và Cột đo lường">
          Dropdown <em>Tổng hợp</em> chọn hàm tính (thường là <strong>SUM</strong>). Dropdown
          bên cạnh chọn <em>Cột đo lường</em> — cột nào trong bảng kế toán sẽ được tổng hợp (ví
          dụ: Phát sinh Nợ, Phát sinh Có). Khi chọn <em>COUNT</em>, cột đo lường bị vô hiệu hoá.
        </Step>

        <Step no={2} title="Đặt Logic AND/OR">
          Dropdown <em>Tất cả điều kiện</em> (AND) hoặc <em>Một trong các điều kiện</em> (OR)
          xác định cách các điều kiện bên dưới kết hợp với nhau.
        </Step>

        <Step no={3} title="Thêm và cấu hình điều kiện lọc">
          Bấm <strong>+ Thêm điều kiện</strong>. Mỗi điều kiện gồm 3 phần:
          <ul className="guide-bullet-list">
            <li><strong>Chiều lọc</strong> — chọn chiều dữ liệu (ví dụ: Mã tài khoản, Mã đối tượng, Ngày chứng từ).</li>
            <li>
              <strong>Toán tử</strong> — tùy chiều lọc:
              <ul>
                <li><em>= </em> (bằng đúng một giá trị)</li>
                <li><em>Bắt đầu bằng</em> (LIKE prefix — ví dụ: <code>511</code> khớp 511, 5111, 5113)</li>
                <li><em>Trong danh sách</em> (IN — nhập nhiều giá trị cách nhau bởi dấu phẩy)</li>
                <li><em>Từ − đến</em> (BETWEEN — dùng cho khoảng ngày hoặc số)</li>
                <li><em>≥ </em> và <em>≤ </em></li>
              </ul>
            </li>
            <li><strong>Giá trị</strong> — giá trị so sánh. Với IN và BETWEEN, nhập nhiều giá trị phân cách bằng dấu phẩy (ví dụ: <code>511, 515</code>).</li>
          </ul>
        </Step>

        <Step no={4} title="Xóa điều kiện">
          Bấm nút <strong>Xóa</strong> màu đỏ bên cạnh điều kiện muốn loại bỏ.
        </Step>

        <div className="guide-callout guide-callout--info">
          <strong>Bảo mật:</strong> Hệ thống không cho phép nhập SQL thô. Mọi điều kiện đều
          được biên dịch thành truy vấn tham số hoá qua whitelist server-side — đảm bảo an toàn
          dù người dùng nhập giá trị bất kỳ vào ô giá trị.
        </div>
      </Section>

      {/* ── 4.3 Dòng Điền Tay ── */}
      <Section
        id="row-manual"
        icon={<PencilLine size={18} />}
        title="4.3 Dòng Điền Tay"
        subtitle="Nhập giá trị kế hoạch hoặc dữ liệu ngoài hệ thống kế toán theo từng tháng"
      >
        <p>
          Dòng <strong>Điền tay</strong> (badge xanh lá <em>Điền tay</em>) là dòng bạn tự nhập số
          liệu theo từng kỳ (tháng). Dùng cho các khoản chưa có trong kế toán (kế hoạch, dự kiến,
          mục tiêu) hoặc số liệu lấy từ nguồn bên ngoài.
        </p>

        <Figure
          src={`${IMG}/row-manual.png`}
          alt="Dòng Điền tay trong Builder và Runner"
          caption="Hình 10. Dòng Điền tay trong Builder (trái) — chỉ cần Key và Nhãn; trong Runner (phải) — ô có thể nhập số hoặc công thức bắt đầu bằng =."
        />

        <Step no={1} title="Cấu hình trong Builder">
          Dòng Điền tay chỉ cần nhập <strong>Key</strong> và <strong>Nhãn</strong>. Không có
          tham số nào thêm — nội dung số liệu được nhập ở trang Runner khi chạy báo cáo.
        </Step>

        <Step no={2} title="Nhập liệu trong Runner">
          Khi chạy báo cáo, các ô thuộc dòng Điền tay có nền trắng, có thể bấm vào để gõ.
          Có hai cách nhập:
          <ul className="guide-bullet-list">
            <li>
              <strong>Nhập số thẳng</strong> — gõ số tiền (ví dụ: <code>500000000</code>) và nhấn Tab hoặc Enter.
            </li>
            <li>
              <strong>Nhập công thức ô</strong> — gõ bắt đầu bằng <code>=</code> để tham chiếu ô
              khác (ví dụ: <code>=A3*1.1</code> lấy giá trị dòng 3 cột hiện tại rồi nhân 1,1).
              Cú pháp: <code>A</code> = cột (kỳ) hiện tại; <code>số thứ tự dòng</code> tính từ 1.
            </li>
          </ul>
        </Step>

        <Step no={3} title="Lưu dữ liệu điền tay">
          Sau khi nhập xong, bấm nút <strong>Lưu</strong> ở góc trên bên phải trang Runner. Dữ
          liệu được lưu vào cơ sở dữ liệu và giữ nguyên khi bạn quay lại xem sau. Dữ liệu điền
          tay chỉ thuộc về tenant hiện tại — tenant khác không thấy.
        </Step>

        <div className="guide-callout guide-callout--warning">
          <strong>Quan trọng:</strong> Dữ liệu điền tay <strong>chưa lưu</strong> sẽ mất nếu bạn
          rời trang hoặc chọn báo cáo khác mà không bấm Lưu trước.
        </div>
      </Section>

      {/* ── 4.4 Dòng Công Thức ── */}
      <Section
        id="row-formula"
        icon={<FunctionSquare size={18} />}
        title="4.4 Dòng Công Thức"
        subtitle="Tính toán từ các dòng khác bằng cú pháp ô tham chiếu"
      >
        <p>
          Dòng <strong>Công thức</strong> (badge vàng <em>Công thức</em>) tự động tính giá trị
          từ biểu thức tham chiếu đến các dòng khác trong cùng mẫu. Dùng để tính tổng, hiệu,
          tỉ lệ hoặc bất kỳ phép toán nào giữa các dòng dữ liệu và dòng điền tay.
        </p>

        <Figure
          src={`${IMG}/row-formula.png`}
          alt="Trình soạn thảo công thức"
          caption="Hình 11. Dòng Công thức trong Builder — ô nhập biểu thức (font monospace), các nút toán tử nhanh và nút chèn tham chiếu dòng."
        />

        <Step no={1} title="Nhập biểu thức công thức">
          Ô nhập (font monospace) chứa biểu thức bắt đầu bằng dấu <code>=</code>. Cú pháp:
          <ul className="guide-bullet-list">
            <li>
              <code>A{"{số}"}</code> — tham chiếu đến dòng thứ <em>số</em> trong bảng, cột (kỳ)
              hiện tại đang tính. Ví dụ: <code>A1</code> = dòng 1, <code>A5</code> = dòng 5.
            </li>
            <li>
              Phép toán: <code>+</code>, <code>-</code>, <code>*</code>, <code>/</code>,{" "}
              dấu ngoặc <code>()</code>.
            </li>
            <li>
              Hàm: <code>SUM(A1:A3)</code> cộng từ dòng 1 đến dòng 3;{" "}
              <code>ROUND(A2/A1*100, 2)</code> tính tỷ lệ %.
            </li>
          </ul>
          Ví dụ đầy đủ: <code>=A2-A3</code> (Dòng tiền thuần = Tổng Thu − Tổng Chi).
        </Step>

        <Step no={2} title="Dùng nút toán tử nhanh">
          Hàng nút bên dưới ô nhập chứa các toán tử và hàm thường dùng:{" "}
          <code>+</code>, <code>-</code>, <code>*</code>, <code>/</code>,{" "}
          <code>(</code>, <code>)</code>, <code>SUM(</code>, <code>ROUND(</code>.
          Bấm nút để chèn ký tự vào vị trí con trỏ hiện tại trong ô nhập.
        </Step>

        <Step no={3} title="Chèn tham chiếu dòng">
          Hàng nút thứ hai liệt kê tất cả dòng khác trong mẫu (trừ dòng hiện tại và dòng Nhóm),
          hiển thị dạng <strong>A{"{số}"} · Nhãn dòng</strong>. Bấm vào nút để chèn tham chiếu
          vào ô nhập — không cần nhớ số thứ tự dòng.
        </Step>

        <Step no={4} title="Kiểm tra kết quả">
          Sau khi lưu mẫu và chạy báo cáo ở trang Runner, giá trị công thức được tính tự động
          theo từng kỳ. Nếu công thức sai cú pháp hoặc tham chiếu vòng, ô hiển thị 0.
        </Step>

        <div className="guide-callout guide-callout--info">
          <strong>Ghi nhớ:</strong> <code>A</code> trong công thức luôn chỉ <em>cột hiện tại
          (kỳ đang tính)</em>, không phải cột A cố định như trong Excel. Điều này đảm bảo công
          thức áp dụng đúng cho mọi tháng trong bảng mà không cần viết lại.
        </div>
      </Section>

      {/* ── 5. Runner ── */}
      <Section
        id="runner"
        icon={<PlayCircle size={18} />}
        title="Chạy báo cáo"
        subtitle="Xem bảng lưới kết quả, nhập liệu điền tay và lưu"
      >
        <p>
          Trang <strong>Báo Cáo Theo Mẫu</strong> là nơi bạn xem kết quả thực tế của mẫu đã
          tạo. Chọn mẫu, đặt khoảng kỳ và hệ thống tự động kéo số liệu từ kế toán, hiển thị
          cùng các ô điền tay và công thức đã cấu hình.
        </p>

        <Figure
          src={`${IMG}/runner-overview.png`}
          alt="Trang Chạy báo cáo tổng quan"
          caption="Hình 12. Trang Báo Cáo Theo Mẫu — thanh điều khiển phía trên (chọn báo cáo, kỳ từ/đến, nút Lưu) và bảng lưới kết quả bên dưới."
        />

        <Step no={1} title="Chọn mẫu báo cáo">
          Dropdown <em>— Chọn báo cáo —</em> ở đầu thanh điều khiển liệt kê tất cả mẫu bạn có
          quyền xem. Chọn một mẫu để tải bảng lưới.
        </Step>

        <Step no={2} title="Đặt khoảng kỳ (Từ / Đến)">
          Chọn tháng và năm bắt đầu (<strong>Từ</strong>) và kết thúc (<strong>Đến</strong>).
          Hệ thống tự động tạo các cột tương ứng với từng tháng trong khoảng đó.
          <ul className="guide-bullet-list">
            <li>Thay đổi kỳ sẽ tải lại toàn bộ bảng — bao gồm số liệu thực tế từ kế toán và dữ liệu điền tay đã lưu trước đó.</li>
            <li>Khuyến nghị tối đa 12 tháng (1 năm) để bảng không quá rộng.</li>
          </ul>
        </Step>

        <Figure
          src={`${IMG}/runner-grid.png`}
          alt="Bảng lưới kết quả báo cáo"
          caption="Hình 13. Bảng lưới — mỗi dòng là một hàng dữ liệu; mỗi cột là một tháng. Ô màu trắng (điền tay) có thể bấm để nhập; ô xám (lấy dữ liệu, công thức) chỉ đọc."
        />

        <Step no={3} title="Đọc bảng lưới">
          <ul className="guide-bullet-list">
            <li><strong>Dòng Nhóm</strong> — xuất hiện in đậm, nền khác màu, là tiêu đề phân đoạn.</li>
            <li><strong>Dòng Lấy dữ liệu</strong> — ô có nền xám nhẹ, chỉ đọc; số liệu kéo trực tiếp từ kế toán.</li>
            <li><strong>Dòng Điền tay</strong> — ô có nền trắng, có thể bấm để nhập số.</li>
            <li><strong>Dòng Công thức</strong> — ô có nền xám nhẹ, chỉ đọc; giá trị tự tính theo biểu thức.</li>
          </ul>
        </Step>

        <Step no={4} title="Nhập dữ liệu điền tay">
          Bấm vào ô trắng và gõ số tiền hoặc công thức (bắt đầu bằng <code>=</code>). Nhấn
          Tab để chuyển sang ô tiếp theo trong cùng dòng. Dòng công thức tham chiếu đến dòng
          điền tay sẽ tự cập nhật ngay khi bạn gõ.
        </Step>

        <Step no={5} title="Lưu dữ liệu">
          Bấm nút <strong>Lưu</strong> (góc trên bên phải) để lưu toàn bộ ô điền tay vào cơ
          sở dữ liệu. Sau khi lưu, trang tự tải lại để xác nhận dữ liệu đã được ghi đúng.
        </Step>

        <div className="guide-callout guide-callout--info">
          <strong>Mẹo:</strong> Nếu muốn xem báo cáo tháng trước để so sánh, đặt kỳ trùng với
          tháng đó — số liệu thực tế sẽ đầy đủ vì kế toán đã hạch toán xong; dữ liệu điền tay
          cũ (nếu có) cũng được giữ nguyên.
        </div>
      </Section>

      {/* ── 6. FAQ ── */}
      <Section
        id="faq"
        icon={<ListChecks size={18} />}
        title="Câu hỏi thường gặp"
        subtitle="Những vướng mắc hay gặp khi mới sử dụng module"
      >
        <dl className="guide-faq">
          <dt>Tạo mẫu xong nhưng không thấy trong dropdown ở trang Chạy báo cáo?</dt>
          <dd>
            Kiểm tra hai điều: (1) tài khoản hiện tại có quyền khớp với trường <em>Quyền xem</em>
            của mẫu không; (2) nếu mẫu có phạm vi <em>Tenant</em>, đảm bảo đang đăng nhập đúng
            tenant đã tạo mẫu đó. Nếu vẫn không thấy, liên hệ quản trị viên kiểm tra RBAC.
          </dd>

          <dt>Dòng Lấy dữ liệu hiển thị toàn số 0 dù kế toán có phát sinh?</dt>
          <dd>
            Kiểm tra: (1) kết nối datasource SQL Server còn hoạt động (<em>Cấu Hình → Nguồn dữ
            liệu</em>); (2) mã tài khoản hoặc điều kiện lọc trong cấu hình dòng có khớp đúng
            với tài khoản trong kế toán không (ví dụ: nhập <code>511</code> thay vì{" "}
            <code>5111</code>); (3) kỳ chọn có giao dịch thực không. Nếu dùng kiểu Cơ bản, thử
            chuyển sang Điều kiện nâng cao để kiểm tra rõ hơn logic lọc.
          </dd>

          <dt>Công thức hiển thị 0 dù các dòng tham chiếu có số liệu?</dt>
          <dd>
            Kiểm tra: (1) số thứ tự dòng trong công thức (ví dụ <code>A3</code>) có đúng thứ tự
            thực tế trong bảng không — thứ tự tính từ 1 theo vị trí trong Builder, bao gồm cả
            dòng Nhóm; (2) biểu thức có thiếu dấu <code>=</code> ở đầu không; (3) không có tham
            chiếu vòng (dòng A tham chiếu dòng B, dòng B lại tham chiếu dòng A).
          </dd>

          <dt>Có thể thay đổi Key mẫu sau khi đã tạo không?</dt>
          <dd>
            Không — Key mẫu là định danh bất biến (immutable). Khi sửa mẫu, ô Key bị vô hiệu
            hoá. Nếu cần đổi Key, phải tạo mẫu mới với Key mới rồi xóa mẫu cũ (lưu ý: dữ liệu
            điền tay của mẫu cũ sẽ bị mất theo).
          </dd>

          <dt>Xóa mẫu có xóa luôn dữ liệu điền tay đã lưu không?</dt>
          <dd>
            Có — khi xóa mẫu, toàn bộ ô điền tay liên quan bị xóa theo. Nếu cần giữ lại dữ
            liệu, xuất ra ngoài (copy thủ công từ bảng Runner) trước khi xóa.
          </dd>

          <dt>Mẫu global khác gì mẫu tenant?</dt>
          <dd>
            Mẫu <em>global</em> hiển thị cho tất cả tenant và chỉ internal admin mới tạo được.
            Mẫu <em>tenant</em> chỉ tenant đã tạo nó mới thấy và chạy được. Dữ liệu điền tay
            vẫn luôn được cách ly theo tenant — mỗi tenant có bộ số liệu điền tay riêng cho cùng
            một mẫu global.
          </dd>

          <dt>Cột tháng trong bảng Runner có thể sắp xếp lại không?</dt>
          <dd>
            Không — các cột tháng luôn theo thứ tự thời gian từ tháng Từ đến tháng Đến. Để đảo
            thứ tự hiển thị, đặt ngược Từ/Đến (ví dụ: Từ T12 Đến T1) — tuy nhiên không khuyến
            nghị vì có thể gây lỗi dữ liệu.
          </dd>
        </dl>
      </Section>

      {/* ── 7. Glossary ── */}
      <Section
        id="glossary"
        icon={<BookOpen size={18} />}
        title="Bảng thuật ngữ"
        subtitle="Tra cứu nhanh các khái niệm và ký hiệu trong module"
      >
        <h3 className="guide-h3">Mẫu báo cáo</h3>
        <dl className="guide-glossary">
          <dt>Mẫu (Template)</dt>
          <dd>
            Định nghĩa cấu trúc báo cáo: danh sách dòng (hàng), nguồn dữ liệu và công thức.
            Một mẫu có thể chạy nhiều lần với các kỳ khác nhau.
          </dd>

          <dt>Key mẫu</dt>
          <dd>
            Mã định danh duy nhất của mẫu trong hệ thống, dạng snake_case. Bất biến sau khi tạo.
            Dùng trong URL và API để trỏ đến đúng mẫu.
          </dd>

          <dt>Phạm vi (Scope)</dt>
          <dd>
            Xác định ai thấy được mẫu. <em>Tenant</em> — chỉ tenant tạo mẫu. <em>Global</em> —
            mọi tenant (chỉ internal admin mới tạo được).
          </dd>

          <dt>Phiên bản (Version)</dt>
          <dd>Số nguyên tự tăng mỗi lần mẫu được cập nhật. Dùng để theo dõi thay đổi.</dd>
        </dl>

        <h3 className="guide-h3">Loại dòng</h3>
        <dl className="guide-glossary">
          <dt>Dòng Nhóm (Group)</dt>
          <dd>
            Dòng tiêu đề phân đoạn. Không chứa số liệu, không tham gia tính toán. Badge màu tím.
          </dd>

          <dt>Dòng Lấy dữ liệu (Bound)</dt>
          <dd>
            Dòng kết nối với nguồn dữ liệu kế toán qua handler. Số liệu được tính lại mỗi lần
            chạy báo cáo — không lưu trong hệ thống. Badge màu xanh dương.
          </dd>

          <dt>Dòng Điền tay (Manual)</dt>
          <dd>
            Dòng nhập giá trị thủ công theo từng kỳ. Dữ liệu được lưu và giữ nguyên qua các
            lần xem. Badge màu xanh lá.
          </dd>

          <dt>Dòng Công thức (Formula)</dt>
          <dd>
            Dòng tính toán từ biểu thức tham chiếu đến các dòng khác. Giá trị được tính trên
            frontend, không lưu (trừ khi lưu để xuất). Badge màu vàng.
          </dd>
        </dl>

        <h3 className="guide-h3">Cú pháp công thức</h3>
        <dl className="guide-glossary">
          <dt>A{"{n}"} — Tham chiếu ô</dt>
          <dd>
            Tham chiếu đến dòng thứ <em>n</em> (tính từ 1), tại cột (kỳ) đang tính. <code>A</code>{" "}
            chỉ cột hiện tại — công thức áp dụng đồng nhất cho mọi tháng.
          </dd>

          <dt>SUM(A1:A3)</dt>
          <dd>Cộng tổng từ dòng 1 đến dòng 3 tại cột hiện tại.</dd>

          <dt>ROUND(biểu thức, n)</dt>
          <dd>Làm tròn kết quả biểu thức đến n chữ số thập phân.</dd>
        </dl>

        <h3 className="guide-h3">Handler và điều kiện</h3>
        <dl className="guide-glossary">
          <dt>Handler</dt>
          <dd>
            Module phía server chịu trách nhiệm kéo dữ liệu từ SQL Server theo một loại nghiệp vụ
            cụ thể (ví dụ: sổ cái, danh mục chi phí). Handler định nghĩa tập tham số và chiều
            lọc hợp lệ.
          </dd>

          <dt>Kiểu Cơ bản (Basic mode)</dt>
          <dd>Cấu hình handler bằng form tham số có sẵn. Đơn giản, phù hợp hầu hết trường hợp.</dd>

          <dt>Kiểu Điều kiện nâng cao (Advanced mode)</dt>
          <dd>
            Xây dựng cây điều kiện AND/OR. Linh hoạt hơn basic, dùng khi cần lọc phức tạp nhiều
            chiều hoặc kết hợp nhiều tài khoản/đối tượng.
          </dd>

          <dt>Chiều lọc (Filter Dimension)</dt>
          <dd>
            Thuộc tính có thể dùng làm điều kiện lọc trong kiểu nâng cao (ví dụ: Mã tài khoản,
            Mã đối tượng, Ngày chứng từ). Danh sách chiều lọc phụ thuộc vào handler được chọn.
          </dd>

          <dt>Tổng hợp (Aggregate)</dt>
          <dd>Hàm tính tổng áp dụng trên kết quả lọc: SUM (tổng), COUNT (đếm số dòng).</dd>
        </dl>
      </Section>

      <footer className="guide-article-footer">
        Cập nhật cuối: 2026-06-02 · Phiên bản module Quản Lý Mẫu Báo Cáo: 1.0
      </footer>
    </article>
  );
}
