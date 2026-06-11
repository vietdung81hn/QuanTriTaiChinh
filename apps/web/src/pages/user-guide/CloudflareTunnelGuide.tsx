import {
  Map,
  Cloud,
  Globe,
  KeyRound,
  Database,
  Plug,
  Send,
  Server,
  CheckCircle2,
  Wrench,
} from "lucide-react";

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

type SectionProps = {
  id: string;
  icon: React.ReactNode;
  who: "ncc" | "khach";
  title: string;
  subtitle: string;
  children: React.ReactNode;
};

function Section({ id, icon, who, title, subtitle, children }: SectionProps) {
  const badge =
    who === "ncc"
      ? { text: "NHÀ CUNG CẤP", bg: "#e7f0fb", fg: "#1d4ed8" }
      : { text: "KHÁCH HÀNG", bg: "#eaf7f0", fg: "#0f7a4d" };
  return (
    <section id={id} className="guide-section">
      <header className="guide-section-header">
        <div className="guide-section-icon">{icon}</div>
        <div>
          <span
            style={{
              display: "inline-block",
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: 0.4,
              padding: "2px 8px",
              borderRadius: 4,
              background: badge.bg,
              color: badge.fg,
              marginBottom: 4,
            }}
          >
            {badge.text}
          </span>
          <h2 className="guide-section-title">{title}</h2>
          <p className="guide-section-subtitle">{subtitle}</p>
        </div>
      </header>
      <div className="guide-section-body">{children}</div>
    </section>
  );
}

function Code({ lang, children }: { lang: string; children: string }) {
  return (
    <pre className="guide-code">
      <span className="guide-code-lang">{lang}</span>
      <code>{children}</code>
    </pre>
  );
}

const TOC = [
  { id: "overview", label: "1. Bản đồ tổng thể" },
  { id: "ncc-tunnel", label: "2. NCC — Tạo tunnel & hostname" },
  { id: "ncc-access", label: "3. NCC — Access & Service Token" },
  { id: "khach-sql", label: "4. Khách — Tài khoản SQL chỉ đọc" },
  { id: "khach-connector", label: "5. Khách — Cài connector" },
  { id: "khach-gui", label: "6. Khách — Gửi thông tin" },
  { id: "ncc-datasource", label: "7. NCC — Tạo datasource & test" },
  { id: "nghiem-thu", label: "8. Nghiệm thu" },
  { id: "su-co", label: "9. Khắc phục sự cố" },
];

