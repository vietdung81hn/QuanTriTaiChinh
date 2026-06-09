import {
  ShieldCheck,
  Database,
  Network,
  KeyRound,
  Send,
  Wrench,
  RefreshCw,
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

function Code({ lang, children }: { lang: string; children: string }) {
  return (
    <pre className="guide-code">
      <span className="guide-code-lang">{lang}</span>
      <code>{children}</code>
    </pre>
  );
}

const TOC = [
  { id: "overview", label: "1. Tổng quan & nguyên tắc" },
  { id: "account", label: "2. Tạo tài khoản chỉ đọc" },
  { id: "tunnel", label: "3. Kênh kết nối an toàn" },
  { id: "submit", label: "4. Gửi thông tin kết nối" },
  { id: "troubleshoot", label: "5. Khắc phục sự cố" },
  { id: "maintenance", label: "6. Bảo trì & thu hồi" },
];

export function DatasourceSetupGuide() {
  return (
    <article className="guide-article">
      <header className="guide-article-header">
        <div className="guide-article-eyebrow">HƯỚNG DẪN DÀNH CHO IT KHÁCH HÀNG</div>
        <h1 className="guide-article-title">Kết nối CSDL kế toán an toàn</h1>
        <p className="guide-article-lead">
          Hướng dẫn này giúp bộ phận IT của quý khách cho phép nền tảng đọc dữ liệu báo cáo từ
          SQL Server kế toán theo cách an toàn nhất: <strong>chỉ cấp quyền đọc</strong> và{" "}
          <strong>không mở bất kỳ cổng nào ra Internet</strong>. Quy trình gồm 3 bước — tạo tài
          khoản chỉ đọc, dựng kênh kết nối mã hóa, và gửi thông tin cho nhà cung cấp.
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
        icon={<ShieldCheck size={18} />}
        title="Tổng quan & nguyên tắc bảo mật"
        subtitle="Cam kết hai chiều giữa nền tảng và cơ sở dữ liệu của quý khách"
      >
        <p>
          Nền tảng chạy trên máy chủ của nhà cung cấp, còn SQL Server kế toán nằm tại hạ tầng
          của quý khách. Để kết nối an toàn, chúng tôi tuân thủ 5 nguyên tắc sau:
        </p>
        <table className="guide-table">
          <thead>
            <tr>
              <th>Nguyên tắc</th>
              <th>Ý nghĩa</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Chỉ đọc</strong></td>
              <td>Tài khoản nền tảng chỉ có quyền <code>SELECT</code> và chạy đúng vài stored procedure báo cáo. Không INSERT/UPDATE/DELETE.</td>
            </tr>
            <tr>
              <td><strong>Không mở cổng inbound</strong></td>
              <td>Quý khách không cần NAT/forward cổng 1433. Một agent nhỏ chủ động quay ra ngoài (outbound 443) tạo kênh mã hóa.</td>
            </tr>
            <tr>
              <td><strong>Mã hóa đầu–cuối</strong></td>
              <td>Toàn bộ lưu lượng đi trong tunnel mã hóa (WireGuard/TLS).</td>
            </tr>
            <tr>
              <td><strong>Mật khẩu được mã hóa</strong></td>
              <td>Nền tảng lưu mật khẩu bằng AES‑256‑GCM, khóa nằm ngoài cơ sở dữ liệu, không bao giờ lộ trong log hay phản hồi API.</td>
            </tr>
            <tr>
              <td><strong>Thu hồi tức thì</strong></td>
              <td>Quý khách có thể vô hiệu tài khoản hoặc tắt tunnel để cắt truy cập bất cứ lúc nào.</td>
            </tr>
          </tbody>
        </table>
        <div className="guide-callout guide-callout--info">
          <strong>Tóm tắt 3 bước:</strong> (1) tạo login SQL chỉ đọc → (2) dựng kênh kết nối
          Tailscale hoặc Cloudflare Tunnel → (3) gửi thông tin kết nối qua kênh bảo mật.
        </div>
      </Section>

      {/* 2. Account */}
      <Section
        id="account"
        icon={<Database size={18} />}
        title="Bước 1 — Tạo tài khoản SQL Server chỉ đọc"
        subtitle="Một login riêng cho nền tảng, chỉ quyền đọc và chạy proc báo cáo"
      >
        <Step no={1} title="Kiểm tra điều kiện tiên quyết">
          <ul className="guide-bullet-list">
            <li>
              SQL Server bật <strong>SQL Server Authentication</strong> (Mixed Mode):{" "}
              <em>SSMS → chuột phải instance → Properties → Security</em> → chọn “SQL Server and
              Windows Authentication mode” → khởi động lại dịch vụ.
            </li>
            <li>
              Giao thức <strong>TCP/IP đang bật</strong>: <em>SQL Server Configuration Manager →
              Protocols → TCP/IP = Enabled</em> (SQL Express thường tắt mặc định).
            </li>
          </ul>
        </Step>

        <Step no={2} title="Tạo login chỉ đọc (chạy trong SSMS bằng tài khoản quản trị)">
          <p>Thay 2 chỗ <code>&lt;...&gt;</code> rồi chạy toàn bộ script:</p>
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

-- (C) Quyền ĐỌC trên toàn bộ bảng/view
ALTER ROLE [db_datareader] ADD MEMBER [qtct_readonly];
GO

-- (D) Chặn tuyệt đối mọi thao tác ghi trực tiếp
DENY INSERT, UPDATE, DELETE TO [qtct_readonly];
GO

-- (E) Cho phép chạy các stored procedure sinh báo cáo tài chính
GRANT EXECUTE ON OBJECT::dbo.Proc_GL_SelectAll_FRReportList   TO [qtct_readonly];
GRANT EXECUTE ON OBJECT::dbo.Proc_GL_CreateFRReportDetail     TO [qtct_readonly];
GRANT EXECUTE ON OBJECT::dbo.Proc_GL_CreateFRF01ReportDetail  TO [qtct_readonly];
GO`}</Code>
          <ul className="guide-bullet-list">
            <li><code>db_datareader</code> cho phép đọc mọi bảng/view (báo cáo dòng tiền, công nợ đọc trực tiếp từ các view như <code>View_CAReceiptPayment</code>).</li>
            <li><code>DENY INSERT/UPDATE/DELETE</code> đảm bảo tài khoản không bao giờ sửa được dữ liệu kế toán.</li>
            <li>3 stored procedure ở mục (E) là thủ tục MISA dựng sẵn để sinh Báo cáo tài chính (B01, B02, B03, F01).</li>
          </ul>
          <div className="guide-callout guide-callout--info">
            <strong>Vì sao có GRANT EXECUTE mà vẫn là “chỉ đọc”?</strong> Các proc{" "}
            <code>Create…ReportDetail</code> có thể ghi vào <em>bảng báo cáo nội bộ của MISA</em>{" "}
            qua cơ chế ownership chaining — đây là hành vi gốc của MISA, không phải ghi tùy tiện
            vào sổ sách, và tài khoản vẫn không được cấp quyền ghi trực tiếp.
          </div>
        </Step>

        <Step no={3} title="Kiểm tra nhanh quyền">
          <p>Đăng nhập SSMS bằng chính <code>qtct_readonly</code> và chạy:</p>
          <Code lang="SQL">{`SELECT TOP 1 * FROM sys.objects;            -- phải chạy được (đọc OK)
INSERT INTO <một_bảng> DEFAULT VALUES;       -- phải BÁO LỖI permission denied (đúng)`}</Code>
        </Step>

        <div className="guide-callout guide-callout--warning">
          <strong>Tùy chọn siết chặt hơn:</strong> nếu chính sách không cho dùng{" "}
          <code>db_datareader</code> (đọc toàn DB), có thể thay mục (C) bằng <code>GRANT
          SELECT</code> trên từng view/bảng cụ thể — liên hệ nhà cung cấp để nhận danh sách tối
          thiểu.
        </div>
      </Section>

      {/* 3. Tunnel */}
      <Section
        id="tunnel"
        icon={<Network size={18} />}
        title="Bước 2 — Thiết lập kênh kết nối an toàn"
        subtitle="Chọn MỘT trong hai phương án — đều không cần mở cổng inbound"
      >
        <h3 className="guide-h3">Phương án A — Tailscale (khuyến nghị)</h3>
        <p>
          Tailscale tạo mạng riêng ảo (WireGuard) giữa máy quý khách và máy chủ nền tảng. Đơn
          giản nhất cho kết nối TCP tới SQL Server.
        </p>
        <Step no={1} title="Cài Tailscale">
          <p>
            Cài trên một máy Windows trong mạng có thể truy cập SQL Server (thường là chính máy
            chạy SQL Server): tải tại <code>https://tailscale.com/download</code>.
          </p>
        </Step>
        <Step no={2} title="Đăng nhập & khởi động (PowerShell Administrator)">
          <Code lang="PowerShell">{`tailscale up`}</Code>
          <p>Đăng nhập bằng tài khoản Tailscale tạo riêng cho dự án.</p>
        </Step>
        <Step no={3} title="Lấy địa chỉ Tailscale của máy">
          <Code lang="PowerShell">{`tailscale ip -4`}</Code>
          <p>Kết quả dạng <code>100.x.y.z</code> — đây là <code>server_host</code> gửi cho nhà cung cấp.</p>
        </Step>
        <Step no={4} title="Chia sẻ máy cho tổ chức nhà cung cấp (node sharing)">
          <p>
            Trong bảng điều khiển Tailscale: chọn máy → <em>Share</em> → gửi link cho nhà cung cấp.
            Nhờ đó chỉ duy nhất máy chủ nền tảng thấy được máy SQL của quý khách. Nhà cung cấp sẽ
            đặt ACL chỉ cho phép truy cập đúng cổng <code>1433</code>.
          </p>
        </Step>
        <div className="guide-callout guide-callout--info">
          Nếu SQL Server chỉ lắng nghe trên <code>127.0.0.1</code>, hãy bật lắng nghe trên IP của
          máy (TCP/IP → IP Addresses → IPAll → TCP Port = 1433) để Tailscale chuyển tiếp được.
        </div>

        <h3 className="guide-h3">Phương án B — Cloudflare Tunnel (cloudflared)</h3>
        <p>Dùng khi quý khách đã quen hệ sinh thái Cloudflare. Cũng không mở cổng inbound.</p>
        <Step no={1} title="Cài cloudflared & đăng nhập">
          <Code lang="PowerShell">{`cloudflared tunnel login
cloudflared tunnel create qtct-khach-a`}</Code>
        </Step>
        <Step no={2} title="Cấu hình ingress kiểu TCP trỏ tới SQL Server (config.yml)">
          <Code lang="YAML">{`tunnel: <TUNNEL_ID>
credentials-file: C:\\Users\\<user>\\.cloudflared\\<TUNNEL_ID>.json
ingress:
  - hostname: sql-khach-a.tunnel.bcbode.com
    service: tcp://localhost:1433
  - service: http_status:404`}</Code>
        </Step>
        <Step no={3} title="Chạy tunnel như Windows Service">
          <Code lang="PowerShell">{`cloudflared service install`}</Code>
          <p>
            Phía máy chủ, nhà cung cấp mở kết nối bằng <code>cloudflared access tcp</code> (có
            Service Token bảo vệ). Quý khách chỉ cần báo hostname đã tạo.
          </p>
        </Step>
      </Section>

      {/* 4. Submit */}
      <Section
        id="submit"
        icon={<Send size={18} />}
        title="Bước 3 — Gửi thông tin kết nối"
        subtitle="Điền bảng và gửi qua kênh bảo mật"
      >
        <table className="guide-table">
          <thead>
            <tr>
              <th>Trường</th>
              <th>Giá trị</th>
              <th>Ghi chú</th>
            </tr>
          </thead>
          <tbody>
            <tr><td><code>name</code></td><td>Tên gợi nhớ</td><td>vd “MATECH – SQL kế toán”</td></tr>
            <tr><td><code>server_host</code></td><td><code>100.x.y.z</code> hoặc hostname tunnel</td><td>Lấy ở Bước 2</td></tr>
            <tr><td><code>port</code></td><td><code>1433</code></td><td>Hoặc cổng thực tế của instance</td></tr>
            <tr><td><code>instance_name</code></td><td>(trống nếu mặc định)</td><td>vd <code>SQLEXPRESS</code> nếu named instance</td></tr>
            <tr><td><code>database_name</code></td><td>&lt;TÊN_DB_KE_TOAN&gt;</td><td>Tên DB kế toán</td></tr>
            <tr><td><code>username</code></td><td><code>qtct_readonly</code></td><td>Tài khoản ở Bước 1</td></tr>
            <tr><td><code>password</code></td><td>Mật khẩu đã đặt</td><td><strong>Gửi tách riêng, kênh bảo mật</strong></td></tr>
            <tr><td><code>encrypt_connection</code></td><td><code>true</code></td><td>Luôn bật</td></tr>
            <tr><td><code>trust_server_certificate</code></td><td><code>true</code> nếu cert self‑signed nội bộ</td><td>Qua tunnel vẫn an toàn vì đường truyền đã mã hóa</td></tr>
          </tbody>
        </table>
        <div className="guide-callout guide-callout--warning">
          <KeyRound size={14} style={{ verticalAlign: "-2px", marginRight: 4 }} />
          <strong>Cảnh báo về mật khẩu:</strong> KHÔNG gửi qua email/chat thông thường. Dùng công
          cụ chia sẻ bí mật một lần (one‑time secret link) hoặc đọc trực tiếp qua điện thoại. Mật
          khẩu được mã hóa ngay khi nhận và không bao giờ xuất hiện trong log, báo cáo hay phản
          hồi API.
        </div>
        <p>
          Sau khi nhận, nhà cung cấp bấm <strong>“Kiểm tra kết nối”</strong> trong màn hình cấu
          hình datasource; hệ thống chạy <code>SELECT 1</code> để xác nhận thông suốt rồi mới lưu.
        </p>
      </Section>

      {/* 5. Troubleshoot */}
      <Section
        id="troubleshoot"
        icon={<Wrench size={18} />}
        title="Khắc phục sự cố thường gặp"
        subtitle="Triệu chứng và cách xử lý nhanh"
      >
        <table className="guide-table">
          <thead>
            <tr>
              <th>Triệu chứng</th>
              <th>Nguyên nhân & cách xử lý</th>
            </tr>
          </thead>
          <tbody>
            <tr><td><code>Login failed for user 'qtct_readonly'</code></td><td>Sai mật khẩu, hoặc chưa bật Mixed Mode (Bước 1.1).</td></tr>
            <tr><td><code>permission denied</code> khi chạy báo cáo</td><td>Thiếu <code>GRANT EXECUTE</code> mục (E), hoặc dùng sai DB.</td></tr>
            <tr><td>Kết nối timeout</td><td>TCP/IP chưa bật, hoặc tunnel chưa chạy. Kiểm tra <code>tailscale status</code> / dịch vụ <code>cloudflared</code>.</td></tr>
            <tr><td>Đổi được số liệu?</td><td>Không thể — <code>DENY</code> đã chặn. Test bằng lệnh ở Bước 1.3.</td></tr>
            <tr><td><code>No supported ODBC driver</code></td><td>Lỗi phía máy chủ nền tảng, không liên quan máy khách.</td></tr>
          </tbody>
        </table>
      </Section>

      {/* 6. Maintenance */}
      <Section
        id="maintenance"
        icon={<RefreshCw size={18} />}
        title="Bảo trì & thu hồi quyền"
        subtitle="Đổi mật khẩu, tạm ngắt và thu hồi vĩnh viễn"
      >
        <ul className="guide-bullet-list">
          <li>
            <strong>Đổi mật khẩu định kỳ:</strong>{" "}
            <code>ALTER LOGIN [qtct_readonly] WITH PASSWORD = N'&lt;MỚI&gt;';</code> rồi báo nhà
            cung cấp cập nhật.
          </li>
          <li>
            <strong>Tạm ngắt truy cập:</strong> tắt dịch vụ Tailscale/cloudflared, hoặc{" "}
            <code>ALTER LOGIN [qtct_readonly] DISABLE;</code>.
          </li>
          <li>
            <strong>Thu hồi vĩnh viễn:</strong>
          </li>
        </ul>
        <Code lang="SQL">{`USE [<TÊN_DB_KE_TOAN>]; DROP USER  [qtct_readonly];
USE [master];          DROP LOGIN [qtct_readonly];`}</Code>
        <div className="guide-callout guide-callout--info">
          <strong>Kiểm toán:</strong> mọi truy cập có thể giám sát qua SQL Server Audit phía quý
          khách; phía nền tảng ghi nhật ký mọi lần chọn ngữ cảnh tenant.
        </div>
      </Section>

      <footer className="guide-article-footer">
        Mọi thắc mắc khi triển khai, liên hệ đội kỹ thuật QuanTriTaiChinh.
      </footer>
    </article>
  );
}
