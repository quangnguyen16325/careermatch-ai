import { useUiCopy } from "../../../../shared/i18n/uiCopy";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

import {
  forgotPassword,
  mapAuthApiError,
  resendVerification,
  resetPassword,
  verifyEmail,
} from "../../../auth/authApi";

/* =========================================================
   TYPES
========================================================= */

export type RecoveryMode = "forgot" | "resend";

export type TokenMode = "verify" | "reset";

interface AuthShellProps {
  children: ReactNode;
}

interface StudentRecoveryPageProps {
  mode: RecoveryMode;
}

interface StudentTokenPageProps {
  mode: TokenMode;
  token: string | null;
}

/* =========================================================
   STYLES
========================================================= */

const styles = `
.cm-auth-page {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 32px 18px;
  background: #F8FAFC;
  color: #153B65;
  font-family: Roboto, Arial, sans-serif;
}

.cm-auth-card {
  width: min(100%, 480px);
  padding: 36px;
  border: 1px solid #E2E8F0;
  border-radius: 20px;
  background: #FFFFFF;
  box-shadow: 0 18px 50px rgba(21, 59, 101, 0.08);
}

.cm-auth-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 30px;
  font-size: 18px;
  font-weight: 800;
  letter-spacing: -0.3px;
}

.cm-auth-mark {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: 12px;
  background: #153B65;
  color: #FFFFFF;
  font-weight: 800;
}

.cm-auth-eyebrow {
  margin: 0 0 9px;
  color: #2563EB;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 1.2px;
  text-transform: uppercase;
}

.cm-auth-title {
  margin: 0 0 12px;
  font-size: 28px;
  line-height: 1.2;
  letter-spacing: -0.7px;
}

.cm-auth-description {
  margin: 0 0 26px;
  color: #64748B;
  font-size: 14px;
  line-height: 1.65;
}

.cm-auth-label {
  display: block;
  margin: 0 0 8px;
  color: #334155;
  font-size: 13px;
  font-weight: 700;
}

.cm-auth-input {
  box-sizing: border-box;
  width: 100%;
  height: 48px;
  margin-bottom: 18px;
  padding: 0 14px;
  border: 1px solid #CBD5E1;
  border-radius: 10px;
  background: #FFFFFF;
  color: #0F172A;
  font: inherit;
  outline: none;
  transition: border-color 0.2s, box-shadow 0.2s;
}

.cm-auth-input:focus {
  border-color: #2563EB;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
}

.cm-auth-input:disabled {
  background: #F1F5F9;
  cursor: not-allowed;
}

.cm-auth-button {
  width: 100%;
  min-height: 48px;
  padding: 12px 18px;
  border: 0;
  border-radius: 10px;
  background: #2563EB;
  color: #FFFFFF;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.2s, opacity 0.2s;
}

.cm-auth-button:hover:not(:disabled) {
  background: #1D4ED8;
}

.cm-auth-button:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.cm-auth-message {
  margin: 0 0 18px;
  padding: 12px 14px;
  border-radius: 10px;
  font-size: 13px;
  line-height: 1.55;
}

.cm-auth-error {
  border: 1px solid #FECACA;
  background: #FEF2F2;
  color: #B91C1C;
}

.cm-auth-success {
  border: 1px solid #BBF7D0;
  background: #F0FDF4;
  color: #166534;
}

.cm-auth-status {
  padding: 18px;
  border-radius: 12px;
  background: #F8FAFC;
  color: #475569;
  font-size: 14px;
  line-height: 1.6;
}

.cm-auth-links {
  display: flex;
  justify-content: center;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 22px;
  color: #64748B;
  font-size: 13px;
}

.cm-auth-links a {
  color: #2563EB;
  font-weight: 700;
  text-decoration: none;
}

.cm-auth-links a:hover {
  text-decoration: underline;
}

@media (max-width: 520px) {
  .cm-auth-card {
    padding: 26px 21px;
  }

  .cm-auth-title {
    font-size: 25px;
  }
}
`;

/* =========================================================
   SHARED COMPONENTS
========================================================= */

function AuthShell({ children }: AuthShellProps) {
  return (
    <main className="cm-auth-page">
      <style>{styles}</style>

      <section className="cm-auth-card">
        <div className="cm-auth-brand">
          <span className="cm-auth-mark">C</span>
          <span>CareerMatch AI</span>
        </div>

        {children}
      </section>
    </main>
  );
}

function AuthLinks({ children }: AuthShellProps) {
  return (
    <nav className="cm-auth-links">
      {children}
    </nav>
  );
}

