import { Eye, EyeOff, LockKeyhole, Mail, TrendingUp } from "lucide-react";
import { FormEvent, useState } from "react";

import { ApiError, CurrentUser, login, me, verifyOtp } from "../../lib/api";

type Props = {
  onAuthenticated: (user: CurrentUser) => void;
};

export function AuthFlow({ onAuthenticated }: Props) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [otp, setOtp] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  function validateLogin(): boolean {
    let valid = true;
    if (!email.trim()) {
      setEmailError("Vui lòng nhập email");
      valid = false;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setEmailError("Email không hợp lệ");
      valid = false;
    } else {
      setEmailError(null);
    }
    if (!password) {
      setPasswordError("Vui lòng nhập mật khẩu");
      valid = false;
    } else {
      setPasswordError(null);
    }
    return valid;
  }

  async function submitLogin(event: FormEvent) {
    event.preventDefault();
    if (!validateLogin()) return;
    setLoading(true);
    setError(null);
    try {
      const response = await login(email, password);
      if (response.mfa_required && response.challenge_id) {
        setChallengeId(response.challenge_id);
      } else {
        onAuthenticated(await me());
      }
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401 || err.status === 422) {
          setError("Email hoặc mật khẩu không đúng.");
        } else if (err.status === 429) {
          setError("Quá nhiều lần thử. Vui lòng đợi một lúc rồi thử lại.");
        } else {
          setError("Đăng nhập thất bại. Vui lòng thử lại.");
        }
      } else {
        setError("Đăng nhập thất bại. Vui lòng thử lại.");
      }
    } finally {
      setLoading(false);
    }
  }

  async function submitOtp(event: FormEvent) {
    event.preventDefault();
    if (!challengeId) return;
    setLoading(true);
    setError(null);
    try {
      await verifyOtp(challengeId, otp);
      onAuthenticated(await me());
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 422)) {
        setError("Mã OTP không đúng hoặc đã hết hạn.");
      } else {
        setError("Xác thực OTP thất bại. Vui lòng thử lại.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-panel">
        {/* Brand */}
        <div className="auth-brand">
          <div className="auth-brand-icon">
            <TrendingUp size={20} />
          </div>
          <span className="auth-brand-name">QuanTriTaiChinh</span>
        </div>

        {challengeId ? (
          <>
            <div className="auth-heading">
              <h1 className="auth-title">Xác thực OTP</h1>
              <p className="auth-subtitle">Nhập mã xác thực đã được gửi đến email của bạn</p>
            </div>
            <form onSubmit={submitOtp} className="auth-form" noValidate>
              <div className="auth-field">
                <label htmlFor="auth-otp" className="auth-label">Mã xác thực</label>
                <div className="auth-input-row">
                  <Mail size={16} className="auth-input-icon" />
                  <input
                    id="auth-otp"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    placeholder="Nhập mã OTP"
                    autoComplete="one-time-code"
                  />
                </div>
              </div>
              {error && <div className="auth-error">{error}</div>}
              <button type="submit" className="auth-submit-btn" disabled={loading}>
                {loading ? "Đang xác thực..." : "Xác nhận"}
              </button>
            </form>
          </>
        ) : (
          <>
            <div className="auth-heading">
              <h1 className="auth-title">Đăng nhập</h1>
              <p className="auth-subtitle">Đăng nhập để quản lý tài chính doanh nghiệp</p>
            </div>
            <form onSubmit={submitLogin} className="auth-form" noValidate>
              <div className="auth-field">
                <label htmlFor="auth-email" className="auth-label">Email đăng nhập</label>
                <div className={`auth-input-row${emailError ? " auth-input-row--error" : ""}`}>
                  <Mail size={16} className="auth-input-icon" />
                  <input
                    id="auth-email"
                    type="email"
                    placeholder="Nhập email của bạn"
                    value={email}
                    onChange={(e) => { setEmail(e.target.value); setEmailError(null); }}
                    autoComplete="email"
                  />
                </div>
                {emailError && <span className="auth-field-error">{emailError}</span>}
              </div>

              <div className="auth-field">
                <div className="auth-label-row">
                  <label htmlFor="auth-password" className="auth-label">Mật khẩu</label>
                  <a href="#" className="auth-forgot" onClick={(e) => e.preventDefault()}>
                    Quên mật khẩu?
                  </a>
                </div>
                <div className={`auth-input-row${passwordError ? " auth-input-row--error" : ""}`}>
                  <LockKeyhole size={16} className="auth-input-icon" />
                  <input
                    id="auth-password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Nhập mật khẩu"
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); setPasswordError(null); }}
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    className="auth-eye-btn"
                    onClick={() => setShowPassword((s) => !s)}
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {passwordError && <span className="auth-field-error">{passwordError}</span>}
              </div>

              {error && <div className="auth-error">{error}</div>}

              <button type="submit" className="auth-submit-btn" disabled={loading}>
                {loading ? "Đang đăng nhập..." : "Đăng nhập"}
              </button>
            </form>
          </>
        )}

        <p className="auth-footer-text">
          © 2026 QuanTriTaiChinh. Nền tảng quản trị tài chính doanh nghiệp.
        </p>
      </div>
    </main>
  );
}
