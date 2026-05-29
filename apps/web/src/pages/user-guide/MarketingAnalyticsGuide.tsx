import {
  BarChart2,
  BookOpen,
  Boxes,
  ClipboardEdit,
  FolderOpen,
  Layers,
  ListChecks,
  TrendingUp,
} from "lucide-react";

const IMG_BASE = "/guides/marketing-analytics";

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
  { id: "overview",        label: "1. Giới thiệu chung" },
  { id: "portfolio",       label: "2. Tổng Quan Danh Mục" },
  { id: "performance",     label: "3. Hiệu Suất App" },
  { id: "campaigns",       label: "4. Đánh Giá Chiến Dịch" },
  { id: "scenarios",       label: "5. Kịch Bản" },
  { id: "forecast",        label: "6. Dự Báo" },
  { id: "app-management",  label: "7. Quản Lý App" },
  { id: "entry",           label: "8. Nhập Liệu" },
  { id: "faq",             label: "9. Câu hỏi thường gặp" },
  { id: "glossary",        label: "10. Bảng thuật ngữ" },
];

export function MarketingAnalyticsGuide() {
  return (
    <article className="guide-article">
      <header className="guide-article-header">
        <div className="guide-article-eyebrow">HƯỚNG DẪN SỬ DỤNG</div>
        <h1 className="guide-article-title">Marketing Analytics</h1>
        <p className="guide-article-lead">
          Module Marketing Analytics giúp bạn theo dõi hiệu suất danh mục app, đánh giá từng chiến
          dịch quảng cáo, dựng kịch bản tăng trưởng và dự báo doanh thu cho các tháng tới. Hướng
          dẫn này đi qua toàn bộ 7 tab theo đúng thứ tự bạn sẽ làm việc trong thực tế.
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

      {/* 1. Tổng quan */}
      <Section
        id="overview"
        icon={<BarChart2 size={18} />}
        title="Giới thiệu chung"
        subtitle="Marketing Analytics là gì và ai nên dùng"
      >
        <p>
          Module được thiết kế cho team Marketing và Ban giám đốc để trả lời 4 câu hỏi cốt lõi:
        </p>
        <ul className="guide-bullet-list">
          <li><strong>App nào đang "nuôi" doanh nghiệp?</strong> — phân loại theo ma trận BCG (Ngôi sao, Bò sữa, Dấu hỏi, Chó mực).</li>
          <li><strong>App nào lệch KPI?</strong> — theo dõi % hoàn thành kế hoạch từng tháng, ROMI, lợi nhuận ròng.</li>
          <li><strong>Chiến dịch nào đáng nhân rộng?</strong> — so sánh chi phí thực vs kế hoạch, ROAS, vòng đời chiến dịch.</li>
          <li><strong>Tháng tới nên đặt KPI bao nhiêu?</strong> — dự báo theo hồi quy tuyến tính với 4 kịch bản hệ số nhân.</li>
        </ul>
        <Figure
          src={`${IMG_BASE}/overview-tabs.png`}
          alt="Thanh tab của Marketing Analytics"
          caption="Hình 1. Marketing Analytics có 7 tab, đi từ trái sang phải theo trình tự công việc."
        />
        <div className="guide-callout guide-callout--info">
          <strong>Trước khi bắt đầu:</strong> bạn cần (1) tạo app ở tab <em>Quản Lý App</em> và liên kết
          mã vật tư kế toán, (2) nhập dữ liệu kế hoạch/thực hiện ở tab <em>Nhập Liệu</em>. Khi chưa có
          dữ liệu, các tab phân tích sẽ hiển thị trống. Nhập tối thiểu 3 tháng để biểu đồ có ý nghĩa.
        </div>
      </Section>

      {/* 2. Portfolio */}
      <Section
        id="portfolio"
        icon={<FolderOpen size={18} />}
        title="Tổng Quan Danh Mục"
        subtitle="Bức tranh toàn cảnh các app trong 1 tháng cụ thể"
      >
        <p>
          Tab đầu tiên hiển thị tổng quan toàn danh mục app trong tháng/năm bạn chọn: 8 thẻ KPI,
          ma trận BCG, top app theo doanh thu, biểu đồ cơ cấu 12 tháng và bảng P&amp;L tổng hợp.
        </p>

        <Step no={1} title="Chọn kỳ báo cáo">
          Dùng 2 dropdown <em>Năm</em> và <em>Tháng</em> ở thanh filter. Mặc định là tháng hiện tại.
          Toàn bộ KPI, ma trận BCG và bảng P&amp;L bên dưới cập nhật theo kỳ này.
        </Step>

        <Step no={2} title="Đọc 8 thẻ KPI tổng danh mục">
          Hàng thẻ trên cùng hiển thị:
          <ul className="guide-bullet-list">
            <li><strong>Doanh Thu Thực</strong> — doanh thu thực tháng đang chọn, kèm % so kế hoạch.</li>
            <li><strong>KH Tháng</strong> — tổng kế hoạch doanh thu tháng này.</li>
            <li><strong>App Đạt KPI</strong> — số app đạt ≥ 100% kế hoạch / tổng app.</li>
            <li><strong>Tăng trưởng MoM</strong> — % thay đổi doanh thu so tháng trước.</li>
            <li><strong>Chi Marketing</strong> — tổng chi phí marketing tháng.</li>
            <li><strong>Portfolio ROMI</strong> — Doanh thu thực ÷ Tổng chi marketing.</li>
            <li><strong>Gross Profit</strong> — Doanh thu trừ phí Apple và thuế (màu xanh / đỏ theo dấu).</li>
            <li><strong>Net Profit</strong> — Lợi nhuận sau khi trừ thêm chi marketing và vận hành; dòng phụ hiển thị chi tiết phí Apple, thuế, vận hành.</li>
          </ul>
        </Step>

        <div className="guide-callout guide-callout--warning">
          <strong>Cảnh báo tập trung:</strong> nếu một app chiếm hơn 15% tổng doanh thu danh mục,
          banner đỏ xuất hiện ngay phía trên thẻ KPI. Đây là tín hiệu rủi ro phụ thuộc cần xem lại
          chiến lược đa dạng hoá.
        </div>

        <Figure
          src={`${IMG_BASE}/portfolio-overview.png`}
          alt="Tab Tổng Quan Danh Mục"
          caption="Hình 2. 8 thẻ KPI tổng + ma trận BCG + Top Apps."
        />

        <Step no={3} title="Phân tích ma trận BCG">
          Mỗi app được đặt vào 1 trong 4 ô dựa trên tăng trưởng doanh thu (MoM) và thị phần trong danh mục:
          <ul className="guide-bullet-list">
            <li><strong>Ngôi sao ⭐</strong> (góc trên-trái) — tăng trưởng cao, đóng góp lớn → ưu tiên đầu tư.</li>
            <li><strong>Dấu hỏi ?</strong> (góc trên-phải) — tăng trưởng cao nhưng đóng góp còn nhỏ → thử nghiệm thêm.</li>
            <li><strong>Bò sữa 🐄</strong> (góc dưới-trái) — đóng góp lớn nhưng tăng trưởng chậm → duy trì.</li>
            <li><strong>Chó mực 🐕</strong> (góc dưới-phải) — đóng góp nhỏ, tăng trưởng yếu → cân nhắc loại bỏ.</li>
          </ul>
          Hover vào badge mã app để thấy tooltip % thị phần cụ thể.
        </Step>

        <Step no={4} title="Đọc Top Apps theo doanh thu">
          Panel bên phải ma trận BCG xếp hạng top 10 app theo doanh thu tháng, hiển thị thanh tiến
          độ CSS — thanh dài nhất là app đứng đầu doanh thu. Dùng để nhanh chóng thấy app nào đang
          dẫn đầu mà không cần đọc số tuyệt đối.
        </Step>

        <Step no={5} title="Đọc biểu đồ Revenue Mix 12 tháng">
          Biểu đồ Area Stacked phía dưới hiển thị tỉ trọng doanh thu theo loại app (IAP Pure / Hybrid /
          Old / New / Bỏ) qua 12 tháng gần nhất. Hữu ích để thấy quá trình "chuyển dịch" cơ cấu theo
          thời gian.
        </Step>

        <Step no={6} title="Bảng P&L danh mục">
          Bảng cuối tab (P&amp;L Portfolio) gom toàn bộ app, hiển thị từng dòng: doanh thu, phí
          Apple, thuế, chi marketing, chi vận hành, lợi nhuận gộp và ròng. Header bảng ghi rõ số
          tháng và tháng neo (anchor month) đang tổng hợp.
        </Step>

        <Figure
          src={`${IMG_BASE}/portfolio-pnl.png`}
          alt="Bảng P&L danh mục app"
          caption="Hình 3. Bảng P&L danh mục — gom tổng doanh thu, chi phí và lợi nhuận toàn danh mục."
        />
      </Section>

      {/* 3. Performance */}
      <Section
        id="performance"
        icon={<BarChart2 size={18} />}
        title="Hiệu Suất App"
        subtitle="Đào sâu vào hiệu suất 1 app cụ thể theo năm"
      >
        <p>
          Tab này cho phép chọn 1 app và 1 năm để xem toàn bộ 10 chỉ số YTD, biểu đồ Plan vs Actual
          12 tháng, xu hướng 3 tháng gần nhất và checkpoint giữa tháng.
        </p>

        <Step no={1} title="Chọn app và năm">
          Dropdown <em>App</em> và <em>Năm</em> ở thanh filter. Khi đổi app hoặc năm, toàn bộ nội
          dung bên dưới reload tự động.
        </Step>

        <Step no={2} title="Đọc 10 mini-card KPI YTD">
          5 cột × 2 hàng hiển thị lũy kế từ đầu năm đến tháng có dữ liệu gần nhất:
          <ul className="guide-bullet-list">
            <li>Hàng 1: DT Thực YTD, KH YTD, % Đạt YTD, Chi MKT YTD, ROMI TB.</li>
            <li>Hàng 2: Gross Profit YTD, Net Profit YTD, Apple Fee YTD, Tax YTD, Chi VH YTD.</li>
          </ul>
          Gross Profit và Net Profit tô xanh khi dương, đỏ khi âm.
        </Step>

        <Figure
          src={`${IMG_BASE}/performance-kpi.png`}
          alt="10 mini-card KPI Hiệu Suất App"
          caption="Hình 4. 10 mini-card cập nhật ngay khi đổi app hoặc năm."
        />

        <Step no={3} title="Biểu đồ Kế Hoạch vs Thực Tế">
          ComposedChart hiển thị cột Kế hoạch (xám), cột Thực tế (xanh) và đường % Đạt (vàng) trên
          trục phải cho 12 tháng. Hover vào để thấy tooltip chi tiết. Tháng nào đường % rơi xuống
          dưới 85 là tín hiệu cần xem lại nguyên nhân.
        </Step>

        <Step no={4} title="Panel xu hướng 3 tháng">
          Panel nền tối ngay bên dưới biểu đồ so sánh 3 tháng gần nhất với 3 tháng trước đó trên 3
          chiều: Doanh Thu, Chi Marketing, ROMI. Icon mũi tên (↑/↓/→) và màu sắc phân biệt tăng/giảm/đi
          ngang giúp bạn nhận ra xu hướng nhanh mà không cần đọc số.
        </Step>

        <Figure
          src={`${IMG_BASE}/performance-chart.png`}
          alt="Biểu đồ Plan vs Actual + panel xu hướng"
          caption="Hình 5. Biểu đồ Plan vs Actual 12 tháng + panel xu hướng 3 tháng."
        />

        <Step no={5} title="Checkpoint giữa tháng">
          Nếu đã nhập dữ liệu checkpoint (xem mục 8.1), panel phía dưới hiển thị kết quả từng kỳ
          giữa tháng: doanh thu đo tại ngày cutoff, % đạt KPI và ghi chú. Ô tô xanh khi ≥ 100%, vàng
          khi 85–99%, đỏ khi &lt; 85%.
        </Step>
      </Section>

      {/* 4. Campaigns */}
      <Section
        id="campaigns"
        icon={<ListChecks size={18} />}
        title="Đánh Giá Chiến Dịch"
        subtitle="Theo dõi chi phí, vòng đời và hiệu quả từng campaign"
      >
        <Step no={1} title="Xem theo trạng thái">
          Chiến dịch được nhóm theo 5 trạng thái, hiển thị dạng cột: <strong>Đang chạy</strong>,
          <strong> Đúng kế hoạch</strong>, <strong>Cần theo dõi</strong>, <strong>Hoàn thành</strong>,
          <strong> Dừng / Xóa</strong>. Mỗi card hiển thị: tên chiến dịch, app liên kết, khoảng thời
          gian, ngân sách dự kiến vs thực tế và ROAS.
        </Step>

        <Step no={2} title="Tạo chiến dịch mới">
          Nút <em>+ Thêm chiến dịch</em> mở form: tên, app, ngày bắt đầu/kết thúc, kênh, ngân sách
          dự kiến. Sau khi lưu, chiến dịch vào nhóm <strong>Đúng kế hoạch</strong>.
        </Step>

        <Figure
          src={`${IMG_BASE}/campaigns-list.png`}
          alt="Danh sách chiến dịch theo trạng thái"
          caption="Hình 6. Chiến dịch nhóm theo 5 trạng thái — thay đổi trạng thái bằng cách cập nhật từng card."
        />

        <Step no={3} title="Đọc biểu đồ Gantt">
          Phía dưới danh sách card là Gantt chart hiển thị vòng đời các chiến dịch theo tháng trong
          năm hiện tại. Mỗi thanh là một chiến dịch, màu theo app. Hữu ích để phát hiện khoảng thời
          gian không có chiến dịch nào chạy (khoảng trống trên Gantt).
        </Step>

        <Step no={4} title="Cập nhật kết quả thực tế">
          Click vào card chiến dịch → form cập nhật ngân sách thực tế, doanh thu attribut về chiến
          dịch, ghi chú, đổi trạng thái. ROAS được tính tự động. Nếu chi phí vượt kế hoạch, chuyển
          trạng thái sang <em>Cần theo dõi</em> để team chú ý.
        </Step>
      </Section>

      {/* 5. Scenarios */}
      <Section
        id="scenarios"
        icon={<Layers size={18} />}
        title="Kịch Bản"
        subtitle="Tạo, quản lý và so sánh các kịch bản kế hoạch doanh thu"
      >
        <p>
          Tab Kịch Bản cho phép dựng nhiều kịch bản kế hoạch khác nhau, mỗi kịch bản có bộ số riêng
          cho từng app theo từng tháng. Sau khi duyệt, bạn có thể "kích hoạt" kịch bản để ghi đè số
          kế hoạch ở tab Nhập Liệu.
        </p>
        <p>
          Tab có 2 view: <strong>Danh Sách Kịch Bản</strong> và <strong>So Sánh</strong>.
        </p>

        <h3 className="guide-h3">5.1. Quản lý danh sách kịch bản</h3>

        <Step no={1} title="Tạo kịch bản mới">
          Nút <em>+ Kịch bản mới</em> mở form: tên, loại (An toàn / Tăng nhẹ / Tăng mạnh / Tùy
          chỉnh), khoảng thời gian áp dụng (năm bắt đầu → năm kết thúc), mô tả. Sau khi lưu, kịch
          bản xuất hiện trong danh sách với badge màu theo loại.
        </Step>

        <Step no={2} title="Nhập số theo từng app/tháng (Lines)">
          Click nút bút chì <em>Lines</em> trên card kịch bản → màn hình nhập liệu từng tháng × app:
          doanh thu kế hoạch và chi marketing kế hoạch. Cột baseline (dữ liệu thực gần nhất) hiển
          thị bên cạnh để dễ tham chiếu. Ô tô vàng khi giá trị bạn nhập khác baseline.
        </Step>

        <Figure
          src={`${IMG_BASE}/scenarios.png`}
          alt="Bảng nhập lines kịch bản"
          caption="Hình 7. Nhập số kế hoạch theo từng app/tháng, có cột baseline đối chiếu."
        />

        <Step no={3} title="Nhân bản kịch bản">
          Nút <em>Clone</em> tạo bản sao của kịch bản đang chọn (bao gồm cả toàn bộ lines). Hữu ích
          để tạo kịch bản "Tăng mạnh" bắt đầu từ kịch bản "Cơ sở" rồi điều chỉnh phần khác nhau.
        </Step>

        <Step no={4} title="Kích hoạt kịch bản">
          Nút <em>Kích Hoạt</em> trên card → chọn chế độ đồng bộ:
          <ul className="guide-bullet-list">
            <li><strong>Chỉ đánh dấu Active</strong> — kịch bản được gắn cờ "đang dùng", không thay đổi số kế hoạch.</li>
            <li><strong>Ghi đè Doanh thu KH</strong> — cập nhật cột <em>revenue_plan</em> trong dữ liệu nhập liệu theo số từ kịch bản.</li>
            <li><strong>Ghi đè cả DT KH và Chi MKT KH</strong> — cập nhật cả doanh thu kế hoạch lẫn chi marketing kế hoạch.</li>
          </ul>
          Chỉ có 1 kịch bản active tại một thời điểm.
        </Step>

        <h3 className="guide-h3">5.2. So sánh kịch bản</h3>

        <Step no={1} title="Chọn kịch bản để so sánh">
          Tích checkbox trên các card muốn so sánh (tối đa 4 kịch bản). Khi đã chọn ≥ 2, nút
          <em> So Sánh (n)</em> ở thanh trên mới bật.
        </Step>

        <Step no={2} title="Đọc bảng so sánh">
          View So Sánh hiển thị bảng tháng × kịch bản, mỗi ô là doanh thu kế hoạch. Dễ nhìn thấy
          chênh lệch giữa các kịch bản theo từng tháng.
        </Step>
      </Section>

      {/* 6. Forecast */}
      <Section
        id="forecast"
        icon={<TrendingUp size={18} />}
        title="Dự Báo"
        subtitle="Dự báo doanh thu theo hồi quy tuyến tính với 4 kịch bản hệ số nhân"
      >
        <p>
          Tab Dự Báo sử dụng hồi quy tuyến tính trên dữ liệu lịch sử của app để tính giá trị cơ sở,
          sau đó nhân với 4 hệ số cố định để ra 4 đường dự báo. Không cần cấu hình gì thêm — chỉ
          cần có đủ lịch sử (khuyến nghị ≥ 12 tháng).
        </p>

        <Step no={1} title="Chọn app và số tháng dự báo">
          Dropdown <em>App</em> chọn app cần dự báo. Dropdown <em>Dự báo</em> chọn số tháng muốn
          nhìn về phía trước: 3 / 6 / 7 / 9 / 12 tháng. Biểu đồ cập nhật ngay sau khi chọn.
        </Step>

        <Step no={2} title="Chọn kịch bản đang quan tâm">
          4 thẻ kịch bản phía trên biểu đồ tương ứng 4 hệ số nhân:
          <ul className="guide-bullet-list">
            <li><strong>An toàn (×0.9)</strong> — giảm 10% so với dự báo cơ sở, dùng cho kế hoạch thận trọng.</li>
            <li><strong>Cơ sở (×1.0)</strong> — đường hồi quy thuần, không điều chỉnh.</li>
            <li><strong>Tăng nhẹ (×1.1)</strong> — tăng 10%, kịch bản khả quan vừa phải.</li>
            <li><strong>Tăng mạnh (×1.25)</strong> — tăng 25%, kịch bản đặt mục tiêu tham vọng.</li>
          </ul>
          Click vào thẻ để làm nổi bật đường tương ứng trên biểu đồ; 3 đường còn lại mờ đi. Mỗi
          thẻ hiển thị giá trị dự báo cao nhất trong chuỗi để so sánh nhanh.
        </Step>

        <Figure
          src={`${IMG_BASE}/forecast.png`}
          alt="Biểu đồ dự báo 4 kịch bản"
          caption="Hình 8. Biểu đồ lịch sử (xám) + 4 đường kịch bản + vùng CI 80%."
        />

        <Step no={3} title="Đọc biểu đồ dự báo">
          Biểu đồ ghép đường lịch sử (xám, liền) và 4 đường kịch bản (nét đứt, màu riêng). Vùng
          xanh nhạt là khoảng tin cậy 80% của dự báo cơ sở (CI low – CI high). Quyết định ngân sách
          nên nằm trong vùng này.
        </Step>

        <Step no={4} title="Bảng chi tiết dự báo">
          Bảng bên dưới biểu đồ liệt kê từng tháng × 4 kịch bản. Cột của kịch bản đang chọn được
          tô nền xanh để dễ đọc. Dùng bảng này khi cần sao chép số vào file Excel hoặc trình chiếu.
        </Step>

        <Step no={5} title="Phân tích độ nhạy (Tornado)">
          Panel Tornado bên phải bảng hiển thị 5 yếu tố ảnh hưởng đến dự báo (Seasonality, Ad Spend,
          Competition, Store Ranking, Market Growth). Thanh đỏ = kéo dự báo xuống, thanh xanh = đẩy
          dự báo lên. Yếu tố có thanh dài nhất là yếu tố nhạy cảm nhất cần theo dõi sát.
        </Step>
      </Section>

      {/* 7. App Management */}
      <Section
        id="app-management"
        icon={<Boxes size={18} />}
        title="Quản Lý App"
        subtitle="Tạo và cấu hình danh mục app trước khi nhập liệu"
      >
        <p>
          Tab này là nơi thiết lập nền tảng cho toàn bộ module: mỗi app cần được tạo ở đây và liên
          kết với <strong>mã vật tư kế toán</strong> thì tab Nhập Liệu mới có thể tự động kéo dữ
          liệu từ hệ thống kế toán.
        </p>

        <Step no={1} title="Đọc thanh thống kê tổng quan">
          7 thẻ mini trên cùng cho biết: Tổng app, Đã liên kết kế toán / Tổng, số app theo từng
          loại (IAP Pure / Hybrid / New / Old / Bỏ). Mục tiêu: thẻ "Đã liên kết kế toán" bằng
          "Tổng app" — khi chưa liên kết hết, tab Nhập Liệu sẽ không kéo được dữ liệu tự động cho
          các app thiếu mã.
        </Step>

        <Step no={2} title="Thêm app thủ công">
          Nút <em>+ Thêm App</em> → form nhập: Mã (code ngắn, VD "GAMEX"), Tên đầy đủ, Loại (IAP
          Pure / Hybrid / Old / New / Bỏ), Mô hình kiếm tiền, Mã vật tư kế toán, Trạng thái, Ghi
          chú. Sau khi lưu, app xuất hiện trong bảng và có thể chọn ở các tab khác.
        </Step>

        <Step no={3} title="Đồng bộ hàng loạt từ Kế toán">
          Nút <em>Đồng bộ từ Kế toán</em> mở dialog tra cứu danh sách vật tư từ hệ thống kế toán
          đang kết nối. Chọn các vật tư tương ứng với app → hệ thống tạo app mới và điền sẵn mã vật
          tư. Kết quả hiển thị "tạo N app mới, N lỗi".
        </Step>

        <Step no={4} title="Sửa thông tin app">
          Nút <em>Sửa</em> ở cột Thao tác mở lại form với dữ liệu hiện tại. Dùng để cập nhật mã vật
          tư, đổi loại app (ví dụ từ New → Old sau 12 tháng ra mắt), hoặc đổi trạng thái sang "Bỏ"
          khi ngưng khai thác.
        </Step>

        <div className="guide-callout guide-callout--info">
          <strong>Mã vật tư là bắt buộc</strong> để tính năng "Lấy từ Kế toán" ở tab Nhập Liệu hoạt
          động. App nào chưa có mã vật tư sẽ hiện nhãn <em className="text-amber-600">— chưa liên kết —</em> màu vàng trong bảng.
        </div>
      </Section>

      {/* 8. Entry */}
      <Section
        id="entry"
        icon={<ClipboardEdit size={18} />}
        title="Nhập Liệu"
        subtitle="2 cách nhập: nhập tay theo tháng hoặc import Excel"
      >
        <h3 className="guide-h3">8.1. Nhập tay theo tháng</h3>

        <Step no={1} title="Chọn app + tháng + năm">
          Form nhập tay yêu cầu chọn app, năm và tháng. Sau khi chọn, các ô bên dưới hiện sẵn dữ
          liệu đã lưu (nếu có) để edit thay vì nhập lại từ đầu.
        </Step>

        <Step no={2} title="Lấy dữ liệu từ Kế toán">
          Nút <em>Lấy từ Kế toán</em> gọi API đọc dữ liệu doanh thu thực từ hệ thống kế toán liên
          kết (dựa trên mã vật tư đã cấu hình ở tab Quản Lý App) và điền tự động vào ô Actual doanh
          thu. Tiết kiệm thời gian nhập bằng tay và giảm sai lệch.
        </Step>

        <Step no={3} title="Điền các ô còn lại">
          Các ô bắt buộc: Plan doanh thu, Actual doanh thu, Chi phí marketing, Phí Apple, Thuế, Chi
          phí vận hành, Ghi chú. Các ô có hiển thị gợi ý baseline bên dưới (dòng nhỏ màu xám): nếu
          giá trị bạn nhập khác baseline, ô tô vàng nhắc nhở kiểm tra lại.
        </Step>

        <Step no={4} title="Nhập checkpoint giữa tháng">
          Cuộn xuống mục <em>KPI Checkpoint</em>. Đây là nơi nhập doanh thu đo được tại ngày cắt
          giữa tháng (VD: ngày 15), kèm % đạt KPI và ghi chú. Dữ liệu này hiển thị ở tab Hiệu Suất
          App để theo dõi tiến độ trong tháng.
        </Step>

        <Step no={5} title="Lưu và kiểm tra ở Portfolio">
          Sau khi bấm <em>Lưu</em>, chuyển sang tab <em>Tổng Quan Danh Mục</em> để xác nhận số liệu
          mới đã phản ánh trong các thẻ KPI và ma trận BCG.
        </Step>

        <Figure
          src={`${IMG_BASE}/entry-manual.png`}
          alt="Form nhập tay theo tháng"
          caption="Hình 9. Form nhập tay — ô tô vàng khi giá trị khác baseline."
        />

        <h3 className="guide-h3">8.2. Import Excel / CSV</h3>

        <Step no={1} title="Tải template">
          Nút <em>Tải template Excel</em> tạo file mẫu đúng cấu trúc cột: <code>app_code, year,
          month, revenue_plan, revenue_actual, spend_actual, apple_fee_amount, tax_amount,
          cost_operate, note</code>.
        </Step>

        <Step no={2} title="Điền và upload">
          Mở template, điền tất cả tháng cần import (có thể nhiều app cùng một lúc), lưu và kéo thả
          vào vùng upload. Hệ thống parse và hiển thị preview.
        </Step>

        <Step no={3} title="Xác nhận import">
          Bảng preview có 2 màu: <strong className="text-green-700">Xanh = tạo mới</strong>,{" "}
          <strong className="text-amber-700">Vàng = ghi đè</strong>. Bấm <em>Xác nhận</em> để commit.
          Nếu có dòng lỗi (app không tồn tại, sai định dạng số), bạn thấy danh sách lỗi để sửa rồi
          upload lại.
        </Step>

        <Figure
          src={`${IMG_BASE}/entry-import.png`}
          alt="Upload Excel với preview"
          caption="Hình 10. Preview Excel trước khi xác nhận — xanh = mới, vàng = ghi đè."
        />

        <div className="guide-callout guide-callout--warning">
          <strong>Lưu ý:</strong> Import sẽ <em>ghi đè</em> dữ liệu của (app, năm, tháng) đã có.
          Nếu chỉ muốn cập nhật một vài tháng, hãy chỉ để các dòng đó trong file Excel, không giữ
          lại các dòng không cần thay đổi.
        </div>
      </Section>

      {/* 9. FAQ */}
      <Section
        id="faq"
        icon={<ListChecks size={18} />}
        title="Câu hỏi thường gặp"
        subtitle="Những vướng mắc hay gặp khi mới dùng"
      >
        <dl className="guide-faq">
          <dt>Tại sao tab Tổng Quan Danh Mục trống dù đã có app?</dt>
          <dd>Bạn chưa nhập dữ liệu kế hoạch/thực hiện cho tháng đang chọn. Vào tab Nhập Liệu để bổ sung.</dd>

          <dt>Ma trận BCG xếp app sai vị trí?</dt>
          <dd>BCG dựa trên tăng trưởng MoM và thị phần trong tổng doanh thu danh mục. Nếu chỉ có 1 tháng
          dữ liệu thì tăng trưởng = 0, mọi app sẽ rơi xuống Bò sữa hoặc Chó mực. Nhập tối thiểu 3 tháng
          để có phân loại có ý nghĩa.</dd>

          <dt>Tab Dự Báo báo lỗi "App có thể thiếu dữ liệu"?</dt>
          <dd>Dự báo hồi quy tuyến tính cần ≥ 12 tháng dữ liệu thực để cho kết quả đáng tin cậy. Khi chưa
          đủ, hệ thống hiển thị lỗi thay vì đưa ra con số không có cơ sở.</dd>

          <dt>ROMI khác gì với ROAS?</dt>
          <dd>ROMI = Doanh thu / Chi phí marketing tổng (bao gồm chi vận hành). ROAS = Doanh thu attribut
          về 1 chiến dịch / Chi phí chiến dịch đó. ROMI dùng cho cấp app, ROAS dùng cho cấp chiến dịch.</dd>

          <dt>Có thể đổi đơn vị tiền tệ không?</dt>
          <dd>Có. Toggle <em>VND / USD</em> ở góc phải header áp dụng cho toàn bộ tab. Tỷ giá dùng giá
          niêm yết ngày cuối của tháng đang xem.</dd>

          <dt>Tôi muốn xóa 1 chiến dịch đã tạo nhầm?</dt>
          <dd>Mở chiến dịch → đổi trạng thái sang <em>Dừng / Xóa</em>. Hệ thống không xóa hẳn để giữ
          lịch sử, nhưng chiến dịch sẽ không xuất hiện trong Gantt và các báo cáo tổng hợp.</dd>

          <dt>Khi kích hoạt kịch bản, dữ liệu cũ có bị mất không?</dt>
          <dd>Chỉ bị ghi đè nếu bạn chọn chế độ "Ghi đè Doanh thu KH" hoặc "Ghi đè cả DT KH và Chi MKT KH".
          Chế độ "Chỉ đánh dấu Active" không thay đổi bất kỳ số liệu nào đã nhập.</dd>

          <dt>Nút "Đồng bộ từ Kế toán" ở tab Quản Lý App không ra danh sách vật tư?</dt>
          <dd>Cần tenant đã cấu hình kết nối SQL Server và datasource đang hoạt động. Liên hệ quản trị
          viên hệ thống để kiểm tra cấu hình kết nối.</dd>
        </dl>
      </Section>

      {/* 10. Glossary */}
      <Section
        id="glossary"
        icon={<BookOpen size={18} />}
        title="Bảng thuật ngữ"
        subtitle="Tra cứu nhanh các viết tắt và khái niệm trong hướng dẫn"
      >
        <h3 className="guide-h3">Chỉ số tài chính &amp; marketing</h3>
        <dl className="guide-glossary">
          <dt>KPI (Key Performance Indicator)</dt>
          <dd>Chỉ số đo hiệu quả công việc. Trong module này thường là % hoàn thành kế hoạch doanh thu (Actual ÷ Plan × 100%).</dd>

          <dt>ROMI (Return on Marketing Investment)</dt>
          <dd>Doanh thu thực ÷ tổng chi phí marketing (bao gồm chi vận hành). Đo hiệu quả ở <em>cấp app</em>.</dd>

          <dt>ROAS (Return on Ad Spend)</dt>
          <dd>Doanh thu attribut về 1 chiến dịch ÷ chi phí của chiến dịch đó. Đo hiệu quả ở <em>cấp chiến dịch</em>.</dd>

          <dt>YTD (Year To Date)</dt>
          <dd>Lũy kế từ đầu năm đến tháng có dữ liệu gần nhất.</dd>

          <dt>MoM (Month over Month)</dt>
          <dd>% thay đổi so với tháng liền trước.</dd>

          <dt>P&amp;L (Profit &amp; Loss)</dt>
          <dd>Báo cáo kết quả kinh doanh: doanh thu, chi phí và lợi nhuận theo từng kỳ.</dd>

          <dt>Gross Profit (Lợi nhuận gộp)</dt>
          <dd>Doanh thu trừ phí Apple và thuế. Chưa trừ chi phí marketing và vận hành.</dd>

          <dt>Net Profit (Lợi nhuận ròng)</dt>
          <dd>Lợi nhuận gộp trừ chi phí marketing và chi phí vận hành. Là dòng cuối của P&amp;L.</dd>

          <dt>Apple Fee (Phí Apple)</dt>
          <dd>Phần Apple thu trên doanh thu IAP, thường 15–30% tùy chương trình Small Business.</dd>

          <dt>Plan vs Actual</dt>
          <dd>Kế hoạch (Plan) đặt ra đầu năm/tháng so với thực hiện (Actual) ghi nhận thực tế.</dd>

          <dt>Attribution</dt>
          <dd>Quy gán doanh thu cho 1 nguồn cụ thể (chiến dịch, kênh quảng cáo).</dd>

          <dt>Baseline</dt>
          <dd>Mức nền dùng làm cơ sở so sánh, mặc định lấy dữ liệu lịch sử gần nhất.</dd>

          <dt>Checkpoint</dt>
          <dd>Điểm đo giữa tháng (ví dụ ngày 15) để theo dõi tiến độ đạt KPI trước khi tháng kết thúc.</dd>
        </dl>

        <h3 className="guide-h3">Ma trận BCG (Boston Consulting Group)</h3>
        <dl className="guide-glossary">
          <dt>BCG Matrix</dt>
          <dd>Khung phân loại sản phẩm theo 2 trục: tăng trưởng (MoM) × thị phần (trong danh mục). Chia thành 4 ô.</dd>

          <dt>Ngôi sao ⭐ (Star)</dt>
          <dd>Tăng trưởng cao + đóng góp doanh thu lớn → ưu tiên đầu tư mạnh.</dd>

          <dt>Dấu hỏi ? (Question Mark)</dt>
          <dd>Tăng trưởng cao + đóng góp còn nhỏ → cần thử nghiệm thêm để quyết định có đầu tư không.</dd>

          <dt>Bò sữa 🐄 (Cash Cow)</dt>
          <dd>Tăng trưởng thấp + đóng góp lớn → duy trì khai thác, dòng tiền ổn định.</dd>

          <dt>Chó mực 🐕 (Dog)</dt>
          <dd>Tăng trưởng thấp + đóng góp nhỏ → cân nhắc loại bỏ hoặc tái cấu trúc.</dd>

          <dt>Thị phần</dt>
          <dd>Tỷ trọng doanh thu của 1 app trong tổng doanh thu toàn danh mục tháng đang xem.</dd>
        </dl>

        <h3 className="guide-h3">Phân loại app</h3>
        <dl className="guide-glossary">
          <dt>IAP Pure (In-App Purchase Pure)</dt>
          <dd>App chỉ kiếm tiền từ mua trong app, không hiển thị quảng cáo.</dd>

          <dt>Hybrid</dt>
          <dd>App kết hợp cả IAP và doanh thu quảng cáo.</dd>

          <dt>Old</dt>
          <dd>App phát hành đã lâu nhưng vẫn đang khai thác doanh thu.</dd>

          <dt>New</dt>
          <dd>App mới phát hành trong vòng 12 tháng gần nhất.</dd>

          <dt>Bỏ (Discontinued)</dt>
          <dd>App đã ngưng phát triển; vẫn giữ trong báo cáo để đối chiếu lịch sử, không xuất hiện trong các tổng hợp hoạt động.</dd>
        </dl>

        <h3 className="guide-h3">Dự báo &amp; Kịch bản</h3>
        <dl className="guide-glossary">
          <dt>Linear Regression (Hồi quy tuyến tính)</dt>
          <dd>Mô hình dự báo đơn giản nhất: dựng đường thẳng phù hợp nhất với dữ liệu lịch sử để ngoại suy tương lai.</dd>

          <dt>Scenario (Kịch bản)</dt>
          <dd>Bộ số kế hoạch cho 1 tập hợp app theo 1 khoảng thời gian, được đặt tên và phân loại (An toàn / Tăng nhẹ / Tăng mạnh / Tùy chỉnh).</dd>

          <dt>Scenario Lines</dt>
          <dd>Bộ số chi tiết trong 1 kịch bản: doanh thu kế hoạch và chi marketing kế hoạch theo từng app × từng tháng.</dd>

          <dt>Confidence Interval — CI (Khoảng tin cậy)</dt>
          <dd>Vùng giá trị mà thực tế có xác suất 80% sẽ rơi vào, hiển thị dạng vùng xanh nhạt trên biểu đồ dự báo.</dd>

          <dt>Multiplier (Hệ số nhân)</dt>
          <dd>Hệ số áp lên giá trị cơ sở của hồi quy để tạo 4 đường kịch bản: ×0.9, ×1.0, ×1.1, ×1.25.</dd>

          <dt>Tornado Chart</dt>
          <dd>Biểu đồ phân tích độ nhạy: thanh nào dài nhất thì yếu tố đó ảnh hưởng nhiều nhất đến dự báo.</dd>

          <dt>Snapshot</dt>
          <dd>Bản chụp dữ liệu tại 1 thời điểm cố định; không thay đổi khi dữ liệu nguồn cập nhật.</dd>
        </dl>

        <h3 className="guide-h3">Biểu đồ</h3>
        <dl className="guide-glossary">
          <dt>Area Stacked Chart</dt>
          <dd>Biểu đồ vùng chồng nhau, cho thấy cơ cấu (tỉ trọng từng thành phần trong tổng) theo thời gian.</dd>

          <dt>ComposedChart</dt>
          <dd>Biểu đồ kết hợp cột và đường trên cùng 1 trục — ví dụ cột Plan/Actual + đường % Đạt KPI.</dd>

          <dt>Gantt Chart</dt>
          <dd>Biểu đồ thanh ngang theo trục thời gian, mỗi thanh là vòng đời 1 chiến dịch.</dd>
        </dl>

        <h3 className="guide-h3">Khác</h3>
        <dl className="guide-glossary">
          <dt>Campaign (Chiến dịch)</dt>
          <dd>1 hoạt động marketing có ngân sách và khoảng thời gian xác định, gắn với 1 app.</dd>

          <dt>Kênh (Channel)</dt>
          <dd>Nguồn quảng cáo: Facebook Ads, Google Ads, Apple Search Ads, TikTok Ads…</dd>

          <dt>Mã vật tư (Inventory Item Code)</dt>
          <dd>Mã dùng trong hệ thống kế toán để định danh 1 sản phẩm/app. Cần điền ở tab Quản Lý App để tính năng đồng bộ tự động hoạt động.</dd>

          <dt>Template</dt>
          <dd>File Excel mẫu với cột chuẩn (app_code, year, month, revenue_plan…) để import dữ liệu hàng loạt.</dd>

          <dt>VND / USD</dt>
          <dd>Đồng Việt Nam / Đô la Mỹ. Toggle ở header module để đổi đơn vị hiển thị toàn bộ; tỷ giá theo ngày cuối tháng đang xem.</dd>
        </dl>
      </Section>

      <footer className="guide-article-footer">
        Cập nhật cuối: 2026-05-28 · Phiên bản module Marketing Analytics: 1.0
      </footer>
    </article>
  );
}