/* =========================================================
   FORGOT PASSWORD / RESEND VERIFICATION
========================================================= */

export function StudentRecoveryPage({
  mode,
}: StudentRecoveryPageProps) {
  const ui = useUiCopy();
  const isResend = mode === "resend";

  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (busy) return;

    setError("");
    setSuccess("");
    setBusy(true);

    try {
      if (isResend) {
        await resendVerification({ email });
      } else {
        await forgotPassword({ email });
      }

      setSuccess(
        isResend
          ? "Nếu tài khoản đủ điều kiện, hướng dẫn xác minh sẽ được gửi đến email của bạn. Vui lòng kiểm tra hộp thư và thư mục spam."
          : "Nếu tài khoản đủ điều kiện, hướng dẫn đặt lại mật khẩu sẽ được gửi đến email của bạn. Vui lòng kiểm tra hộp thư và thư mục spam.",
      );
    } catch (cause) {
      setError(mapAuthApiError(cause).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell>
      <p className="cm-auth-eyebrow">
        {isResend
          ? ui("Email Verification")
          : ui("Account Recovery")}
      </p>

      <h1 className="cm-auth-title">
        {isResend
          ? ui("Gửi lại email xác minh")
          : ui("Quên mật khẩu?")}
      </h1>

      <p className="cm-auth-description">
        {isResend
          ? ui("Nhập địa chỉ email đã đăng ký. Chúng tôi sẽ gửi lại hướng dẫn xác minh nếu tài khoản đủ điều kiện.")
          : ui("Nhập email liên kết với tài khoản CareerMatch AI để nhận hướng dẫn đặt lại mật khẩu.")}
      </p>

      {error && (
        <p
          className="cm-auth-message cm-auth-error"
          role="alert"
        >
          {ui(error)}
        </p>
      )}

      {success && (
        <p
          className="cm-auth-message cm-auth-success"
          role="status"
        >
          {success}
        </p>
      )}

      <form onSubmit={handleSubmit}>
        <label
          className="cm-auth-label"
          htmlFor="recovery-email"
        >
          {ui("Địa chỉ email")}
        </label>

        <input
          className="cm-auth-input"
          id="recovery-email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="name@example.com"
          maxLength={254}
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          disabled={busy}
        />

        <button
          className="cm-auth-button"
          type="submit"
          disabled={busy}
        >
          {busy
            ? ui("Đang xử lý...")
            : isResend
              ? ui("Gửi lại email xác minh")
              : ui("Gửi hướng dẫn đặt lại mật khẩu")}
        </button>
      </form>

      <AuthLinks>
        <a href="/sign-in?workspace=student">
          {ui("Quay lại đăng nhập")}
        </a>

        {!isResend && (
          <>
            <span>·</span>
            <a href="/resend-verification?workspace=student">
              {ui("Chưa xác minh email?")}
            </a>
          </>
        )}

        {isResend && (
          <>
            <span>·</span>
            <a href="/forgot-password?workspace=student">
              {ui("Quên mật khẩu?")}
            </a>
          </>
        )}
      </AuthLinks>
    </AuthShell>
  );
}

/* =========================================================
   TOKEN EXTRACTION
========================================================= */

/**
 * Backend creates account links in this format:
 *
 * /verify-email#token=...
 * /reset-password#token=...
 *
 * The token is stored in the URL fragment, not query string.
 */
/* =========================================================
   VERIFY EMAIL / RESET PASSWORD
========================================================= */

export function StudentTokenPage({
  mode,
  token,
}: StudentTokenPageProps) {
  const ui = useUiCopy();

  const [busy, setBusy] = useState(
    mode === "verify",
  );

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] =
    useState("");

  const verifyStarted = useRef(false);

  /* -----------------------------------------------
     Remove token from visible URL
  ------------------------------------------------ */

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      window.location.hash
    ) {
      window.history.replaceState(
        null,
        "",
        `${window.location.pathname}${window.location.search}`,
      );
    }
  }, []);

  /* -----------------------------------------------
     Verify email automatically
  ------------------------------------------------ */

  useEffect(() => {
    if (
      mode !== "verify" ||
      verifyStarted.current
    ) {
      return;
    }

    verifyStarted.current = true;

    if (!token) {
      setError(
        "Liên kết xác minh không hợp lệ hoặc không chứa mã xác minh.",
      );

      setBusy(false);
      return;
    }

    void verifyEmail({ token })
      .then(() => {
        setSuccess(
          "Email của bạn đã được xác minh thành công. Bạn có thể đăng nhập để tiếp tục.",
        );
      })
      .catch((cause) => {
        setError(
          mapAuthApiError(cause).message,
        );
      })
      .finally(() => {
        setBusy(false);
      });
  }, [mode, token]);

  /* -----------------------------------------------
     Reset password
  ------------------------------------------------ */

  async function handleReset(
    event: FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (busy) return;

    setError("");
    setSuccess("");

    if (!token) {
      setError(
        "Liên kết đặt lại mật khẩu không hợp lệ hoặc không chứa mã đặt lại.",
      );
      return;
    }

    if (password !== confirmPassword) {
      setError(
        "Mật khẩu xác nhận không khớp.",
      );
      return;
    }

    if (
      password.length < 12 ||
      password.length > 128
    ) {
      setError(
        "Mật khẩu phải có từ 12 đến 128 ký tự.",
      );
      return;
    }

    setBusy(true);

    try {
      await resetPassword({
        token,
        newPassword: password,
      });

      setSuccess(
        "Mật khẩu đã được đặt lại thành công. Vui lòng đăng nhập bằng mật khẩu mới.",
      );

      setPassword("");
      setConfirmPassword("");
    } catch (cause) {
      setError(
        mapAuthApiError(cause).message,
      );
    } finally {
      setBusy(false);
    }
  }

  /* -----------------------------------------------
     VERIFY EMAIL PAGE
  ------------------------------------------------ */

  if (mode === "verify") {
    return (
      <AuthShell>
        <p className="cm-auth-eyebrow">
          {ui("Email Verification")}
        </p>

        <h1 className="cm-auth-title">
          {ui("Xác minh địa chỉ email")}
        </h1>

        <p className="cm-auth-description">
          {ui("CareerMatch AI đang xác minh địa chỉ email của bạn.")}
        </p>

        {busy && (
          <div
            className="cm-auth-status"
            role="status"
          >
            {ui("Đang xác minh email, vui lòng chờ...")}
          </div>
        )}

        {error && (
          <p
            className="cm-auth-message cm-auth-error"
            role="alert"
          >
            {ui(error)}
          </p>
        )}

        {success && (
          <p
            className="cm-auth-message cm-auth-success"
            role="status"
          >
            {success}
          </p>
        )}

        <AuthLinks>
          <a href="/sign-in?workspace=student">
            {ui("Đi đến đăng nhập")}
          </a>

          {error && (
            <>
              <span>·</span>
              <a href="/resend-verification?workspace=student">
                {ui("Gửi lại email xác minh")}
              </a>
            </>
          )}
        </AuthLinks>
      </AuthShell>
    );
  }

  /* -----------------------------------------------
     RESET PASSWORD PAGE
  ------------------------------------------------ */

  return (
    <AuthShell>
      <p className="cm-auth-eyebrow">
        {ui("Password Reset")}
      </p>

      <h1 className="cm-auth-title">
        {ui("Đặt lại mật khẩu")}
      </h1>

      <p className="cm-auth-description">
        {ui("Tạo mật khẩu mới cho tài khoản CareerMatch AI. Mật khẩu cần có từ 12 đến 128 ký tự.")}
      </p>

      {error && (
        <p
          className="cm-auth-message cm-auth-error"
          role="alert"
        >
          {ui(error)}
        </p>
      )}

      {success && (
        <p
          className="cm-auth-message cm-auth-success"
          role="status"
        >
          {success}
        </p>
      )}

      {!success && (
        <form onSubmit={handleReset}>
          <label
            className="cm-auth-label"
            htmlFor="new-password"
          >
            {ui("Mật khẩu mới")}
          </label>

          <input
            className="cm-auth-input"
            id="new-password"
            name="newPassword"
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={128}
            required
            value={password}
            onChange={(event) =>
              setPassword(event.target.value)
            }
            disabled={busy}
          />

          <label
            className="cm-auth-label"
            htmlFor="confirm-password"
          >
            {ui("Xác nhận mật khẩu mới")}
          </label>

          <input
            className="cm-auth-input"
            id="confirm-password"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            minLength={12}
            maxLength={128}
            required
            value={confirmPassword}
            onChange={(event) =>
              setConfirmPassword(event.target.value)
            }
            disabled={busy}
          />

          <button
            className="cm-auth-button"
            type="submit"
            disabled={busy || !token}
          >
            {busy
              ? ui("Đang cập nhật...")
              : ui("Đặt lại mật khẩu")}
          </button>
        </form>
      )}

      <AuthLinks>
        <a href="/sign-in?workspace=student">
          {ui("Quay lại đăng nhập")}
        </a>
      </AuthLinks>
    </AuthShell>
  );
}