export function CloudflareTunnelGuide() {
  return (
    <article className="guide-article">
      <header className="guide-article-header">
        <div className="guide-article-eyebrow">TRIỂN KHAI BẰNG CLOUDFLARE TUNNEL</div>
        <h1 className="guide-article-title">Kết nối SQL Server máy khách qua Cloudflare Tunnel</h1>
        <p className="guide-article-lead">
          Hướng dẫn <strong>cầm tay chỉ việc</strong>, đi tuần tự từng bước. Mỗi mục được dán nhãn{" "}
          <span style={{ color: "#1d4ed8", fontWeight: 700 }}>NHÀ CUNG CẤP</span> hoặc{" "}
          <span style={{ color: "#0f7a4d", fontWeight: 700 }}>KHÁCH HÀNG</span> để biết ai làm.
          Không cần biết lập trình — chỉ thao tác trên trang web Cloudflare, chạy vài lệnh
          được cho sẵn (copy &amp; dán), và điền form. Toàn bộ <strong>không mở cổng nào ra
          Internet</strong> và nền tảng chỉ <strong>đọc</strong> dữ liệu.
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

      {/* 1. Overview */}
      <Section
        id="overview"
        who="ncc"
        icon={<Map size={18} />}
        title="Bản đồ tổng thể — ai làm gì, theo thứ tự nào"
        subtitle="Đọc bảng này trước để hình dung toàn bộ hành trình"
      >
        <p>
          Ý tưởng: máy khách chạy một “đường ống” (tunnel) <em>chủ động quay ra ngoài</em> tới
          Cloudflare. Máy chủ nền tảng cũng nối vào Cloudflare và đi ngược qua đường ống đó để
          chạm tới SQL Server của khách. Không ai phải mở cổng tường lửa.
        </p>
        <table className="guide-table">
          <thead>
            <tr>
              <th>Thứ tự</th>
              <th>Ai làm</th>
              <th>Việc</th>
            </tr>
          </thead>
          <tbody>
            <tr><td>1</td><td><strong style={{ color: "#1d4ed8" }}>NCC</strong></td><td>Tạo Tunnel trên Cloudflare + khai báo hostname kiểu TCP → lấy <em>token cài đặt</em></td></tr>
            <tr><td>2</td><td><strong style={{ color: "#1d4ed8" }}>NCC</strong></td><td>Tạo Access Application + Service Token bảo vệ hostname</td></tr>
            <tr><td>3</td><td><strong style={{ color: "#1d4ed8" }}>NCC</strong></td><td>Gửi cho khách: token cài đặt + hostname; nhờ khách tạo tài khoản đọc</td></tr>
            <tr><td>4</td><td><strong style={{ color: "#0f7a4d" }}>Khách</strong></td><td>Bật chế độ đăng nhập SQL + tạo tài khoản chỉ đọc <code>qtct_readonly</code></td></tr>
            <tr><td>5</td><td><strong style={{ color: "#0f7a4d" }}>Khách</strong></td><td>Cài “connector” cloudflared bằng token (1 lệnh) → tunnel báo <em>Healthy</em></td></tr>
            <tr><td>6</td><td><strong style={{ color: "#0f7a4d" }}>Khách</strong></td><td>Gửi NCC: tên DB, username, mật khẩu (qua kênh bảo mật)</td></tr>
            <tr><td>7</td><td><strong style={{ color: "#1d4ed8" }}>NCC</strong></td><td>Bật broker + tạo datasource trong nền tảng + Kiểm tra kết nối</td></tr>
            <tr><td>8</td><td><strong style={{ color: "#1d4ed8" }}>NCC</strong></td><td>Kích hoạt, mở thử báo cáo, nghiệm thu</td></tr>
          </tbody>
        </table>
        <div className="guide-callout guide-callout--info">
          <strong>Có thể làm song song:</strong> bước 4 (tạo tài khoản SQL) bên khách không phụ
          thuộc bước 1–3 bên NCC, nên hai bên có thể làm cùng lúc để tiết kiệm thời gian.
        </div>
      </Section>

      {/* 2. NCC tunnel */}
      <Section
        id="ncc-tunnel"
        who="ncc"
        icon={<Cloud size={18} />}
        title="Bước 1 — Tạo Tunnel và khai báo hostname"
        subtitle="Làm hoàn toàn trên trang web Cloudflare Zero Trust — không cần code"
      >
        <Step no={1} title="Mở trang quản trị Cloudflare Zero Trust">
          <p>
            Vào <code>https://one.dash.cloudflare.com</code> → đăng nhập tài khoản tổ chức →
            menu trái chọn <strong>Networks → Tunnels</strong>.
          </p>
        </Step>
        <Step no={2} title="Tạo tunnel mới">
          <ul className="guide-bullet-list">
            <li>Bấm <strong>Create a tunnel</strong> → chọn loại <strong>Cloudflared</strong> → <strong>Next</strong>.</li>
            <li>Đặt tên gợi nhớ theo khách, ví dụ <code>qtct-khach-a</code> → <strong>Save tunnel</strong>.</li>
          </ul>
        </Step>
        <Step no={3} title="Sao chép token cài đặt (chưa cài vội)">
          <p>
            Màn hình hiện lệnh cài đặt cho Windows kèm một chuỗi token rất dài. <strong>Copy và
            lưu lại</strong> chuỗi lệnh này — sẽ gửi cho khách ở Bước 3. Tạm bấm <strong>Next</strong>.
          </p>
        </Step>
        <Step no={4} title="Khai báo Public Hostname kiểu TCP trỏ tới SQL Server">
          <p>Tại tab <strong>Public Hostname</strong> của tunnel, bấm <strong>Add a public hostname</strong> và điền:</p>
          <table className="guide-table">
            <thead><tr><th>Ô</th><th>Điền</th></tr></thead>
            <tbody>
              <tr><td>Subdomain</td><td><code>sql-khach-a</code></td></tr>
              <tr><td>Domain</td><td><code>tunnel.bcbode.com</code> (chọn trong danh sách)</td></tr>
              <tr><td>Type (Service)</td><td><strong>TCP</strong></td></tr>
              <tr><td>URL</td><td><code>localhost:1433</code></td></tr>
            </tbody>
          </table>
          <p>Bấm <strong>Save</strong>. Hostname đầy đủ sẽ là <code>sql-khach-a.tunnel.bcbode.com</code> — ghi nhớ để dùng sau.</p>
          <div className="guide-callout guide-callout--info">
            Nếu SQL Server của khách dùng cổng khác <code>1433</code> hoặc là named instance,
            đổi <code>localhost:1433</code> cho đúng cổng thực. Mỗi khách hàng dùng một subdomain
            riêng (vd <code>sql-khach-b</code>).
          </div>
        </Step>
      </Section>

      {/* 3. NCC access */}
      <Section
        id="ncc-access"
        who="ncc"
        icon={<KeyRound size={18} />}
        title="Bước 2 — Bảo vệ hostname bằng Access + Service Token"
        subtitle="Để chỉ duy nhất máy chủ nền tảng được phép đi qua đường ống"
      >
        <Step no={1} title="Tạo Service Token">
          <ul className="guide-bullet-list">
            <li>Menu trái: <strong>Access → Service Auth → Service Tokens</strong> → <strong>Create Service Token</strong>.</li>
            <li>Đặt tên (vd <code>qtct-khach-a</code>), chọn thời hạn → <strong>Generate token</strong>.</li>
            <li>
              Cloudflare hiện <strong>Client ID</strong> (dạng <code>xxxxx.access</code>) và{" "}
              <strong>Client Secret</strong>. <strong>Copy cả hai NGAY</strong> — Client Secret chỉ
              hiện một lần. Cất ở nơi an toàn (sẽ điền vào nền tảng ở Bước 7).
            </li>
          </ul>
        </Step>
        <Step no={2} title="Tạo Access Application gắn vào hostname">
          <ul className="guide-bullet-list">
            <li><strong>Access → Applications → Add an application</strong> → chọn <strong>Self-hosted</strong>.</li>
            <li>Application name: <code>QTCT SQL khách A</code>.</li>
            <li>Application domain: nhập đúng <code>sql-khach-a.tunnel.bcbode.com</code>.</li>
            <li>Sang phần Policies → tạo policy: Action = <strong>Service Auth</strong>, điều kiện <strong>Include → Service Token →</strong> chọn token vừa tạo ở trên → lưu Application.</li>
          </ul>
          <div className="guide-callout guide-callout--warning">
            <strong>Vì sao cần bước này?</strong> Hostname là công khai trên Internet. Access +
            Service Token đảm bảo <em>chỉ máy chủ nền tảng</em> (cầm đúng token) mới mở được kết
            nối qua đường ống; người ngoài chạm vào hostname sẽ bị chặn.
          </div>
        </Step>
        <Step no={3} title="Gửi cho khách hàng (Bước 3 của bản đồ)">
          <p>Gửi cho IT khách hàng <strong>2 thứ</strong> qua kênh liên lạc thông thường (không nhạy cảm):</p>
          <ul className="guide-bullet-list">
            <li>Chuỗi lệnh cài đặt connector (token cài đặt ở Bước 1.3).</li>
            <li>Hostname <code>sql-khach-a.tunnel.bcbode.com</code> và cổng SQL cần dùng (vd 1433).</li>
          </ul>
          <p>Đồng thời nhờ khách thực hiện Bước 4 (tạo tài khoản SQL chỉ đọc) bên dưới.</p>
        </Step>
      </Section>

      {/* 4. Khach SQL */}
      <Section
        id="khach-sql"
        who="khach"
        icon={<Database size={18} />}
        title="Bước 4 — Tạo tài khoản SQL Server chỉ đọc"
        subtitle="IT khách hàng làm trong SSMS — copy & dán, bấm Execute"
      >
        <Step no={1} title="Bật đăng nhập kiểu SQL + giao thức TCP/IP">
          <ul className="guide-bullet-list">
            <li>
              Mở <strong>SSMS</strong> → chuột phải tên máy chủ (instance) → <em>Properties →
              Security</em> → chọn <strong>“SQL Server and Windows Authentication mode”</strong> →
              OK → <strong>khởi động lại dịch vụ SQL Server</strong>.
            </li>
            <li>
              Mở <strong>SQL Server Configuration Manager</strong> → <em>SQL Server Network
              Configuration → Protocols → TCP/IP</em> → đặt thành <strong>Enabled</strong>
              (SQL Express thường tắt mặc định) → khởi động lại dịch vụ.
            </li>
          </ul>
        </Step>
        <Step no={2} title="Tạo tài khoản chỉ đọc (chạy trong SSMS bằng quyền quản trị)">
          <p>Thay 2 chỗ <code>&lt;...&gt;</code> rồi dán toàn bộ và bấm <strong>Execute</strong>:</p>
          <Code lang="SQL">{`-- (A) Tạo login cấp server
USE [master];
GO
CREATE LOGIN [qtct_readonly]
    WITH PASSWORD = N'<MẬT_KHẨU_MẠNH_NGẪU_NHIÊN>',
         CHECK_POLICY = ON;
GO

-- (B) Tạo user trong DB kế toán
USE [<TÊN_DB_KE_TOAN>];
GO
CREATE USER [qtct_readonly] FOR LOGIN [qtct_readonly];
GO

-- (C) Cho phép ĐỌC toàn bộ bảng/view
ALTER ROLE [db_datareader] ADD MEMBER [qtct_readonly];
GO

-- (D) Chặn tuyệt đối mọi thao tác ghi
DENY INSERT, UPDATE, DELETE TO [qtct_readonly];
GO

-- (E) Cho phép chạy các stored procedure sinh Báo cáo tài chính (MISA)
GRANT EXECUTE ON OBJECT::dbo.Proc_GL_SelectAll_FRReportList   TO [qtct_readonly];
GRANT EXECUTE ON OBJECT::dbo.Proc_GL_CreateFRReportDetail     TO [qtct_readonly];
GRANT EXECUTE ON OBJECT::dbo.Proc_GL_CreateFRF01ReportDetail  TO [qtct_readonly];
GO`}</Code>
        </Step>
        <Step no={3} title="Kiểm tra nhanh quyền">
          <p>Đăng nhập lại SSMS bằng chính <code>qtct_readonly</code> và chạy:</p>
          <Code lang="SQL">{`SELECT TOP 1 * FROM sys.objects;          -- phải chạy được (đọc OK)
INSERT INTO <một_bảng> DEFAULT VALUES;      -- phải BÁO LỖI permission denied (đúng)`}</Code>
        </Step>
      </Section>

      {/* 5. Khach connector */}
      <Section
        id="khach-connector"
        who="khach"
        icon={<Plug size={18} />}
        title="Bước 5 — Cài connector cloudflared bằng token"
        subtitle="Chỉ một lệnh — dán token NCC gửi, connector chạy nền như một dịch vụ Windows"
      >
        <Step no={1} title="Tải cloudflared (nếu lệnh cài chưa tự tải)">
          <p>
            Cài trên một máy Windows trong mạng truy cập được SQL Server (thường là chính máy chạy
            SQL). Tải bản Windows 64-bit tại trang Cloudflare:
          </p>
          <Code lang="link">{`https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/`}</Code>
        </Step>
        <Step no={2} title="Chạy lệnh cài đặt NCC đã gửi (PowerShell với quyền Administrator)">
          <p>
            Mở <strong>PowerShell (Run as administrator)</strong>, dán đúng chuỗi lệnh NCC gửi.
            Dạng của nó như sau (phần <code>eyJ…</code> là token, NCC sẽ thay sẵn cho bạn):
          </p>
          <Code lang="PowerShell">{`cloudflared.exe service install eyJhIjoiXXXXXXXX...token-rat-dai...`}</Code>
          <p>Lệnh này tự cài cloudflared thành <strong>dịch vụ Windows</strong>, tự khởi động cùng máy.</p>
        </Step>
        <Step no={3} title="Xác nhận tunnel khỏe mạnh">
          <ul className="guide-bullet-list">
            <li>Báo NCC kiểm tra trên Cloudflare: tunnel hiện trạng thái <strong>Healthy</strong> (màu xanh).</li>
            <li>Kiểm tra dịch vụ chạy: mở <em>Services</em> (services.msc) → thấy <code>Cloudflared</code> đang <strong>Running</strong>.</li>
          </ul>
          <div className="guide-callout guide-callout--info">
            Bạn <strong>không</strong> cần chỉnh sửa file cấu hình nào — mọi định tuyến (hostname →
            cổng 1433) đã được NCC khai báo sẵn trên Cloudflare ở Bước 1.
          </div>
        </Step>
      </Section>

      {/* 6. Khach gui */}
      <Section
        id="khach-gui"
        who="khach"
        icon={<Send size={18} />}
        title="Bước 6 — Gửi thông tin đăng nhập SQL cho NCC"
        subtitle="Qua kênh bảo mật — tuyệt đối không gửi mật khẩu qua email/chat thường"
      >
        <table className="guide-table">
          <thead><tr><th>Thông tin</th><th>Giá trị</th></tr></thead>
          <tbody>
            <tr><td>Tên database kế toán</td><td>&lt;TÊN_DB_KE_TOAN&gt;</td></tr>
            <tr><td>Username</td><td><code>qtct_readonly</code></td></tr>
            <tr><td>Mật khẩu</td><td>(mật khẩu đã đặt ở Bước 4)</td></tr>
            <tr><td>Cổng SQL</td><td><code>1433</code> (hoặc cổng thực)</td></tr>
          </tbody>
        </table>
        <div className="guide-callout guide-callout--warning">
          <KeyRound size={14} style={{ verticalAlign: "-2px", marginRight: 4 }} />
          <strong>Mật khẩu:</strong> dùng công cụ chia sẻ bí mật một lần (one-time secret link)
          hoặc đọc trực tiếp qua điện thoại. Hostname và Client ID không nhạy cảm, nhưng mật khẩu
          và Client Secret thì có — luôn gửi qua kênh an toàn.
        </div>
      </Section>

      {/* 7. NCC datasource */}
      <Section
        id="ncc-datasource"
        who="ncc"
        icon={<Server size={18} />}
        title="Bước 7 — Tạo kết nối trong nền tảng & kiểm tra"
        subtitle="Bật broker, điền form datasource loại Cloudflare Tunnel, rồi test"
      >
        <Step no={1} title="Bật broker cf-access (một lần cho mỗi máy chủ)">
          <p>Trên máy chủ nền tảng, chạy lệnh sau để dịch vụ trung gian bắt đầu lắng nghe các tunnel:</p>
          <Code lang="Shell">{`docker compose -f infra/docker/docker-compose.yml up -d cf-access`}</Code>
          <p>Lần đầu sẽ mất ít phút để dựng image (có cài sẵn cloudflared).</p>
        </Step>
        <Step no={2} title="Tạo datasource trong giao diện">
          <p>Vào <strong>Cấu hình → Nguồn dữ liệu</strong> → chọn đúng khách hàng → <strong>+ Thêm kết nối</strong>. Ở ô <strong>Loại kết nối</strong> chọn <strong>Cloudflare Tunnel</strong>, rồi điền:</p>
          <table className="guide-table">
            <thead><tr><th>Ô</th><th>Điền</th></tr></thead>
            <tbody>
              <tr><td>Tên kết nối</td><td>vd <code>MATECH – SQL kế toán</code></td></tr>
              <tr><td>Database</td><td>tên DB khách gửi ở Bước 6</td></tr>
              <tr><td>Tunnel hostname</td><td><code>sql-khach-a.tunnel.bcbode.com</code></td></tr>
              <tr><td>Access Client ID</td><td>Client ID ở Bước 2.1 (<code>xxxxx.access</code>)</td></tr>
              <tr><td>Access Token Secret</td><td>Client Secret ở Bước 2.1</td></tr>
              <tr><td>Port</td><td><code>1433</code> (cổng SQL thực của khách)</td></tr>
              <tr><td>Username / Mật khẩu</td><td><code>qtct_readonly</code> / mật khẩu khách gửi</td></tr>
            </tbody>
          </table>
          <p>Bấm <strong>Lưu kết nối</strong>.</p>
        </Step>
        <Step no={3} title="Đợi rồi Kiểm tra kết nối">
          <div className="guide-callout guide-callout--warning">
            Với Cloudflare Tunnel, hệ thống cần <strong>~30 giây</strong> sau khi lưu để dựng
            đường nối. Vì vậy nút <em>Kiểm tra kết nối</em> chỉ chạy được <strong>sau khi đã
            lưu</strong> — không có chế độ test trước khi lưu.
          </div>
          <p>
            Sau ~30s, mở lại datasource → bấm <strong>Kiểm tra kết nối</strong>. Kết quả mong đợi:
            <strong> “✓ Kết nối thành công”</strong> (hệ thống chạy <code>SELECT 1</code>).
          </p>
        </Step>
      </Section>

      {/* 8. Nghiem thu */}
      <Section
        id="nghiem-thu"
        who="ncc"
        icon={<CheckCircle2 size={18} />}
        title="Bước 8 — Kích hoạt & nghiệm thu"
        subtitle="Xác nhận đọc được dữ liệu thật từ đầu đến cuối"
      >
        <Step no={1} title="Kích hoạt datasource">
          <p>Bấm <strong>Kích hoạt</strong> để datasource chuyển sang trạng thái <strong>● Đang dùng</strong>. Mỗi khách chỉ một kết nối active tại một thời điểm.</p>
        </Step>
        <Step no={2} title="Mở một báo cáo thật">
          <p>Vào một module báo cáo (vd Báo cáo tài chính hoặc Dòng tiền) và mở một báo cáo. Nếu số liệu hiển thị đúng → kết nối end-to-end đã thông suốt.</p>
        </Step>
        <div className="guide-callout guide-callout--info">
          <strong>Tiêu chí hoàn tất:</strong> Kiểm tra kết nối OK ✓ &nbsp;+&nbsp; ít nhất một báo
          cáo render đúng số ✓ &nbsp;+&nbsp; datasource ở trạng thái “Đang dùng” ✓.
        </div>
      </Section>

      {/* 9. Su co */}
      <Section
        id="su-co"
        who="ncc"
        icon={<Wrench size={18} />}
        title="Khắc phục sự cố thường gặp"
        subtitle="Triệu chứng và cách xử lý nhanh"
      >
        <table className="guide-table">
          <thead><tr><th>Triệu chứng</th><th>Nguyên nhân & cách xử lý</th></tr></thead>
          <tbody>
            <tr><td>Test báo <em>timeout</em> ngay sau khi lưu</td><td>Đường nối chưa kịp dựng — đợi đủ ~30 giây rồi thử lại. Kiểm tra log <code>cf-access</code> thấy dòng “start listener … 0.0.0.0:&lt;cổng&gt;”.</td></tr>
            <tr><td>Tunnel không <em>Healthy</em> trên Cloudflare</td><td>Connector phía khách chưa chạy — kiểm tra dịch vụ <code>Cloudflared</code> trong services.msc, hoặc token cài đặt sai/hết hạn.</td></tr>
            <tr><td>Test báo <code>Login failed</code></td><td>Đường ống đã thông nhưng sai tài khoản SQL — kiểm tra username/mật khẩu, hoặc SQL chưa bật Mixed Mode (Bước 4.1).</td></tr>
            <tr><td><code>permission denied</code> khi chạy báo cáo</td><td>Thiếu <code>GRANT EXECUTE</code> (mục E ở Bước 4.2), hoặc đang trỏ sai database.</td></tr>
            <tr><td>cloudflared phía NCC thoát liên tục (trong log)</td><td>Sai Client ID/Secret, hoặc Access Application/policy chưa cho phép service token (Bước 2).</td></tr>
          </tbody>
        </table>
        <div className="guide-callout guide-callout--info">
          Tài liệu kỹ thuật chi tiết (vận hành phía máy chủ, cơ chế broker): xem{" "}
          <code>docs/onboarding/cloudflare-tunnel-server-setup.md</code> và{" "}
          <code>docs/onboarding/trien-khai-csdl-may-khach.md</code>.
        </div>
      </Section>

      <footer className="guide-article-footer">
        Mọi thắc mắc khi triển khai, liên hệ đội kỹ thuật QuanTriTaiChinh.
      </footer>
    </article>
  );
}
